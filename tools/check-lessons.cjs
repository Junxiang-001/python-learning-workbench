/* 互动课堂内容校验：
 *   node tools/check-lessons.cjs                 → 校验生成后的 data-lessons.js（18 章全覆盖）
 *   node tools/check-lessons.cjs part1.json      → 只校验某个 JSON 草稿分片（子集即可）
 * 每一步的代码都真的喂给浏览器解释器跑一遍：必须运行成功、输出与 out 逐字一致、有执行轨迹。
 * 这是「三重同步反馈」不撒谎的底线：动画来自真实轨迹，预期输出来自真实运行。
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const ctx = { console };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'pyexec.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'data-content.js'), 'utf8'), ctx);
const ALL_CH = vm.runInContext('CHAPTERS.map(c => c.id)', ctx);

const arg = process.argv[2];
let lessons, label, requireAll;
if (arg) {
  const file = path.resolve(root, arg);
  lessons = JSON.parse(fs.readFileSync(file, 'utf8'));
  label = path.basename(file);
  requireAll = false;
} else {
  vm.runInContext(fs.readFileSync(path.join(root, 'data-lessons.js'), 'utf8'), ctx);
  lessons = vm.runInContext('LESSONS', ctx);
  label = 'data-lessons.js';
  requireAll = true;
}

const errors = [];
const err = (ch, i, msg) => errors.push(`${ch} 第${i + 1}步: ${msg}`);
const FORBIDDEN = [
  [/@/, '不支持 @ 装饰器语法（用手动赋值 f = deco(f)）'],
  [/\bsuper\s*\(/, '不支持 super()'],
  [/\bwith\s+open/, '不支持 with/文件操作'],
  [/import\s+re\b/, '没有 re 库'],
  [/import\s+json\b/, '没有 json 库'],
  [/\.encode\s*\(/, '字符串没有 encode 方法'],
  [/\braise\s+\w+\s*\(/, '异常类不接受构造参数'],
  [/\bisinstance\s*\(/, 'isinstance 行为不完整，避免使用'],
];

let stepCount = 0, askCount = 0;
const ids = Object.keys(lessons);
if (requireAll) {
  for (const ch of ALL_CH) if (!lessons[ch]) errors.push(`缺少章节 ${ch}`);
}
for (const ch of ids) {
  if (!ALL_CH.includes(ch)) { errors.push(`未知章节 id: ${ch}`); continue; }
  const L = lessons[ch];
  if (!L || !Array.isArray(L.steps)) { errors.push(`${ch}: 缺 steps 数组`); continue; }
  if (L.steps.length < 3 || L.steps.length > 6) errors.push(`${ch}: 步数 ${L.steps.length} 超出 3–6 范围`);
  L.steps.forEach((s, i) => {
    stepCount++;
    const need = (k, min, max) => {
      if (typeof s[k] !== 'string' || s[k].trim().length < min) return err(ch, i, `${k} 缺失或过短（≥${min}字）`);
      if (s[k].length > max) return err(ch, i, `${k} 过长（≤${max}字，实际${s[k].length}）`);
    };
    need('t', 2, 20);
    need('say', 15, 220);
    need('watch', 8, 150);
    need('try', 8, 80);
    if (typeof s.code !== 'string' || !s.code.trim()) return err(ch, i, 'code 缺失');
    const lines = s.code.split('\n');
    if (lines.length > 12) err(ch, i, `code ${lines.length} 行，超过 12 行上限`);
    if (lines.some(l => l.length > 100)) err(ch, i, 'code 有超过 100 字符的行');
    for (const [re, why] of FORBIDDEN) if (re.test(s.code)) err(ch, i, `code 含禁用写法：${why}`);
    if (s.inputs !== undefined && (!Array.isArray(s.inputs) || s.inputs.some(x => typeof x !== 'string'))) {
      err(ch, i, 'inputs 必须是字符串数组');
    }
    if (typeof s.out !== 'string') return err(ch, i, 'out 缺失（必须是精确预期输出字符串）');
    if (s.ask) {
      askCount++;
      const a = s.ask;
      if (typeof a.q !== 'string' || !a.q.trim()) err(ch, i, 'ask.q 缺失');
      if (!Array.isArray(a.options) || a.options.length < 2 || a.options.length > 4) err(ch, i, 'ask.options 须 2–4 个');
      else if (a.options.some(o => typeof o !== 'string' || !o.trim())) err(ch, i, 'ask.options 含空选项');
      if (!Number.isInteger(a.a) || a.a < 0 || a.a >= (a.options || []).length) err(ch, i, 'ask.a 答案下标非法');
    }
    // 真跑一遍
    const r = ctx.PyExec.run(s.code, { inputs: s.inputs || [], trace: true });
    if (!r.ok) return err(ch, i, `运行失败 ${r.error.type}: ${r.error.message}（第${r.error.line}行）`);
    if (r.stdout !== s.out) {
      err(ch, i, `输出不符\n    预期: ${JSON.stringify(s.out)}\n    实际: ${JSON.stringify(r.stdout)}`);
    }
    if (!r.trace || !r.trace.length) err(ch, i, '无执行轨迹（回放会失效）');
  });
}

if (errors.length) {
  console.error(`✗ ${label} 校验失败（${errors.length} 处）：`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
console.log(`✓ ${label} 校验通过：${ids.length} 章 / ${stepCount} 步 / ${askCount} 个预测问答，全部代码真实运行成功且输出逐字一致`);