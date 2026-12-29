import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { database } from './test-support/my-sync-db.mjs';

const read = filename => readFile(new URL('../' + filename, import.meta.url), 'utf8');
const sql = await read('supabase/migrations/202612130001_my_jconnect_admin.sql');
const store = await database();
const {db, as, session} = store;
const overview = who => as(who, 'select public.my_jconnect_admin_overview() as result');
const accounts = (who, query = '', offset = 0) => as(who, 'select public.my_jconnect_admin_accounts($1,$2) as result', [query, offset]);
const consent = (who, choice = null, version = null) => as(who, 'select public.my_jconnect_save_analytics_consent($1,$2) as result', [choice, version]);
const version = 'save-analytics-v1';
const active = {generation: 'initial', order: '0', fields: {}, clocks: {}};
const bread = 's:/germany/ja/living/germany-bread-guide/';
const breadEn = 's:/germany/en/living/germany-bread-guide/';
const tombstone = 's:/germany/ja/living/cologne-city-guide/';
const sensitive = 's:/germany/ja/living/birth-day-germany/';

try {
  const admin = await session();
  const ordinary = await session();
  await db.exec(sql);
  await assert.rejects(overview(admin), /Access denied/);
  await db.query('insert into my_jconnect.admins values ($1)', [admin.sub]);

  for (const who of [null, ordinary, {...admin, session_id: ordinary.session_id}, {...admin, exp: 0}]) {
    await assert.rejects(overview(who), /Access denied|permission denied/);
    await assert.rejects(accounts(who), /Access denied|permission denied/);
  }
  const timed = await session(admin.sub);
  await db.query("update auth.sessions set not_after = now() - interval '1 minute' where id = $1", [timed.session_id]);
  await assert.rejects(overview(timed), /Access denied/);
  await assert.rejects(consent(timed), /Session ended/);
  await assert.rejects(consent(null), /permission denied/);
  for (const table of ['admins', 'documents', 'save_analytics_settings', 'save_analytics_consents', 'save_analytics_articles']) {
    await assert.rejects(as(ordinary, `select * from my_jconnect.${table}`), /permission denied/);
  }
  await assert.rejects(as(ordinary, 'select my_jconnect.require_admin()'), /permission denied/);
  await assert.rejects(as(ordinary, 'select public.my_jconnect_admin_overview()'), /Access denied/);
  assert.deepEqual(await consent(ordinary), {enabled: false, consented: false});
  await assert.rejects(consent(ordinary, true, version), /Consent is unavailable/);

  await db.query("update auth.users set email = 'admin@example.invalid' where id = $1", [admin.sub]);
  const participants = [];
  for (let i = 0; i < 29; i++) {
    const who = await session();
    participants.push(who);
    await db.query("update auth.users set email = $1, last_sign_in_at = now() where id = $2", [`test${i}@example.invalid`, who.sub]);
  }
  await db.query('update auth.users set is_anonymous = true where id = $1', [participants[28].sub]);
  await db.query('update auth.users set deleted_at = now() where id = $1', [participants[27].sub]);

  const first = await accounts(admin);
  const last = await accounts(admin, '', 25);
  assert.equal(first.has_more, true);
  assert.equal(first.accounts.length, 25);
  assert.equal(last.has_more, false);
  assert.equal(last.accounts.length, 4);
  assert.equal(new Set([...first.accounts, ...last.accounts].map(user => user.email)).size, 29);
  assert.deepEqual(Object.keys(first.accounts[0]).sort(), ['created_at', 'email', 'last_sign_in_at']);
  assert.deepEqual((await accounts(admin, ' ADMIN@ ')).accounts.map(user => user.email), ['admin@example.invalid']);
  assert.deepEqual((await accounts(admin, '%')).accounts, []);
  await assert.rejects(accounts(admin, 'a'.repeat(255)), /Invalid account filter/);
  await assert.rejects(accounts(admin, '', -1), /Invalid account filter/);
  const before = await overview(admin);
  assert.equal(before.account_total, 29);
  assert.equal(before.trend.length, 12);
  assert.equal(before.trend.at(-1).count, 29);
  assert.equal(before.analytics_enabled, false);
  assert.deepEqual(before.ranking, []);

  const registries = (await Promise.all(['living', 'events', 'learn-german'].map(
    async name => JSON.parse(await read(`content/registry/${name}.json`))))).flat();
  const whitelist = (await db.query('select article_id, canonical_path from my_jconnect.save_analytics_articles')).rows;
  for (const row of whitelist) {
    const entry = registries.find(article => article.id === row.article_id);
    assert.equal(entry?.published, true, row.article_id);
    assert.equal(entry?.url, row.canonical_path);
    assert.ok(['living', 'tourism', 'editorial_column', 'language_learning'].includes(entry.disclaimer_type), row.article_id);
    await read(row.canonical_path.slice(1) + 'index.html');
    await read(row.canonical_path.slice(1).replace('/ja/', '/en/') + 'index.html');
  }

  for (const [index, who] of [ordinary, ...participants.slice(0, 7)].entries()) {
    await as(who, "select public.my_jconnect_consent('2026-12-03')");
    const items = {
      [bread]: active, [breadEn]: active, [sensitive]: active, 't:private-task': active,
      [tombstone]: index <= 1 ? active : {generation: 'initial', deleted: true}
    };
    if (index === 0) delete items[bread];
    if (index === 1) delete items[breadEn];
    const accepted = await as(who, 'select public.my_jconnect_sync(0,$1) as result', [items]);
    assert.equal(accepted.accepted, true);
  }
  await db.exec('update my_jconnect.save_analytics_settings set enabled = true');
  assert.deepEqual((await overview(admin)).ranking, []);
  await assert.rejects(consent(ordinary, true, '2026-12-03'), /Consent is unavailable/);
  for (const who of [ordinary, ...participants.slice(0, 4)]) {
    assert.deepEqual(await consent(who, true, version), {enabled: true, consented: true});
  }
  assert.deepEqual(await consent(participants[4]), {enabled: true, consented: false});
  assert.deepEqual((await overview(admin)).ranking, [{
    article_id: 'L041', canonical_path: '/germany/ja/living/germany-bread-guide/',
    title: 'ドイツのパン図鑑', minimum: 5
  }]);
  assert.deepEqual(await consent(ordinary, false), {enabled: true, consented: false});
  assert.deepEqual((await overview(admin)).ranking, []);
  await consent(ordinary, true, version);
  await as(ordinary, 'select public.my_jconnect_delete()');
  assert.deepEqual((await overview(admin)).ranking, []);
  await assert.rejects(consent(ordinary), /Session ended/);

  await db.exec('update my_jconnect.save_analytics_settings set enabled = false');
  assert.deepEqual(await consent(participants[0], false), {enabled: false, consented: false});
  assert.deepEqual((await overview(admin)).ranking, []);
  await db.query('delete from auth.sessions where id = $1', [admin.session_id]);
  await assert.rejects(overview(admin), /Access denied/);
  await db.query('delete from my_jconnect.admins where owner = $1', [admin.sub]);
  await assert.rejects(overview(await session(admin.sub)), /Access denied/);
  console.log('Admin: deny by default, live allowlist, minimal paginated accounts, blocked direct access, opt-in and withdrawal, tombstones, bilingual deduplication and cohort suppression passed.');
} finally {
  await db.close();
}
