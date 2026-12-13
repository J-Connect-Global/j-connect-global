export function initializeSectionNavigation(links) {
  const initialSection = links.find(link => link.hasAttribute('aria-current'));

  function updateSectionNavigation() {
    const current = new URL(location.href);
    const onPage = links.filter(link => link.pathname === current.pathname);
    const active = onPage.find(link => {
      const filter = new URL(link.href).searchParams;
      return link.search && [...filter].every(([key, value]) => {
        const selected = current.searchParams.get(key);
        return value === selected || value.split(',').includes(selected);
      });
    }) || onPage.find(link => !link.search && link.hash && link.hash === current.hash) || initialSection;
    links.forEach(link => {
      link.classList.toggle('active', link === active);
      if (link === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  updateSectionNavigation();
  window.addEventListener('popstate', updateSectionNavigation);
  window.addEventListener('hashchange', updateSectionNavigation);
  window.addEventListener('jconnect:header-filter', updateSectionNavigation);
}
