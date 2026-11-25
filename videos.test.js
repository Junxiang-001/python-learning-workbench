/* 章节视频映射测试：node videos.test.js
 * 关键断言：18 章全覆盖、分P号合法、补充视频结构完整、关键映射抽查。
 * 数据源是 B 站官方 pagelist（research/*.json），映射改动后必须重跑。
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = __dirname;
const context = { console, assert };
context.globalThis = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root, 'data-content.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(root, 'data-videos.js'), 'utf8'), context);

vm.runInContext(`
  assert.ok(typeof CHAPTER_VIDEOS === "object", "CHAPTER_VIDEOS 应当存在");
  assert.equal(VIDEO_COURSE.bvid, "BV1qW4y1a7fU", "主课程 BV 号");

  // 18 章全覆盖
  for (const ch of CHAPTERS) {
    const cv = CHAPTER_VIDEOS[ch.id];
    assert.ok(cv, ch.id + " 缺视频映射");
    assert.ok(Array.isArray(cv.pages) && cv.pages.length > 0, ch.id + " 分P列表为空");
    const seen = new Set();
    for (const p of cv.pages) {
      assert.ok(Number.isInteger(p.p) && p.p >= 1 && p.p <= 164, ch.id + " 分P号越界: " + p.p);
      assert.ok(!seen.has(p.p), ch.id + " 分P重复: " + p.p);
      seen.add(p.p);
      assert.ok(typeof p.t === "string" && p.t.length > 0, ch.id + " P" + p.p + " 缺标题");
      assert.ok(!/第[一二三]阶段-/.test(p.t), ch.id + " P" + p.p + " 标题未清洗: " + p.t);
      assert.ok(Number.isInteger(p.d) && p.d > 0, ch.id + " P" + p.p + " 时长非法");
    }
    assert.ok(seen.has(cv.start), ch.id + " 起播页不在列表内: " + cv.start);
    for (const ex of cv.extras || []) {
      assert.ok(/^BV1[A-Za-z0-9]{9}$/.test(ex.bvid), ch.id + " 补充视频 BV 号非法: " + ex.bvid);
      assert.ok(Number.isInteger(ex.page) && ex.page >= 1, ch.id + " 补充视频分P非法");
      assert.ok(typeof ex.title === "string" && ex.title.length > 0, ch.id + " 补充视频缺标题");
      assert.ok(typeof ex.why === "string" && ex.why.length > 0, ch.id + " 补充视频缺推荐理由");
      assert.ok(Number.isInteger(ex.d) && ex.d > 0, ch.id + " 补充视频时长非法");
    }
  }

  // 关键映射抽查（对照 API 原文核实过的锚点）
  const anchors = [
    ["ch01", 7, "HelloWorld"],      // 第一个程序
    ["ch09", 164, "递归"],           // 2024-06 补录的递归
    ["ch14", 155, "装饰器"],         // 第三阶段-02
    ["ch15", 163, "元字符"],         // 正则深入
    ["ch16", 131, "DDL"],           // SQL 基础
    ["ch17", 110, "GDP"],           // 动态柱状图
    ["ch18", 124, "文件读取"],       // 综合案例步骤1
  ];
  for (const [ch, p, kw] of anchors) {
    const hit = CHAPTER_VIDEOS[ch].pages.find(x => x.p === p);
    assert.ok(hit, ch + " 缺锚点 P" + p);
    assert.ok(hit.t.includes(kw), ch + " P" + p + " 标题应含「" + kw + "」，实际: " + hit.t);
  }

  // 必修总量（去掉选学后仍应覆盖课程主体）
  let core = 0;
  for (const cv of Object.values(CHAPTER_VIDEOS)) core += cv.pages.filter(p => !p.opt).length;
  assert.ok(core >= 120, "必修分P总量过少: " + core);
  globalThis.__coreCount = core;
`, context);

console.log("videos.test.js: 全部通过 ✓（18 章覆盖 / 分P合法 / 锚点抽查 / 必修 " + context.__coreCount + " 节）");