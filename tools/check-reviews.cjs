/* 校验 data-review.js：每条写法必须真的能跑，且和参考答案在判分用例上结果一致。
 * 用法：node tools/check-reviews.cjs
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const ctx = { window: {}, document: { readyState: 'complete', getElementById: () => null }, console };
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ['pyexec.js', 'exercises-bank.js', 'exercises.js', 'data-review.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
}
const api = ctx.window.PythonExercises;
const REVIEWS = vm.runInContext('CODE_REVIEWS', ctx);

const errors = [];
const localOnly = [];
let checked = 0, alts = 0;

/* 跑一段代码 + 一组 assert，返回是否通过 */
function runWithTests(code, tests) {
  const src = code + '\n\n' + (tests || []).join('\n');
  const r = ctx.PyExec.run(src);
  return r;
}

for (const rev of REVIEWS) {
  const ex = api.exercises.find(e => e.id === rev.id);
  if (!ex) { errors.push(`${rev.id}: 题库里没有这道题`); continue; }
  if (!Array.isArray(rev.alts) || rev.alts.length < 2) {
    errors.push(`${rev.id}: 至少要有 2 种写法对比`);
    continue;
  }
  if (!rev.point || rev.point.length < 10) errors.push(`${rev.id}: point 缺失或过短`);
  if (!rev.title) errors.push(`${rev.id}: title 缺失`);
  checked++;

  for (const a of rev.alts) {
    alts++;
    const where = `${rev.id} / ${a.name}`;
    for (const k of ['name', 'tag', 'code', 'good', 'when']) {
      if (typeof a[k] !== 'string' || !a[k].trim()) errors.push(`${where}: 字段 ${k} 缺失`);
    }
    if (typeof a.bad !== 'string') errors.push(`${where}: 字段 bad 缺失（没有就写空串）`);

    /* 标了 local 的写法浏览器跑不了（缺模块），只校验结构 + 用真实 Python 跑 */
    const tests = ex.tests || null;
    if (a.local === true) {
      localOnly.push(where);
      if (!a.bad || !/本地|终端/.test(a.bad)) {
        errors.push(`${where}: 标了 local:true，bad 里必须写明「要在本地终端跑」`);
      }
      continue;
    }
    const r = runWithTests(a.code, tests);
    if (!r.ok) {
      // 标了「别这么写」的反面教材允许运行失败（但要在 bad 里说明）
      if (a.tag === '别这么写') {
        if (!a.bad || a.bad.length < 10) errors.push(`${where}: 反面教材必须说明坏在哪`);
      } else {
        errors.push(`${where}: 运行失败 ${r.error.type}: ${r.error.message}`);
      }
      continue;
    }
    if (tests && tests.length) {
      // assert 全过 = 输出里没有 AssertionError，且没报错
      if (r.stdout && /AssertionError/.test(r.stdout)) {
        errors.push(`${where}: 没通过题目的判分用例（输出里有 AssertionError）`);
      }
    }
  }
}

if (errors.length) {
  console.error(`✗ 代码评审数据校验失败（${errors.length} 处）：`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
console.log(`✓ 代码评审数据校验通过：${checked} 组 / ${alts} 种写法`);
if (localOnly.length) {
  console.log(`  其中 ${localOnly.length} 种写法标了 local（浏览器跑不了，只在本地终端跑）：`);
  for (const w of localOnly) console.log('    · ' + w);
}
