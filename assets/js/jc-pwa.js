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
  const home = document.querySelector(".jc-pwa-home");
  if (home) {
    if (navigator.standalone) { home.hidden = true; return; }
    const choices = [...home.querySelectorAll("details[data-pwa-device]")];
    const currentDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ||
      navigator.userAgentData?.mobile ? "mobile" : "desktop";
    let pending;
    window.addEventListener("beforeinstallprompt", event => {
      event.preventDefault();
      pending = event;
    });
    for (const choice of choices) {
      choice.querySelector("summary").addEventListener("click", async event => {
        for (const other of choices) { if (other !== choice) other.open = false; }
        if (!pending || choice.dataset.pwaDevice !== currentDevice) return;
        event.preventDefault();
        choice.open = false;
        const prompt = pending;
        pending = undefined;
        try {
          await prompt.prompt();
          const result = await prompt.userChoice;
          if (result?.outcome === "dismissed") choice.open = true;
        } catch { choice.open = true; }
      });
    }
    document.addEventListener("click", event => {
      if (!home.contains(event.target)) for (const choice of choices) choice.open = false;
    });
    home.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        const open = choices.find(choice => choice.open);
        if (open) { open.open = false; open.querySelector("summary").focus(); }
      }
    });
    window.addEventListener("appinstalled", () => {
      for (const choice of choices) { choice.open = false; }
      home.querySelector("[data-pwa-installed]").hidden = false;
    });
    return;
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
