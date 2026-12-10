/* 浏览器级冒烟测试：用 jsdom 真实加载 index.html 并执行全部脚本。
 * 运行：node research/smoke.cjs
 * 验证：页面无运行时错误、章节指南/视频区渲染、视图切换、练习判分、深链、续读。
 */
const path = require('path');
const fs = require('fs');
const { JSDOM, VirtualConsole, requestInterceptor } = require(path.join(__dirname, 'node_modules', 'jsdom'));

/* 封闭测试：拦截一切外部 http(s) 请求（视频 iframe 的 B 站播放器脚本会在 jsdom 里崩溃，
 * 那是外部噪声不是工作台 bug）。本地 file:// 资源照常加载。 */
const blockExternal = requestInterceptor(async (request) => {
  if (/^https?:/i.test(request.url)) return new Response('', { headers: { 'Content-Type': 'text/html' } });
  return undefined;
});

const ROOT = path.join(__dirname, '..');
const errors = [];

function makeDom(hash, seed) {
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => {
    const msg = String(e && e.message || e);
    // jsdom 不实现导航/外部资源，这类噪音忽略
    if (/Not implemented|Could not load|external|css/i.test(msg)) return;
    errors.push('jsdomError: ' + msg + (e && e.detail ? '\n' + e.detail : ''));
  });
  vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));
  const url = 'file:///' + ROOT.replace(/\\/g, '/') + '/index.html' + (hash || '');
  return JSDOM.fromFile(path.join(ROOT, 'index.html'), {
    url,
    runScripts: 'dangerously',
    resources: { interceptors: [blockExternal] },
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(window) {
      // jsdom 视 file:// 为 opaque origin 禁用 localStorage（真实浏览器允许）。
      // 用内存 stub 模拟，应用逻辑照常跑。
      const mem = new Map(seed ? [['pystudy.v1', JSON.stringify(seed)]] : []);
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        value: {
          getItem: k => (mem.has(k) ? mem.get(k) : null),
          setItem: (k, v) => { mem.set(k, String(v)); },
          removeItem: k => { mem.delete(k); },
          clear: () => mem.clear(),
          key: i => [...mem.keys()][i] ?? null,
          get length() { return mem.size; }
        }
      });
      // jsdom 无 canvas 2d：给一个全能假上下文（图表画不出像素，但逻辑要能跑）
      const gradient = { addColorStop() {} };
      const ctx2d = new Proxy({}, {
        get(t, k) {
          if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => gradient;
          if (k === 'measureText') return () => ({ width: 0 });
          if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
          if (k === 'canvas') return null;
          if (!(k in t)) t[k] = function () {};
          return t[k];
        },
        set(t, k, v) { t[k] = v; return true; }
      });
      window.HTMLCanvasElement.prototype.getContext = function () { return ctx2d; };
      window.Element.prototype.scrollIntoView = function () {};
      window.HTMLElement.prototype.scrollIntoView = function () {};
      window.scrollTo = function () {};
      window.addEventListener('error', ev => errors.push('window.onerror: ' + ev.message + ' @ ' + (ev.filename || '') + ':' + ev.lineno));
    }
  });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
let passed = 0;
function ok(cond, label) {
  if (cond) { passed++; console.log('  ✓ ' + label); }
  else { console.error('  ✗ ' + label); process.exitCode = 1; }
}

(async () => {
  console.log('== 主页面加载 ==');
  const dom = await makeDom('');
  await sleep(1200);
  const w = dom.window, d = w.document;

  ok(errors.length === 0, '无运行时错误' + (errors.length ? '：\n' + errors.join('\n') : ''));
  ok(w.PythonExercises && w.PythonExercises.exercises.length === 88, '练习场加载 88 题');
  ok(typeof w.__wbChapterStats === 'function', '章节练习统计钩子已注册');
  ok(w.__wbChapterStats('ch09').total === 4, 'ch09 有 4 道练习（原先为 0）');
  ok(w.__wbChapterStats('ch18').total === 2, 'ch18 有 2 道练习（原先为 0）');

  console.log('== 章节学习页 ==');
  ok(d.querySelectorAll('#chapterGuide .cg-step').length === 4, '四步指南渲染');
  ok(/第0?1章/.test(d.querySelector('#noteTitle').textContent), '默认加载第1章');
  // 首页建议文案须与「互动课堂为主、视频选学」的现状一致
  const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  ok(!/看 5 分钟视频/.test(appSrc), '首页建议不再说「看视频」（已改为互动课堂）');
  ok(d.querySelector('#chapterVideos .cv-title').textContent.includes('零基础财务Python数据分析'), '视频区显示正确课程名');
  // 展开视频区（播放清单只在展开后渲染）
  d.querySelector('#cvToggle').click();
  await sleep(50);
  const items01 = [...d.querySelectorAll('#chapterVideos .cv-item')].map(b => b.textContent);
  ok(items01.length === 13, '第1章视频清单渲染 13 节（P1-13，含选学）');
  ok(items01.some(t => t.includes('P7') && t.includes('HelloWorld')), '第1章含 P7 HelloWorld');
  const iframe01 = d.querySelector('#chapterVideos .cv-player iframe');
  ok(iframe01 && iframe01.src.includes('player.bilibili.com') && iframe01.src.includes('page=2'), '页内播放器指向 B 站嵌入页（从 P2 必修开始）');
  d.querySelector('#cvToggle').click();
  await sleep(30);

  console.log('== 互动课堂（ch01）==');
  ok(d.querySelector('#chapterLesson .cl-step') !== null, '课堂步骤卡渲染');
  ok((d.querySelector('#chapterLesson .cl-say') || {}).textContent.length > 15, '文字讲解渲染（不再只有视频）');
  ok(d.querySelectorAll('#chapterLesson .cl-code .cl-line').length >= 1, '代码按行渲染');
  ok(d.querySelectorAll('#chapterLesson .cl-dot').length === 4, 'ch01 课堂 4 步进度点');
  ok(d.querySelector('#chapterGuide .cg-step[data-act="lesson"]') !== null, '指南第一步是互动课堂');
  // 预测问答：猜对 → 鼓励反馈
  d.querySelector('#chapterLesson .cl-opt[data-opt="0"]').click();
  await sleep(30);
  const fb = d.querySelector('#chapterLesson .cl-ask-fb');
  ok(fb && !fb.hidden && fb.textContent.includes('猜对了'), '预测问答反馈');
  // 运行 → 自动回放 → 跳过动画 → 完整输出 + 观察点
  d.querySelector('#clRun').click();
  await sleep(120);
  ok(!d.querySelector('#chapterLesson .cl-result').hidden, '运行后结果区出现');
  d.querySelector('#clReplayBtn').click(); // 跳过动画
  await sleep(40);
  ok((d.querySelector('#chapterLesson .replay-out') || {}).textContent === 'Hello, Python!', '回放到完整真实输出');
  ok(!d.querySelector('#chapterLesson .cl-watch').hidden, '观察点揭示');
  /* 2026-11-26：回放不再复制第二份代码——高亮直接落在上方阅读区的那份代码上 */
  ok(!d.querySelector('#chapterLesson .cl-result .replay-code'), '回放不再复制第二份代码');
  d.querySelector('#clRun').click(); // 再运行一次 → 动画进行中
  await sleep(250);
  ok(d.querySelectorAll('#chapterLesson .cl-code .cl-line.hl').length > 0, '回放高亮落在阅读区代码上');
  d.querySelector('#clReplayBtn').click(); await sleep(40);
  /* 改一改再跑（PRIMM 的 Modify）：一句话微任务 + 可编辑代码 + 真实运行 */
  const xpBeforeTry = JSON.parse(w.localStorage.getItem('pystudy.v1') || '{}').xp || 0;
  d.querySelector('#clTry').click(); await sleep(30);
  ok(!d.querySelector('#clTryPanel').hidden, '改一改面板展开');
  ok(d.querySelector('.cl-try-task').textContent.includes('改一改'), '微任务文案存在');
  const tryCode = d.querySelector('#clTryCode');
  tryCode.value = 'print("我改过了")';
  tryCode.dispatchEvent(new w.Event('input', { bubbles: true }));
  d.querySelector('#clTryRun').click(); await sleep(60);
  ok(d.querySelector('#clTryOut').textContent.includes('我改过了'), '改后的代码真实运行');
  ok(d.querySelector('#clTryOut').textContent.includes('改得能跑'), '改跑成功有鼓励');
  const xpAfterTry = JSON.parse(w.localStorage.getItem('pystudy.v1') || '{}').xp || 0;
  ok(xpAfterTry === xpBeforeTry + 1, '首次改跑成功 +1 XP');
  ok(d.querySelector('#chapterLesson .cl-dot[data-step="0"]').classList.contains('tried'), '改过的步有铅笔标记');
  tryCode.value = 'print("没关引号)';
  tryCode.dispatchEvent(new w.Event('input', { bubbles: true }));
  d.querySelector('#clTryRun').click(); await sleep(60);
  ok(d.querySelector('#clTryOut').textContent.includes('改坏了没关系'), '改坏了有中文解释不打击');
  d.querySelector('#clTryReset').click(); await sleep(30);
  ok(d.querySelector('#clTryCode').value === 'print("Hello, Python!")', '一键还原代码');
  d.querySelector('#clTry').click(); await sleep(30);
  let saved01 = JSON.parse(w.localStorage.getItem('pystudy.v1') || '{}');
  ok(saved01.lessonRun && saved01.lessonRun.ch01 && saved01.lessonRun.ch01['0'] === true, '运行进度已持久化');
  // 下一步（Algo Lab 式预览）→ 进度点跳步 → 完成课堂
  ok(d.querySelector('#clNext').textContent.includes('下一步'), '下一步按钮带预览');
  d.querySelector('#clNext').click();
  await sleep(30);
  ok(d.querySelector('#chapterLesson .cl-step-title').textContent.startsWith('2.'), '下一步生效');
  d.querySelector('#chapterLesson .cl-dot[data-step="3"]').click();
  await sleep(30);
  ok(d.querySelector('#chapterLesson .cl-step-title').textContent.startsWith('4.'), '进度点跳步生效');
  d.querySelector('#clFinish').click();
  await sleep(50);
  saved01 = JSON.parse(w.localStorage.getItem('pystudy.v1') || '{}');
  ok(saved01.lessonDone && saved01.lessonDone.ch01 === true, '课堂完成已持久化');
  ok(!d.querySelector('#view-practice').hidden, '完成课堂后跳去本章练习');
  d.querySelector('.tab[data-view="notes"]').click();
  await sleep(50);
  ok(d.querySelector('#chapterGuide .cg-step[data-act="lesson"]').classList.contains('done'), '指南课堂步亮 ✓');

  console.log('== 布局回归：视频展开不压扁笔记区 ==');
  // jsdom 不做真实布局，这里守住修复的源码契约 + DOM 可用性；真实滚动需浏览器目检。
  const styleSrc = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
  ok(/\.note-side\s*{[^}]*overflow-y:\s*auto/.test(styleSrc), '笔记/视频右侧面板可滚动（overflow-y: auto）');
  ok(/\.note-body\s*{[^}]*min-height:\s*300px/.test(styleSrc), 'note-body 有最小高度，不会被 flex 压到 0');
  d.querySelector('#cvToggle').click(); // 展开视频
  await sleep(50);
  const noteArea = d.querySelector('#noteArea');
  ok(noteArea && !noteArea.disabled && noteArea.offsetParent !== undefined, '视频展开时笔记输入框仍在 DOM 且可用');
  noteArea.value = '测试笔记';
  noteArea.dispatchEvent(new w.Event('input', { bubbles: true }));
  await sleep(850); // 防抖保存（700ms）
  const savedNote = JSON.parse(w.localStorage.getItem('pystudy.v1') || '{}');
  ok(savedNote.notes && savedNote.notes.ch01 === '测试笔记', '视频展开时笔记仍可输入并保存');
  d.querySelector('#cvToggle').click();
  await sleep(30);

  console.log('== 宽屏看课：页内大窗 + 笔记同步 ==');
  d.querySelector('#cvTheater').click(); await sleep(80);
  ok(!d.querySelector('#videoTheater').hidden, '宽屏看课打开');
  ok(d.body.classList.contains('vt-open'), '宽屏时锁定页面滚动');
  ok(d.querySelector('#vtFrame').src.includes('player.bilibili.com'), '大窗播放器指向 B 站嵌入页（不跳站）');
  ok(d.querySelector('#vtBili').href.includes('bilibili.com/video/BV1qW4y1a7fU'), '宽屏有「去 B 站看高清」满画质出口');
  ok(d.querySelector('.vt-quality-hint').textContent.includes('B 站嵌入播放器'), '离线版明确显示当前使用嵌入播放器');
  ok(d.querySelectorAll('#vtList .vt-item[data-page]').length >= 13, '宽屏选集清单渲染');
  const vtNote = d.querySelector('#vtNoteArea');
  vtNote.value = '边看边记：print 要加引号';
  vtNote.dispatchEvent(new w.Event('input', { bubbles: true }));
  await sleep(850); // 防抖保存（700ms）
  const savedVt = JSON.parse(w.localStorage.getItem('pystudy.v1') || '{}');
  ok(savedVt.notes && savedVt.notes.ch01 === '边看边记：print 要加引号', '宽屏笔记与章节笔记同一份自动保存');
  ok(d.querySelector('#noteArea').value === '边看边记：print 要加引号', '主编辑区同步更新');
  d.querySelector('#vtList .vt-item[data-page="3"]').click(); await sleep(50);
  ok(d.querySelector('#vtFrame').src.includes('page=3'), '宽屏内切集生效');
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(50);
  ok(d.querySelector('#videoTheater').hidden, 'Esc 退出宽屏');
  ok(d.querySelector('#vtFrame').getAttribute('src') === 'about:blank', '退出即停播（不留后台声音）');

  console.log('== 布局回归：全宽应用布局（Algo Lab 三栏结构） ==');
  // 2026-11-26 视觉改造契约：视图不再 1180px 居中；章节学习 = 左章节树 / 中央舞台 / 右侧面板
  const themeSrc2 = fs.readFileSync(path.join(ROOT, 'theme.css'), 'utf8');
  ok(!/\.view\s*{[^}]*max-width:\s*1180px/.test(themeSrc2), '视图容器不再 1180px 居中');
  ok(!/\.view\s*{[^}]*margin:\s*0\s+auto/.test(themeSrc2), '视图容器不再 margin:0 auto 居中');
  ok(d.querySelector('#view-notes .note-stage') !== null, '章节学习含中央舞台 .note-stage');
  ok(d.querySelector('#view-notes .note-side') !== null, '章节学习含右侧面板 .note-side');
  ok(d.querySelector('.note-stage #chapterLesson') !== null, '互动课堂挂在中央舞台');
  ok(d.querySelector('.note-side #chapterVideos') !== null, '视频区挂在右侧面板');
  ok(d.querySelector('.note-side #memoryPack') !== null, '记忆包挂在右侧面板');
  ok(d.querySelector('.note-side #noteArea') !== null, '笔记区挂在右侧面板');
  const styleSrc2 = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
  ok(/\.note-stage\s*{/.test(styleSrc2) && /\.note-side\s*{/.test(styleSrc2), '三栏布局规则存在（style.css）');

  // 切到第14章（装饰器 P155-161 在主课程内）
  d.querySelector('#chapterNav [data-ch="ch14"]').click();
  await sleep(50);
  ok(d.querySelector('#noteTitle').textContent.includes('第14章'), '章节切换生效');
  d.querySelector('#cvToggle').click();
  await sleep(50);
  const p14 = [...d.querySelectorAll('#chapterVideos .cv-item')].map(b => b.textContent);
  ok(p14.some(t => t.includes('P155')) && p14.some(t => t.includes('P159')), '第14章含装饰器 P155-159');
  const saved = JSON.parse(w.localStorage.getItem('pystudy.v1') || '{}');
  ok(saved.lastChapter === 'ch14', '续读：lastChapter 已记住 ch14');
  ok(saved.videoOpen && saved.videoOpen.ch14 === true, '视频展开状态已持久化');
  d.querySelector('#cvToggle').click();
  await sleep(30);

  console.log('== 第07章小节与选修章 ==');
  d.querySelector('#chapterNav [data-ch="ch07"]').click(); await sleep(80);
  const groups = [...d.querySelectorAll('#chapterGuide .cg-group')];
  ok(groups.length === 4, '第07章指南拆 4 个练习小节');
  ok(groups[0].textContent.includes('列表') && groups[0].textContent.includes('/16'), '小节进度可见（列表 0/16）');
  groups[0].click(); await sleep(80);
  ok(d.querySelector('#view-practice').classList.contains('active'), '点小节跳去练习场');
  ok(d.querySelector('#exerciseTitle').textContent.length > 0, '并打开该小节第一道题');
  d.querySelector('.tab[data-view="notes"]').click(); await sleep(50);
  d.querySelector('#chapterNav [data-ch="ch14"]').click(); await sleep(50);
  ok(!d.querySelector('#noteOptHint').hidden, '选修章章首有提醒');
  ok(d.querySelectorAll('#chapterNav .ch-opt').length === 3, '导航标出 3 个选修章');
  d.querySelector('#chapterNav [data-ch="ch01"]').click(); await sleep(50);
  ok(d.querySelector('#noteOptHint').hidden, '必修章不显示选修提醒');
  d.querySelector('#chapterNav [data-ch="ch14"]').click(); await sleep(50); // 回到后续「指南联动」测试预期的章节

  console.log('== 视图切换与练习 ==');
  d.querySelector('.tab[data-view="practice"]').click();
  await sleep(50);
  ok(!d.querySelector('#view-practice').hidden, '练习场视图激活');
  // CSS 契约：练习场容器不得裁切内容（否则运行按钮与结果区不可达）
  const themeSrc = fs.readFileSync(path.join(ROOT, 'theme.css'), 'utf8');
  ok(!/\.exercise-app\s*{[^}]*overflow:\s*hidden/.test(themeSrc), '练习场容器不再 overflow:hidden 裁掉运行栏');
  ok(/\.exercise-app\s*{[^}]*overflow-y:\s*auto/.test(themeSrc), '练习场容器可纵向滚动');
  ok(d.querySelectorAll('#exerciseList > *').length === 88, '练习列表渲染 88 题');
  const api = w.PythonExercises;
  const ex = api.exercises.find(e => e.id === 'own-recursion-fact');
  const res = api.check(ex.id, ex.solution);
  ok(res.passed === true, '递归阶乘参考答案判分通过');
  const bad = api.check(ex.id, ex.starter);
  ok(bad.passed === false, '初始代码判分不通过');

  console.log('== 三重同步回放 UI ==');
  const hello = api.exercises[0];
  w.__wbOpenExercise(hello.id);
  await sleep(30);
  d.querySelector('#exerciseCode').value = hello.solution;
  d.querySelector('#exerciseRun').click();
  await sleep(60);
  const rbar = d.querySelector('#exerciseResult .replay-bar');
  ok(rbar !== null, '运行后出现回放按钮');
  rbar.querySelector('button').click();
  await sleep(150);
  ok(d.querySelector('#exerciseResult .replay') !== null, '回放区渲染（代码行 + 输出窗）');
  ok(d.querySelectorAll('#exerciseResult .replay-code .rl').length >= 1, '代码按行渲染');
  rbar.querySelector('button').click(); // 跳过动画 → 完整输出
  await sleep(30);
  ok((d.querySelector('#exerciseResult .replay-out') || {}).textContent.length > 0, '回放到完整输出');

  console.log('== 指南联动 ==');
  d.querySelector('.tab[data-view="notes"]').click();
  await sleep(50);
  const practiceStep = d.querySelector('#chapterGuide .cg-step[data-act="practice"]');
  ok(practiceStep !== null, '指南含练习步');
  // ch14 尚未通过任何题 → 练习步未完成
  ok(!practiceStep.classList.contains('done'), '未做题时练习步未完成');

  console.log('== 深链与续读（新页面实例） ==');
  const dom2 = await makeDom('#notes/ch05');
  await sleep(1000);
  const d2 = dom2.window.document;
  ok(/第0?5章/.test(d2.querySelector('#noteTitle').textContent), '深链 #notes/ch05 直达第5章');
  ok(!d2.querySelector('#view-notes').hidden, '深链激活章节学习视图');
  // 步级深链：#notes/ch05/2 → 课堂第 3 步
  dom2.window.location.hash = '#notes/ch05/2';
  await sleep(80);
  ok((d2.querySelector('#chapterLesson .cl-step-title') || {}).textContent.startsWith('3.'), '步级深链 #notes/ch05/2 直达课堂第3步');
  dom2.window.close();

  const dom3 = await makeDom('', { lastChapter: 'ch14' });
  await sleep(1000);
  ok(/第0?14章/.test(dom3.window.document.querySelector('#noteTitle').textContent), '续读：新实例回到上次章节 ch14');
  dom3.window.close();

  console.log('== 导航收敛：四个主入口 +「更多」菜单 ==');
  const dom4 = await makeDom('#notes/ch05');
  await sleep(1000);
  const w4 = dom4.window, d4 = w4.document;
  const menu4 = d4.querySelector('#tabMoreMenu'), btn4 = d4.querySelector('#tabMoreBtn');
  const mainViews = [...d4.querySelectorAll('.tabs > .tab[data-view]')].map(t => t.dataset.view);
  const menuViews = [...d4.querySelectorAll('#tabMoreMenu .tab[data-view]')].map(t => t.dataset.view);
  ok(mainViews.join() === 'dashboard,notes,practice,review', '顶栏常驻 4 个学习入口：首页 / 章节学习 / 练习场 / 复习');
  ok(menuViews.join() === 'map,path,cheats,pomodoro,env,links,achieve,method', '「更多」里是 8 个「查一查」的功能');
  ok(d4.querySelectorAll('.tab[data-view]').length === 12, '12 个页签一个不少（仍是 .tab[data-view]）');
  ok(d4.querySelector('.topbar > #tabMoreMenu') !== null, '菜单挂在顶栏下（不在横向滚动的 .tabs 里）');
  ok(menu4.hidden === true && btn4.getAttribute('aria-expanded') === 'false', '菜单默认收起');
  btn4.click(); await sleep(30);
  ok(menu4.hidden === false && btn4.getAttribute('aria-expanded') === 'true', '点「更多」展开');
  btn4.click(); await sleep(30);
  ok(menu4.hidden === true, '再点一次收起');
  btn4.click(); await sleep(30);
  d4.body.click(); await sleep(30);
  ok(menu4.hidden === true, '点菜单外面收起');
  btn4.click(); await sleep(30);
  d4.dispatchEvent(new w4.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(30);
  ok(menu4.hidden === true && d4.activeElement === btn4, 'Esc 收起并把焦点还给「更多」按钮');
  btn4.click(); await sleep(30);
  d4.querySelector('#tabMoreMenu .tab[data-view="cheats"]').click(); await sleep(80);
  ok(d4.querySelector('#view-cheats').classList.contains('active'), '菜单项切到速查表视图');
  ok(menu4.hidden === true, '选中后菜单收起');
  ok(btn4.classList.contains('active') && btn4.textContent.includes('速查表'), '「更多」按钮高亮并显示当前功能名');
  ok(d4.querySelector('#tabMoreMenu .tab[data-view="cheats"]').classList.contains('active'), '菜单里的速查表项是选中态');
  ok(d4.querySelector('.tabs > .tab[data-view].active') === null, '主入口这时没有选中项（高亮的是「更多」按钮自己）');
  ok(w4.location.hash === '#cheats', '地址栏记录 #cheats（可刷新、可分享）');
  d4.querySelector('.tabs > .tab[data-view="notes"]').click(); await sleep(80);
  ok(!btn4.classList.contains('active') && btn4.textContent.includes('更多'), '回到主入口后按钮恢复成「更多」');
  w4.location.hash = '#pomodoro'; await sleep(120);
  ok(d4.querySelector('#view-pomodoro').classList.contains('active') && btn4.textContent.includes('番茄钟'), '深链 #pomodoro 直达番茄钟，按钮显示所在位置');
  // 大字模式
  ok(!d4.body.classList.contains('big-text') && d4.querySelector('#bigTextToggle').checked === false, '默认是标准字号');
  d4.querySelector('#bigTextToggle').click(); await sleep(30);
  ok(d4.body.classList.contains('big-text'), '勾选「大字模式」后 body.big-text 生效');
  let saved4 = JSON.parse(w4.localStorage.getItem('pystudy.v1') || '{}');
  ok(saved4.bigText === true, '大字模式已持久化');
  ok(/body\.big-text\s*{[^}]*--fs-read:\s*18px/.test(fs.readFileSync(path.join(ROOT, 'theme.css'), 'utf8')), 'theme.css 里大字模式换了一组更大的字号');
  dom4.window.close();

  console.log('== 今日目标按「课堂步数」计 ==');
  const today = (() => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; })();
  const dom5 = await makeDom('#notes/ch01', { dailyGoals: { studyMinutes: 25, completeChapters: 1, writeNotes: 1 } });
  await sleep(1000);
  const w5 = dom5.window, d5 = w5.document;
  // 先在章节页跑一步课堂（没进过首页，目标数据只有老字段）
  d5.querySelector('#clRun').click(); await sleep(120);
  let saved5 = JSON.parse(w5.localStorage.getItem('pystudy.v1') || '{}');
  ok(saved5.lessonStepsLog && saved5.lessonStepsLog[today] === 1, '课堂数一变，当天的步数记进 lessonStepsLog');
  ok(saved5.dailyGoals && saved5.dailyGoals.lessonSteps === 3 && saved5.dailyGoals.completeChapters === undefined, '老用户目标（按整章）迁移成按步（3 步）');
  d5.querySelector('.tabs > .tab[data-view="dashboard"]').click(); await sleep(200);
  const goalHtml = (d5.querySelector('#dailyGoalsContainer') || {}).textContent || '';
  ok(/完成课堂/.test(goalHtml) && /1\s*\/\s*3\s*步/.test(goalHtml), '首页目标条显示「完成课堂 1 / 3 步」');
  ok(!/完成章节/.test(goalHtml), '目标条不再有「完成章节」');
  dom5.window.close();

  console.log('== 章节页右栏：记忆包头 / 视频头 ==');
  const dom6 = await makeDom('#notes/ch05', { bigText: true });
  await sleep(1000);
  const d6 = dom6.window.document;
  ok(d6.body.classList.contains('big-text'), '重开页面后大字模式保持');
  const mp6 = d6.querySelector('#mpToggle');
  ok(mp6 !== null && mp6.querySelector('.mp-sub') !== null && mp6.querySelector('.mp-flag') !== null, '记忆包头有标题 / 小标 / 状态标记三段');
  ok(/口诀/.test(mp6.querySelector('.mp-sub').textContent), '小标点明里面有口诀');
  ok(mp6.querySelector('.mp-flag').textContent === 'NEW', '没拆过的记忆包标 NEW');
  const cv6 = d6.querySelector('#chapterVideos .cv-title').textContent;
  ok(!/必修/.test(cv6), '视频区头部不再写「N 节必修」');
  ok(/选学加餐/.test(cv6) && /主课/.test(cv6), '视频区标明是选学加餐，课程内划分叫主课');
  dom6.window.close();

  console.log('== 高清模式：助手在线 → 原生 video；失败 → 回退嵌入 ==');
  // jsdom 无 fetch，HD.probe 默认离线（上面所有用例验证的就是回退态）。
  // 这里桩一个「在线助手」验证 HD 渲染链路。
  d.querySelector('#chapterNav [data-ch="ch01"]').click(); await sleep(60);
  w.HD.available = true; w.HD.login = false;
  w.HD.stream = async () => ({ url: 'https://upos-sz-test.bilivideo.com/x.mp4', quality: 64, login: false });
  // 确定性重渲染：若已展开先收起，再展开（此时 hdOn()=true）
  if (d.querySelector('#cvToggle').textContent.includes('收起')) { d.querySelector('#cvToggle').click(); await sleep(30); }
  d.querySelector('#cvToggle').click(); await sleep(60);
  const hdBox = d.querySelector('#chapterVideos .cv-player .hd-player');
  ok(hdBox !== null && hdBox.querySelector('video') !== null, '助手在线：小窗渲染原生 <video> 而非 iframe');
  await sleep(60);
  const native = hdBox.querySelector('video');
  ok(!hdBox.querySelector('.hd-badge').classList.contains('on'), '媒体尚未加载时不宣布高清');
  Object.defineProperty(native, 'videoHeight', { value: 720 });
  native.dispatchEvent(new w.Event('loadedmetadata'));
  ok(hdBox.querySelector('.hd-badge').textContent.includes('720P'), '画质徽标显示浏览器解码的档位 720P');
  ok(d.querySelector('#chapterVideos .cv-quality-hint').textContent.includes('原生视频'), '小窗提示显示原生视频模式');
  ok(d.querySelector('#chapterVideos .cv-hd-chip') !== null, '视频头出现 HD 徽标');
  d.querySelector('#cvTheater').click(); await sleep(80);
  ok(!d.querySelector('#vtHd').hidden && d.querySelector('#vtHd video') !== null, '宽屏也走原生 video');
  ok(d.querySelector('#vtFrame').getAttribute('src') === 'about:blank', '高清模式下嵌入 iframe 停播置空');
  ok(d.querySelector('#vtQualityHint').textContent.includes('原生'), '宽屏提示同步为原生播放');
  ok(!d.querySelector('#chapterVideos .cv-player video'), '宽屏播放时小窗不重复加载视频');
  d.querySelector('#vtHd video').dispatchEvent(new w.Event('error'));
  ok(!!d.querySelector('#vtHd iframe'), '视频地址已取得但解码失败时回退播放器');
  ok(d.querySelector('#vtQualityHint').textContent.includes('已切换'), '回退后持续显示播放状态');
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(50);
  ok(d.querySelector('#vtHd').childElementCount === 0, '退出宽屏即移除播放器（不留后台声音）');
  // 流加载失败 → 无缝回退嵌入
  w.HD.stream = async () => { throw new Error('助手离线'); };
  d.querySelector('#chapterVideos .cv-item[data-page="3"]').click(); await sleep(80);
  ok(d.querySelector('#chapterVideos .cv-player iframe') !== null, '高清流失败自动回退嵌入播放器');
  ok(d.querySelector('#chapterVideos .cv-player .hd-player') === null, '回退后不留高清播放器残壳');
  w.HD.available = false; w.HD.login = false;
  d.querySelector('#cvToggle').click(); await sleep(30);

  ok(errors.length === 0, '全程无运行时错误' + (errors.length ? '：\n' + errors.join('\n') : ''));
  dom.window.close();
  console.log(`\n冒烟测试：${passed} 项通过${process.exitCode ? '，存在失败' : '，全部通过 ✓'}`);
  process.exit(process.exitCode || 0);
})().catch(e => { console.error('冒烟测试异常：', e); process.exit(1); });