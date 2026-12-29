// The legacy arrays belong to guest mode. Signed-in edits are journaled before network I/O.
export const SAVED = 'jconnectLivingSavedArticles';
export const TASKS = 'jconnectMyTasksV1';
export const OWNER = 'jcr:owner';
export const IMPORTED = 'jcr:guest-imported';
export const owner = () => localStorage.getItem(OWNER);
const prefix = uid => 'jcr:user:' + uid + ':';
const snapshotKey = uid => prefix(uid) + 'snapshot';
const queuePrefix = uid => prefix(uid) + 'edit:';
export function snapshot(uid) {
  return JSON.parse(localStorage.getItem(snapshotKey(uid))) || {revision: 0, items: {}};
}
export function queued(uid) {
  return Object.keys(localStorage).filter(key => key.startsWith(queuePrefix(uid))).sort()
    .map(key => ({key, batch: JSON.parse(localStorage.getItem(key))})).filter(entry => entry.batch);
}
export function accept(uid, remote, entries) {
  // Write confirmed data before removing any local edits, including on a quota error.
  localStorage.setItem(snapshotKey(uid), JSON.stringify({revision: remote.revision, items: remote.items}));
  entries.forEach(({key}) => localStorage.removeItem(key));
}
export function purge(uid) {
  Object.keys(localStorage).filter(key => key.startsWith(prefix(uid))).forEach(key => localStorage.removeItem(key));
}
export function apply(items, batches) {
  const result = structuredClone(items);
  for (const {batch} of batches) {
    for (const op of batch.ops) {
      // Only our prefixed entity keys can address the document.
      if (!op.key.startsWith('s:') && !op.key.startsWith('t:') && op.key !== 'p:profile') continue;
      let row = result[op.key];
      if (op.create) {
        if (op.seed && row) continue;
        if (!row || (row.deleted && row.generation === op.parent)) {
          row = result[op.key] = {generation: op.generation, order: op.order, fields: {}, clocks: {}};
        }
      }
      if (!row || row.deleted || row.generation !== op.generation) continue;
      if (op.remove) {
        // Retain identity and incarnation only. An offline edit cannot resurrect this row.
        result[op.key] = {generation: row.generation, deleted: true};
      } else {
        for (const [field, value] of Object.entries(op.fields)) {
          if (!(op.key === 'p:profile' ? field === 'photo' : ['title','due','done','url'].includes(field))) continue;
          if (!row.clocks[field] || row.clocks[field] < batch.stamp) {
            row.fields[field] = value;
            row.clocks[field] = batch.stamp;
          }
        }
      }
    }
  }
  return result;
}
function current(uid) { return apply(snapshot(uid).items, queued(uid)); }
export function readPhoto() {
  const uid = owner();
  if (!uid) return '';
  const photo = current(uid)['p:profile']?.fields?.photo;
  return typeof photo === 'string' && photo.length <= 64000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo) ? photo : '';
}
export function writePhoto(photo) {
  const uid = owner();
  if (!uid) throw new Error('No account');
  if (photo !== '' && (typeof photo !== 'string' || photo.length > 64000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo))) throw new Error('Invalid photo');
  const items = current(uid), version = stamp(items);
  const row = items['p:profile'];
  const change = row ? {key:'p:profile', generation:row.generation, fields:{photo}}
    : {key:'p:profile', create:true, generation:'initial', order:version, fields:{photo}};
  enqueue(uid, version, [change]);
}
function rows(items, key) {
  const type = key === SAVED ? 's:' : 't:';
  return Object.entries(items).filter(([id, row]) => id.startsWith(type) && !row.deleted)
    .sort(([a,x],[b,y]) => x.order.localeCompare(y.order) || a.localeCompare(b))
    .map(([id,row]) => key === SAVED ? id.slice(2) : {...row.fields, id:id.slice(2)});
}
export function readItems(key) {
  const uid = owner();
  return uid ? rows(current(uid), key) : JSON.parse(localStorage.getItem(key)) || [];
}
let lastClock = 0;
function stamp(items) {
  // Observe remote logical times as well as local time, including after clock changes.
  for (const row of Object.values(items)) {
    for (const value of [row.generation, row.order, ...Object.values(row.clocks || {})]) {
      lastClock = Math.max(lastClock, parseInt(value, 10) || 0);
    }
  }
  lastClock = Math.max(Date.now(), lastClock + 1);
  return String(lastClock).padStart(16, '0') + '-' + crypto.randomUUID();
}
function changes(items, key, values, version, seed) {
  const bookmark = key === SAVED;
  const type = bookmark ? 's:' : 't:';
  const keep = new Set(), ops = [];
  for (const [index, value] of values.entries()) {
    const id = type + (bookmark ? value : value.id);
    if (keep.has(id)) continue;
    keep.add(id);
    const row = items[id];
    if (seed && row) continue;
    const fields = {};
    if (!bookmark) for (const field of ['title','due','done','url']) {
      if (row?.fields?.[field] !== value[field]) fields[field] = value[field];
    }
    if (!row || row.deleted) {
      ops.push({key:id, create:true, seed, generation:row ? version : 'initial', parent:row?.generation,
        order:version + '-' + String(index).padStart(6,'0'), fields});
    } else if (Object.keys(fields).length) ops.push({key:id, generation:row.generation, fields});
  }
  if (!seed) for (const [id,row] of Object.entries(items)) {
    if (id.startsWith(type) && !row.deleted && !keep.has(id)) ops.push({key:id, generation:row.generation, remove:true});
  }
  return ops;
}
function enqueue(uid, version, ops) {
  if (!ops.length) return;
  localStorage.setItem(queuePrefix(uid) + version, JSON.stringify({stamp: version, ops}));
  window.dispatchEvent(new Event('jcr-sync-pending'));
}
export function writeItems(key, values) {
  const uid = owner();
  if (!uid) { localStorage.setItem(key, JSON.stringify(values)); return; }
  const items = current(uid), version = stamp(items);
  enqueue(uid, version, changes(items, key, values, version, false));
}
const DIRECTORY_IMPORT = 'jcr:directory-import';

export function migrate(uid, saved, tasks) {
  const imported = localStorage.getItem(IMPORTED);
  // Directory bookmarks introduced after the first guest import are still
  // eligible for migration. Only import those the guest has kept.
  const staged = JSON.parse(localStorage.getItem(DIRECTORY_IMPORT)) || [];
  const paths = imported ? staged.filter(path => saved.includes(path)) : saved;
  const items = current(uid), version = stamp(items);
  enqueue(uid, version, [
    ...changes(items, SAVED, paths, version, true),
    ...(imported ? [] : changes(items, TASKS, tasks, version, true))
  ]);
  if (!imported) localStorage.setItem(IMPORTED, '1');
  localStorage.removeItem(DIRECTORY_IMPORT);
}

export function seedBookmarks(paths) {
  const uid = owner();
  if (!uid) {
    const staged = JSON.parse(localStorage.getItem(DIRECTORY_IMPORT)) || [];
    localStorage.setItem(DIRECTORY_IMPORT, JSON.stringify([...new Set([...staged, ...paths])]));
    writeItems(SAVED, [...new Set([...readItems(SAVED), ...paths])]);
    return;
  }
  const items = current(uid), version = stamp(items);
  enqueue(uid, version, changes(items, SAVED, paths, version, true));
}
