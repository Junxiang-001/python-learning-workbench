// Algo Lab 全课程静态提取脚本：在 jsdom 中执行原始 bundle，导出全部课程数据
import { JSDOM, VirtualConsole } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const vc = new VirtualConsole(); // 吞掉 jsdom 的 not-implemented 噪音
const dom = new JSDOM('<!doctype html><html><head><title>Algo Lab</title></head><body><div id="app"></div></body></html>', {
  url: 'https://byte-sized-algorithms.vercel.app/#/big-o/1',
  pretendToBeVisual: true,
  virtualConsole: vc,
});
const w = dom.window;
const globals = ['window','document','location','history','localStorage','sessionStorage','MutationObserver',
  'CustomEvent','Event','KeyboardEvent','MouseEvent','HTMLElement','HTMLInputElement','Node','Element','SVGElement',
  'getComputedStyle','requestAnimationFrame','cancelAnimationFrame','DOMParser','XMLSerializer','navigator','matchMedia'];
for (const k of globals) {
  try {
    let v = w[k];
    if (typeof v === 'function' && ['getComputedStyle','requestAnimationFrame','cancelAnimationFrame','matchMedia'].includes(k)) v = v.bind(w);
    Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  } catch (e) { console.error('global fail', k, e.message); }
}
globalThis.scrollTo = () => {};
w.scrollTo = () => {};
const mmStub = (q) => ({ matches: false, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
if (typeof w.matchMedia !== 'function') w.matchMedia = mmStub;
Object.defineProperty(globalThis, 'matchMedia', { value: (q) => w.matchMedia(q), configurable: true, writable: true });
class RO { observe() {} unobserve() {} disconnect() {} }
globalThis.ResizeObserver = RO; w.ResizeObserver = RO;
class IO { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
globalThis.IntersectionObserver = IO; w.IntersectionObserver = IO;
// jsdom 无 canvas：提供 measureText 桩，供场景文本测量
w.HTMLCanvasElement.prototype.getContext = function () {
  return { measureText: (t) => ({ width: String(t).length * 7 }), font: '', fillText() {}, clearRect() {} };
};
process.on('unhandledRejection', (e) => { console.error('[unhandledRejection]', String(e && e.message || e).slice(0, 200)); });

const imp = (f) => import(pathToFileURL(path.join(dir, f)).href);

// ---- 翻译字典（zh-Hans）：ui 为共享扁平字典；课程文件 default = {lessonId: {en: zh}} ----
const zhShared = {};
const zhScoped = {};
{
  const ui = await imp('zh-Hans-ui-CTehGZnH.js');
  Object.assign(zhShared, ui.default);
  for (const f of ['zh-Hans-basics-Cb8FchDV.js','zh-Hans-structures-Do9nfJJT.js','zh-Hans-techniques-BWCL5G7A.js']) {
    const m = await imp(f);
    for (const [lid, dict] of Object.entries(m.default)) {
      zhScoped[lid] = { ...(zhScoped[lid] || {}), ...dict };
    }
  }
}
console.error('zh shared:', Object.keys(zhShared).length, 'scoped lessons:', Object.keys(zhScoped).length);

// 复刻 index bundle 的翻译遍历逻辑（可译键 o / 跳过键 s）
const TR_KEYS = new Set(['label','title','kind','body','text','note','notes','detail','value','say','says','answer','values','marks','chips']);
const SKIP_KEYS = new Set(['at','over','start','icon','tone','meter','active','step']);
let curLesson = null;
const zh = (s) => {
  if (typeof s !== 'string') return s;
  const scoped = curLesson && zhScoped[curLesson];
  if (scoped && scoped[s] !== undefined) return scoped[s];
  return zhShared[s] !== undefined ? zhShared[s] : s;
};
function tr(e, on = false) {
  if (typeof e === 'string') return on ? zh(e) : e;
  if (Array.isArray(e)) return e.map((x) => tr(x, on));
  if (e && typeof e === 'object') {
    const r = {};
    for (const [k, v] of Object.entries(e)) r[k] = tr(v, on ? !SKIP_KEYS.has(k) : TR_KEYS.has(k));
    return r;
  }
  return e;
}

// ---- 纯数据序列化（函数记为标记）----
function plain(e, depth = 0) {
  if (depth > 14) return '[deep]';
  if (typeof e === 'function') return '[function]';
  if (Array.isArray(e)) return e.map((x) => plain(x, depth + 1));
  if (e && typeof e === 'object') {
    const r = {};
    for (const [k, v] of Object.entries(e)) r[k] = plain(v, depth + 1);
    return r;
  }
  if (typeof e === 'number' && !Number.isFinite(e)) return String(e);
  return e;
}

// ---- 导入主 bundle（会挂载应用）----
const indexMod = await imp('index-BKyL8mWK.js');
await new Promise((r) => setTimeout(r, 1500));
fs.writeFileSync(path.join(dir, 'app-rendered.html'), dom.window.document.documentElement.outerHTML);
console.error('app html bytes:', dom.window.document.documentElement.outerHTML.length);

// ---- 从 index 源码提取章节注册表 / 语言表 / 分组 ----
const idxSrc = fs.readFileSync(path.join(dir, 'index-BKyL8mWK.js'), 'utf8');
const chapMatch = idxSrc.match(/var e=\(e,t=null\)=>\(\{title:e,id:t\}\),t=(\{chapters:\[[\s\S]*?\]\}),n=t\.chapters\.reduce/);
const e = (t, n = null) => ({ title: t, id: n });
const chapters = eval('(' + chapMatch[1] + ')').chapters;
const langMatch = idxSrc.match(/f=(\[\{code:`en`[\s\S]*?\}\]),/);
let languages = [];
try { languages = eval('(' + langMatch[1].replace(/`/g, '"') + ')'); } catch (e) { console.error('lang parse fail', e.message); }
const groupMatch = [...idxSrc.matchAll(/\{name:`(basics|structures|techniques)`,chapters:(\[[^\]]*\]),load:/g)];
const groups = groupMatch.map((m) => ({ name: m[1], chapters: eval('(' + m[2].replace(/`/g, '"') + ')') }));

// ---- 课程 chunk ----
const chunks = ['basics-D71IzsaR.js','structures-Cs3hQIWB.js','techniques-x3qS0Y78.js'];
const lessons = [];
const problems = [];
for (const cf of chunks) {
  const mod = await imp(cf);
  const arr = mod.default;
  console.error(cf, 'lessons:', arr.length);
  for (const L of arr) {
    curLesson = L.id;
    const rec = { id: L.id, title: L.title, chunk: cf, stepCount: L.steps.length };
    // 场景 aria 描述
    try {
      const host = document.createElement('div');
      const sc = L.createScene(host);
      const svg = host.querySelector('svg.scene') || host.querySelector('svg');
      rec.vizLabel = svg ? (svg.getAttribute('aria-label') || '') : '';
      rec.vizSvgClass = svg ? svg.getAttribute('class') : '';
      try { sc.destroy(); } catch {}
    } catch (e) { rec.vizLabel = ''; problems.push([L.id, 'scene', e.message]); }
    // 卡片（代码面板 / 测验 / 计数器等）
    rec.cards = [];
    const stub = {
      lesson: L, index: 0, scene: { show() {}, destroy() {} },
      go() {}, next() {}, back() {}, open() {}, nextLesson: () => null,
    };
    for (const [ci, factory] of (L.cards || []).entries()) {
      try {
        const card = typeof factory === 'function' ? factory(stub) : factory;
        const el = card && card.el;
        if (el) {
          rec.cards.push({
            i: ci,
            cls: el.className || '',
            html: el.outerHTML,
            text: el.textContent.replace(/\s+/g, ' ').trim(),
          });
        } else {
          rec.cards.push({ i: ci, note: 'no el', keys: card ? Object.keys(card) : [] });
        }
      } catch (e) { rec.cards.push({ i: ci, error: e.message }); problems.push([L.id, 'card' + ci, e.message]); }
    }
    // 步骤纯数据 + 中文镜像
    rec.steps = L.steps.map((s) => plain(s));
    rec.stepsZh = L.steps.map((s) => tr(plain(s)));
    rec.titleZh = zh(L.title);
    // 其余顶层字段
    rec.otherKeys = Object.keys(L).filter((k) => !['id','title','createScene','cards','steps'].includes(k));
    for (const k of rec.otherKeys) rec[k] = plain(L[k]);
    lessons.push(rec);
  }
}

// ---- 章节归属 ----
curLesson = null;
const chapOf = {};
for (const c of chapters) for (const l of c.lessons) chapOf[l.id] = c.title;
for (const rec of lessons) rec.chapter = chapOf[rec.id] || null;

const out = {
  meta: {
    site: 'https://byte-sized-algorithms.vercel.app/',
    name: 'Algo Lab',
    extractedAt: new Date().toISOString(),
    method: 'jsdom 执行原始 Vite bundle（index/basics/structures/techniques/scene），卡片经工厂实例化取 DOM；中文来自官方 zh-Hans 翻译 chunk',
    lessonCount: lessons.length,
    chapterCount: chapters.length,
    stepTotal: lessons.reduce((a, l) => a + l.stepCount, 0),
    bundles: ['index-BKyL8mWK.js','basics-D71IzsaR.js','structures-Cs3hQIWB.js','techniques-x3qS0Y78.js','scene-BZ2kI7q5.js','scene-CIc0CAPu.js','zh-Hans-basics-Cb8FchDV.js','zh-Hans-structures-Do9nfJJT.js','zh-Hans-techniques-BWCL5G7A.js','zh-Hans-ui-CTehGZnH.js'],
  },
  chapters: chapters.map((c) => ({ title: c.title, titleZh: zh(c.title), lessons: c.lessons.map((l) => ({ id: l.id, title: l.title, titleZh: zh(l.title) })) })),
  groups, languages,
  lessons,
  problems,
};
fs.writeFileSync(path.join(dir, 'algolab-courses.json'), JSON.stringify(out, null, 1));
console.error('DONE lessons=', lessons.length, 'steps=', out.meta.stepTotal, 'problems=', problems.length);
console.error(JSON.stringify(problems.slice(0, 30), null, 1));
process.exit(0);