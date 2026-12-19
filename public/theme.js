(() => {
  const storageKey = "kevinmamaqi-theme";
  const root = document.documentElement;
  const media = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  root.dataset.js = "true";

  const savedTheme = () => {
    try {
      const theme = window.localStorage.getItem(storageKey);
      return theme === "light" || theme === "dark" ? theme : null;
    } catch {
      return null;
    }
  };

  const isDark = () => savedTheme() === "dark" || (!savedTheme() && Boolean(media?.matches));

  const updateControls = () => {
    const dark = isDark();
    document.querySelectorAll("[data-theme-toggle]").forEach((control) => {
      control.setAttribute("aria-pressed", String(dark));
      control.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    });

    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute("content", dark ? "#17191B" : "#F7F3EC");
  };

  const setTheme = (theme) => {
    root.dataset.theme = theme;
    try {
      window.localStorage.setItem(storageKey, theme);
    } catch {
      // Browsing can still continue when storage is unavailable.
    }
    updateControls();
  };

  const theme = savedTheme();
  if (theme) root.dataset.theme = theme;

  const attachControls = () => {
    document.querySelectorAll("[data-theme-toggle]").forEach((control) => {
      control.addEventListener("click", () => setTheme(isDark() ? "light" : "dark"));
    });
    updateControls();
  };

  const attachMenus = () => {
    document.querySelectorAll("[data-menu-toggle]").forEach((control) => {
      const header = control.closest(".site-header");
      const navigation = header?.querySelector(".nav");
      if (!header || !navigation) return;

      const setMenuOpen = (open) => {
        if (open) header.dataset.menuOpen = "true";
        else delete header.dataset.menuOpen;
        control.setAttribute("aria-expanded", String(open));
        control.querySelector(".sr-only")?.replaceChildren(open ? "Close navigation menu" : "Open navigation menu");
      };

      control.addEventListener("click", () => {
        const opening = header.dataset.menuOpen !== "true";
        setMenuOpen(opening);
        if (opening) navigation.querySelector("a")?.focus({ preventScroll: true });
      });
      navigation.addEventListener("click", (event) => {
        if (event.target instanceof Element && event.target.closest("a")) setMenuOpen(false);
      });
      document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || header.dataset.menuOpen !== "true") return;
        setMenuOpen(false);
        control.focus({ preventScroll: true });
      });
    });
  };

  const attachDisclosures = () => {
    document.querySelectorAll("[data-disclosure-toggle]").forEach((control) => {
      control.addEventListener("click", () => {
        control.setAttribute("aria-expanded", String(control.getAttribute("aria-expanded") !== "true"));
      });
    });

    const targetOf = (hash) => {
      try {
        return hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
      } catch {
        return null;
      }
    };

    // A link such as #eachlabs points at a collapsed role: show its details.
    const openOwn = (target) => {
      if (!target?.matches(".work-item")) return;
      target.querySelector("[data-disclosure-toggle]")?.setAttribute("aria-expanded", "true");
    };
    document.addEventListener("click", (event) => {
      const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null;
      if (link) openOwn(targetOf(link.getAttribute("href")));
    });
    window.addEventListener("hashchange", () => openOwn(targetOf(window.location.hash)));

    // A link such as /#skills can point inside a collapsed panel: open it
    // without the animation so the browser can scroll to the target.
    const target = targetOf(window.location.hash);
    openOwn(target);
    const panel = target?.closest(".disclosure-panel");
    const control = panel ? document.querySelector(`[aria-controls="${panel.id}"]`) : null;
    if (!target || !panel || !control) return;
    panel.style.transition = "none";
    control.setAttribute("aria-expanded", "true");
    void panel.offsetHeight;
    panel.style.transition = "";
    target.scrollIntoView();
  };

  const init = () => {
    attachControls();
    attachMenus();
    attachDisclosures();
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();

  media?.addEventListener?.("change", () => {
    if (!savedTheme()) updateControls();
  });
})();
