import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const PUBLIC_DATA_FILES = Object.freeze([
  'assets/data/community/posts.json',
  'assets/data/community/categories.json',
  'assets/data/jobs/jobs.json',
  'assets/data/jobs/categories.json',
  'assets/data/eat/items.json',
  'assets/data/shopping/items.json',
  'assets/data/medical/items.json',
  'germany/ja/index.html',
  'germany/ja/community/index.html',
  'germany/ja/jobs/index.html'
]);

const prefix = 'automation/public-data-sync-';
const mainRef = 'refs/heads/main';
const shaPattern = /^[0-9a-f]{40}$/;
const branchPattern = /^automation\/public-data-sync-[0-9]+-[0-9]+$/;
const lines = value => String(value).trim().split(/\r?\n/).filter(Boolean);
const fail = message => { throw new Error(message); };

export function proposePublicData({ env = process.env, run = (command, args) =>
  execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 8 * 1024 * 1024 }),
  log = console.log } = {}) {
  const repo = env.GITHUB_REPOSITORY;
  const runId = env.GITHUB_RUN_ID;
  const attempt = env.GITHUB_RUN_ATTEMPT;
  if (env.GITHUB_REF !== mainRef || !/^[\w.-]+\/[\w.-]+$/.test(repo || '') ||
      !/^\d+$/.test(runId || '') || !/^\d+$/.test(attempt || '')) fail('Expected trusted main-branch Actions context.');
  const git = (...args) => String(run('git', args)).trim();
  const api = (...args) => run('gh', ['api', ...args]);
  const listPrs = query => {
    const pages = JSON.parse(api('--paginate', '--slurp', 'repos/' + repo + '/pulls?' + query + '&per_page=100'));
    if (!Array.isArray(pages) || pages.some(page => !Array.isArray(page))) fail('Unexpected pull request list response.');
    return pages.flat();
  };
  const owned = pr => pr.head?.repo?.full_name === repo && branchPattern.test(pr.head?.ref || '');
  const pending = () => listPrs('state=open&base=main').filter(owned);
  const defer = reason => { log(reason); return { status: 'deferred', reason }; };

  if (pending().length) return defer('An existing data proposal is awaiting review or CI; preserving its head.');
  if (git('status', '--porcelain', '--untracked-files=all')) fail('Checkout must be clean before synchronization.');
  git('fetch', '--no-tags', '--depth=1', 'origin', mainRef);
  git('checkout', '--detach', 'FETCH_HEAD');
  const base = git('rev-parse', 'HEAD');
  if (!shaPattern.test(base)) fail('Invalid base SHA.');
  log(String(run(process.execPath, ['scripts/sync-public-data.mjs'])));
  log(String(run(process.execPath, ['scripts/render-public-list-snapshots.mjs'])));

  // The sync and renderer validate public fields and lifecycle before writing.
  // Never publish arbitrary paths, untracked data, deletions, or renames.
  if (git('ls-files', '--others', '--exclude-standard')) fail('Unexpected untracked files after data generation.');
  const changed = lines(git('diff', '--name-status', '--no-renames', 'HEAD')).map(row => {
    const [status, file, ...extra] = row.split('\t');
    if (status !== 'M' || extra.length || !PUBLIC_DATA_FILES.includes(file)) fail('Unexpected generated change: ' + row);
    return file;
  });
  if (!changed.length) { log('No public content changes.'); return { status: 'unchanged' }; }

  // A prior failed PR creation can leave a candidate branch. Retain it and
  // stop instead of flooding the repository or deleting another writer's work.
  for (const row of lines(git('ls-remote', '--heads', 'origin', 'refs/heads/' + prefix + '*'))) {
    const [sha, ref, ...extra] = row.split('\t');
    const branch = ref?.replace(/^refs\/heads\//, '');
    if (extra.length || !shaPattern.test(sha) || !branchPattern.test(branch || '')) fail('Unexpected proposal ref.');
    const previous = listPrs('state=all&base=main&head=' + encodeURIComponent(repo.split('/')[0] + ':' + branch));
    if (!previous.some(pr => owned(pr) && pr.head.ref === branch && pr.head.sha === sha)) {
      fail('Unresolved proposal branch ' + branch + '; inspect it and create/recover its PR before retrying.');
    }
  }

  if (pending().length) return defer('Another data proposal appeared; preserving its head.');
  const remote = git('ls-remote', '--exit-code', 'origin', mainRef);
  if (remote !== base + '\t' + mainRef) return defer('Main advanced during generation; regenerate on the next run.');
  git('add', '--', ...changed);
  const staged = lines(git('diff', '--cached', '--name-only', 'HEAD')).sort();
  if (JSON.stringify(staged) !== JSON.stringify([...changed].sort()) || git('diff', '--name-only') ||
      git('ls-files', '--others', '--exclude-standard')) fail('Staged content differs from the validated allowlist.');
  git('config', 'user.name', 'github-actions[bot]');
  git('config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com');
  git('commit', '-m', 'chore(data): propose synchronized public data');
  const branch = prefix + runId + '-' + attempt;
  git('push', 'origin', 'HEAD:refs/heads/' + branch);
  // GITHUB_TOKEN may require repository permission to create PRs and explicit
  // approval to run their CI. Do not approve, merge, or weaken branch protection.
  const body = [
    'Generated sanitized public JSON and deterministic JA list snapshots from main ' + base + '.',
    'Only the ten allowlisted public output files may change. Existing publication/lifecycle/privacy checks remain in force.',
    'Review the diff, approve workflow execution if required, and merge only after required CI succeeds.',
    'Standard main Pages deployment performs publication and exact manifest verification.',
    'If stale or rejected, close this proposal and let the next sync regenerate from current main.'
  ].join('\n\n');
  const result = JSON.parse(api('--method', 'POST', 'repos/' + repo + '/pulls',
    '-f', 'title=chore(data): synchronize public listings', '-f', 'head=' + branch,
    '-f', 'base=main', '-f', 'body=' + body));
  if (!Number.isInteger(result.number) || !result.html_url) fail('Pull request creation response was incomplete.');
  log('Created reviewed-publication candidate: ' + result.html_url);
  return { status: 'proposed', branch, number: result.number };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { proposePublicData(); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
