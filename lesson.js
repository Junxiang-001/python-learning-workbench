/* 互动课堂引擎（Algo Lab 式逐步交互 + PRIMM 微任务）
 * 每章 3–6 步：读讲解 → 看代码 → 先猜一猜 → 运行看看（逐行高亮+输出同步揭示）→ 观察点 → 改一改再跑 → 下一步。
 * 回放直接点亮上方阅读区的那份代码（不复制第二份）；「改一改再跑」让看懂变成改得动。
 * 复习不依赖视频：跑过的步骤再次打开直接呈现代码+完整输出+观察点。
 * 数据：data-lessons.js（生成文件，node tools/build-lessons.js 重建，node tools/check-lessons.cjs 校验）。
 * 依赖 app.js 的 $ / esc / store / save / addXP / markToday / toast / activateView
 *   与回放三件套 replayStepLabel / replayHighlight / replayClear，以及 pyexec.js。
 */
(() => {
  "use strict";
  if (typeof document === "undefined") return;

  const has = () => typeof LESSONS !== "undefined" && typeof store !== "undefined";
  let replayTimer = null;
  const stopReplay = () => { if (replayTimer) { clearInterval(replayTimer); replayTimer = null; } };

  function state() {
    store.lessonStep ??= {};   // { chId: 当前步下标 }（续读）
    store.lessonRun ??= {};    // { chId: { 步下标: true } }（跑过 → 复习直接看结果）
    store.lessonDone ??= {};   // { chId: true }（课堂完成）
  }

  function lessonOf(chId) { return has() ? (LESSONS[chId] || null) : null; }

  /* 今日目标「完成课堂 N 步」的数据源：store.lessonStepsLog = { "YYYY-MM-DD": 当天首次运行的步数 }。
   * 同一步反复运行只算一次（调用点已判断 firstRun）。enhancements.js 的 getTodayLessonSteps 读它。 */
  function countStepToday() {
    if (typeof todayStr !== "function") return;
    if (!store.lessonStepsLog || typeof store.lessonStepsLog !== "object") store.lessonStepsLog = {};
    const t = todayStr();
    store.lessonStepsLog[t] = (Number(store.lessonStepsLog[t]) || 0) + 1;
  }

  function renderLesson(chId) {
    const box = document.getElementById("chapterLesson");
    if (!box) return;
    stopReplay();
    const L = lessonOf(chId);
    if (!L || !Array.isArray(L.steps) || !L.steps.length) { box.innerHTML = ""; return; }
    state();
    const N = L.steps.length;
    let idx = Number(store.lessonStep[chId]);
    if (!Number.isInteger(idx) || idx < 0 || idx >= N) idx = 0;
    const s = L.steps[idx];
    const ranMap = store.lessonRun[chId] || {};
    const alreadyRun = !!ranMap[idx];
    const doneAll = !!store.lessonDone[chId];

    const dots = L.steps.map((st, i) =>
      `<button class="cl-dot${i === idx ? " current" : ""}${ranMap[i] ? " ran" : ""}${store.lessonTry?.[chId]?.[i] ? " tried" : ""}" data-step="${i}" type="button"
        title="第${i + 1}步：${esc(st.t)}" aria-label="跳到第${i + 1}步：${esc(st.t)}">${ranMap[i] && i !== idx ? "✓" : i + 1}</button>`
    ).join("");

    const codeLines = String(s.code).split("\n").map(l => `<span class="cl-line">${esc(l) || " "}</span>`).join("");

    let askHtml = "";
    if (s.ask && Array.isArray(s.ask.options)) {
      askHtml = `<div class="cl-ask">
        <p class="cl-ask-q">🤔 ${esc(s.ask.q)}</p>
        <div class="cl-opts">` + s.ask.options.map((o, i) =>
          `<button class="cl-opt" data-opt="${i}" type="button">${esc(o)}</button>`).join("") +
        `</div><p class="cl-ask-fb" hidden></p></div>`;
    }

    const nextBtn = idx < N - 1
      ? `<button class="btn small accent" id="clNext" type="button">下一步：${esc(L.steps[idx + 1].t)} →</button>`
      : `<button class="btn small accent" id="clFinish" type="button">${doneAll ? "✓ 课堂已完成 · 去做练习 →" : "✓ 学完了！去做本章练习 →"}</button>`;

    box.innerHTML = `
      <div class="cl-head">
        <div class="cl-title">📖 本章互动课堂${doneAll ? ' <span class="cl-done-chip">✓ 已完成</span>' : ""}
          <span class="cl-meta">第 ${idx + 1} / ${N} 步 · 读一读 → 猜一猜 → 运行看看 → 改一改，代码会一步步亮给你看</span>
        </div>
        <div class="cl-dots" role="tablist" aria-label="课堂步骤">${dots}</div>
      </div>
      ${L.intro && idx === 0 ? `<p class="cl-intro">${esc(L.intro)}</p>` : ""}
      <div class="cl-step">
        <h3 class="cl-step-title">${idx + 1}. ${esc(s.t)}</h3>
        <p class="cl-say">${esc(s.say)}</p>
        <div class="cl-code" aria-label="本步代码">${codeLines}</div>
        ${askHtml}
        <div class="cl-actions">
          <button class="btn accent" id="clRun" type="button">${alreadyRun ? "↺ 再运行一次" : "▶ 运行看看"}</button>
          <button class="btn" id="clTry" type="button" aria-expanded="false">✏️ 改一改再跑</button>
          <span class="cl-run-hint">真实解释器执行 · 先猜再跑，看懂了就改一改</span>
        </div>
        <div class="cl-result"${alreadyRun ? "" : " hidden"}></div>
        <div class="cl-try" id="clTryPanel" hidden>
          <p class="cl-try-task">✏️ <b>改一改：</b>${esc(s.try || "试着改一个数字或一个词，再运行，看输出有什么变化。")}</p>
          <textarea id="clTryCode" class="cl-try-code" spellcheck="false" aria-label="改一改：可编辑的代码"></textarea>
          <div class="cl-try-bar">
            <button class="btn small accent" id="clTryRun" type="button">运行 ▶</button>
            <button class="btn small" id="clTryReset" type="button">还原代码</button>
            <span class="cl-try-hint">改坏了没关系，报错有中文解释${s.inputs ? " · 输入沿用本课示例" : ""}</span>
          </div>
          <pre class="cl-try-out" id="clTryOut" hidden></pre>
        </div>
        <div class="cl-nav">
          <button class="btn small" id="clPrev" type="button"${idx === 0 ? " disabled" : ""}>← 上一步</button>
          ${nextBtn}
        </div>
      </div>`;

    const result = box.querySelector(".cl-result");

    /* 运行 + 自动回放（三重同步：行高亮 / 输出揭示 / 顺序动画）。
     * 高亮直接落在上方阅读区的代码上——读、猜、跑、看都在同一份代码上，不复制第二份。 */
    function showResult(tr, animate) {
      result.hidden = false;
      result.innerHTML = `
        <div class="replay-bar">
          <button class="btn small" id="clReplayBtn" type="button">${animate ? "⏩ 跳过动画" : "↺ 回放执行"}</button>
          <span class="replay-sub" title="真实执行轨迹：解释器真的执行到的每一条语句，按先后顺序高亮">${esc(replayStepLabel(tr.trace ? tr.trace.length : 0))}</span>
        </div>
        <pre class="replay-out"></pre>
        <p class="cl-watch"${animate ? " hidden" : ""}>👀 ${esc(s.watch)}</p>`;
      const spans = box.querySelectorAll(".cl-code .cl-line");
      const outEl = result.querySelector(".replay-out");
      const watchEl = result.querySelector(".cl-watch");
      const rbtn = result.querySelector("#clReplayBtn");
      const fullOut = String(tr.raw || "").replace(/\n$/, "");
      const finish = () => {
        stopReplay();
        replayClear(box, ".cl-line.hl");
        outEl.textContent = fullOut;
        watchEl.hidden = false;
        rbtn.textContent = "↺ 回放执行";
      };
      const start = () => {
        stopReplay();
        const ev = tr.trace || [];
        if (!ev.length) { finish(); return; }
        replayClear(box, ".cl-line.hl");
        outEl.textContent = "";
        watchEl.hidden = true;
        const stride = ev.length > 400 ? Math.ceil(ev.length / 400) : 1;
        const ms = Math.max(40, Math.min(160, Math.round(6000 / Math.ceil(ev.length / stride))));
        let i = 0, lit = [];
        rbtn.textContent = "⏩ 跳过动画";
        replayTimer = setInterval(() => {
          if (i >= ev.length) { finish(); return; }
          const e = ev[i];
          lit.forEach(sp => sp.classList.remove("hl"));
          lit = replayHighlight(spans, e);
          outEl.textContent = String(tr.raw || "").slice(0, e.out).replace(/\n$/, "");
          i += stride;
        }, ms);
      };
      rbtn.addEventListener("click", () => { if (replayTimer) finish(); else start(); });
      if (animate) start(); else { outEl.textContent = fullOut; }
    }

    function runStep(animate) {
      if (typeof PyExec === "undefined") { toast("解释器还没加载好，稍等一下再点"); return; }
      const tr = PyExec.run(s.code, { inputs: s.inputs || [], trace: true });
      if (!tr.ok) {
        result.hidden = false;
        result.innerHTML = `<p class="cl-watch">这一步的代码跑出了 ${esc(tr.error.type)}：${esc(tr.error.message)}（这是平台内容的问题，不是你的错——先跳到下一步试试）</p>`;
        return;
      }
      const firstRun = !ranMap[idx];
      ranMap[idx] = true;
      store.lessonRun[chId] = ranMap;
      if (firstRun) countStepToday();   // 今日目标「完成课堂 N 步」的数据源
      markToday(); save();
      if (firstRun && typeof addXP === "function") addXP(2, "课堂里运行了一步代码");
      const reduceMotion = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      showResult(tr, animate && !reduceMotion);
      box.querySelector(`.cl-dot[data-step="${idx}"]`)?.classList.add("ran");
      const runBtn = box.querySelector("#clRun");
      if (runBtn) runBtn.textContent = "↺ 再运行一次";
      window.dispatchEvent(new CustomEvent("wb-progress"));
    }

    box.querySelector("#clRun").addEventListener("click", () => runStep(true));
    /* 复习模式：跑过的步骤直接呈现完整结果，不强制再看动画 */
    if (alreadyRun && typeof PyExec !== "undefined") {
      const tr = PyExec.run(s.code, { inputs: s.inputs || [], trace: true });
      if (tr.ok) showResult(tr, false);
    }

    /* 改一改再跑（PRIMM 的 Modify 阶段）：看懂不是终点，改得动才是。
     * 编辑过的代码按步保存；第一次改跑成功 +1 XP（鼓励动手，重复跑不刷分）。 */
    store.lessonTry ??= {};      // { chId: { 步下标: true } }
    store.lessonTryCode ??= {};  // { chId: { 步下标: 改过的代码 } }
    const tryPanel = box.querySelector("#clTryPanel");
    const tryBtn = box.querySelector("#clTry");
    const tryCode = box.querySelector("#clTryCode");
    const tryOut = box.querySelector("#clTryOut");
    const savedTry = store.lessonTryCode[chId] ? store.lessonTryCode[chId][idx] : undefined;
    tryCode.value = savedTry !== undefined ? savedTry : s.code;
    tryBtn.addEventListener("click", () => {
      tryPanel.hidden = !tryPanel.hidden;
      tryBtn.setAttribute("aria-expanded", String(!tryPanel.hidden));
      tryBtn.textContent = tryPanel.hidden ? "✏️ 改一改再跑" : "✏️ 收起修改";
      if (!tryPanel.hidden) tryCode.focus();
    });
    tryCode.addEventListener("input", () => {
      store.lessonTryCode[chId] ??= {};
      store.lessonTryCode[chId][idx] = tryCode.value;
      save();
    });
    box.querySelector("#clTryReset").addEventListener("click", () => {
      tryCode.value = s.code;
      if (store.lessonTryCode[chId]) delete store.lessonTryCode[chId][idx];
      save();
      tryOut.hidden = true;
      tryCode.focus();
    });
    box.querySelector("#clTryRun").addEventListener("click", () => {
      if (typeof PyExec === "undefined") { toast("解释器还没加载好，稍等一下再点"); return; }
      const r = PyExec.run(tryCode.value, { inputs: s.inputs || [] });
      tryOut.hidden = false;
      if (r.ok) {
        tryOut.className = "cl-try-out ok";
        tryOut.textContent = String(r.raw || r.stdout || "（没有输出）").replace(/\n$/, "") + "\n✓ 改得能跑！这段代码现在是你的了。";
        store.lessonTry[chId] ??= {};
        if (!store.lessonTry[chId][idx]) {
          store.lessonTry[chId][idx] = true;
          save(); markToday();
          if (typeof addXP === "function") addXP(1, "动手改代码跑了一遍");
          box.querySelector(`.cl-dot[data-step="${idx}"]`)?.classList.add("tried");
        }
      } else {
        const e = r.error;
        tryOut.className = "cl-try-out err";
        tryOut.textContent = `第 ${e.line} 行 · ${e.type}: ${e.message}` + (e.hint ? `\n💡 ${e.hint}` : "") + "\n改坏了没关系——对照上面的原版，看看哪里不一样。";
      }
    });

    /* 预测问答：猜对猜错都鼓励，运行永远可用 */
    box.querySelectorAll(".cl-opt").forEach(btn => btn.addEventListener("click", () => {
      const pick = Number(btn.dataset.opt);
      const right = s.ask.a;
      box.querySelectorAll(".cl-opt").forEach(b => {
        b.disabled = true;
        if (Number(b.dataset.opt) === right) b.classList.add("right");
      });
      if (pick !== right) btn.classList.add("wrong");
      const fb = box.querySelector(".cl-ask-fb");
      fb.hidden = false;
      fb.textContent = pick === right
        ? "🎉 猜对了！点「运行看看」验证一下。"
        : `🤭差一点，正确答案是「${s.ask.options[right]}」。点「运行看看」，亲眼看看为什么。`;
    }));

    /* 步骤导航 */
    const go = (i) => {
      store.lessonStep[chId] = Math.max(0, Math.min(N - 1, i));
      save();
      renderLesson(chId);
    };
    box.querySelectorAll(".cl-dot").forEach(b => b.addEventListener("click", () => go(Number(b.dataset.step))));
    box.querySelector("#clPrev")?.addEventListener("click", () => go(idx - 1));
    box.querySelector("#clNext")?.addEventListener("click", () => go(idx + 1));
    box.querySelector("#clFinish")?.addEventListener("click", () => {
      const firstDone = !store.lessonDone[chId];
      store.lessonDone[chId] = true;
      markToday(); save();
      if (firstDone && typeof addXP === "function") addXP(10, "学完一章互动课堂");
      window.dispatchEvent(new CustomEvent("wb-progress"));
      if (typeof window.__wbChapterStats === "function" && typeof window.__wbOpenExercise === "function") {
        const stats = window.__wbChapterStats(chId);
        if (stats.firstId) {
          activateView("practice");
          window.__wbOpenExercise(stats.firstId);
          return;
        }
      }
      renderLesson(chId);
    });
  }

  /* 钩子：app.js 的 loadChapter / 指南联动调用 */
  window.__wbRenderLesson = renderLesson;
  window.__wbLessonStats = (chId) => {
    const L = lessonOf(chId);
    if (!L) return { total: 0, ran: 0, done: true };
    state();
    const ranMap = store.lessonRun[chId] || {};
    return { total: L.steps.length, ran: Object.keys(ranMap).length, done: !!store.lessonDone[chId] };
  };

  /* 首次渲染：app.js 启动早于本文件，这里补上当前章节的课堂 */
  if (typeof curChapter !== "undefined" && has()) renderLesson(curChapter);
})();