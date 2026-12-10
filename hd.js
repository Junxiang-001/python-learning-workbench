/* ============================================================
 * 高清模式客户端（加载顺序在 app.js 之前）
 * ------------------------------------------------------------
 * 探测本机「高清助手」（tools/hd-server.cjs，双击 启动高清助手.bat）：
 *   在线 → app.js 用原生 <video> 播 B 站 CDN 的 MP4（720P/1080P）；
 *   离线 / 流加载失败 → 一切照旧回退嵌入播放器。
 * 不探测到助手时本模块零副作用，双击 index.html 的用法完全不变。
 * ============================================================ */
(function () {
  "use strict";
  // The offline file build does not request the loopback service.
  var localWorkbench = location.protocol === 'http:' && location.hostname === '127.0.0.1';

  function fetchWithTimeout(url, ms) {
    if (typeof fetch !== "function") return Promise.reject(new Error("no fetch"));
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, ms) : null;

    return fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok || (j && j.error)) throw new Error((j && j.error) || ("HTTP " + r.status));
        return j;
      });
    }).finally(function () { if (timer) clearTimeout(timer); });
  }

  window.HD = {
    available: false,
    probed: false,
    probe: async function () {
      try {
        const status = localWorkbench ? await fetchWithTimeout('/ping', 2000) : null;
        this.available = status?.ok === true && status.service === 'python-learning-workbench';
      } catch {
        this.available = false;
      }
      this.probed = true;
      return this.available;
    },
    stream: function (bvid, page) {
      return fetchWithTimeout('/stream?bvid=' + encodeURIComponent(bvid) + '&page=' + encodeURIComponent(page), 10000);
    }
  };
})();