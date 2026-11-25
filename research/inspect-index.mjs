import fs from 'node:fs';
const s = fs.readFileSync(new URL('./index-BKyL8mWK.js', import.meta.url), 'utf8');
const show = (needle, before, after, label) => {
  let i = -1, count = 0;
  while ((i = s.indexOf(needle, i + 1)) >= 0 && count < 3) {
    console.log('==== ' + label + ' @' + i + ' ====');
    console.log(s.slice(Math.max(0, i - before), i + after));
    console.log();
    count++;
  }
};
show('algolab:done', 300, 900, 'DONE/PROGRESS');
show('algolab:recent', 200, 700, 'RECENT');
show('function Me', 0, 500, 'Me fn');
show('function Ie', 0, 500, 'Ie fn');
show('data-search', 100, 400, 'SEARCH trigger');
show('search__', 0, 300, 'SEARCH ui');
show('toLowerCase', 200, 400, 'SEARCH match');
show('Next lesson', 300, 500, 'NEXT LESSON');
show('data-soon', 100, 300, 'COMING SOON');
show('prefers-reduced-motion', 200, 300, 'REDUCED MOTION');
show('saveData', 200, 300, 'SAVE DATA');