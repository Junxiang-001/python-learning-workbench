/* 生成 data-videos.js：章节 → B站视频映射
 * 运行：node tools/build-videos.js
 * 数据源：research/ 下的 B站官方 pagelist JSON（api.bilibili.com/x/player/pagelist）
 * 映射关系经 2026-11-25 调研核实（research/视频映射方案.md，主 agent 已抽查 API 原文）。
 * 生成文件请勿手改；改映射改这里再重新生成。
 */
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");

const readPages = f => JSON.parse(fs.readFileSync(path.join(ROOT, "research", f), "utf8").replace(/^\uFEFF/, "")).data;
const main = readPages("bv1qw4y1a7fu-pagelist.json");
const byPage = new Map(main.map(x => [x.page, x]));

/* 主课程分P标题清洗：去掉「第X阶段-第X章-NN-」公共前缀 */
const clean = t => t.replace(/^第[一二三]阶段-(?:第[一二三四五六七八九十]+章-)?\d+-/, "");

/* 章节 → 主课程分P区间（BV1qW4y1a7fU，164P，已逐条对照 API 原文） */
const RANGES = {
  ch01: [[1, 13]],
  ch02: [[14, 22]],
  ch03: [[23, 28]],
  ch04: [[29, 37]],
  ch05: [[38, 50]],
  ch06: [[51, 61]],
  ch07: [[62, 72], [80, 80]],
  ch08: [[73, 79]],
  ch09: [[81, 84], [164, 164]],
  ch10: [[85, 90]],
  ch11: [[91, 98]],
  ch12: [[111, 117]],
  ch13: [[118, 123]],
  ch14: [[154, 159]],
  ch15: [[162, 163]],
  ch16: [[127, 138]],
  ch17: [[99, 110]],
  ch18: [[124, 126], [61, 61], [90, 90], [98, 98], [138, 138]],
};
/* 选学标记：拓展/回顾/其他章的综合案例 */
const OPT = {
  ch01: [1, 5, 6, 12],
  ch07: [80],
  ch18: [61, 90, 98, 138],
};
/* 建议起播页（跳过导学） */
const START = { ch01: 2 };

/* 补充视频：主课程缺口（均经 API 验证存在） */
const EXTRAS = {
  ch10: [{ bv: "BV1sHU9BmEne", pages: [110, 111, 112], why: "主课程没单讲 with 上下文管理器，2025 新版这三节补上" }],
  ch13: [{ bv: "BV1nupdzPEbG", pages: [1], why: "类属性 / 类方法 / 静态方法，主课程缺失，14 分钟讲透" }],
  ch15: [{ bv: "BV1sHU9BmEne", pages: [134, 135], why: "正则分组与数据清洗实战，比主课程两节更深" }],
  ch16: [{ bv: "BV1i2dZBaEaF", pages: [1], why: "SQLite 零安装，适合本地金融数据；主课程只讲 MySQL" }],
};
const extraCache = {};
function extraInfo(bv, page) {
  if (!extraCache[bv]) extraCache[bv] = readPages(`${bv}-pagelist.json`);
  const hit = extraCache[bv].find(x => x.page === page);
  if (!hit) throw new Error(`${bv} P${page} 不存在`);
  return { title: hit.part, d: hit.duration };
}

const out = {};
for (const [ch, ranges] of Object.entries(RANGES)) {
  const pages = [];
  for (const [a, b] of ranges) {
    for (let p = a; p <= b; p++) {
      const src = byPage.get(p);
      if (!src) throw new Error(`主课程缺 P${p}`);
      const item = { p, t: clean(src.part), d: src.duration };
      if ((OPT[ch] || []).includes(p)) item.opt = true;
      pages.push(item);
    }
  }
  const extras = [];
  for (const ex of EXTRAS[ch] || []) {
    for (const p of ex.pages) {
      const info = extraInfo(ex.bv, p);
      extras.push({ bvid: ex.bv, page: p, title: info.title, d: info.d, why: ex.why });
    }
  }
  out[ch] = { start: START[ch] || ranges[0][0], pages, extras };
}

const header = `/* 章节视频映射 —— 生成文件，请勿手改。
 * 重新生成：node tools/build-videos.js
 * 主课程：黑马程序员《零基础财务Python数据分析》（BV1qW4y1a7fU，164P，1080P）
 * 嵌入：player.bilibili.com/player.html?bvid=...&page=N（未登录可播，已实测）
 * 限制：外链画质受限，UI 需提供「去 B 站观看」兜底链接。
 */
`;
const body = `const VIDEO_COURSE = {
  bvid: "BV1qW4y1a7fU",
  title: "黑马程序员《零基础财务Python数据分析》（164节全）",
  url: "https://www.bilibili.com/video/BV1qW4y1a7fU/"
};
const CHAPTER_VIDEOS = ${JSON.stringify(out, null, 1)};
`;
fs.writeFileSync(path.join(ROOT, "data-videos.js"), header + body, "utf8");

/* 自检输出 */
let total = 0;
for (const [ch, v] of Object.entries(out)) {
  const sec = v.pages.reduce((s, p) => s + p.d, 0);
  total += v.pages.length;
  console.log(`${ch}: ${v.pages.length}P · ${Math.round(sec / 60)}min · 起播P${v.start} · 补充${v.extras.length}条`);
}
console.log(`共 ${Object.keys(out).length} 章 / ${total} 个主课程分P引用`);
for (const [ch, v] of Object.entries(out)) {
  for (const ex of v.extras) console.log(`  补充 ${ch}: ${ex.bvid} P${ex.page} [${ex.title}] ${Math.round(ex.d / 60)}min`);
}