import fs from 'node:fs';
const h = fs.readFileSync(new URL('./app-rendered.html', import.meta.url), 'utf8');
const show = (needle, before, after, label) => {
  const i = h.indexOf(needle);
  console.log('==== ' + label + ' (idx ' + i + ') ====');
  if (i >= 0) console.log(h.slice(Math.max(0, i - before), i + after));
};
show('class="panel steps"', 0, 3000, 'STEPS PANEL');
show('class="rail"', 0, 900, 'RAIL');
show('search-dialog', 300, 1800, 'SEARCH DIALOG');
show('lang-menu', 200, 1500, 'LANG MENU');
show('class="foot', 100, 1800, 'FOOTER');
show('toast', 100, 600, 'TOAST');