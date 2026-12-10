(function () {
  var editionLink = document.querySelector('a[data-edition]');
  if (editionLink) {
    function updateEditionLink() {
      var destination = new URL(editionLink.href);
      destination.search = location.search;
      var fromDeck = editionLink.dataset.editionDeckFrom;
      var toDeck = editionLink.dataset.editionDeckTo;
      if (fromDeck && toDeck && destination.searchParams.get('deck') === fromDeck) {
        destination.searchParams.set('deck', toDeck);
      }
      destination.hash = location.hash;
      editionLink.href = destination.href;
    }
    updateEditionLink();
    window.addEventListener('hashchange', updateEditionLink);
    editionLink.addEventListener('click', updateEditionLink);
  }
})();
