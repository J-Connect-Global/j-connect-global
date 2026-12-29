// Keep transport independent of the authenticated session and IndexedDB adapter.
// Acknowledge exact edit IDs only. An edit made during an upload stays queued.
export async function flushFlashcardEdits({ owner, activeOwner, edits, send, acknowledge, pageSize = 100 }) {
  if (!owner || typeof owner !== 'string' || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    throw new TypeError('Invalid account or page size');
  }
  const queue = edits.filter(edit => edit.owner === owner);
  const seen = new Set();
  for (const edit of queue) {
    if (typeof edit.id !== 'string' || !edit.id || seen.has(edit.id)) throw new Error('Invalid edit ID');
    seen.add(edit.id);
  }
  let confirmed = 0;
  while (confirmed < queue.length && activeOwner() === owner) {
    const page = queue.slice(confirmed, confirmed + pageSize);
    const ids = page.map(edit => edit.id);
    const receipt = await send(owner, page);
    if (activeOwner() !== owner) break;
    if (receipt?.owner !== owner || !Array.isArray(receipt.ids) || receipt.ids.length !== ids.length ||
        ids.some(id => !receipt.ids.includes(id))) throw new Error('Unconfirmed flashcard edits');
    await acknowledge(owner, ids);
    confirmed += ids.length;
  }
  return confirmed;
}
