/* 项目代码真跑验证：node tools/verify-project.cjs
 *
 * 用平台自己的 CSV 生成逻辑（project.js 的 csvFor）造出 CSV，
 * 把每步的 code 写进 .py 用真实 pandas 跑，比对 stdout 和 output 是否逐字一致。
 * 这是「output 不是编的」的硬保证。
 */
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const PY = process.env.REAL_PY || 'C:\\Python314\\python.exe';

/* 复刻 project.js 的 csvFor：sample → CSV 文本 */
function csvFor(ds) {
  const rows = Array.isArray(ds.sample) && ds.sample.length ? ds.sample : [];
  const head = (ds.cols || []).join(",");
  const body = rows.map(r => (Array.isArray(r) ? r : (ds.cols || []).map(c => r[c]))
    .map(v => {
      const s = String(v == null ? "" : v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(",")).join("\n");
  return head + (body ? "\n" + body : "");
}

const ctx = { console };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'data-project.js'), 'utf8'), ctx, { filename: 'data-project.js' });
const P = vm.runInContext('PROJECT', ctx);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'proj-verify-'));
for (const ds of P.datasets) {
  fs.writeFileSync(path.join(dir, ds.name), csvFor(ds), 'utf8');
}
console.log(`工作目录：${dir}`);
console.log(`生成 CSV：${P.datasets.map(d => `${d.name}（${d.sample.length} 行）`).join('、')}`);

let bad = 0;
P.steps.forEach((s, i) => {
  const file = path.join(dir, `step${i + 1}.py`);
  fs.writeFileSync(file, s.code, 'utf8');
  const r = spawnSync(PY, ['-X', 'utf8', file], { cwd: dir, encoding: 'utf8', timeout: 60000 });
  if (r.status !== 0) {
    bad++;
    console.log(`✗ 第 ${i + 1} 步 运行失败`);
    console.log((r.stderr || '').trim().split('\n').slice(-6).join('\n'));
    return;
  }
  const got = (r.stdout || '').replace(/\r\n/g, '\n');
  const want = s.output;
  /* 平台渲染时会 trimEnd，真实 stdout 末尾可能多一个换行——按 trimEnd 比 */
  if (got.trimEnd() !== want.trimEnd()) {
    bad++;
    console.log(`✗ 第 ${i + 1} 步 输出和 output 字段不一致`);
    console.log(`  期望：${JSON.stringify(want.slice(0, 200))}`);
    console.log(`  实际：${JSON.stringify(got.trimEnd().slice(0, 200))}`);
    return;
  }
  const firstLine = got.trimEnd().split('\n')[0];
  console.log(`✓ 第 ${i + 1} 步  ${s.t}`);
  console.log(`    输出首行：${firstLine.slice(0, 70)}`);
});

/* 4 种差异必须都被找出来 */
const allOut = P.steps.map(s => s.output).join('\n');
const checks = [
  ['金额差一分钱', /-0\.01|0\.01/],
  ['账簿多一条（漏记）', /right_only|只有账簿有|漏记/],
  ['银行多一条（未入账）', /left_only|只有银行有|未入账/],
  ['摘要写错（错记）', /摘要|错记/],
];
console.log('\n=== 4 种差异是否都出现在输出里 ===');
for (const [name, re] of checks) {
  const hit = re.test(allOut);
  if (!hit) bad++;
  console.log(`${hit ? '✓' : '✗'} ${name}`);
}

/* 导出的 Excel 真的生成了吗 */
const xlsx = fs.readdirSync(dir).filter(f => f.endsWith('.xlsx'));
console.log(`\n导出的 Excel：${xlsx.length ? xlsx.join('、') : '（没有）'}`);
if (!xlsx.length) bad++;

fs.rmSync(dir, { recursive: true, force: true });
console.log(`\n${bad ? `✗ 有 ${bad} 处问题` : '✓ 全部通过：7 步代码真实运行、输出逐字一致、4 种差异都能找出、Excel 已导出'}`);
process.exit(bad ? 1 : 0);
