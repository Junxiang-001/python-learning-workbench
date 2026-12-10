/* 高清助手测试：node --test tools/hd-server.test.cjs
 * 离线单测默认跑；联网集成测试需 HD_LIVE=1（会真实请求 B 站 API）。 */
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { validBvid, validPage, qnLabel, buildPlayurlUrl, extractSessdata, Cache, parsePort, createApp } = require("./hd-server.cjs");

test("bvid 校验：合法 BV 号通过，注入/畸形拒绝", () => {
  assert.ok(validBvid("BV1qW4y1a7fU"));
  assert.ok(!validBvid("BV1qW4y1a7f"));        // 短一位
  assert.ok(!validBvid("av170001"));
  assert.ok(!validBvid("BV1qW4y1a7fU&x=1"));   // 注入
  assert.ok(!validBvid(""));
  assert.ok(!validBvid(null));
});

test("page 校验：1..1000 整数", () => {
  assert.ok(validPage(1)); assert.ok(validPage(164));
  assert.ok(!validPage(0)); assert.ok(!validPage(-3));
  assert.ok(!validPage(1.5)); assert.ok(!validPage(NaN));
  assert.ok(!validPage(1001)); assert.ok(!validPage("2"));
});

test("qnLabel 覆盖常见档位", () => {
  assert.equal(qnLabel(16), "360P");
  assert.equal(qnLabel(64), "720P");
  assert.equal(qnLabel(80), "1080P");
  assert.equal(qnLabel(120), "4K");
  assert.equal(qnLabel(999), "qn999");
});

test("playurl 构造：html5 平台 + MP4 + 试看档", () => {
  const u = buildPlayurlUrl("BV1qW4y1a7fU", 1572017681);
  assert.ok(u.startsWith("https://api.bilibili.com/x/player/playurl?"));
  assert.ok(u.includes("platform=html5"));
  assert.ok(u.includes("fnval=1"));
  assert.ok(u.includes("try_look=1"));
  assert.ok(u.includes("cid=1572017681"));
});

test("extractSessdata：纯值 / 整段 Cookie / 垃圾输入", () => {
  assert.equal(extractSessdata("abc%2C123"), "abc%2C123");
  assert.equal(extractSessdata("buvid3=xx; SESSDATA=abc%2C123; bili_jct=yy"), "abc%2C123");
  assert.equal(extractSessdata("  SESSDATA=abc ; path=/  "), "abc");
  assert.equal(extractSessdata(""), "");
  assert.equal(extractSessdata(null), "");
  assert.equal(extractSessdata("buvid3=xx; bili_jct=yy"), "");  // 没有 SESSDATA
});

test("Cache：TTL 内命中，过期失效", () => {
  const c = new Cache(50);
  c.set("k", { v: 1 });
  assert.deepEqual(c.get("k"), { v: 1 });
  const realNow = Date.now;
  Date.now = () => realNow() + 100;   // 快进 100ms > 50ms TTL
  try { assert.equal(c.get("k"), null); } finally { Date.now = realNow; }
});

test("parsePort：--port=N 与回退默认", () => {
  assert.equal(parsePort(["--port=9000"]), 9000);
  assert.equal(parsePort([]), 8765);
  assert.equal(parsePort(["--port=0"]), 8765);
  assert.equal(parsePort(["--port=abc"]), 8765);
});

test("createApp：/ping 与参数校验（离线，不请求上游）", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hd-test-"));
  const cookieFile = path.join(tmp, "hd-cookie.txt");
  const app = createApp({ cookieFile });
  const http = require("node:http");
  const server = http.createServer(app.handler);
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  try {
    const ping = await (await fetch(`http://127.0.0.1:${port}/ping`)).json();
    assert.equal(ping.ok, true);
    assert.equal(ping.login, false);
    assert.equal((await fetch(`http://127.0.0.1:${port}/stream?bvid=bad&page=1`)).status, 400);
    assert.equal((await fetch(`http://127.0.0.1:${port}/stream?bvid=BV1qW4y1a7fU&page=0`)).status, 400);
    assert.equal((await fetch(`http://127.0.0.1:${port}/nope`)).status, 404);
    // 写入 cookie 文件后 /ping 应报告登录态（mtime 变化即重读）
    fs.writeFileSync(cookieFile, "SESSDATA=fake_for_test");
    const ping2 = await (await fetch(`http://127.0.0.1:${port}/ping`)).json();
    assert.equal(ping2.login, true);
  } finally {
    server.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("高清入口同源提供工作台和客户端，不暴露其他文件", async () => {
  const server = require('node:http').createServer(createApp().handler);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const entry = await fetch(base);
    assert.equal(entry.status, 200);
    assert.match(await entry.text(), /id="videoTheater"/);
    const script = await fetch(base + '/hd.js?v=test');
    assert.match(script.headers.get('content-type') || '', /javascript/);
    assert.match(await script.text(), /window\.HD/);
    assert.equal((await fetch(base + '/tools/hd-cookie.txt')).status, 404);
  } finally { server.close(); }
});

test('重复打开只复用本项目的本机助手，拒绝其他页面调用接口', async () => {
  const server = require('node:http').createServer(createApp().handler);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const response = await fetch(base + '/ping', { headers: { Origin: 'https://example.test' } });
    assert.equal(response.status, 403);
    assert.equal(response.headers.get('access-control-allow-origin'), null);
    assert.equal(await require('./hd-server.cjs').isWorkbenchRunning(base), true);
  } finally { server.close(); }
});

test("联网集成：真实取流 ≥720P（HD_LIVE=1 时运行）", { skip: !process.env.HD_LIVE }, async () => {
  const app = createApp({ cookieFile: path.join(os.tmpdir(), "hd-live-none-" + Date.now() + ".txt") });
  const http = require("node:http");
  const server = http.createServer(app.handler);
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  try {
    const r = await fetch(`http://127.0.0.1:${port}/stream?bvid=BV1qW4y1a7fU&page=2`);
    const j = await r.json();
    assert.equal(r.status, 200, JSON.stringify(j));
    assert.ok(j.url.includes("bilivideo.com"), "流地址应指向 B 站 CDN");
    assert.ok(j.quality >= 64, "未登录试看应 ≥720P，实际 " + j.quality);
    // html5 流无防盗链：不带 Referer 也能取到字节
    const v = await fetch(j.url, { headers: { Range: "bytes=0-1023" } });
    assert.ok(v.status === 206 || v.status === 200, "CDN 应可直连，实际 " + v.status);
    await v.arrayBuffer();
    // 二次请求应命中缓存
    const j2 = await (await fetch(`http://127.0.0.1:${port}/stream?bvid=BV1qW4y1a7fU&page=2`)).json();
    assert.equal(j2.fromCache, true);
  } finally { server.close(); }
});