// Verify anonymous Access challenges without following redirects or passing API credentials to Pages.
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

const {PROJECT:project, PR:pr, CLOUDFLARE_API_TOKEN:token, CLOUDFLARE_ACCOUNT_ID:account, GITHUB_SHA:sha}=process.env;
const phase=process.argv[2];
assert(['before','after'].includes(phase) && /^jconnect-preview-[a-z0-9-]+$/.test(project));
assert(token && /^[a-f0-9]{32}$/i.test(account) && /^\d+$/.test(pr) && /^[a-f0-9]{40}$/.test(sha));
const branch='preview-'+pr;
const domain=project+'.pages.dev';
const routes=[
  '/assets/data/advertising.json',
  '/assets/js/advertising.mjs',
  '/assets/js/advertising-policy.mjs',
  '/assets/css/advertising.css'
];
for (const lang of ['ja','en']) {
  for (const path of ['living/?category=家族・子育て','living/nrw-family-day-trips/','advertising/']) {
    routes.push('/germany/'+lang+'/'+path);
  }
}
async function pages(path) {
  const response=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/pages/projects/'+project+path,{
    headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(15000)
  });
  assert(response.ok,'Could not verify Pages project (HTTP '+response.status+')');
  const data=await response.json();
  assert(data.success,'Pages verification failed');
  return data.result;
}
async function challenge(origin,path) {
  const response=await fetch(origin+path,{redirect:'manual',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)});
  await response.body?.cancel();
  const login=new URL(response.headers.get('location')||'/',origin);
  assert([302,303,307].includes(response.status) && login.protocol==='https:' &&
    login.hostname.endsWith('.cloudflareaccess.com') && login.pathname.startsWith('/cdn-cgi/access/login/'),
    'Expected Access login on '+path+' (HTTP '+response.status+')');
}
async function verify() {
  const info=await pages('');
  assert(info.name===project && info.production_branch && info.production_branch!==branch,
    'Refusing to target the production branch');
  let deployment;
  for(let attempt=0;attempt<(phase==='after'?8:1);attempt++) {
    if(attempt) await delay(4000);
    const list=await pages('/deployments?env=preview');
    deployment=list.find(d=>{
      const meta=d.deployment_trigger?.metadata;
      return d.environment==='preview' && d.latest_stage?.status==='success' &&
        /^preview-\d+$/.test(meta?.branch) &&
        (phase==='before' || (meta.branch===branch && meta.commit_hash===sha));
    });
    if(deployment)break;
  }
  assert(deployment,'No successful matching preview available for verification');
  const origin=new URL(deployment.url).origin;
  const label=new URL(origin).hostname.split('.')[0];
  assert(/^[a-f0-9]+$/.test(label) && origin==='https://'+label+'.'+domain,'Unexpected Pages deployment URL');
  const alias='https://'+deployment.deployment_trigger.metadata.branch+'.'+domain;
  for(const host of [origin,alias]) {
    await Promise.all(routes.map(path=>challenge(host,path)));
  }
  console.log(phase+': Cloudflare Access login required on both preview hosts, '+routes.length+' routes each');
}
// Never log API response bodies, redirect URLs or login tokens.
await verify();
