function expireCookie(name) {
  const host = window.location.hostname;
  const rootDomain = "." + host.split(".").slice(-2).join(".");
  ["", host, "." + host, rootDomain].forEach((domain) => {
    const dAttr = domain ? `; domain=${domain}` : "";
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/${dAttr}`;
  });
}

function getTruePrivacyConsent() {
  if (window.TruePrivacy && typeof window.TruePrivacy.getConsent === "function") {
    return window.TruePrivacy.getConsent();
  }
  return {};
}

function isFunctionalAllowed() {
  return Boolean(getTruePrivacyConsent().functional);
}

function isMarketingAllowed() {
  return Boolean(getTruePrivacyConsent().marketing);
}

// Wrap existing setTheme if already defined, otherwise define it
const _originalSetTheme = typeof window.setTheme === "function" ? window.setTheme : null;

window.setTheme = function (theme) {
  if (_originalSetTheme) {
    _originalSetTheme(theme);
  } else {
    document.documentElement.setAttribute("data-theme", theme);
    document.body.classList.toggle("dark", theme === "dark");
    document.body.classList.toggle("light", theme === "light");
  }

  if (isFunctionalAllowed()) {
    document.cookie = `ps_theme=${encodeURIComponent(theme)}; max-age=2592000; path=/; SameSite=Lax`;
    localStorage.setItem("ps_theme", theme);
  }
};

function trackRecentlyViewed(productId) {
  if (!isFunctionalAllowed()) return;
  const list = JSON.parse(localStorage.getItem("ps_recent_views") || "[]");
  const updated = [productId, ...list.filter((id) => id !== productId)].slice(0, 6);
  localStorage.setItem("ps_recent_views", JSON.stringify(updated));
  document.cookie = `ps_recent_views=${encodeURIComponent(updated.join(","))}; max-age=2592000; path=/; SameSite=Lax`;
}

function handleConsentState(consent) {
  // 1. Analytics cleanup
  if (!consent.analytics) {
    document.cookie.split(";").forEach((c) => {
      const name = c.split("=").trim();
      if (name === "_ga" || name.startsWith("_ga_") || name === "_gid") expireCookie(name);
    });
  }

  // 2. Marketing cleanup
  if (!consent.marketing) {
    document.cookie.split(";").forEach((c) => {
      const name = c.split("=").trim();
      if (name.startsWith("_gcl_") || name === "ps_ads_campaign") expireCookie(name);
    });
  }

  // 3. Functional cleanup & restoration
  if (!consent.functional) {
    ["ps_theme", "ps_recent_views", "ps_sort", "ps_wishlist"].forEach(expireCookie);
    ["ps_theme", "ps_recent_views", "ps_sort", "ps_wishlist"].forEach((k) => localStorage.removeItem(k));
    document.documentElement.removeAttribute("data-theme");
    document.body.classList.remove("dark", "light");
  } else {
    const savedTheme = localStorage.getItem("ps_theme");
    if (savedTheme) window.setTheme(savedTheme);
  }
}

window.TruePrivacyQueue = window.TruePrivacyQueue || [];
window.TruePrivacyQueue.push((tp) => {
  handleConsentState(tp.getConsent());
  tp.on("consent", (updated) => handleConsentState(updated));
});
