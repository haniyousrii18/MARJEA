// The browser keys were renamed from naseej_* to marjea_*. Copy a saved value once so nobody is signed out or loses their language/theme.
// It must run before anything reads storage, so main.tsx imports it first.
const OLD = ['token', 'user', 'org_id', 'lang', 'theme', 'app_sidebar', 'app_sidebar_lock', 'docs_view', 'pwa_install_dismissed_at', 'pwa_restore_view'];

for (const store of [localStorage, sessionStorage]) {
  try {
    for (const k of OLD) {
      const old = store.getItem(`naseej_${k}`);
      if (old === null) continue;
      if (store.getItem(`marjea_${k}`) === null) store.setItem(`marjea_${k}`, old);
      store.removeItem(`naseej_${k}`);
    }
  } catch { /* storage blocked: nothing to carry over */ }
}
