// Compare only the issuer's published blank form with the version reviewed in the article.
// Never request user files, follow redirects, log form text or make an eligibility decision.
import { createHash } from 'node:crypto';
const origin = 'https://www.familienportal.nrw';
const portal = origin + '/de/elterngeld';
const reviewed = '091f1ebd303bd7a4df03f3faf24c134f93ebace6214acfd70b76893ceea83368';
const heading = '\n## NRW Elterngeld\n\n[公式様式 / Official form](' + portal + ')　';

const annexes=[
  ['/sites/default/files/2024-03/Gewinnermittlung%20nach%20Geburt%20BEEG%20NRW%20Stand%20April%202024.pdf','7cd10c59a6048aacec77e665884465f5900a0c9fc16ef7be988a13403e1caeb7','出生後の収益計算 / Profit after birth'],
  ['/sites/default/files/2024-03/Gewinnermittlung%20vor%20Geburt%20BEEG%20NRW%20Stand%20April%202024.pdf','20de12d308f5efcc3fea0d1e4b911e4164aa0fd87f3b874e6416d989c272c02c','出生前の収益計算 / Profit before birth'],
  ['/sites/default/files/2024-03/Angaben%20zu%20Steuern%20und%20Sozialabgaben%20Selbststa%CC%88ndige%20BEEG%20NRW%20Stand%20April%202024_0.pdf','808fb18d42c25054296993586b75e1ec044e02df73dd62ea2f98f9efd401bcab','自営業の税・社会保険料 / Taxes and social contributions for self-employment'],
  ['/sites/default/files/2024-03/Angaben%20zu%20Steuern%20und%20Sozialabgaben%20Ausland%20BEEG%20NRW%20Stand%20April%202024.pdf','c202b4ea56647812cd6c9400f3343eb70807939a721aa9df9e677fba5e0f82c3','国外勤務等の税・社会保険料 / Taxes and social contributions for work abroad and related cases'],
];
async function checkAnnexes(index,report,read){
  const linked=new Set(Array.from(index.matchAll(/href=["']([^"']+\.pdf)["']/ig),m=>m[1]));
  report.annexes=[];
  let notice='';
  for(const [path,hash,label] of annexes){
    let status='link-missing';
    if(linked.has(path)||linked.has(origin+path)){
      try{
        const data=await read(origin+path, 8*1024*1024);
        status=data.subarray(0,5).toString()!=='%PDF-'?'unavailable':
          createHash('sha256').update(data).digest('hex')===hash?'reviewed':'compare-required';
      }catch{status='unavailable';}
    }
    report.annexes.push({label,status});
    if(status!=='reviewed')notice+='\n- [ ] '+label+' · '+status;
  }
  return notice?heading+'別紙を再確認 / Check supporting forms'+notice+'\n':'';
}

async function download(url, limit) {
  const response = await fetch(url,{redirect:'error', signal: AbortSignal.timeout(20000)});
  if (!response.ok) throw Error();
  let length = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    length += chunk.length;
    if (length > limit) throw Error();
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function checkBlankForm(report, read = download) {
  try {
    const index = (await read(portal, 4e6)).toString('utf8');
    const paths = new Set();
    for (const match of index.matchAll(/href=["']([^"']+\.pdf)["']/ig)) {
      const url = new URL(match[1], portal);
      if (url.origin !== origin || url.username || url.password || url.search || url.hash) continue;
      const path = decodeURIComponent(url.pathname);
      if (/^\/sites\/default\/files\/\d{4}-\d\d\/(?:Antrag auf Elterngeld|Antragsformular BEEG NRW)[^/]*\.pdf$/i.test(path)) paths.add(url.pathname);
    }
    if (paths.size !== 1) throw Error();
    const pdf = await read(origin + [...paths][0], 16 * 1024 * 1024);
    if (!pdf.subarray(0,5).equals(Buffer.from('%PDF-'))) throw Error();
    const same = createHash('sha256').update(pdf).digest('hex') === reviewed;
    report.form = {status:same ? 'reviewed' : 'compare-required'};
    const extra=await checkAnnexes(index,report,read);
    return extra + (same ? '' : heading + '確認済みの版とファイルが異なります。空欄の公式様式を再照合してください。 / File differs. Compare the public blank forms before updating either guide.\n');
  } catch {
    report.form = {status:'unavailable'};
    return heading + '現行版の照合ができません。 / Could not verify the current edition.\n';
  }
}
