import {createHash,createPublicKey,verify,sign,generateKeyPairSync} from 'node:crypto';
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {familySlugs,validateConfig,AD_SIZES} from '../assets/js/advertising-policy.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const protectedFiles = [
  'assets/js/advertising-policy.mjs','assets/js/advertising.mjs','assets/css/advertising.css','assets/js/cookie-consent.js',
  'scripts/advertising-release.mjs','scripts/build-pages-artifact.mjs'
];
const sha = value=>createHash('sha256').update(value).digest('hex');
const canonical = value=>Array.isArray(value)?'['+value.map(canonical).join(',')+']':value&&typeof value==='object'?
  '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}':JSON.stringify(value);
export const configPath = 'content/advertising/campaigns.json';
const readJSON=async file=>JSON.parse(await readFile(file,'utf8'));
export async function readAdvertising(rootDir=root) {
  const config=await readJSON(path.join(rootDir,configPath));
  const slugs=familySlugs(await readJSON(path.join(rootDir,'content/registry/living.json')));
  validateConfig(config,slugs);
  return {config,slugs};
}
// Walk container boundaries so text in metadata or compressed pixels is never
// mistaken for an animation marker. This does not replace visual review.
function staticPng(buffer) {
  let pixels=false;
  for(let i=8;i+12<=buffer.length;) {
    const n=buffer.readUInt32BE(i), type=buffer.toString('latin1',i+4,i+8);
    const end=i+12+n; // length, type, payload and CRC
    if(end>buffer.length || (i===8 && (type!=='IHDR'||n!==13)))break;
    if(['acTL','fcTL','fdAT'].includes(type))throw Error('Animated PNG creative is not allowed');
    if(type==='IDAT' && n) pixels=true;
    if(type==='IEND') {
      if(n===0 && end===buffer.length && pixels)return;
      break;
    }
    i=end;
  }
  throw Error('Invalid PNG creative container');
}
function staticWebp(buffer) {
  if(buffer.readUInt32LE(4)!==buffer.length-8)throw Error('Invalid WebP creative length');
  let i=12, pixels=false;
  while(i+8<=buffer.length) {
    const type=buffer.toString('latin1',i,i+4), n=buffer.readUInt32LE(i+4);
    const end=i+8+n+(n%2); // RIFF chunks are word-aligned
    if(end>buffer.length || (type==='VP8X' && (i!==12 || n!==10)))throw Error('Invalid WebP creative chunk');
    if(type==='ANIM' || type==='ANMF' || (type==='VP8X' && (buffer[i+8]&0x02)))throw Error('Animated WebP creative is not allowed');
    if(type==='VP8 ' || type==='VP8L') {
      if(pixels || n<(type==='VP8 '?10:5))throw Error('Invalid WebP image data');
      pixels=true;
    }
    i=end;
  }
  if(i!==buffer.length || !pixels)throw Error('Invalid WebP creative container');
}
function dimensions(buffer,name) {
  if(buffer.length<26) throw Error('Image file too short');
  if(name.endsWith('.png') && buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) {
    staticPng(buffer);
    return [buffer.readUInt32BE(16),buffer.readUInt32BE(20)];
  }
  if(name.endsWith('.webp') && buffer.toString('latin1',0,4)==='RIFF' && buffer.toString('latin1',8,12)==='WEBP') {
    staticWebp(buffer);
    const kind=buffer.toString('latin1',12,16);
    if(kind==='VP8X') return [1+buffer.readUIntLE(24,3),1+buffer.readUIntLE(27,3)];
    if(kind==='VP8L') {const x=buffer.readUInt32LE(21);return [1+(x&0x3fff),1+((x>>>14)&0x3fff)];}
    if(kind==='VP8 ' && buffer[23]===0x9d && buffer[24]===1 && buffer[25]===0x2a) return [buffer.readUInt16LE(26)&0x3fff,buffer.readUInt16LE(28)&0x3fff];
  }
  if(/\.jpe?g$/.test(name) && buffer[0]===0xff && buffer[1]===0xd8) {
    for(let i=2;i+8<buffer.length;) {
      if(buffer[i++]!==0xff)break;
      while(buffer[i]===0xff)i++;
      const marker=buffer[i++];if(marker===0xda||marker===0xd9)break;
      const len=buffer.readUInt16BE(i);
      if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) return [buffer.readUInt16BE(i+5),buffer.readUInt16BE(i+3)];
      if(len<2)break;i+=len;
    }
  }
  throw Error('Unsupported or invalid raster creative');
}
export async function approvalPayload(config,rootDir=root) {
  const assets={};
  for(const campaign of config.campaigns) {
    if(!campaign.enabled) continue;
    for(const creative of Object.values(campaign.creatives)) {
      for(const size of ['desktop','mobile']) {
        const name=creative[size].slice(1);
        const file=path.join(rootDir,name), info=await stat(file);
        if(!info.isFile()||info.size>200*1024)throw Error('Creative size exceeds 200 KiB: '+name);
        const bytes=await readFile(file);
        const [width,height]=dimensions(bytes,name), [w,h]=AD_SIZES[size];
        if(!((width===w&&height===h)||(width===w*2&&height===h*2)))throw Error('Wrong creative dimensions: '+name+' for '+size);
        assets[name]=sha(bytes);
      }
    }
  }
  const code={};
  for(const file of protectedFiles) code[file]=sha(await readFile(path.join(rootDir,file)));
  return Buffer.from(canonical({schemaVersion:1,config:{...config,approval:null},assets,code}));
}
export async function requireAdvertisingApproval(config,{rootDir=root,publicKey=process.env.AD_APPROVAL_PUBLIC_KEY}={}) {
  if(!config.campaigns.some(c=>c.enabled)) return;
  if(!config.approval||!publicKey)throw Error('Paid ad release blocked: owner-signed configuration and AD_APPROVAL_PUBLIC_KEY are required.');
  const key=createPublicKey(publicKey.replace(/\\n/g,'\n'));
  if(key.asymmetricKeyType!=='ed25519' || !verify(null,await approvalPayload(config,rootDir),key,Buffer.from(config.approval,'base64')))throw Error('Paid ad release blocked: approval signature does not match exact configuration, creative bytes and protected code.');
}
const page=(dir,lang,slug='')=>path.join(dir,'germany',lang,'living',slug,'index.html');
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const assetsMarkup=slug=>slug ? '  <script type="module">import("/assets/js/advertising.mjs");</script>\n' : '  <script type="module">const load=()=>{if(new URLSearchParams(location.search).get("category")==="家族・子育て")import("/assets/js/advertising.mjs").catch(()=>{});};load();for(const name of ["popstate","pageshow","jconnect:header-filter"])window.addEventListener(name,load);</script>\n';
function requiredMatch(html,regex,label) {const match=html.match(regex);if(!match)throw Error('Missing layout anchor: '+label);return match[0];}
function block(html,name) {return requiredMatch(html,new RegExp('<!-- LAYOUT:ja-'+name+':start -->[\\s\\S]*?<!-- LAYOUT:ja-'+name+':end -->'),'site '+name);}
function advertisingGuide(lang,layout) {
  const en=lang==='en', other=en?'ja':'en', text=(ja,enText)=>en?enText:ja;
  const title=text('広告掲載・PR記事のご案内','Advertising and sponsored articles');
  const lead=text('ドイツの暮らしに関心のある読者へ。子育てカテゴリーを中心に、関連性のあるサービスの掲載をご相談いただけます。','Reach readers interested in life in Germany. Ask us about relevant placements in our family and parenting section.');
  const scope=[
    [text('子育て一覧のみ','Parenting category only'),'15 €','30 €',text('カテゴリーの一覧ページに1枠。','One placement on the category listing.')],
    [text('一覧＋関連記事','Category + selected articles'),'25 €','60 €',text('関連する個別記事3〜5ページ。','Three to five relevant articles.')],
    [text('カテゴリー全体','Entire parenting section'),'40 €','100 €',text('一覧＋現在の対象記事すべて。追加記事は契約時に確認します。','Category listing and all currently eligible articles. Future articles are agreed separately.')]
  ];
  const cards=scope.map(([name,three,year,description])=>'<section class="ad-plan"><h3>'+esc(name)+'</h3><span class="ad-price">'+year+' / '+text('年','year')+'</span><p>'+three+' / '+text('3か月','3 months')+'</p><p>'+esc(description)+'</p></section>').join('');
  const header=block(layout,'header').replaceAll('/germany/'+other+'/contact/','/germany/'+other+'/advertising/');
  return '<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,follow"><script src="/assets/js/site-identity.js"></script><title>'+esc(title)+' | J-Connect Germany</title><link rel="canonical" href="https://j-connect-global.com/germany/'+lang+'/advertising/"><link rel="alternate" hreflang="'+other+'" href="https://j-connect-global.com/germany/'+other+'/advertising/"><link rel="stylesheet" href="/assets/css/site.css"><link rel="stylesheet" href="/assets/css/ja-header-footer.css"><link rel="stylesheet" href="/assets/css/jconnect-ui.css"><link rel="stylesheet" href="/assets/css/advertising.css"></head><body>'+
    header+'<main id="main-content" tabindex="-1" class="jc-ad-guide"><h1>'+esc(title)+'</h1><p>'+esc(lead)+'</p><h2>'+text('バナー広告（試験料金）','Banner advertising (introductory rates)')+'</h2><div class="ad-guide-pricing">'+cards+'</div><p>'+text('ご希望の掲載範囲、位置、素材に応じてお見積もりします。料金は暫定で、確定条件は個別の書面でご案内します。','Quotes depend on the scope, placement and creative. These are introductory rates; final conditions are agreed in writing.')+'</p><h2>'+text('素材の仕様','Creative specifications')+'</h2><ul><li>'+text('PC・横向きタブレット：728 × 90 px（高解像度 1456 × 180 px）','Desktop and landscape tablet: 728 × 90 px (high-density 1456 × 180 px)')+'</li><li>'+text('スマートフォン・狭いタブレット：320 × 100 px（640 × 200 px）','Mobile and narrow tablet: 320 × 100 px (640 × 200 px)')+'</li><li>WebP / PNG / JPEG · '+text('各200 KiB以下、静止画、代替テキストとHTTPSのリンク先','max. 200 KiB each, static image, alternative text and HTTPS destination')+'</li></ul><h2>'+text('PR記事','Sponsored articles')+'</h2><p>'+text('日本語の独立したPR記事：50〜100 EUR（初回制作・掲載）。公開後の更新は10〜30 EUR／回を目安に個別見積もり。原則1年間掲載し、情報が有効で運営方針に合う場合は追加掲載料なしで継続します。永久掲載は保証しません。','Japanese-language sponsored article: EUR 50–100 for initial creation and publication. Updates are quoted separately (typically EUR 10–30 each). Planned initial publication is one year; continued availability is at no extra publication fee while information remains relevant and editorial policy permits. Permanent publication is not guaranteed.')+'</p><h2>'+text('掲載基準と計測','Editorial standards and measurement')+'</h2><ul><li>'+text('広告・PR表記を明示し、編集記事と区別します。子ども向け教材は日本語の正確性・対象年齢も確認します。','Paid content is clearly labelled. Children’s materials are checked for language quality and age appropriateness.')+'</li><li>'+text('広告画像はJ-Connect内から配信し、追跡ピクセルやパーソナライズ広告は使用しません。','Creative is hosted by J-Connect; no advertiser tracking pixels or personalised advertisements.')+'</li><li>'+text('同意を得た閲覧者の広告表示・クリックの集計のみ。PVや成果、特定位置・デザインの維持を保証するものではありません。','Aggregate impressions and clicks from consenting readers only. No guaranteed traffic, outcomes or unchanged layout.')+'</li></ul><p><a class="ad-inquiry" href="/germany/'+lang+'/contact/">'+text('広告掲載について問い合わせる','Contact us about advertising')+'</a></p><p><a href="/germany/'+lang+'/privacy/">'+text('プライバシーポリシー','Privacy notice')+'</a></p></main>'+block(layout,'footer')+'<script src="/assets/js/common.js"></script><script src="/assets/js/main.js"></script></body></html>\n';
}
export async function publishAdvertising(siteDir,englishEnabled,{preview=false,rootDir=root,publicKey}={}) {
  const {config,slugs}=await readAdvertising(rootDir);
  if(!preview)await requireAdvertisingApproval(config,{rootDir,publicKey});
  else await approvalPayload(config,rootDir);
  const manifest={schemaVersion:1,familySlugs:slugs,config:{...config,approval:null}};
  await writeFile(path.join(siteDir,'assets/data/advertising.json'),JSON.stringify(manifest)+'\n');
  for(const lang of englishEnabled?['ja','en']:['ja']) {
    const guideDir=path.join(siteDir,'germany',lang,'advertising');
    await mkdir(guideDir,{recursive:true});
    const layout=await readFile(path.join(siteDir,'germany',lang,'contact','index.html'),'utf8');
    await writeFile(path.join(guideDir,'index.html'),advertisingGuide(lang,layout));
    for(const slug of ['',...slugs]) {
      const file=page(siteDir,lang,slug),html=await readFile(file,'utf8');
      if(!html.includes('</head>') || (slug?!html.includes('article-opening-context'):!html.includes('data-living-hub')))throw Error('Ad route missing required insertion anchor: '+file);
      await writeFile(file,html.replace('</head>',assetsMarkup(slug)+'</head>'));
    }
    const contact=path.join(siteDir,'germany',lang,'contact','index.html');
    const contactHtml=await readFile(contact,'utf8');
    await writeFile(contact,contactHtml.replace('</main>','<p class="jc-ad-guide"><a href="/germany/'+lang+'/advertising/">'+(lang==='ja'?'広告掲載・PR記事のご案内':'Advertising and sponsored articles')+'</a></p>\n</main>'));
    const privacy=path.join(siteDir,'germany',lang,'privacy','index.html');
    const privacyHtml=await readFile(privacy,'utf8');
    const note=lang==='ja'?'広告枠は記事のカテゴリーに応じて配信し、個人に合わせた配信は行いません。広告測定を説明したCookie同意後のみ、広告の表示・クリック、公開キャンペーン識別子、掲載位置、言語、クエリ文字列を除く公開ページのパスをGA4で集計します。広告主に個別閲覧履歴は提供しません。':'Ads are contextual, not personalised. Only after consent to the notice covering ad measurement, GA4 measures ad impressions and clicks with a public campaign identifier, placement, language and public page path without query strings. Advertisers do not receive individual browsing histories.';
    await writeFile(privacy,privacyHtml.replace('</main>','<section id="advertising-analytics" class="jc-ad-guide"><h2>'+(lang==='ja'?'広告の表示と効果測定':'Advertising and measurement')+'</h2><p>'+note+'</p></section>\n</main>'));
  }
  return manifest;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const [command,file]=process.argv.slice(2);
  if(command==='check') {
    const {config}=await readAdvertising();await requireAdvertisingApproval(config);console.log('Advertising policy validated.');
  } else if(command==='keypair') {
    if(!file||path.resolve(file).startsWith(root+path.sep))throw Error('Choose a private key path OUTSIDE the repository.');
    const {privateKey,publicKey}=generateKeyPairSync('ed25519');
    await writeFile(file,privateKey.export({type:'pkcs8',format:'pem'}),{mode:0o600,flag:'wx'});
    console.log(publicKey.export({type:'spki',format:'pem'}));
  } else if(command==='sign') {
    if(!file||path.resolve(file).startsWith(root+path.sep))throw Error('Private key must be outside the repository.');
    const {config}=await readAdvertising();
    config.approval=sign(null,await approvalPayload(config),await readFile(file)).toString('base64');
    await writeFile(path.join(root,configPath),JSON.stringify(config,null,2)+'\n');
    console.log('Signed exact advertisement config and protected source hashes. Commit and open a PR.');
  } else throw Error('Use check, keypair <private path>, or sign <private path>.');
}
