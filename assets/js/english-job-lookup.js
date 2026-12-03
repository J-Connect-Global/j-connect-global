(async function () {
  const panel = document.getElementById('jobDetail');
  const id = (new URLSearchParams(location.search).get('id') || '').trim().toLowerCase();
  if (!id) return;
  const heading = panel.querySelector('h1');
  const message = panel.querySelector('.jc-status > span');
  heading.textContent = 'Looking up this vacancy…';
  panel.setAttribute('aria-busy', 'true');
  try {
    const data = window.JCONNECT_DATA_SOURCES;
    const jobs = window.JCONNECT_JOBS_SHARED;
    const payload = await data.fetchJsonWithTimeout(data.staticData.jobs, 5000);
    const job = data.normalizePayload(payload).map(jobs.normalizeJob)
      .find(row => [row.id, row.slug].some(value => String(value || '').trim().toLowerCase() === id));
    if (job && jobs.isActiveJob(job)) {
      const route = jobs.getJobDetailPath(job);
      if (route === job.detail_url && !route.startsWith('/germany/ja/jobs/detail/')) {
        location.replace(route.replace('/germany/ja/jobs/', '/germany/en/jobs/') + location.hash);
        return;
      }
    }
    heading.textContent = 'Vacancy unavailable';
    message.textContent = 'This vacancy could not be found among the current listings.';
  } catch {
    heading.textContent = 'Vacancies could not be loaded';
    message.textContent = 'Check your connection and reload the page to try again.';
  } finally {
    panel.setAttribute('aria-busy', 'false');
  }
})();
