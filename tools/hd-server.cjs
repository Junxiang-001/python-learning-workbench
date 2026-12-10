#!/usr/bin/env node
/* ============================================================
 * 高清助手 · Python 学习工作台（零依赖，Node 单文件）
 * ------------------------------------------------------------
 * 为什么需要它：B 站把外链嵌入播放器锁死在 360P（登录也没用，
 * 详见 research/2026-11-26-bilibili-hd.md）。原生高清流浏览器能直接播
 * （html5 平台的 MP4 无防盗链），但流地址 API 拒绝浏览器跨域调用，
 * 所以由本进程在服务端代取一次地址，视频流量仍由浏览器直连 CDN。
 *
 * 用法：  node tools/hd-server.cjs [--port=8765]
 *         或双击项目根目录的「启动高清助手.bat」
 * 1080P： 把自己的 SESSDATA 写进 tools/hd-cookie.txt（一行即可）。
 *         这是账号凭据：只存本机、勿提交勿分享（已进 .gitignore）。
 *         不写也能用：未登录试看档 720P/1080P（逐集不同）。
 * 安全：  只绑 127.0.0.1；只接受合法 bvid/page；上游主机写死。
 * ============================================================ */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");

const WEB_ROOT = path.resolve(__dirname, '..');
const WEB_ASSETS = new Set([
  'index.html', 'style.css', 'enhancements.css', 'dashboard-refresh.css', 'theme.css',
  'dev-overlay.js', 'data-mindmap.js', 'data-content.js', 'data-memory.js',
  'data-videos.js', 'data-lessons.js', 'dashboard.js', 'enhancements.js', 'backup.js',
  'hd.js', 'app.js', 'pyexec.js', 'exercises-bank.js', 'exercises.js', 'lesson.js',
  'review.js', 'method.js', 'fun.js',
]);
const WEB_TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };

const VERSION = 2;
const SERVICE_NAME = 'python-learning-workbench';

async function isWorkbenchRunning(base) {
  try {
    const response = await fetch(base + '/ping', { signal: AbortSignal.timeout(1500) });
    const status = await response.json();
    return response.ok && status.ok === true && status.service === SERVICE_NAME;
  } catch {
    return false;
  }
}
const DEFAULT_PORT = 8765;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const VIEW_TTL = 24 * 3600 * 1000;    // page→cid 映射几乎不变
const STREAM_TTL = 30 * 60 * 1000;    // CDN 地址有效期约 2h，留足余量

function validBvid(s) { return typeof s === "string" && /^BV[0-9A-Za-z]{10}$/.test(s); }
function validPage(n) { return Number.isInteger(n) && n >= 1 && n <= 1000; }
function qnLabel(qn) {
  return { 16: "360P", 32: "480P", 64: "720P", 80: "1080P", 112: "1080P+", 116: "1080P60", 120: "4K", 125: "HDR", 126: "杜比视界", 127: "8K" }[qn] || ("qn" + qn);
}
function buildViewUrl(bvid) { return "https://api.bilibili.com/x/web-interface/view?bvid=" + bvid; }
function buildPlayurlUrl(bvid, cid) {
  /* platform=html5 + fnval=1 → 直链 MP4（无 Referer 防盗链，<video> 可播）；
   * try_look=1 → 未登录试看档（通常 720P）；qn=116 → 登录时尽量拿高。 */
  return "https://api.bilibili.com/x/player/playurl?bvid=" + bvid + "&cid=" + cid + "&qn=116&fnval=1&platform=html5&try_look=1";
}
/* 接受纯 SESSDATA 值，或整段 Cookie 字符串（从中抽出 SESSDATA） */
function extractSessdata(text) {
  const t = String(text == null ? "" : text).trim();
  const m = t.match(/SESSDATA=([^;\s]+)/);
  if (m) return m[1];
  return t && !t.includes("=") && !t.includes(";") ? t : "";
}
class Cache {
  constructor(ttl) { this.ttl = ttl; this.map = new Map(); }
  get(k) {
    const hit = this.map.get(k);
    if (!hit) return null;
    if (Date.now() - hit.at > this.ttl) { this.map.delete(k); return null; }
    return hit.value;
  }
  set(k, v) { this.map.set(k, { at: Date.now(), value: v }); }
}
function parsePort(argv) {
  for (const a of argv) {
    const m = /^--port=(\d+)$/.exec(a);
    if (m) { const n = Number(m[1]); if (n >= 1 && n <= 65535) return n; }
  }
  return DEFAULT_PORT;
}

async function fetchJson(url, cookie) {
  const headers = { "User-Agent": UA };
  if (cookie) headers.Cookie = "SESSDATA=" + cookie;
  const r = await fetch(url, { headers });
  if (!r.ok) throw new Error("上游 HTTP " + r.status + "（可能触发风控，稍后再试）");
  const j = await r.json();
  if (!j || j.code !== 0) throw new Error("上游 code " + (j && j.code) + ": " + (j && j.message));
  return j.data;
}

function createApp(opts) {
  opts = opts || {};
  const viewCache = new Cache(VIEW_TTL);
  const streamCache = new Cache(STREAM_TTL);
  const cookieFile = opts.cookieFile || path.join(__dirname, "hd-cookie.txt");
  let cookieMtime = -1, cookie = "";
  function currentCookie() {
    try {
      const st = fs.statSync(cookieFile);
      if (st.mtimeMs !== cookieMtime) {
        cookieMtime = st.mtimeMs;
        cookie = extractSessdata(fs.readFileSync(cookieFile, "utf8"));
      }
    } catch (e) { cookie = ""; cookieMtime = -1; }
    return cookie;
  }
  async function streamFor(bvid, page) {
    const ck = currentCookie();
    const key = bvid + ":" + page + ":" + (ck ? "login" : "guest");
    const hit = streamCache.get(key);
    if (hit) return Object.assign({ fromCache: true }, hit);
    let view = viewCache.get(bvid);
    if (!view) { view = await fetchJson(buildViewUrl(bvid), ck); viewCache.set(bvid, view); }
    const pg = (view.pages || []).find(p => p.page === page);
    if (!pg) { const e = new Error("该视频没有 P" + page + "（共 " + (view.videos || (view.pages || []).length) + " P）"); e.status = 404; throw e; }
    const data = await fetchJson(buildPlayurlUrl(bvid, pg.cid), ck);
    const durl = data.durl && data.durl[0];
    if (!durl || !durl.url) throw new Error("上游未返回可播流（该集可能不开放试看）");
    const out = {
      bvid, page, title: pg.part || "",
      url: durl.url, backup_url: durl.backup_url || [],
      quality: data.quality, qualityLabel: qnLabel(data.quality),
      accept_quality: data.accept_quality || [], accept_description: data.accept_description || [],
      timelength: data.timelength || 0, login: !!ck,
      fetchedAt: Date.now(), expires: Date.now() + STREAM_TTL
    };
    streamCache.set(key, out);
    return out;
  }
  function sendJson(res, status, obj) {
    const body = JSON.stringify(obj);
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    });
    res.end(body);
  }
  function handler(req, res) {
    let u;
    try { u = new URL(req.url, "http://127.0.0.1"); } catch (e) { return sendJson(res, 400, { error: "bad url" }); }
    if (u.pathname === '/ping' || u.pathname === '/stream') {
      const host = `127.0.0.1:${req.socket.localPort}`;
      const origin = req.headers.origin;
      const site = req.headers['sec-fetch-site'];
      if (req.headers.host !== host || (origin && origin !== `http://${host}`) ||
          (site && site !== 'same-origin' && site !== 'none')) {
        return sendJson(res, 403, { error: '请从本机工作台访问' });
      }
      if (req.method !== 'GET') return sendJson(res, 405, { error: '仅支持 GET' });
    }
    if (u.pathname === '/ping') return sendJson(res, 200, { ok: true, service: SERVICE_NAME, version: VERSION, login: !!currentCookie() });
    if (u.pathname === "/stream") {
      const bvid = u.searchParams.get("bvid");
      const page = Number(u.searchParams.get("page"));
      if (!validBvid(bvid) || !validPage(page)) return sendJson(res, 400, { error: "bvid/page 不合法" });
      streamFor(bvid, page)
        .then(d => sendJson(res, 200, d))
        .catch(e => sendJson(res, e.status || 502, { error: String(e && e.message || e) }));
      return;
    }
    const asset = u.pathname === '/' ? 'index.html' : u.pathname.slice(1);
    if (req.method === 'GET' && WEB_ASSETS.has(asset)) {
      fs.readFile(path.join(WEB_ROOT, asset), (error, body) => {
        if (error) return sendJson(res, 404, { error: '工作台文件未找到' });
        res.writeHead(200, {
          'Content-Type': WEB_TYPES[path.extname(asset)] + '; charset=utf-8',
          'Cache-Control': 'no-cache',
          'X-Content-Type-Options': 'nosniff',
        });
        res.end(body);
      });
      return;
    }
    sendJson(res, 404, { error: "not found" });
  }
  return { handler, streamFor, currentCookie, viewCache, streamCache };
}

if (require.main === module) {
  const port = parsePort(process.argv.slice(2));
  const app = createApp();
  const server = http.createServer(app.handler);
  const base = 'http://127.0.0.1:' + port;
  const workbenchUrl = base + '/#notes';
  const openOnStart = process.platform === 'win32' && process.argv.includes('--open');
  const openWorkbench = () => require('node:child_process').execFile('explorer.exe', [workbenchUrl], () => {});
  server.on('error', async error => {
    if (error.code === 'EADDRINUSE' && openOnStart && await isWorkbenchRunning(base)) {
      openWorkbench();
      return;
    }
    console.error('工作台启动失败：' + error.message);
    process.exitCode = 1;
  });
  server.listen(port, '127.0.0.1', () => {
    console.log('Python 学习工作台已启动  ' + workbenchUrl);
    if (openOnStart) openWorkbench();
  });
}

module.exports = { VERSION, DEFAULT_PORT, validBvid, validPage, qnLabel, buildViewUrl, buildPlayurlUrl, extractSessdata, Cache, parsePort, createApp, isWorkbenchRunning };