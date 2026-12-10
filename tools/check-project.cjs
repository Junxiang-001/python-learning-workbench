/* 项目数据校验：node tools/check-project.cjs
 * 检查 data-project.js 的结构完整性，以及每步代码里用到的列名是否真的在数据集里。
 * 真正的「代码能跑 + 输出逐字一致」由本地 pandas 验证，这里只做结构和一致性把关。
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const file = path.join(root, 'data-project.js');
if (!fs.existsSync(file)) {
  console.error('✗ 找不到 data-project.js');
  process.exit(1);
}
const ctx = { console };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: 'data-project.js' });
const P = vm.runInContext('PROJECT', ctx);

const errors = [];
const need = (cond, msg) => { if (!cond) errors.push(msg); };

need(P && typeof P === 'object', 'PROJECT 应当是对象');
need(typeof P.id === 'string' && P.id, 'id 缺失');
need(typeof P.title === 'string' && P.title, 'title 缺失');
need(typeof P.subtitle === 'string' && P.subtitle.length > 5, 'subtitle 缺失或过短');
need(typeof P.scene === 'string' && P.scene.length > 30, 'scene 缺失或过短（要讲清痛点）');
need(typeof P.outcome === 'string' && P.outcome.length > 20, 'outcome 缺失或过短');
need(typeof P.deliver === 'string' && P.deliver.length > 10, 'deliver 缺失或过短');
need(Array.isArray(P.env) && P.env.length, 'env 缺失');
need(Array.isArray(P.datasets) && P.datasets.length >= 2, '至少要有 2 个数据集');
need(Array.isArray(P.steps) && P.steps.length >= 6 && P.steps.length <= 8, `steps 数量应为 6-8，实际 ${P.steps && P.steps.length}`);
need(Array.isArray(P.extend) && P.extend.length >= 2, 'extend 至少 2 条');

/* 数据集：列名、行数、sample 的一致性 */
const allCols = new Set();
for (const ds of P.datasets || []) {
  const where = `数据集 ${ds.name}`;
  need(typeof ds.name === 'string' && ds.name, `${where}: name 缺失`);
  need(typeof ds.desc === 'string' && ds.desc.length > 5, `${where}: desc 缺失或过短`);
  need(Array.isArray(ds.cols) && ds.cols.length >= 3, `${where}: cols 至少 3 列`);
  need(Number.isInteger(ds.rows) && ds.rows > 0, `${where}: rows 缺失`);
  need(Array.isArray(ds.sample) && ds.sample.length > 0,
    `${where}: sample 缺失——平台靠它生成供下载的 CSV，没有 sample 学员下载到的只有表头`);
  if (Array.isArray(ds.sample) && Array.isArray(ds.cols)) {
    need(ds.sample.length === ds.rows, `${where}: sample 有 ${ds.sample.length} 行，但 rows 写的是 ${ds.rows}`);
    const bad = ds.sample.find(r => {
      if (Array.isArray(r)) return r.length !== ds.cols.length;
      return ds.cols.some(c => !(c in r));
    });
    if (bad !== undefined) {
      need(false, `${where}: sample 里有行和 cols 对不上（${JSON.stringify(bad).slice(0, 60)}）`);
    }
    for (const c of ds.cols) allCols.add(c);
  }
}

/* 每步的结构 + 代码里引用的源 CSV 列必须在数据集里。
 * 注意：merge(suffixes=...) 产生的「金额_银行」「摘要_账簿」、indicator= 产生的「核对情况」、
 * 以及代码里新建的「差额」「差异类型」都是**计算列**，不在源 CSV 里——不能拿它们去卡 cols。
 * 所以只检查「从 DataFrame 里取原始列」的写法：df["列名"] / df["列名"] = ... / left_on / right_on / on / by，
 * 并且跳过：带下划线后缀的合并列、代码里自己赋值过的列名、pandas 保留字。 */
P.steps.forEach((s, i) => {
  const where = `第 ${i + 1} 步`;
  need(typeof s.t === 'string' && s.t.length > 3, `${where}: t 缺失`);
  need(typeof s.goal === 'string' && s.goal.length > 5, `${where}: goal 缺失或过短`);
  need(typeof s.code === 'string' && s.code.includes('import'), `${where}: code 缺失或不含 import（每步必须是完整可运行代码）`);
  need(typeof s.why === 'string' && s.why.length >= 60 && s.why.length <= 220,
    `${where}: why 应当 60-220 字（讲思路不是复述代码），实际 ${s.why ? s.why.length : 0}`);
  need(typeof s.bad === 'string' || s.pitfall === undefined || typeof s.pitfall === 'string',
    `${where}: pitfall 必须是字符串`);
  need(typeof s.verify === 'string' && s.verify.length > 5, `${where}: verify 缺失或过短`);
  need(typeof s.output === 'string' && s.output.length > 0, `${where}: output 缺失（必须是真实运行输出）`);

  const code = s.code || '';
  /* 代码里自己新建的列：df["新列"] = ... / merged["新列"] = ... */
  const created = new Set();
  for (const m of code.matchAll(/\w+\[\s*["']([^"']+)["']\s*\]\s*=/g)) created.add(m[1]);
  for (const m of code.matchAll(/\.assign\(\s*([A-Za-z_一-龥]+)\s*=/g)) created.add(m[1]);

  const used = new Set();
  for (const m of code.matchAll(/\[\s*["']([^"']+)["']\s*\]/g)) used.add(m[1]);
  for (const m of code.matchAll(/(?:left_on|right_on|on|by)\s*=\s*["']([^"']+)["']/g)) used.add(m[1]);

  const ignore = new Set(['index', 'columns', 'values', 'left', 'right', 'outer', 'inner', 'how',
    'sum', 'count', 'size', 'first', 'last']);
  for (const name of used) {
    if (ignore.has(name)) continue;
    if (/^\d+$/.test(name)) continue;
    if (created.has(name)) continue;                       // 代码里新建的列
    if (/_(银行|账簿)$/.test(name)) continue;              // merge suffixes 产生的列
    need(allCols.has(name),
      `${where}: 代码里从 CSV 取了列「${name}」，但数据集的 cols 里没有——学员按 datasets 下载的 CSV 会缺这一列`);
  }
});

if (errors.length) {
  console.error(`✗ 项目数据校验失败（${errors.length} 处）：`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
console.log(`✓ 项目数据校验通过：${P.title}`);
console.log(`  ${P.steps.length} 步 / ${P.datasets.length} 个数据集（${[...allCols].join('、')}）`);
console.log(`  每步 why ${P.steps.map(s => s.why.length).join('/')} 字；sample 行数 ${P.datasets.map(d => d.sample.length).join('/')}`);
