(async function () {
  const panel = document.getElementById('jobDetail');
  const ui = window.JCONNECT_UI;
  const status = document.createElement('div');
  status.setAttribute('role', 'status');
  panel.replaceChildren(status);
  const browse = {label: 'Browse vacancies', href: '/germany/en/jobs/', primary: true};
  const contact = {label: 'Contact us', href: '/germany/en/contact/'};
  const id = (new URLSearchParams(location.search).get('id') || '').trim().toLowerCase();

  function showState(kind, title, body, actions = [browse, contact]) {
    document.title = title + ' | Jobs | ' + window.JCONNECT_SITE_IDENTITY.serviceName;
    status.innerHTML = ui.dataStateHtml(kind, {title, body, headingLevel: 1, actions});
  }

  if (!id) {
    showState('invalid', 'No vacancy selected', 'Choose a vacancy from the jobs list to read the full listing.');
    return;
  }
  panel.setAttribute('aria-busy', 'true');
  showState('loading', 'Looking up this vacancy…', 'Checking whether this vacancy is still listed.', []);
  try {
    const data = window.JCONNECT_DATA_SOURCES;
    const jobs = window.JCONNECT_JOBS_SHARED;
    const payload = await data.fetchJsonWithTimeout(data.staticData.jobs, 5000);
    const job = data.normalizePayload(payload).map(jobs.normalizeJob)
      .find(row => [row.id, row.slug].some(value => String(value || '').trim().toLowerCase() === id));
    if (!job) {
      showState('invalid', 'Vacancy not found', 'We couldn’t find a listing with this vacancy ID.');
      return;
    }
    if (!jobs.isActiveJob(job)) {
      showState('inactive', 'This vacancy is no longer available', 'It may have closed, expired, been withdrawn or been removed.');
      return;
    }
    const route = jobs.getJobDetailPath(job);
    if (route === job.detail_url && !route.startsWith('/germany/ja/jobs/detail/')) {
      location.replace(route.replace('/germany/ja/jobs/', '/germany/en/jobs/') + location.hash);
      return;
    }
    showState('not-available', 'Vacancy details unavailable', 'We couldn’t open the details for this vacancy.');
  } catch {
    showState('error', 'Could not load vacancy details', 'Try again, or contact us if the problem persists.', [
      {label: 'Try again', action: 'retry', primary: true},
      {...browse, primary: false},
      contact
    ]);
    panel.querySelector('[data-state-action="retry"]').addEventListener('click', () => location.reload());
  } finally {
    panel.setAttribute('aria-busy', 'false');
  }
})();
