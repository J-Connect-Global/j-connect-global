import assert from 'node:assert/strict';
import {mkdtemp,writeFile,mkdir,rm,cp} from 'node:fs/promises';
import {crc32,deflateSync} from 'node:zlib';
import os from 'node:os';
import path from 'node:path';
import {generateKeyPairSync,sign} from 'node:crypto';
import {validateConfig,resolveAd,routeSlot,mayMeasure} from '../assets/js/advertising-policy.mjs';
import {readAdvertising,approvalPayload,requireAdvertisingApproval,protectedFiles} from './advertising-release.mjs';
import {mergeReports} from '../tools/advertising/metrics.mjs';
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
  function pngChunk(type,data) {
    const chunk=Buffer.alloc(12+data.length);
    chunk.writeUInt32BE(data.length);chunk.write(type,4);data.copy(chunk,8);
    chunk.writeUInt32BE(crc32(chunk.subarray(4,-4)),8+data.length);
    return chunk;
  }
  function png(w,h,extra=[]) {
    const header=Buffer.alloc(13);
    header.writeUInt32BE(w);header.writeUInt32BE(h,4);header[8]=8; // grayscale
    return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),pngChunk('IHDR',header),...extra,
      pngChunk('IDAT',deflateSync(Buffer.alloc((w+1)*h))),pngChunk('IEND',Buffer.alloc(0))]);
  }
  const mobileFile=path.join(dir,'assets/img/advertising/test-mobile.png');
  await writeFile(path.join(dir,'assets/img/advertising/test-desktop.png'),png(728,90));
  async function checkMobile(file,data,rejection) {
    const sample=structuredClone(candidate);
    sample.campaigns[0].creatives.ja.mobile='/assets/img/advertising/'+file;
    await writeFile(path.join(dir,'assets/img/advertising',file),data);
    if(rejection)await assert.rejects(approvalPayload(sample,dir),rejection);
    else await approvalPayload(sample,dir);
  }
  const control=Buffer.alloc(8);control.writeUInt32BE(2);
  await checkMobile('test-mobile.png',png(320,100,[pngChunk('acTL',control)]),/Animated PNG/);
  await checkMobile('test-mobile.png',png(320,100).subarray(0,-1),/Invalid PNG/);
  await checkMobile('test-mobile.webp',png(320,100),/Unsupported/);
  // Structural WebP fixtures exercise the container parser, not a pixel decoder.
  function riffChunk(type,data) {
    const chunk=Buffer.alloc(8+data.length+data.length%2);
    chunk.write(type);chunk.writeUInt32LE(data.length,4);data.copy(chunk,8);
    return chunk;
  }
  function webp(flags,extra=[]) {
    const header=Buffer.alloc(12),canvas=Buffer.alloc(10);
    header.write('RIFF');header.write('WEBP',8);
    canvas[0]=flags;canvas.writeUIntLE(319,4,3);canvas.writeUIntLE(99,7,3);
    const image=Buffer.concat([header,riffChunk('VP8X',canvas),...extra,riffChunk('VP8L',Buffer.from([47,63,193,24,0]))]);
    image.writeUInt32LE(image.length-8,4);
    return image;
  }
  // JPEG SOF0 header with the same mobile dimensions.
  const jpeg=Buffer.alloc(32);Buffer.from([255,216,255,192,0,11,8,0,100,1,64]).copy(jpeg);
  await checkMobile('test-mobile.jpg',jpeg,null);
  await checkMobile('test-mobile.webp',webp(0),null);
  await checkMobile('test-mobile.webp',webp(2),/Animated WebP/);
  for(const type of ['ANIM','ANMF']) {
    await checkMobile('test-mobile.webp',webp(0,[riffChunk('JUNK',Buffer.alloc(1)),riffChunk(type,Buffer.alloc(6))]),/Animated WebP/);
  }
  await checkMobile('test-mobile.webp',webp(0,[riffChunk('JUNK',Buffer.from('ANIM ANMF'))]),null);
  await checkMobile('test-mobile.webp',webp(0).subarray(0,-1),/Invalid WebP/);
  await writeFile(mobileFile,png(320,100,[pngChunk('tEXt',Buffer.from('Comment\0acTL'))]));
  const {privateKey,publicKey}=generateKeyPairSync('ed25519');
  const signed={...candidate,approval:sign(null,await approvalPayload(candidate,dir),privateKey).toString('base64')};
  const key=publicKey.export({type:'spki',format:'pem'});
  await requireAdvertisingApproval(signed,{rootDir:dir,publicKey:key});
  await assert.rejects(requireAdvertisingApproval({...signed,campaigns:[{...demo,endsAt:'2027-05-01T00:00:00Z'}]},{rootDir:dir,publicKey:key}),/signature/);
  await writeFile(mobileFile,png(320,100));
  await assert.rejects(requireAdvertisingApproval(signed,{rootDir:dir,publicKey:key}),/signature/);
  const store=emptyStore();store.contracts.push({id:demo.id,advertiser:'Private example',contact:'example@example.com',kind:'banner',status:'agreed',amountCents:3000,start:'2027-01-01',end:'2027-04-01',renewal:'2027-03-01',invoiceNumber:'TEST',invoiceStatus:'issued',note:'Private note',campaign:demo});
  store.reports.push({campaign:demo.id,placement:'family-list',language:'ja',start:'2027-01-01',end:'2027-01-07',impressions:200,clicks:5});
  validateStore(store,slugs,house);
  // Berlin contract dates are inclusive. The following midnight is exclusive,
  // even when a day lasts 23 or 25 hours. Use actual UTC instants, not +24h.
  for(const [date,start,end] of [
    ['2027-01-15','2027-01-14T23:00:00Z','2027-01-15T23:00:00Z'],
    ['2027-07-15','2027-07-14T22:00:00Z','2027-07-15T22:00:00Z'],
    ['2027-03-28','2027-03-27T23:00:00Z','2027-03-28T22:00:00Z'],
    ['2027-10-31','2027-10-30T22:00:00Z','2027-10-31T23:00:00Z']
  ]) {
    const sample=structuredClone(store),item=sample.contracts[0];
    item.start=date;item.end=date;item.campaign.startsAt=start;item.campaign.endsAt=end;
    validateStore(sample,slugs,house);
    assert.equal(publicExport(sample,slugs,house).campaigns.length,1);
    item.campaign.endsAt=new Date(Date.parse(end)-1).toISOString();
    validateStore(sample,slugs,house);
    item.campaign.endsAt=new Date(Date.parse(end)+1).toISOString();
    assert.throws(()=>validateStore(sample,slugs,house),/Campaign dates/);
    assert.throws(()=>publicExport(sample,slugs,house),/Campaign dates/);
    const previous=structuredClone(sample);
    validateStore(sample,slugs,house,previous);
    item.campaign.endsAt=new Date(Date.parse(end)+3600000).toISOString();
    assert.throws(()=>validateStore(sample,slugs,house,previous),/Campaign dates/);
    item.campaign.endsAt=end;
    validateStore(sample,slugs,house,previous);
  }
  const pub=publicExport(store,slugs,house);
  assert.equal(pub.campaigns.length,1);assert.equal(pub.approval,null);
  assert.ok(!JSON.stringify(pub).includes('Private example')&&!JSON.stringify(pub).includes('example@example.com'));
  assert.equal(reportTotals(store.reports)[0].ctr,2.5);
  const csv='\uFEFFcampaign,placement,language,start,end,impressions,clicks\r\n';
  const base='test-campaign,family-list,ja,2027-01-01,2027-01-07,';
  const valid=base+'0,0';
  const prior=structuredClone(store.reports);
  for(const value of [',1','1,','1,  ','-1,0','1.5,0','1e2,0','0x10,0','9007199254740992,0']) {
    assert.throws(()=>mergeReports(store.reports,csv+valid+'\n'+base+value),/整数/);
  }
  assert.throws(()=>mergeReports(prior,csv),/データ/);
  assert.throws(()=>mergeReports(prior,csv+valid+'\n'+base+'30,4'),/一致/);
  assert.deepEqual(store.reports,prior);
  const zero=mergeReports(prior,csv+valid+'\r\n'+valid);
  assert.equal(zero.length,1);assert.equal(reportTotals(zero)[0].ctr,null);
  assert.deepEqual(mergeReports(zero,csv+base+'200,5'),prior);
  const overlap={...prior[0],start:'2027-01-07',end:'2027-01-10'};
  assert.throws(()=>validateStore({...store,reports:[{...prior[0],campaign:' '}]},slugs,house),/キャンペーンID/);
  assert.throws(()=>reportTotals([...prior,{...overlap,start:'2027-01-08',clicks:Number.MAX_SAFE_INTEGER}]),/範囲/);
  const oldRows=[overlap,...prior];
  assert.throws(()=>mergeReports(prior,csv+Object.values(overlap).join(',')),/重複/);
  assert.throws(()=>validateStore({...store,reports:oldRows},slugs,house),/重複/);
  validateStore({...store,reports:oldRows},slugs,house,{...store,reports:oldRows});
  assert.throws(()=>reportTotals(oldRows),/重複/);
  const separate=mergeReports(prior,csv+[
    valid.replace(',ja,',',en,'),valid.replace('family-list','family-article'),
    valid.replace('test-campaign','other'),valid.replace('01-01,2027-01-07','01-08,2027-01-10')
  ].join('\n'));
  assert.equal(separate.length,5);validateStore({...store,reports:separate},slugs,house);
  await saveStore(path.join(dir,'private'),store);assert.deepEqual(await readStore(path.join(dir,'private')),store);
  store.contracts[0].status='paused';assert.equal(publicExport(store,slugs,house).campaigns.length,0);
}finally{await rm(dir,{recursive:true,force:true});}
console.log('Advertising targeting, scheduling, signed release, privacy and private ledger contracts passed.');
