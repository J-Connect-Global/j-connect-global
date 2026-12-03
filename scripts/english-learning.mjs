import fs from 'node:fs';
import path from 'node:path';

const root = new URL('../', import.meta.url);
const read = file => JSON.parse(fs.readFileSync(new URL(file, root), 'utf8'));
const labels = read('content/english-ui/learning-labels.json');
const templates = read('content/english-ui/learning-templates.json');
const japanese = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

export function learningLabel(value) {
  return labels[value];
}

export function learningTemplate(raw, parent, element) {
  const key = parent.quasis.map((part, i) => part.value.cooked +
    (i < parent.expressions.length ? '{' + i + '}' : '')).join('');
  if (!japanese.test(key)) return raw;
  const translation = templates[key];
  if (!translation) throw new Error('Untranslated learning template: ' + key);
  const parts = translation.split(/\{(\d+)\}/);
  if (parts.length !== parent.expressions.length * 2 + 1 ||
      parent.expressions.some((_, i) => parts[i * 2 + 1] !== String(i))) {
    throw new Error('Invalid placeholders in learning template: ' + key);
  }
  // Several slots in a single template can have identical text.
  const index = parent.quasis.indexOf(element);
  return parts[index * 2].replaceAll('\\', '\\\\').replaceAll('`', '\\`').replaceAll('${', '\\${');
}

export function buildEnglishDecks(output) {
  const directory = 'assets/data/learn-german/flashcards';
  const data = read(directory + '/decks.json');
  function translate(value) {
    if (!japanese.test(value)) return value;
    if (!labels[value]) throw new Error('Untranslated deck metadata: ' + value);
    return labels[value];
  }
  for (const deck of data.decks) {
    deck.title_ja = translate(deck.title_ja);
    deck.description_ja = translate(deck.description_ja);
    deck.scene_labels = deck.scene_labels.map(translate);
  }
  const destination = path.join(output, directory);
  fs.mkdirSync(destination, {recursive: true});
  fs.writeFileSync(path.join(destination, 'decks-en.json'), JSON.stringify(data) + '\n');
}
