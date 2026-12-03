(function () {
  var editionLink = document.querySelector('a[data-edition]');
  if (editionLink) {
    function updateEditionLink() {
      var destination = new URL(editionLink.href);
      destination.search = location.search;
      destination.hash = location.hash;
      editionLink.href = destination.href;
    }
    updateEditionLink();
    window.addEventListener('hashchange', updateEditionLink);
    editionLink.addEventListener('click', updateEditionLink);
  }
})();
