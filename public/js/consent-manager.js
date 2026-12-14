// TEST SWITCH: when false, the site does NOT delete Google cookies (_ga*, _gcl_*) on opt-out,
// so you can see whether the TruePrivacy banner removes them by itself (BUG-2).
// Set to true to make the site delete them as a workaround.
const CLEAN_GOOGLE_COOKIES = true;

// 1. Inject Light/Dark theme CSS variables so the Light/Dark buttons visibly work
(function injectThemeStyles() {
  if (document.getElementById("ps-theme-vars")) return;
  const style = document.createElement("style");
  style.id = "ps-theme-vars";
  style.textContent = `
    :root[data-theme="light"] {
      --bg-primary: #f8fafc;
      --bg-secondary: #ffffff;
      --bg-card: #ffffff;
      --bg-elevated: #f1f5f9;
      --bg-input: #ffffff;
      --text-primary: #0f172a;
      --text-secondary: #475569;
      --text-muted: #64748b;
      --border: #e2e8f0;
      --border-hover: #cbd5e1;
    }
    :root[data-theme="light"] body {
      background-color: var(--bg-primary);
      color: var(--text-primary);
    }
    :root[data-theme="light"] .site-header { background: rgba(255,255,255,0.9); }
    :root[data-theme="light"] .hero { background: linear-gradient(135deg, #f8fafc 0%, #e0e7ff 50%, #f8fafc 100%); }
    :root[data-theme="light"] .product-card-image,
    :root[data-theme="light"] .modal-image { background: #f1f5f9; }
    :root[data-theme="light"] .newsletter { background: linear-gradient(135deg, #e0e7ff, #dbeafe); }
    :root[data-theme="light"] ::-webkit-scrollbar-thumb { background: #cbd5e1; }
  `;
  document.head.appendChild(style);
})();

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

// 2. Light / Dark Theme Switcher
window.setTheme = function (theme) {
  // The visible switch always works (no storage involved).
  document.documentElement.setAttribute("data-theme", theme);
  // Remembering the choice is a Functional purpose: only store it with consent.
  if (isFunctionalAllowed()) {
    document.cookie = `ps_theme=${encodeURIComponent(theme)}; max-age=2592000; path=/; SameSite=Lax`;
    localStorage.setItem("ps_theme", theme);
  }
};

// 3. Recently Viewed Tracker
window.trackRecentlyViewed = function (productId) {
  if (!isFunctionalAllowed()) return;
  const list = JSON.parse(localStorage.getItem("ps_recent_views") || "[]");
  const updated = [productId, ...list.filter((id) => id !== productId)].slice(0, 6);
  localStorage.setItem("ps_recent_views", JSON.stringify(updated));
  document.cookie = `ps_recent_views=${encodeURIComponent(updated.join(","))}; max-age=2592000; path=/; SameSite=Lax`;
};

// 4. Enforce Consent & Purge Cookies Immediately on Opt-Out
function handleConsentState(consent) {
  // 1. Analytics cleanup
  if (!consent.analytics) {
    document.cookie.split(";").forEach((c) => {
      const name = c.split("=")[0].trim();
      if (CLEAN_GOOGLE_COOKIES && (name === "_ga" || name.startsWith("_ga_") || name === "_gid")) expireCookie(name);
    });
  }

  // 2. Marketing cleanup
  if (!consent.marketing) {
    document.cookie.split(";").forEach((c) => {
      const name = c.split("=")[0].trim();
      if ((CLEAN_GOOGLE_COOKIES && name.startsWith("_gcl_")) || name === "ps_ads_campaign") expireCookie(name);
    });
  }

  // 3. Functional cleanup & restoration
  if (!consent.functional) {
    ["theme", "ps_theme", "ps_recent_views", "ps_sort", "ps_wishlist"].forEach(expireCookie);
    ["theme", "ps_theme", "ps_recent_views", "ps_sort", "ps_wishlist"].forEach((k) => localStorage.removeItem(k));
    document.documentElement.removeAttribute("data-theme");
  } else {
    const savedTheme = localStorage.getItem("ps_theme") || localStorage.getItem("theme");
    if (savedTheme) document.documentElement.setAttribute("data-theme", savedTheme);
  }
}


window.TruePrivacyQueue = window.TruePrivacyQueue || [];
window.TruePrivacyQueue.push((tp) => {
  handleConsentState(tp.getConsent());
  tp.on("consent", (updated) => handleConsentState(updated));
});