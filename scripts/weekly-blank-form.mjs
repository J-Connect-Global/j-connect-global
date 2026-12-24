// Compare only the issuer's published blank form with the version reviewed in the article.
// Never request user files, follow redirects, log form text or make an eligibility decision.
import { createHash } from 'node:crypto';
const origin = 'https://www.familienportal.nrw';
const portal = origin + '/de/elterngeld';
const reviewed = '091f1ebd303bd7a4df03f3faf24c134f93ebace6214acfd70b76893ceea83368';
const heading = '\n## NRW Elterngeld\n\n[公式様式 / Official form](' + portal + ')　';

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
    return same ? '' : heading + '確認済みの版とファイルが異なります。空欄の公式様式を再照合してください。 / File differs. Compare the public blank forms before updating either guide.\n';
  } catch {
    report.form = {status:'unavailable'};
    return heading + '現行版の照合ができません。 / Could not verify the current edition.\n';
  }
}
