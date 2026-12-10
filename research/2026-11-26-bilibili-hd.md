# B 站视频画质调研与原生高清方案（2026-11-26）

> 起因：用户反馈嵌入视频糊，且「我登录了呀」。本文记录实测证据与最终方案。
> 探测脚本已删，结论可用 `tools/hd-server.cjs` 复现（`node tools/hd-server.cjs` 后访问 /stream）。

## 一、嵌入播放器为什么糊（三重锁，全部实测）

1. **硬上限 360P，与登录无关。** 2026 版外链播放器 `player.html` 的 SetupPlayer 写死
   `channelKind = nano.ChannelKind.Embedded_Other`；core bundle（core.6dcbfdb4.js）里：
   ```js
   gt = { login:32, whiteEmbedded:32, otherEmbedded:16, ugcLogin:16, abrMax:64 }
   maxEmbeddedQn: embeddedEnv===2 ? 32 : embeddedEnv===3 ? 16 : null
   requestQuality: 超过 maxEmbeddedQn 直接 throw "Permission denied"
   ```
   非白名单域名（embeddedEnv=3）上限 **qn=16=360P**。白名单站也只有 480P。
   网上流传的「未登录 480P」是旧版播放器的说法，已过时。
2. **`high_quality=1` 参数已失效。** 新版 player.html 的 SEARCH_PARAM 白名单只有
   aid/cid/bvid/seasonId/episodeId/poster/autoplay/muted/t/p/page/danmaku/kind/refer，
   没有 high_quality——传了直接被忽略。
3. **登录态进不了跨站 iframe。** bilibili.com 种下的 Cookie（buvid3、b_nut 实测）
   不带 SameSite 属性 → 浏览器默认 Lax → 从 file:// 或 localhost 页面嵌 iframe 时
   根本不会发送登录 Cookie。所以「在 B 站登录了」对嵌入播放器无效。

结论：**iframe 嵌入这条路被 B 站锁死在 360P，客户端无解。**

## 二、原生视频流的实测可行性

| 探测项 | 结果 |
|---|---|
| `api.bilibili.com/x/player/playurl` 无 Origin 头（服务端调用） | 200，`try_look=1` 未登录可拿 **720P** MP4 |
| 同 API 带 Origin（null 或 localhost，即浏览器 fetch） | **403 风控页**，且响应无任何 CORS 头 → 浏览器直调死路 |
| `platform=pc` 的 CDN 流 | 有 Referer 防盗链：无 Referer / localhost → 403 |
| **`platform=html5` 的 CDN 流** | **无防盗链**：无 Referer / 任意 Referer 均 206 → `<video>` 可直接播 |
| 主站视频页 X-Frame-Options / CSP | 无（但 Cookie SameSite 问题仍在，iframe 主站也没登录态） |
| 源视频分辨率（view API） | 1920×1080 → 登录后最高 1080P，无需大会员 |

## 三、最终方案：可选「高清助手」（零依赖 Node 单文件）

浏览器拿不到流地址（CORS+风控），但**服务端一个普通 fetch 就能拿到**；
拿到地址后视频字节由浏览器直连 CDN（html5 流无防盗链），助手不过视频流量。

- `tools/hd-server.cjs`：绑定 127.0.0.1:8765，`/ping` 探活、`/stream?bvid=&page=` 返回流地址。
  - view API 缓存 24h（page→cid），流地址缓存 30min（CDN URL 有效期约 2h）。
  - 未登录：`try_look=1` → 720P；把 SESSDATA 写进 `tools/hd-cookie.txt` → 最高 1080P。
  - 只接受合法 bvid/page，上游主机写死，无任意代理（防 SSRF）。
- `hd.js`：页面启动探测 /ping（900ms 超时）。在线 → 原生 `<video>` + 画质徽标；
  离线或流加载失败 → 自动回退嵌入播放器。**双击 index.html 的零配置体验不变。**
- `启动高清助手.bat`：Windows 双击即开（本项目用户习惯双击）。

## 四、诚实的边界

- 试看档逐集不同：实测 P7/P50/P100 → 1080P，P2/P164 → 720P（qn=116 请求，返回什么播什么，
  播放器右上角徽标显示实际档位）。SESSDATA 登录后稳定 1080P（源就是 1080P）。
- 个别视频可能不开放试看 → 该集流加载失败，页面自动回退嵌入播放器。
- 1080P 稳定档需要用户自己的 SESSDATA（账号凭据）：只存本机、已进 .gitignore、README 有警示。
- 流地址约 2h 过期，助手缓存 30min 自动重取；页面长时间挂着不刷新可能遇到过期，切换集数即恢复。
- 本方案不绕过任何付费墙：1080P 是该视频对普通登录用户免费开放的档位。