// 后处理：从 code-panel DOM 提取纯伪代码行；翻译 vizLabel；输出覆盖率统计
import fs from 'node:fs';
const dir = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const p = decodeURIComponent(dir) + 'algolab-courses.json';
const d = JSON.parse(fs.readFileSync(p, 'utf8'));

// 重新加载 zh 字典（与 extract.mjs 相同来源）
const zhScoped = {}, zhShared = {};
const ui = await import(new URL('./zh-Hans-ui-CTehGZnH.js', import.meta.url).href);
Object.assign(zhShared, ui.default);
for (const f of ['zh-Hans-basics-Cb8FchDV.js','zh-Hans-structures-Do9nfJJT.js','zh-Hans-techniques-BWCL5G7A.js']) {
  const m = await import(new URL('./' + f, import.meta.url).href);
  for (const [lid, dict] of Object.entries(m.default)) zhScoped[lid] = { ...(zhScoped[lid] || {}), ...dict };
}

const strip = (h) => h.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"');
let untrans = [];
for (const l of d.lessons) {
  // 伪代码行
  const code = l.cards.find((c) => c.cls.includes('code-panel'));
  if (code) {
    const lines = [...code.html.matchAll(/<span class="code__line[^"]*"><i>(\d+)<\/i><span style="--indent:(\d+)">([\s\S]*?)<\/span><\/span>/g)]
      .map((m) => ({ n: Number(m[1]), indent: Number(m[2]), text: strip(m[3]) }));
    l.pseudocode = lines.map((x) => ' '.repeat(x.indent) + x.text);
    l.pseudocodeLines = lines;
  } else l.pseudocode = null;
  // 卡片标题
  l.cardTitles = l.cards.map((c) => {
    const m = (c.html || '').match(/<h2 class="card__title">([\s\S]*?)<\/h2>/);
    return m ? strip(m[1]) : (c.cls.replace('card ', '') || '(dynamic)');
  });
  // vizLabel 翻译
  const dict = zhScoped[l.id] || {};
  l.vizLabelZh = dict[l.vizLabel] ?? zhShared[l.vizLabel] ?? null;
  // 未翻译步骤标签统计
  for (let i = 0; i < l.steps.length; i++) {
    const en = l.steps[i].label, zh = l.stepsZh[i].label;
    if (en === zh && /[a-zA-Z]{3}/.test(en)) untrans.push(l.id + '#' + (i + 1) + ' ' + en);
  }
}
d.meta.pseudocodeLessons = d.lessons.filter((l) => l.pseudocode).length;
d.meta.vizLabelZhCount = d.lessons.filter((l) => l.vizLabelZh).length;
fs.writeFileSync(p, JSON.stringify(d, null, 1));
console.log('pseudocode lessons:', d.meta.pseudocodeLessons, 'vizLabelZh:', d.meta.vizLabelZhCount);
console.log('untranslated labels:', JSON.stringify(untrans));
// 抽样
const bs = d.lessons.find((l) => l.id === 'binary-search');
console.log('binary-search pseudocode:', JSON.stringify(bs.pseudocode));
console.log('big-o vizZh:', d.lessons[0].vizLabelZh);