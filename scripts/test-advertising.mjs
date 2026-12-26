import assert from 'node:assert/strict';
import {mkdtemp,writeFile,mkdir,readFile,rm,cp} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {generateKeyPairSync,sign} from 'node:crypto';
import {validateConfig,resolveAd,routeSlot,mayMeasure} from '../assets/js/advertising-policy.mjs';
import {readAdvertising,approvalPayload,requireAdvertisingApproval,protectedFiles} from './advertising-release.mjs';
import {emptyStore,validateStore,publicExport,reportTotals,saveStore,readStore} from './advertising-admin-store.mjs';
const {config:productionConfig,slugs}=await readAdvertising();
await requireAdvertisingApproval(productionConfig);
// Tests must remain valid after the first real approved campaign.
const config={schemaVersion:1,house:{enabled:true,list:true,articleSlugs:['nrw-family-day-trips']},campaigns:[],approval:null};
assert.ok(slugs.includes('nrw-family-day-trips'));
const house=structuredClone(config.house);
const route=routeSlot('/germany/ja/living/','?category='+encodeURIComponent('家族・子育て'),slugs);
assert.equal(route.slot,'family-list');
assert.equal(routeSlot('/germany/ja/living/','?category=観光',slugs),null);
assert.equal(routeSlot('/germany/en/living/','',slugs),null);
assert.equal(routeSlot('/germany/ja/living/anmeldung-guide/','',slugs),null);
assert.equal(resolveAd(config,route).type,'house');
assert.equal(resolveAd(config,routeSlot('/germany/en/living/nrw-family-day-trips/','',slugs)).type,'house');
assert.equal(resolveAd(config,routeSlot('/germany/ja/living/kita-u3-tagesmutter-guide/','',slugs)),null);
const demo={id:'test-campaign',enabled:true,languages:['ja'],list:true,articleSlugs:['nrw-family-day-trips'],
  startsAt:'2027-01-01T00:00:00Z',endsAt:'2027-04-01T00:00:00Z',
  creatives:{ja:{desktop:'/assets/img/advertising/test-desktop.png',mobile:'/assets/img/advertising/test-mobile.png',alt:'Test advertiser',url:'https://example.com/offer'}}};
const candidate={...config,campaigns:[demo]};
validateConfig(candidate,slugs);
assert.equal(resolveAd(candidate,route,Date.parse(demo.startsAt)).id,demo.id);
assert.equal(resolveAd(candidate,route,Date.parse(demo.endsAt)).type,'house');
assert.equal(resolveAd(candidate,{...route,lang:'en'},Date.parse(demo.startsAt)).type,'house');
assert.throws(()=>validateConfig({...candidate,campaigns:[{...demo,articleSlugs:['anmeldung-guide']}]},slugs));
assert.throws(()=>validateConfig({...candidate,campaigns:[demo,{...demo,id:'other'}]},slugs),/Overlapping/);
assert.throws(()=>validateConfig({...candidate,campaigns:[{...demo,creatives:{ja:{...demo.creatives.ja,url:'javascript:alert(1)'}}}]},slugs));
assert.throws(()=>validateConfig({...candidate,campaigns:[{...demo,contractEmail:'private@example.com'}]},slugs));
assert.throws(()=>validateConfig({...candidate,campaigns:[{...demo,id:42}]},slugs));
assert.throws(()=>validateConfig({...candidate,campaigns:[{...demo,creatives:{ja:{...demo.creatives.ja,url:'https://127.0.0.1/'}}}]},slugs));
await assert.rejects(requireAdvertisingApproval(candidate),/blocked/);
assert.equal(mayMeasure({origin:'https://j-connect-global.com',consent:'accepted',adConsent:'accepted',gaLoaded:true,visible:true,ad:{type:'paid'}}),true);
assert.equal(mayMeasure({origin:'https://j-connect-global.com',consent:'accepted',adConsent:'accepted',gaLoaded:true,visible:true,ownerOptOut:true,ad:{type:'paid'}}),false);
assert.equal(mayMeasure({origin:'https://preview.example.com',consent:'accepted',adConsent:'accepted',gaLoaded:true,visible:true,ad:{type:'paid'}}),false);
assert.equal(mayMeasure({origin:'https://j-connect-global.com',consent:'denied',adConsent:'accepted',gaLoaded:true,visible:true,ad:{type:'paid'}}),false);
assert.equal(mayMeasure({origin:'https://j-connect-global.com',consent:'accepted',gaLoaded:true,visible:true,ad:{type:'paid'}}),false);
const dir=await mkdtemp(path.join(os.tmpdir(),'jc-ads-'));
try{
  for(const file of protectedFiles){await mkdir(path.dirname(path.join(dir,file)),{recursive:true});await cp(file,path.join(dir,file));}
  await mkdir(path.join(dir,'assets/img/advertising'),{recursive:true});
  // Minimal header fixtures for deterministic format/dimension validation only.
  for(const [suffix,w,h] of [['desktop',728,90],['mobile',320,100]]) {
    const b=Buffer.alloc(32);Buffer.from([137,80,78,71,13,10,26,10]).copy(b);b.writeUInt32BE(w,16);b.writeUInt32BE(h,20);
    await writeFile(path.join(dir,'assets/img/advertising/test-'+suffix+'.png'),b);
  }
  const {privateKey,publicKey}=generateKeyPairSync('ed25519');
  const signed={...candidate,approval:sign(null,await approvalPayload(candidate,dir),privateKey).toString('base64')};
  const key=publicKey.export({type:'spki',format:'pem'});
  await requireAdvertisingApproval(signed,{rootDir:dir,publicKey:key});
  await assert.rejects(requireAdvertisingApproval({...signed,campaigns:[{...demo,endsAt:'2027-05-01T00:00:00Z'}]},{rootDir:dir,publicKey:key}),/signature/);
  const bytes=await readFile(path.join(dir,'assets/img/advertising/test-mobile.png')); bytes[29]=1;await writeFile(path.join(dir,'assets/img/advertising/test-mobile.png'),bytes);
  await assert.rejects(requireAdvertisingApproval(signed,{rootDir:dir,publicKey:key}),/signature/);
  const store=emptyStore();store.contracts.push({id:demo.id,advertiser:'Private example',contact:'example@example.com',kind:'banner',status:'agreed',amountCents:3000,start:'2027-01-01',end:'2027-04-01',renewal:'2027-03-01',invoiceNumber:'TEST',invoiceStatus:'issued',note:'Private note',campaign:demo});
  store.reports.push({campaign:demo.id,placement:'family-list',language:'ja',start:'2027-01-01',end:'2027-01-07',impressions:200,clicks:5});
  validateStore(store,slugs,house);
  const pub=publicExport(store,slugs,house);
  assert.equal(pub.campaigns.length,1);assert.equal(pub.approval,null);
  assert.ok(!JSON.stringify(pub).includes('Private example')&&!JSON.stringify(pub).includes('example@example.com'));
  assert.equal(reportTotals(store.reports)[0].ctr,2.5);
  await saveStore(path.join(dir,'private'),store);assert.deepEqual(await readStore(path.join(dir,'private')),store);
  store.contracts[0].status='paused';assert.equal(publicExport(store,slugs,house).campaigns.length,0);
}finally{await rm(dir,{recursive:true,force:true});}
console.log('Advertising targeting, scheduling, signed release, privacy and private ledger contracts passed.');
