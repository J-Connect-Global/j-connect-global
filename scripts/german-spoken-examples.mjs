// Editable templates retain their placeholders. These examples are used only for listening practice.
const examples = {
  '氏名': 'Ken Tanaka', '姓': 'Schneider', '名': 'Anna', Vorname: 'Anna',
  '用件': 'eine Beratung', '日付': '11. August', Datum: '11. August', '別の日付': '13. August',
  '時刻': '10', '日時': 'gestern um 10 Uhr', '生年月日': '15. März 1990',
  Nummer: 'eins zwei drei vier fünf sechs', '番号': 'eins zwei drei vier fünf sechs', '追跡番号': 'eins zwei drei vier fünf sechs sieben acht neun', 'Nr.': '2',
  '申請方法': 'das Online-Portal', Behandlung: 'eine Physiotherapie', Leistung: 'eine Physiotherapie',
  Temperatur: '38,5', Zahl: 'sieben', 'Name der Krankenkasse': 'der AOK',
  Telefonnummer: 'null drei null, null null null null null null', Medikament: 'Paracetamol', Stoff: 'Penicillin',
  Zeitpunkt: 'gestern', Beschwerden: 'Halsschmerzen', 'Monat/Jahr': 'August 2027',
  Alter: 'drei', '年齢': 'drei Jahren', 'Ort/Stadtteil': 'Düsseldorf',
  'kurze Beschreibung': 'die Heizung', 'Raum oder Gerät': 'das Schlafzimmer', Problem: 'der defekten Heizung',
  Lebensmittel: 'Erdnüsse', '商品': 'die Milch', '確認内容': 'Ich habe bei den Nachbarn nachgefragt.',
  '会社名': 'Muster GmbH', '内容': 'meiner Bestellung', '数値': '1250',
  '旧住所': 'der Musterstraße 12', '新住所': 'der Beispielstraße 8',
  Dokument: 'die Unterlagen', Termin: 'einen Termin am 13. August um 10 Uhr', Projekt: 'das neue Projekt',
  Person: 'Frau Schneider', Aufgabe: 'der Präsentation', 'zuständige Person': 'Frau Schneider',
  Monat: 'August', Jahr: '2026', Monate: 'vier', Automodell: 'VW Golf',
};

export function spokenGermanExample(value, slug = '') {
  let text = String(value).normalize('NFC').replace(/\s+/gu, ' ').trim();
  if (!/\[[^\]]+\]/u.test(text)) return null;
  // In a spoken sample a salutation chooses one conventional form.
  text = text.replace(/Frau\s*\/\s*Herr (?=\[Name\])/gu, 'Frau ');
  let dateCount = 0;
  return text.replace(/\[([^\]]+)\]/gu, (match, key, offset, source) => {
    const before = source.slice(0, offset);
    const after = source.slice(offset + match.length);
    if (key === 'Name' || key === '名前') {
      if (/(?:Kinderarztpraxis|Arztpraxis)\s*$/u.test(before)) return 'Dr. Weber';
      if (/(?:Frau|Herr)\s*$/u.test(before)) return 'Schneider';
      if (/(?:Kind|Sie heißt)\s*$/u.test(before)) return 'Mia';
      if (/Kontomodell\s*$/u.test(before)) return 'Komfort';
      return 'Tanaka';
    }
    if (key === 'Datum' || key === '日付' || key === '別の日付') {
      const date = key === '別の日付' || dateCount++ ? '13. August' : '11. August';
      if (/(?:seit|ab)\s*$/iu.test(before)) return `dem ${date}`;
      if (/bis(?:\s+spätestens)?\s*$/iu.test(before)) return `zum ${date}`;
      if (/auf\s*$/iu.test(before)) return `den ${date}`;
      if (/(?:Passt Ihnen|Alternativ wäre|Wäre stattdessen|Termin ist)\s*$/iu.test(before)) return `der ${date}`;
      return date;
    }
    if (key === 'Uhrzeit') return /^\s*Uhr\b/u.test(after) ? '10' : '10 Uhr';
    if (key === 'Nummer' || key === '番号') {
      if (/Telefonnummer\s+ist\s*$/u.test(before)) return examples.Telefonnummer;
    }
    if (key === 'Adresse' || key === '住所') return /Wohnung\s*$/u.test(before) ? 'in der Musterstraße 12' : 'der Musterstraße 12';
    if (key === '成分') return slug === 'pharmacy-prescription-phrases' ? 'Penicillin' : 'Erdnüsse';
    if (key === 'Thema') {
      if (/wegen\s*$/u.test(before)) return 'der Unterlagen';
      if (/Unterlagen zu\s*$/u.test(before)) return 'der Budgetplanung';
      if (/zu\s*$/u.test(before)) return 'den Unterlagen';
      if (/zur Info:\s*$/iu.test(before)) return 'Der Termin findet wie geplant statt';
      if (/\s+zu bestätigen/u.test(after)) return 'den Termin';
      if (/\s+mit Ihnen besprechen/u.test(after)) return 'die nächsten Schritte';
      return 'die Unterlagen';
    }
    if (Object.hasOwn(examples, key)) return examples[key];
    throw new Error(`Missing spoken German example for ${match} in ${slug}: ${text}`);
  }).replace(/Fertigstellung von der Präsentation/gu, 'Fertigstellung der Präsentation')
    .replace(/,\s*\/\s*(?=Sehr geehrt)/gu, '. ')
    .replace(/\s+\/\s+(?=[A-ZÄÖÜ])/gu, ' ');
}

// Dialogue cards display the spoken example, including the corresponding Japanese values.
export function dialogueJapaneseExample(value, spoken) {
  const name = spoken.includes('Mia') ? 'ミア' : spoken.includes('Ken Tanaka') ? '田中健' : '田中';
  const number = spoken.includes('null drei null') ? '030 000000' : '123456';
  const replacements = {
    診療所名: 'ヴェーバー医師の診療所', 小児科名: 'ヴェーバー医師の小児科',
    氏名: name, 名前: name, 番号: number, 電話番号: '030 000000',
    日付: '8月11日', 時刻: '10時', 治療: '理学療法', 年齢: '3'
  };
  return value.replace(/\[([^\]]+)\]/gu, (match, key) => replacements[key] || match);
}
