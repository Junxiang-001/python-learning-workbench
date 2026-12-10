/* 练习题库黄金快照 —— 防回归用。
 *
 * 作用：把「88 道题 + 18 章课堂」的参考答案在浏览器解释器里的判定结果存成基线，
 * 解释器大改（比如换成 BigInt）之后重新跑一遍，任何一道题从通过变成不过都会被抓住。
 *
 * 用法：
 *   node tools/exercise-snapshot.cjs            # 打印当前结果
 *   node tools/exercise-snapshot.cjs --write    # 重写基线（只在确认新行为正确后用）
 *   node tools/exercise-snapshot.cjs --check    # 和基线比，有差异则 exit 1
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const SNAP = path.join(__dirname, 'exercise-snapshot.json');

/* 在沙箱里模拟浏览器，加载题库和练习场用到的全局。
 * document 的形状要和 exercises.test.js 保持一致，否则 exercises.js 初始化会炸。 */
function loadExercises() {
  const sandbox = {
    window: {},
    document: { readyState: 'complete', getElementById: () => null },
    console,
    setTimeout,
    clearTimeout,
  };
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);
  const run = (f) => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  run('pyexec.js');
  run('exercises-bank.js');
  run('exercises.js');
  return { ctx, win: sandbox.window };
}

function main() {
  const args = process.argv.slice(2);
  const { win } = loadExercises();
  const api = win.PythonExercises;
  if (!api || typeof api.check !== 'function') {
    console.error('找不到 window.PythonExercises.check()。');
    console.error('window 上的可用键：', Object.keys(win).join(', '));
    process.exit(2);
  }

  const list = api.exercises || [];
  const rows = [];
  for (const ex of list) {
    let res;
    try {
      res = api.check(ex.id, ex.solution || '', { withHint: false });
    } catch (e) {
      res = { status: 'throw', error: { type: 'Throw', message: String(e && e.message || e) } };
    }
    rows.push({
      id: ex.id,
      chapter: ex.chapter || '',
      kind: Array.isArray(ex.tests) && ex.tests.length ? 'assert' : 'output',
      status: res.status,
      passed: !!res.passed,
      stdout: res.stdout || '',
      missing: (res.missing || []).join(' | '),
      error: res.error ? `${res.error.type}: ${res.error.message}` : '',
    });
  }

  const summary = {
    total: rows.length,
    passed: rows.filter(r => r.passed).length,
    failed: rows.filter(r => !r.passed).length,
  };

  if (args.includes('--write')) {
    fs.writeFileSync(SNAP, JSON.stringify({ summary, rows }, null, 2) + '\n', 'utf8');
    console.log(`已写入基线 ${SNAP}`);
    console.log(`共 ${summary.total} 题，通过 ${summary.passed}，未通过 ${summary.failed}`);
    return;
  }

  if (!fs.existsSync(SNAP)) {
    console.log('还没有基线，先跑一次 --write。');
    console.log(`当前：共 ${summary.total} 题，通过 ${summary.passed}，未通过 ${summary.failed}`);
    for (const r of rows.filter(x => !x.passed)) {
      console.log(`  ✗ ${r.id} [${r.status}] ${r.error || r.missing}`);
    }
    return;
  }

  const base = JSON.parse(fs.readFileSync(SNAP, 'utf8'));
  const baseById = new Map(base.rows.map(r => [r.id, r]));
  const regressions = [];
  const improvements = [];
  for (const r of rows) {
    const b = baseById.get(r.id);
    if (!b) continue;
    if (b.passed && !r.passed) regressions.push({ now: r, before: b });
    else if (!b.passed && r.passed) improvements.push({ now: r, before: b });
  }

  console.log(`基线：通过 ${base.summary.passed}/${base.summary.total}`);
  console.log(`现在：通过 ${summary.passed}/${summary.total}`);
  console.log(`新增通过 ${improvements.length} 题，退步 ${regressions.length} 题。`);
  for (const { now, before } of improvements) {
    console.log(`  ✓ 新通过 ${now.id}（之前 ${before.error || before.missing}）`);
  }
  for (const { now, before } of regressions) {
    console.log(`  ✗ 退步 ${now.id}`);
    console.log(`      之前：${before.error || before.missing || '通过'}`);
    console.log(`      现在：${now.error || now.missing || '通过'}`);
  }
  if (args.includes('--check') && regressions.length) process.exit(1);
}

main();
