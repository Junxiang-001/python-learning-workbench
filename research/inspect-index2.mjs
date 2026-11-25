import fs from 'node:fs';
const s = fs.readFileSync(new URL('./index-BKyL8mWK.js', import.meta.url), 'utf8');
const show = (needle, before, after, label, max = 2) => {
  let i = -1, count = 0;
  while ((i = s.indexOf(needle, i + 1)) >= 0 && count < max) {
    console.log('==== ' + label + ' @' + i + ' ====');
    console.log(s.slice(Math.max(0, i - before), i + after));
    console.log();
    count++;
  }
};
show('function lt(', 0, 1400, 'LESSON HEAD NAV');
show('function Ye(', 0, 2000, 'SIDEBAR TREE');
show('function mt(', 0, 1200, 'STEP PANEL UPDATE');
show('function It(', 0, 2500, 'SEARCH DIALOG OPEN');
show('score', 300, 500, 'SEARCH SCORING', 3);
show('function Nt(', 0, 900, 'FACTS ROW HOVER');
show('function Jt(', 0, 600, 'TOAST');
show('wrapped', 200, 400, 'WRAP', 3);
show('Continue', 200, 300, 'CONTINUE', 3);
show('is-done', 150, 250, 'DONE MARK', 3);