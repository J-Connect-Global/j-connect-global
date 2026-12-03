// Fragments keep search terms in the browser, including searches started in the site header.
document.addEventListener('submit', event => {
  // The reader's AI search handles its own submit, consent and local article lookup.
  if (event.defaultPrevented) return;
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  const action = form.getAttribute('action');
  if (!action || new URL(action, document.baseURI).pathname !== '/germany/en/search/') return;
  event.preventDefault();
  const terms = new FormData(form).get('q') || '';
  location.assign('/germany/en/search/#' + new URLSearchParams({q: terms}));
});
