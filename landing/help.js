const menu = document.querySelector('nav details');
if (menu) {
  const mobile = matchMedia('(max-width:760px)');
  function layout() {
    menu.open = !mobile.matches;
    const active = menu.querySelector('[aria-current]');
    if (menu.open && active) menu.parentElement.scrollTop = active.offsetTop - 150;
  }
  layout();
  mobile.addEventListener('change', layout);
}

const form = document.querySelector('form[role=search]');
if (form) {
  const search = form.querySelector('input');
  const results = document.getElementById('results');
  const normalize = str => str.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  const pages = JSON.parse(document.getElementById('index').textContent);
  function filter() {
    const terms = search.value.trim().toLowerCase().split(/\s+/).map(normalize);
    results.replaceChildren();
    results.hidden = !terms[0];
    if (results.hidden) return;
    const matches = pages.filter(([, , body]) => terms.every(term => normalize(body).includes(term)))
      .sort(([a], [b]) => Number(normalize(b).includes(terms[0])) - Number(normalize(a).includes(terms[0])));
    for (const [title, url] of matches) {
      const a = document.createElement('a');
      a.href = url;
      a.textContent = title;
      results.append(a);
    }
    if (!matches.length) results.textContent = document.documentElement.lang === 'zh-CN'
      ? '没有找到匹配的教程。试试「同步」「快捷键」或「续播」。'
      : 'No matches. Try sync, shortcut or playback.';
  }
  form.addEventListener('submit', e => {
    e.preventDefault();
    filter();
    results.querySelector('a')?.focus();
  });
  search.addEventListener('input', filter);
  filter();
}
