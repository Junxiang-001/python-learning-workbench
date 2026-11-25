/* 最终验证：合并后每章都有题、钩子齐全。node tools/final-check.cjs */
const fs = require('fs');
const vm = require('vm');
const c = { window: {}, document: { readyState: 'complete', getElementById: () => null }, console };
c.globalThis = c;
vm.createContext(c);
for (const f of ['pyexec.js', 'data-content.js', 'data-videos.js', 'exercises-bank.js', 'exercises.js']) {
  vm.runInContext(fs.readFileSync(f, 'utf8'), c, { filename: f });
}
const exs = c.window.PythonExercises.exercises;
const byCh = {};
for (const e of exs) byCh[e.chapter] = (byCh[e.chapter] || 0) + 1;
const missing = c.CHAPTERS ? null : null;
vm.runInContext(`
  const missing = CHAPTERS.filter(ch => !globalThis.__byCh[ch.id]);
  globalThis.__missing = missing.map(ch => ch.id);
  globalThis.__total = ${exs.length};
`, Object.assign(c, { __byCh: byCh }));
console.log('合并后总题数:', c.__total);
console.log('每章题数:', JSON.stringify(byCh));
console.log('仍缺题的章:', c.__missing.length ? c.__missing.join(',') : '无 ✓');
console.log('章节视频钩子:', typeof c.window.__wbChapterStats === 'function' ? '✓' : '✗（init 未跑，浏览器里才注册）');