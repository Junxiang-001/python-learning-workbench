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

  ok(errors.length === 0, '全程无运行时错误' + (errors.length ? '：\n' + errors.join('\n') : ''));
  dom.window.close();
  console.log(`\n冒烟测试：${passed} 项通过${process.exitCode ? '，存在失败' : '，全部通过 ✓'}`);
  process.exit(process.exitCode || 0);
})().catch(e => { console.error('冒烟测试异常：', e); process.exit(1); });