(() => {
  const root = document.documentElement;
  const key = 'videotracker-site-theme';
  let toggle;

  function apply(value) {
    const dark = value !== 'light';
    root.dataset.theme = dark ? 'dark' : 'light';
    if (!toggle) return;
    const label = root.lang.startsWith('zh')
      ? (dark ? '切换到浅色主题' : '切换到黑色主题')
      : (dark ? 'Switch to light theme' : 'Switch to dark theme');
    toggle.title = label;
    toggle.setAttribute('aria-label', label);
  }

  function restore() {
    try { apply(localStorage.getItem(key)); }
    catch { apply(root.dataset.theme); }
  }

  restore();
  document.addEventListener('DOMContentLoaded', () => {
    toggle = document.querySelector('.theme-toggle');
    apply(root.dataset.theme);
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      apply(root.dataset.theme === 'dark' ? 'light' : 'dark');
      try { localStorage.setItem(key, root.dataset.theme); }
      catch { /* Keep the current choice for this page when storage is disabled. */ }
    });
  });
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) restore();
  });
  window.addEventListener('pageshow', restore);
})();
