(() => {
  const storageKey = "nvim-ytg-theme";
  const root = document.documentElement;
  const themes = {
    solarized: { label: "Solarized", name: "Solarized Osaka" },
    "tokyo-storm": { label: "Tokyo Storm", name: "Tokyo Night Storm" },
  };
  let buttons = [];
  let storageAvailable = true;

  function nextTheme() {
    return root.dataset.theme === "tokyo-storm" ? "solarized" : "tokyo-storm";
  }

  function applyTheme(value) {
    const theme = value === "tokyo-storm" ? value : "solarized";
    root.dataset.theme = theme;
    const icon = document.querySelector('link[rel="icon"]');
    if (icon) icon.href = theme === "tokyo-storm" ? "./favicon-tokyo.svg" : "./favicon.svg";
    for (const button of buttons) {
      button.textContent = `主题：${themes[theme].label}`;
      button.title = `切换到 ${themes[nextTheme()].name}`;
    }
  }

  function restoreTheme() {
    if (!storageAvailable) return;
    try {
      applyTheme(window.localStorage.getItem(storageKey));
    } catch {
      storageAvailable = false;
    }
  }

  applyTheme("solarized");
  restoreTheme();

  document.addEventListener("DOMContentLoaded", () => {
    buttons = document.querySelectorAll("[data-theme-toggle]");
    applyTheme(root.dataset.theme);
    for (const button of buttons) {
      button.addEventListener("click", () => {
        const theme = nextTheme();
        applyTheme(theme);
        if (!storageAvailable) return;
        try {
          window.localStorage.setItem(storageKey, theme);
        } catch {
          storageAvailable = false;
        }
      });
    }
  });

  window.addEventListener("storage", ({ key }) => {
    if (key === storageKey || key === null) restoreTheme();
  });
  window.addEventListener("pageshow", restoreTheme);
})();
