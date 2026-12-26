import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { compareBlankForms, readBlankForm } from '../scripts/jc-form-compare.mjs';

const options={publicBlank:true};
const diff=(a,b)=>compareBlankForms(a,b,options);
test('changes include form references, classifications and bilingual review labels',()=>{
  const report=diff('1. Familienname\n2. Geburtsdatum\n3. Geburtsurkunde\n4. Ort\f',
    '1. Familienname\n2. Geburtstag\n3. Adresse\f5. Geburtsurkunde\n6. Nachweis der Miete\f');
  assert.equal(report.reviewRequired,true);
  assert.deepEqual(report.pages,{before:1,after:2});
  const move=report.changes.find(row=>row.type==='moved');
  assert.equal(move.kind,'document');
  assert.equal(move.before.no,'3');
  assert.equal(move.after.no,'5');
  assert.equal(move.after.page,2);
  assert.ok(report.changes.some(c=>c.type==='changed' && c.after.label==='Geburtstag'));
  assert.ok(report.changes.some(c=>c.type==='added' && c.kind==='document'));
  assert.ok(report.changes.some(c=>c.type==='removed' && c.before.label==='Ort'));
  for (const c of report.changes) assert.ok(c.action.ja && c.action.en && c.category.ja && c.category.en);
});
test('repeated fields, whitespace and page labels do not invent changes',()=>{
  assert.equal(diff('Name  _____\r\nAnschrift\nAnschrift\nSeite 1 von 1\f',' Name\nAnschrift\nAnschrift\nPage 1').changes.length,0);
  assert.equal(diff('Anschrift\nAnschrift','Anschrift').changes.length,1);
  assert.equal(diff('Anschrift','Anschrift\nAnschrift').changes.length,1);
});
test('scanned pages and likely personal entries require manual intervention',async()=>{
  assert.throws(()=>compareBlankForms('A','A'),/blank forms/);
  assert.throws(()=>diff('Name\f\f','Name'),/Unreadable/);
  assert.throws(()=>diff('Vorname: Beispiel','Name'),/blank forms/);
  assert.throws(()=>diff('Vorname:    Vorname(n): Beispiel','Name'),/blank forms/);
  const parallel = 'Nachname:    Bei Mehrlingen (Anzahl der Kinder):\nVorname:     Vornamen:\nNachname:    Nachname:\nVorname:     Vorname(n):';
  assert.equal(diff(parallel, parallel).changes.length,0);
  assert.throws(()=>diff('DE12 1111 2222 3333 4444 55','Name'),/blank forms/);
  await assert.rejects(readBlankForm('https://invalid.example/a.pdf',options),/OLD.pdf/);
});
test('offline CLI compares two local text exports with no network or publication',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'jc-form-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const files=['old.txt','new.txt'].map(f=>join(dir,f));
  await writeFile(files[0],'1. Adresse');
  await writeFile(files[1],'1. Adresse\n2. Kopie');
  const cli=fileURLToPath(new URL('../scripts/jc-form-compare.mjs',import.meta.url));
  const run=args=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8'});
  const blocked=run(files);
  assert.equal(blocked.status,1);
  assert.equal(blocked.stdout,'');
  const result=run(['--public-blank',...files]);
  assert.equal(result.status,0,result.stderr);
  assert.equal(JSON.parse(result.stdout).changes[0].kind,'document');
});
test('Poppler extracts a synthetic blank PDF when available',async t=>{
  if (spawnSync('pdftotext',['-v']).error?.code==='ENOENT') return t.skip('No local Poppler');
  const dir=await mkdtemp(join(tmpdir(),'jc-form-pdf-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=join(dir,'template.pdf');
  const stream='BT /F1 14 Tf 40 400 Td (1. Wohnort) Tj ET\n';
  const objects=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 500] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'
  ];
  let pdf='%PDF-1.4\n', xref='xref\n0 6\n0000000000 65535 f \n';
  objects.forEach((value,i)=>{
    xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';
    pdf+=(i+1)+' 0 obj\n'+value+'\nendobj\n';
  });
  await writeFile(file,pdf+xref+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF\n');
  const text=await readBlankForm(file,options);
  assert.match(text,/Wohnort/);
  assert.equal(diff(text,'1. Anschrift').changes[0].type,'changed');
});
