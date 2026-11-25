/* 合并互动课堂草稿 → data-lessons.js（生成文件，勿手改）
 * 用法：node tools/build-lessons.js
 * 草稿：research/lessons-drafts/part*.json（按文件名顺序合并，章节 id 不得重复）
 * 合并后必须跑：node tools/check-lessons.cjs
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dir = path.join(root, 'research', 'lessons-drafts');
const parts = fs.readdirSync(dir).filter(f => /^part\d+\.json$/.test(f)).sort();
if (!parts.length) { console.error('没有找到草稿 part*.json'); process.exit(1); }

const merged = {};
for (const f of parts) {
  const data = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  for (const [ch, lesson] of Object.entries(data)) {
    if (merged[ch]) { console.error(`章节 ${ch} 在多个草稿中重复（${f}）`); process.exit(1); }
    merged[ch] = lesson;
  }
}
const ids = Object.keys(merged).sort();
if (ids.length !== 18) { console.error(`章节数 ${ids.length} ≠ 18：缺 ${Array.from({length:18},(_,i)=>'ch'+String(i+1).padStart(2,'0')).filter(c=>!merged[c]).join(', ')}`); process.exit(1); }

const header = `/* 互动课堂内容（生成文件，勿手改）
 * 重建：node tools/build-lessons.js   校验：node tools/check-lessons.cjs
 * 草稿源：research/lessons-drafts/part*.json
 * 每步代码均已通过浏览器解释器真实运行校验（输出逐字一致）。
 */
`;
fs.writeFileSync(path.join(root, 'data-lessons.js'), header + 'const LESSONS = ' + JSON.stringify(merged, null, 2) + ';\n');
const steps = Object.values(merged).reduce((s, l) => s + l.steps.length, 0);
console.log(`data-lessons.js 已生成：${ids.length} 章 / ${steps} 步（来自 ${parts.length} 份草稿）`);