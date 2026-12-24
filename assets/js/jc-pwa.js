(() => {
  if ("serviceWorker" in navigator && isSecureContext) {
    const sw = navigator.serviceWorker;
    const register = () => sw.register("/germany/app-worker.js", {scope:"/germany/"}).catch(() => {});
    if (location.pathname.includes("/my/")) {
      const ready = () => {
        if (!sw.controller?.scriptURL.endsWith("/my/offline.js")) return;
        sw.removeEventListener("controllerchange", ready);
        register();
      };
      sw.addEventListener("controllerchange", ready);
      ready();
    } else register();
  }
  const panel = document.querySelector(".jc-pwa-install");
  if (!panel) return;
  if (navigator.standalone) { panel.hidden = true; return; }
  const button = panel.querySelector("[data-pwa-install]");
  let pending;
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    pending = event;
    button.hidden = false;
  });
  button.addEventListener("click", async () => {
    if (!pending) return;
    const prompt = pending;
    pending = undefined;
    button.disabled = true;
    try { await prompt.prompt(); await prompt.userChoice; }
    catch { panel.querySelector("details").open = true; }
    finally { button.hidden = true; button.disabled = false; }
  });
  window.addEventListener("appinstalled", () => {
    button.hidden = true;
    panel.querySelector("details").open = false;
    panel.querySelector("[data-pwa-installed]").hidden = false;
  });
})();
