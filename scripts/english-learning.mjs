import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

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

// Keep scene keys, German dialogue, speaker ownership and audio identifiers
// identical to the Japanese data. Only reviewed display text is replaced.
export function buildEnglishConversationVariants(output) {
  const directory = 'assets/data/learn-german';
  const source = read(directory + '/conversation-variants.json');
  const reviewed = {};
  const catalogueDirectory = new URL('content/english-ui/', root);
  for (const file of fs.readdirSync(catalogueDirectory).filter(name => /^conversation-variants-reviewed-\d+\.json$/.test(name)).sort()) {
    for (const [key, variants] of Object.entries(read('content/english-ui/' + file))) {
      if (Object.hasOwn(reviewed, key)) throw new Error('Duplicate reviewed conversation variant: ' + key);
      reviewed[key] = variants;
    }
  }
  const result = {};
  for (const [key, variants] of Object.entries(source)) {
    const route = key.split('--')[0];
    const catalogue = read('content/english/learn-german/' + route + '.json');
    const entries = reviewed[key];
    if (!entries || entries.length !== variants.length) throw new Error('Unreviewed conversation variants: ' + key);
    result[key] = variants.map((variant, index) => {
      const entry = entries[index];
      const digest = createHash('sha256').update(JSON.stringify(variant)).digest('hex');
      if (entry.source_sha256 !== digest || entry.turns.length !== variant.turns.length) throw new Error('Stale conversation variant review: ' + key + ' #' + index);
      const title = catalogue[variant.title] || entry.title;
      if (!title || japanese.test(title)) throw new Error('Untranslated conversation variant title: ' + key);
      return {
        ...variant,
        title,
        turns: variant.turns.map((turn, turnIndex) => {
          const role = catalogue[turn.role] || labels[turn.role];
          const translation = entry.turns[turnIndex];
          if (!role || japanese.test(role) || !translation || japanese.test(translation)) throw new Error('Untranslated conversation variant turn: ' + key + ' #' + index + '/' + turnIndex);
          return {...turn, role, ja: translation};
        })
      };
    });
  }
  if (Object.keys(reviewed).some(key => !Object.hasOwn(source, key))) throw new Error('Obsolete reviewed conversation scene');
  const destination = path.join(output, directory);
  fs.mkdirSync(destination, {recursive: true});
  fs.writeFileSync(path.join(destination, 'conversation-variants-en.json'), JSON.stringify(result) + '\n');
}
