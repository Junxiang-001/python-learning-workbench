const fs = require('fs');
const s = fs.readFileSync('exercises-bank.js', 'utf8');
const ids = [...s.matchAll(/id:\s*"([^"]+)"/g)].map(m => m[1]);
console.log('id count:', ids.length);
console.log('sample:', ids.slice(0, 8).join(', '));
const chs = [...s.matchAll(/chapter:\s*"([^"]+)"/g)].map(m => m[1]);
const cnt = {};
chs.forEach(c => cnt[c] = (cnt[c] || 0) + 1);
console.log('bank chapters:', JSON.stringify(cnt));