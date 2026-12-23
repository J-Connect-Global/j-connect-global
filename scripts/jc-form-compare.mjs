/**
 * Local editorial review, public BLANK templates only. Never pass a reader's file.
 * node scripts/jc-form-compare.mjs --public-blank old.pdf new.pdf
 * Input may also be UTF-8 .txt from pdftotext -layout (preserve form feeds).
 * Writes candidate JSON to stdout only. Keep drafts outside the public tree.
 * No OCR or automated privacy guarantee. Inspect input and final PDF visually.
 */
import { readFile, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const limit = 16 * 1024 * 1024;
const labels = {
  field: ['項目・説明', 'Field or instructions'],
  document: ['提出書類', 'Supporting document'],
  pages: ['ページ数', 'Page count'],
  added: ['追加候補', 'Possible addition'],
  removed: ['削除候補', 'Possible removal'],
  changed: ['変更候補', 'Possible change'],
  moved: ['ページ・欄番号の移動候補', 'Possible move or renumbering']
};
const bilingual = key => ({ ja:labels[key][0], en:labels[key][1] });
const usage = 'node scripts/jc-form-compare.mjs --public-blank OLD.pdf NEW.pdf   (or .txt)';
const blankWarning = '公開された空欄の様式だけを使用してください。Use only verified public blank forms.';
const unreadable = '抽出できないページがあります。原本を確認してください。Unreadable page. Inspect the original.';
function requireBlank(options) {
  if (options?.publicBlank !== true) throw Error(blankWarning);
}
export async function readBlankForm(file, options) {
  requireBlank(options);
  if (!/\.(?:txt|pdf)$/i.test(file) || /^(?:[a-z]+:)?[\\/]{2}/i.test(file)) throw Error(usage);
  const info = await stat(file);
  if (!info.isFile() || !info.size || info.size > limit) throw Error(unreadable);
  const data = await readFile(file);
  if (/\.txt$/i.test(file)) return new TextDecoder('utf-8',{fatal:true}).decode(data);
  if (!data.subarray(0,5).equals(Buffer.from('%PDF-'))) throw Error(unreadable);
  // Feed bytes on stdin. The original path never enters the subprocess command.
  const result = spawnSync('pdftotext',['-layout','-enc','UTF-8','-','-'], {
    input:data, encoding:'utf8', maxBuffer:limit, timeout:30000
  });
  if (result.error?.code === 'ENOENT') throw Error('Install Poppler pdftotext or supply .txt files.');
  if (result.error || result.status !== 0) throw Error(unreadable);
  return result.stdout;
}

function parse(text) {
  if (typeof text !== 'string' || text.length > limit || /[\0\uFFFD]/.test(text)) throw Error(unreadable);
  // This catches only common signs of a completed form. Manual pre-screening is essential.
  // The official NRW form has adjacent blank columns ("Vorname:    Vorname(n):").
  // Strip just these empty rows before looking for actual values, keeping line breaks.
  const checked = text.replace(/^[ \t]*(?:Nachname|Vorname):[ \t]{2,}(?:Nachname|Vorname(?:n|\(n\))?|Bei Mehrlingen \(Anzahl der Kinder\)):[ \t]*$/gim, '');
  if (/^[ \t]*(?:Vorname|Nachname|Familienname|first name|last name|署名|氏名)[ \t]*[:：][ \t]*\p{L}{2,}/imu.test(checked) ||
      /\bDE\s*\d{2}(?:\s*\d){18}\b/i.test(text)) throw Error(blankWarning);
  const pages = text.normalize('NFC').replace(/\r\n?/g,'\n').replace(/\f[ \t\n]*$/,'').split('\f');
  const rows = [];
  pages.forEach((page,index) => {
    const initial = rows.length;
    page.split('\n').forEach((raw,line) => {
      const row = raw.replace(/\u00ad/g,'').replace(/\s+/gu,' ').trim();
      if (!/\p{L}/u.test(row) || /^(?:Seite|Page)\s+\d+(?:\s*(?:von|of|\/)\s*\d+)?$/i.test(row)) return;
      const match = row.match(/^(?:Nr\.\s*)?([A-Z]?\d+(?:\.\d+)*[a-z]?|[A-Z])[.):]?\s+(.+)$/);
      const label = (match?.[2] || row).replace(/[_·.]{3,}/g,' ').replace(/\s+/g,' ').trim();
      if (!/\p{L}/u.test(label)) return;
      const kind = /nachweis|beizufügen|beifügen|beilegen|unterlagen|urkunde|bescheinigung|anlage\b|kopie|documentation|certificate|evidence|attach|proof of|提出書類|添付|証明書/i.test(label)
        ? 'document' : 'field';
      rows.push({page:index+1,line:line+1,no:match?.[1] || '',kind,label});
    });
    if (initial===rows.length || rows.length>20000) throw Error(unreadable);
  });
  return {count:pages.length,rows};
}

export function compareBlankForms(before,after,options) {
  requireBlank(options);
  const a=parse(before), b=parse(after), changes=[];
  function add(type,kind,oldValue,newValue) {
    changes.push({type,kind,action:bilingual(type),category:bilingual(kind),before:oldValue,after:newValue});
  }
  if (a.count!==b.count) add(b.count>a.count?'added':'removed','pages',a.count,b.count);
  const oldRows=new Set(a.rows), newRows=new Set(b.rows);
  // Match text first so a new field inserted at position 1 does not turn every
  // subsequent numbered field into an edit. Avoid guessing on repeated labels.
  function pair(keyFn, action) {
    function byKey(rows) {
      const map=new Map();
      for (const row of rows) {
        const key=keyFn(row);
        if (key) map.set(key,map.has(key)?null:row);
      }
      return map;
    }
    const left=byKey(oldRows), right=byKey(newRows);
    for (const [key,x] of left) {
      const y=right.get(key);
      if (!x || !y) continue;
      oldRows.delete(x);
      newRows.delete(y);
      if (action || x.page!==y.page || x.no!==y.no) add(action || 'moved', y.kind, x, y);
    }
  }
  pair(r=>JSON.stringify([r.page,r.no,r.label]));
  pair(r=>r.label);
  pair(r=>r.no && r.kind+'-'+r.no,'changed');
  // Some forms identify rows only by a distinctive label before a colon.
  pair(r=>{
    const prefix=r.label.match(/^([^:：]{3,80})[:：]/u)?.[1]?.trim();
    return prefix && [r.kind,prefix].join('-');
  },'changed');
  // Unnumbered repeated lines: cancel identical copies, retaining any surplus.
  const copies=new Map();
  for (const row of newRows) {
    const k=JSON.stringify([row.page,row.no,row.label]);
    if (!copies.has(k)) copies.set(k,[]);
    copies.get(k).push(row);
  }
  for (const row of oldRows) {
    const same=copies.get(JSON.stringify([row.page,row.no,row.label]))?.pop();
    if (same) newRows.delete(same);
    else add('removed',row.kind,row,null);
  }
  for (const row of newRows) add('added',row.kind,null,row);
  return {
    reviewRequired:true,
    notice:{
      ja:'原文の比較候補です。見た目、チェック欄、提出要件、旧版の受付可否は発行元の案内で確認してください。',
      en:'Text candidates only. Check layout, boxes, requirements and acceptance of older forms with the issuer.'
    },
    pages:{before:a.count,after:b.count}, changes
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const {positionals,values} = parseArgs({options:{'public-blank':{type:'boolean'}},allowPositionals:true});
    const options = {publicBlank:values['public-blank']};
    if (positionals.length!==2) throw Error(usage);
    const oldText=await readBlankForm(positionals[0],options);
    const newText=await readBlankForm(positionals[1],options);
    console.log(JSON.stringify(compareBlankForms(oldText,newText,options),null,2));
  } catch (error) {
    const known=[usage,blankWarning,unreadable,'Install Poppler pdftotext or supply .txt files.'];
    console.error(known.includes(error.message)?error.message:'入力を確認してください。Check local blank templates. '+usage);
    process.exitCode=1;
  }
}
