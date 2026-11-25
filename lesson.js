/* 互动课堂引擎（Algo Lab 式逐步交互）
 * 每章 3–6 步：读讲解 → 看代码 → 先猜一猜 → 运行看看（逐行高亮+输出同步揭示）→ 观察点 → 下一步。
 * 复习不依赖视频：跑过的步骤再次打开直接呈现代码+完整输出+观察点。
 * 数据：data-lessons.js（生成文件，node tools/build-lessons.js 重建，node tools/check-lessons.cjs 校验）。
 * 依赖 app.js 的 $ / esc / store / save / addXP / markToday / toast / activateView 与 pyexec.js。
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
      `<button class="cl-dot${i === idx ? " current" : ""}${ranMap[i] ? " ran" : ""}" data-step="${i}" type="button"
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
          <span class="cl-meta">第 ${idx + 1} / ${N} 步 · 读一读 → 猜一猜 → 运行看看，代码会一步步亮给你看</span>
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
          <span class="cl-run-hint">真实解释器执行 · 代码高亮与输出同步</span>
        </div>
        <div class="cl-result"${alreadyRun ? "" : " hidden"}></div>
        <div class="cl-nav">
          <button class="btn small" id="clPrev" type="button"${idx === 0 ? " disabled" : ""}>← 上一步</button>
          ${nextBtn}
        </div>
      </div>`;

    const result = box.querySelector(".cl-result");

    /* 运行 + 自动回放（三重同步：行高亮 / 输出揭示 / 顺序动画） */
    function showResult(tr, animate) {
      const lines = String(s.code).split("\n");
      result.hidden = false;
      result.innerHTML = `
        <div class="replay-bar">
          <button class="btn small" id="clReplayBtn" type="button">${animate ? "⏩ 跳过动画" : "↺ 回放执行"}</button>
          <span class="replay-sub">${tr.trace ? tr.trace.length : 0} 步真实执行轨迹</span>
        </div>
        <div class="replay">
          <div class="replay-code">` + lines.map(l => `<span class="rl">${esc(l) || " "}</span>`).join("") + `</div>
          <pre class="replay-out"></pre>
        </div>
        <p class="cl-watch"${animate ? " hidden" : ""}>👀 ${esc(s.watch)}</p>`;
      const spans = result.querySelectorAll(".replay-code .rl");
      const outEl = result.querySelector(".replay-out");
      const watchEl = result.querySelector(".cl-watch");
      const rbtn = result.querySelector("#clReplayBtn");
      const fullOut = String(tr.raw || "").replace(/\n$/, "");
      const finish = () => {
        stopReplay();
        result.querySelector(".rl.hl")?.classList.remove("hl");
        outEl.textContent = fullOut;
        watchEl.hidden = false;
        rbtn.textContent = "↺ 回放执行";
      };
      const start = () => {
        stopReplay();
        const ev = tr.trace || [];
        if (!ev.length) { finish(); return; }
        result.querySelector(".rl.hl")?.classList.remove("hl");
        outEl.textContent = "";
        watchEl.hidden = true;
        const stride = ev.length > 400 ? Math.ceil(ev.length / 400) : 1;
        const ms = Math.max(40, Math.min(160, Math.round(6000 / Math.ceil(ev.length / stride))));
        let i = 0, prev = null;
        rbtn.textContent = "⏩ 跳过动画";
        replayTimer = setInterval(() => {
          if (i >= ev.length) { finish(); return; }
          const e = ev[i];
          if (prev) prev.classList.remove("hl");
          const sp = spans[e.line - 1];
          if (sp) { sp.classList.add("hl"); prev = sp; }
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
        result.innerHTML = `<p class="cl-watch">这一步的代码跑出了 ${esc(tr.error.type)}：${esc(tr.error.message)}（请反馈给维护者）</p>`;
        return;
      }
      const firstRun = !ranMap[idx];
      ranMap[idx] = true;
      store.lessonRun[chId] = ranMap;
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