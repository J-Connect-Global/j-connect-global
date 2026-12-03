// Fragments keep search terms in the browser, including searches started in the site header.
document.addEventListener('submit', event => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || new URL(form.action).pathname !== '/germany/en/search/') return;
  event.preventDefault();
  const terms = new FormData(form).get('q') || '';
  location.assign('/germany/en/search/#' + new URLSearchParams({q: terms}));
});
