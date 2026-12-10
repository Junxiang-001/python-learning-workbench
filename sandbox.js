/* sandbox.js —— 自由沙盒
 *
 * 练习场有 88 道固定题目，但学员想「自己写点东西试试」时没有地方。
 * 这里没有题目、没有判分：写代码 → 运行 → 看真实输出 / 真实报错 → 存成 .py 拿到本地终端接着跑。
 *
 * 执行仍然交给 pyexec.js（window.PyExec.run），不引入第二个解释器、不联网、不加构建步骤。
 * 浏览器版只是 Python 的一个子集：文件读写、生成器、线程跑不了——这里如实说清楚，
 * 并在出错时引导学员把代码存成 .py 去真实终端跑。
 *
 * Node 里 require 本文件不能炸（其它测试会 require 它）：见文件顶部保护。
 */
(function () {
  "use strict";

  /* Node / 无 DOM 环境：导出空壳，立刻返回。 */
  if (typeof document === "undefined") {
    if (typeof module !== "undefined" && module.exports) module.exports = {};
    return;
  }

  const LS_CURRENT = "wb-sandbox-current";
  const LS_DRAFTS = "wb-sandbox-drafts";
  const LS_INPUTS = "wb-sandbox-inputs";
  const MAX_DRAFTS = 5;
  const AUTOSAVE_MS = 600;

  /* ---------- 默认代码 / 示例代码（全部已在 pyexec.js 里真跑验证过） ---------- */
  const DEFAULT_CODE = [
    "# 自由沙盒：这里没有题目，随便写。",
    "# 下面是一段能直接跑通的示例——改它、删它、换成你自己的。",
    "# 写好了点「运行」（或按 Ctrl + Enter）。",
    "",
    "# 打印九九乘法表的前 5 行",
    "for i in range(1, 6):",
    "    row = \"\"",
    "    for j in range(1, i + 1):",
    "        row = row + f\"{j}×{i}={i * j}\\t\"",
    "    print(row)",
    ""
  ].join("\n");

  const EXAMPLES = [
    {
      id: "mul9",
      label: "九九乘法表",
      note: "两层 for 循环：外层管行，内层管这一行的每一列。",
      inputs: "",
      code: [
        "# 九九乘法表（完整 9 行）",
        "for i in range(1, 10):",
        "    row = \"\"",
        "    for j in range(1, i + 1):",
        "        row = row + f\"{j}×{i}={i * j}\\t\"",
        "    print(row)"
      ].join("\n")
    },
    {
      id: "guess",
      label: "猜数字游戏",
      note: "用了 input()，要在右边「模拟输入」里填 3 个数才能跑完。",
      inputs: "50\n25\n42",
      code: [
        "# 猜数字游戏：答案固定是 42",
        "# 浏览器不会弹输入框，所以把要输入的内容填在右边的「模拟输入」里（每行一个）",
        "secret = 42",
        "print(\"我想好了一个 1~100 的数，你来猜！\")",
        "tries = 0",
        "while True:",
        "    guess = int(input(\"你猜是几：\"))",
        "    tries += 1",
        "    if guess < secret:",
        "        print(\"小了，往大猜\")",
        "    elif guess > secret:",
        "        print(\"大了，往小猜\")",
        "    else:",
        "        print(\"猜中了！一共猜了\", tries, \"次\")",
        "        break"
      ].join("\n")
    },
    {
      id: "open",
      label: "读文件（会报错）",
      note: "浏览器版不能读写本地文件。跑一下看报错怎么说——这类代码要存成 .py 在终端跑。",
      inputs: "",
      code: [
        "# 演示：这段代码在浏览器版里一定会报错",
        "# 因为浏览器里的 Python 碰不到你电脑上的文件",
        "f = open(\"data.txt\", \"r\", encoding=\"utf-8\")",
        "text = f.read()",
        "print(text)",
        "",
        "# 换成终端里的真实 Python 就能跑：",
        "#   python 文件名.py",
        "# 文件要和 .py 放在同一个文件夹里。"
      ].join("\n")
    },
    {
      id: "decorator",
      label: "装饰器",
      note: "@shout 在不改动 greet 本身的情况下，给它的返回值后面加了个「！」。",
      inputs: "",
      code: [
        "# 装饰器：不改原函数，给它加一层包装",
        "def shout(fn):",
        "    def wrapper(*args, **kwargs):",
        "        result = fn(*args, **kwargs)",
        "        return str(result) + \"！\"",
        "    return wrapper",
        "",
        "@shout",
        "def greet(name):",
        "    return \"你好，\" + name",
        "",
        "print(greet(\"小明\"))",
        "print(greet(\"小红\"))"
      ].join("\n")
    },
    {
      id: "with",
      label: "with 上下文管理器",
      note: "with 保证「开始」和「结束」成对执行，中途报错也会执行结束那段。",
      inputs: "",
      code: [
        "# with：进入时做一件事，离开时做另一件事",
        "class Timer:",
        "    def __enter__(self):",
        "        print(\"开始计时\")",
        "        return self",
        "",
        "    def __exit__(self, exc_type, exc_value, tb):",
        "        print(\"结束计时\")",
        "        return False",
        "",
        "with Timer() as t:",
        "    print(\"正在干活……\")"
      ].join("\n")
    },
    {
      id: "bigint",
      label: "大整数精确计算",
      note: "2**100 一点精度都不丢——这是浏览器版的强项之一。",
      inputs: "",
      code: [
        "# 大整数：浏览器版用 BigInt，不会退化成浮点数",
        "n = 2 ** 100",
        "print(n)",
        "print(\"它是\", len(str(n)), \"位数\")",
        "print(\"除以 7 余\", n % 7)"
      ].join("\n")
    },
    {
      id: "modules",
      label: "math / json 模块",
      note: "浏览器版能 import 的模块只有 math、random、json、time。",
      inputs: "",
      code: [
        "# 能用的模块：math / random / json / time",
        "import math",
        "import json",
        "",
        "data = {\"半径\": 3}",
        "print(json.dumps(data, ensure_ascii=False))",
        "print(\"圆的面积 ≈\", math.pi * 3 ** 2)"
      ].join("\n")
    }
  ];

  /* ---------- 本地存储（隐私模式下 localStorage 可能直接抛异常，全部包起来） ---------- */
  function lsGet(key) {
    try { return window.localStorage.getItem(key); } catch { return null; }
  }
  function lsSet(key, value) {
    try { window.localStorage.setItem(key, value); return true; } catch { return false; }
  }

  function readDrafts() {
    let list = null;
    try { list = JSON.parse(lsGet(LS_DRAFTS) || "null"); } catch { list = null; }
    if (!Array.isArray(list)) return [];
    return list
      .filter(d => d && typeof d === "object" && typeof d.name === "string" && typeof d.code === "string")
      .map(d => ({
        name: d.name,
        code: d.code,
        savedAt: Number.isFinite(d.savedAt) ? d.savedAt : 0
      }))
      .slice(0, MAX_DRAFTS);
  }
  function writeDrafts(list) {
    return lsSet(LS_DRAFTS, JSON.stringify(list.slice(0, MAX_DRAFTS)));
  }

  /* esc / toast / download 是 app.js 里的全局函数（经典脚本，后加载的 sandbox.js 直接能用）。
   * 万一加载顺序变了或 app.js 还没执行，退回到本文件自带的同名实现，绝不因为少个函数就白屏。 */
  const esc = typeof window.esc === "function"
    ? window.esc
    : function (s) {
      return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    };
  const toast = typeof window.toast === "function"
    ? window.toast
    : function (msg) { /* 没有全局 toast 就静默，不能因此抛错 */ void msg; };
  const downloadFile = typeof window.download === "function"
    ? window.download
    : function (name, content, mime) {
      const blob = new Blob([content], { type: mime + ";charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      URL.revokeObjectURL(a.href);
    };

  /* ---------- 解释器能力边界（从 PyExec.CAPABILITIES 读，不硬编码） ---------- */
  const FEATURE_LABELS = {
    exactInt: "大整数精确计算",
    bytes: "bytes 类型",
    decorators: "装饰器 @",
    withStatement: "with 语句",
    super: "super()",
    walrus: "海象运算符 :="
  };

  function renderCaps() {
    const P = window.PyExec;
    if (!P) {
      return `<p class="sb-caps-none">解释器没加载出来（pyexec.js）。刷新页面再试一次。</p>`;
    }
    const caps = P.CAPABILITIES || {};
    const supported = Object.keys(FEATURE_LABELS)
      .filter(k => caps[k] === true)
      .map(k => `<li class="sb-cap is-ok"><span class="sb-cap-mark">✓</span>${esc(FEATURE_LABELS[k])}</li>`);
    const modules = Array.isArray(caps.modules)
      ? caps.modules.map(m => `<li class="sb-cap is-ok"><span class="sb-cap-mark">✓</span><code>${esc(m)}</code> 模块</li>`)
      : [];
    const unsupported = Array.isArray(caps.unsupported)
      ? caps.unsupported.map(u => `<li class="sb-cap is-no"><span class="sb-cap-mark">✗</span>${esc(u)}</li>`)
      : [];

    return `
      <div class="sb-caps-row">
        <div class="sb-caps-group">
          <div class="sb-caps-label">能跑</div>
          <ul class="sb-caps-list">${supported.concat(modules).join("")}</ul>
        </div>
        <div class="sb-caps-group">
          <div class="sb-caps-label">跑不了（存成 .py 去终端跑）</div>
          <ul class="sb-caps-list">${unsupported.join("") || `<li class="sb-cap">（这份清单里没有列出限制）</li>`}</ul>
        </div>
      </div>
      <p class="sb-caps-version">当前解释器：Python ${esc(P.PY_VERSION || "未知版本")}。它只验证语法和逻辑，不是完整的 Python。</p>`;
  }

  /* ---------- 错误渲染：类型 + 行号 + 出错那行代码 + 消息 + 中文提示 ---------- */
  function renderError(err, code) {
    const lines = String(code).split("\n");
    const lineText = err.line && lines[err.line - 1] !== undefined ? lines[err.line - 1] : "";
    return `<div class="res-error">
      <div class="res-error-head">
        <span class="err-type">${esc(err.type)}</span>
        ${err.line ? `<span class="err-line">第 ${err.line} 行</span>` : ""}
      </div>
      ${lineText ? `<pre class="err-code"><code>${esc(lineText)}</code></pre>` : ""}
      <p class="err-msg">${esc(err.message)}</p>
      ${err.hint ? `<p class="err-hint">${esc(err.hint)}</p>` : ""}
    </div>`;
  }

  function init() {
    const root = document.getElementById("sandboxApp");
    if (!root) return;

    root.innerHTML = `
      <div class="sb-layout">
        <div class="sb-main">
          <div class="editor-wrap">
            <div class="editor-bar">
              <span>sandbox.py · 随便写</span>
              <div class="editor-actions">
                <button class="btn small" id="sbLoad" type="button" title="从电脑里选一个 .py 或 .txt 文件载入">载入 .py</button>
                <button class="btn small" id="sbSave" type="button" title="把现在的代码存成 sandbox.py">存成 .py</button>
                <button class="btn small" id="sbClear" type="button" title="清空编辑区">清空</button>
                <input type="file" id="sbFile" accept=".py,.txt" hidden>
              </div>
            </div>
            <textarea id="sandboxCode" spellcheck="false" autocomplete="off" autocapitalize="off"
              aria-label="自由沙盒代码编辑区" placeholder="在这里写 Python 代码……"></textarea>
          </div>

          <div class="run-bar">
            <button class="btn accent" id="sbRun" type="button">运行</button>
            <span class="run-hint"><kbd>Ctrl</kbd> + <kbd>Enter</kbd> 运行 · <kbd>Tab</kbd> 插入 4 个空格</span>
            <span class="sb-status" id="sbStatus" aria-live="polite"></span>
          </div>

          <div class="sb-inputs">
            <label class="sb-inputs-label" for="sandboxInputs">
              模拟输入 <span class="sb-inputs-sub">代码里用了 input() 才需要填，每行一个值，按顺序喂给程序</span>
            </label>
            <textarea id="sandboxInputs" spellcheck="false" rows="3"
              aria-label="模拟输入，每行一个值"
              placeholder="每行一个输入值，例如：&#10;50&#10;25&#10;42"></textarea>
          </div>

          <div class="sb-note">
            <h4>真实 Python 里怎么跑</h4>
            <ol>
              <li>点上面的「存成 .py」，会下载一个 <code>sandbox.py</code>。</li>
              <li>打开终端（Windows 搜「终端」或「命令提示符」），<code>cd</code> 到文件所在的文件夹。</li>
              <li>输入 <code>python sandbox.py</code> 回车。</li>
            </ol>
            <p>浏览器版只用来看语法对不对、逻辑通不通。<strong>文件读写、生成器、线程</strong>它跑不了——这类代码在沙盒里会报错，把它存成 .py 到终端里跑就正常了。</p>
          </div>
        </div>

        <div class="sb-side">
          <div class="result-panel" id="sbResult" role="status" aria-live="polite" hidden></div>

          <section class="sb-card sb-drafts" aria-label="草稿">
            <div class="sb-card-head">
              <h3>草稿</h3>
              <span class="sb-count" id="sbDraftCount"></span>
            </div>
            <div class="sb-draft-save">
              <input type="text" id="sbDraftName" aria-label="草稿名字" placeholder="草稿名字，例如：猜数字" maxlength="30">
              <button class="btn small" id="sbDraftSave" type="button">存草稿</button>
            </div>
            <ul class="sb-draft-list" id="sbDraftList"></ul>
            <p class="sb-draft-empty" id="sbDraftEmpty">还没有草稿。写好一段想留着的代码，存一份。</p>
          </section>

          <section class="sb-card sb-examples" aria-label="示例代码">
            <div class="sb-card-head">
              <h3>示例代码</h3>
              <span class="sb-count">点一下载入</span>
            </div>
            <div class="sb-example-list" id="sbExampleList">
              ${EXAMPLES.map(x => `
                <button class="sb-example" type="button" data-example="${esc(x.id)}">
                  <span class="sb-example-name">${esc(x.label)}</span>
                  <span class="sb-example-note">${esc(x.note)}</span>
                </button>`).join("")}
            </div>
          </section>

          <section class="sb-card sb-caps" aria-label="解释器能力">
            <div class="sb-card-head">
              <h3>这个浏览器版能跑什么</h3>
            </div>
            <div id="sbCaps">${renderCaps()}</div>
          </section>
        </div>
      </div>`;

    const editor = root.querySelector("#sandboxCode");
    const inputsEl = root.querySelector("#sandboxInputs");
    const result = root.querySelector("#sbResult");
    const statusEl = root.querySelector("#sbStatus");
    const runBtn = root.querySelector("#sbRun");
    const saveBtn = root.querySelector("#sbSave");
    const loadBtn = root.querySelector("#sbLoad");
    const clearBtn = root.querySelector("#sbClear");
    const fileInput = root.querySelector("#sbFile");
    const draftNameEl = root.querySelector("#sbDraftName");
    const draftSaveBtn = root.querySelector("#sbDraftSave");
    const draftListEl = root.querySelector("#sbDraftList");
    const draftEmptyEl = root.querySelector("#sbDraftEmpty");
    const draftCountEl = root.querySelector("#sbDraftCount");
    const exampleListEl = root.querySelector("#sbExampleList");

    /* ---------- 状态 ---------- */
    let drafts = readDrafts();
    let activeDraft = null;          // 当前草稿名；null = 还没命名的新代码
    let dirty = false;               // 和上次存草稿时相比有没有改动
    let saveTimer = null;

    /* ---------- 自动保存（600ms 防抖） ---------- */
    function saveCurrentNow() {
      clearTimeout(saveTimer);
      saveTimer = null;
      const ok = lsSet(LS_CURRENT, editor.value);
      lsSet(LS_INPUTS, inputsEl.value);
      return ok;
    }
    function scheduleSave() {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveCurrentNow, AUTOSAVE_MS);
    }

    /* ---------- 草稿 ---------- */
    function sameAsDraft(name, code) {
      const hit = drafts.find(d => d.name === name);
      return !!hit && hit.code === code;
    }

    function renderDrafts() {
      draftCountEl.textContent = `${drafts.length} / ${MAX_DRAFTS}`;
      draftEmptyEl.hidden = drafts.length > 0;
      draftListEl.innerHTML = drafts.map(d => {
        const isCurrent = d.name === activeDraft;
        const unsaved = isCurrent && dirty;
        return `<li class="sb-draft${isCurrent ? " is-current" : ""}">
          <button class="sb-draft-open" type="button" data-draft-open="${esc(d.name)}" title="载入这份草稿">
            <span class="sb-draft-name">${esc(d.name)}</span>
            <span class="sb-draft-meta">${esc(formatTime(d.savedAt))}${unsaved ? ` · <em class="sb-unsaved">未保存</em>` : ""}</span>
          </button>
          <button class="sb-draft-del" type="button" data-draft-del="${esc(d.name)}" aria-label="删除草稿 ${esc(d.name)}" title="删除这份草稿">✕</button>
        </li>`;
      }).join("");
    }

    function formatTime(ts) {
      if (!ts) return "";
      const d = new Date(ts);
      const pad = n => String(n).padStart(2, "0");
      return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    function setStatus(msg, kind) {
      statusEl.textContent = msg || "";
      statusEl.dataset.kind = kind || "";
    }

    function loadDraft(name) {
      const hit = drafts.find(d => d.name === name);
      if (!hit) return;
      editor.value = hit.code;
      activeDraft = hit.name;
      dirty = false;
      draftNameEl.value = hit.name;
      saveCurrentNow();
      renderDrafts();
      setStatus(`已载入草稿「${hit.name}」`, "ok");
      editor.focus();
    }

    function saveDraft() {
      const name = (draftNameEl.value || "").trim();
      if (!name) {
        setStatus("先给草稿起个名字", "warn");
        draftNameEl.focus();
        return;
      }
      if (!editor.value.trim()) {
        setStatus("代码是空的，没什么可存的", "warn");
        return;
      }
      const idx = drafts.findIndex(d => d.name === name);
      const entry = { name, code: editor.value, savedAt: Date.now() };
      if (idx >= 0) {
        drafts[idx] = entry;
      } else {
        if (drafts.length >= MAX_DRAFTS) {
          setStatus(`最多 ${MAX_DRAFTS} 份草稿，先删一份再存`, "warn");
          return;
        }
        drafts.push(entry);
      }
      const ok = writeDrafts(drafts);
      activeDraft = name;
      dirty = false;
      renderDrafts();
      if (ok) toast(`草稿「${name}」已保存`);
      else setStatus("存不了：浏览器禁用了本地存储", "warn");
      if (ok) setStatus(`草稿「${name}」已保存`, "ok");
    }

    function deleteDraft(name) {
      const idx = drafts.findIndex(d => d.name === name);
      if (idx < 0) return;
      drafts.splice(idx, 1);
      writeDrafts(drafts);
      if (activeDraft === name) {
        activeDraft = null;
        dirty = false;
        draftNameEl.value = "";
      }
      renderDrafts();
      setStatus(`已删除草稿「${name}」`, "ok");
    }

    /* ---------- 运行 ---------- */
    function parseInputs() {
      const text = inputsEl.value;
      if (!text) return [];
      // 去掉末尾的空行：学员在最后多敲了一个回车不算一次输入
      const lines = text.split("\n");
      while (lines.length && lines[lines.length - 1] === "") lines.pop();
      return lines;
    }

    function handleRun() {
      saveCurrentNow();
      const P = window.PyExec;
      result.hidden = false;

      if (!P || typeof P.run !== "function") {
        result.className = "result-panel is-error";
        result.innerHTML = `<div class="res-head"><strong>解释器没加载出来</strong>
          <span class="res-sub">pyexec.js 没有载入，刷新页面再试一次</span></div>`;
        return;
      }

      const code = editor.value;
      const inputs = parseInputs();
      const t0 = (window.performance && performance.now) ? performance.now() : Date.now();
      let out = null;
      try {
        out = P.run(code, { inputs: inputs, trace: false });
      } catch (e) {
        result.className = "result-panel is-error";
        result.innerHTML = `<div class="res-head"><strong>解释器崩了</strong>
          <span class="res-sub">这不该发生，请把这段代码记下来</span></div>
          <div class="res-error"><p class="err-msg">${esc(String(e && e.message ? e.message : e))}</p></div>`;
        return;
      }
      const ms = ((window.performance && performance.now) ? performance.now() : Date.now()) - t0;

      // 用了 input() 但没喂够输入：EOFError 的默认文案是练习场的口吻，沙盒里要说人话
      if (!out.ok && out.error && out.error.type === "EOFError" && (out.uses.input || 0) > 0) {
        const need = out.uses.input;
        result.className = "result-panel is-error";
        result.innerHTML = `<div class="res-head"><strong>代码在等输入</strong>
          <span class="res-sub">代码里用了 input()，浏览器不会弹输入框</span></div>
          <div class="res-error">
            <div class="res-error-head">
              <span class="err-type">EOFError</span>
              ${out.error.line ? `<span class="err-line">第 ${out.error.line} 行</span>` : ""}
            </div>
            <p class="err-msg">代码里有 ${need} 处 <code>input()</code>，你填了 ${inputs.length} 行输入${inputs.length ? "，不够用" : ""}。</p>
            <p class="err-hint">把程序要读的内容填到左边的「模拟输入」里，<strong>每行一个值</strong>，按顺序喂给程序，然后重新运行。
              ${out.stdout ? "下面已经跑出来的输出也是真实结果。" : ""}
              想在真实终端里边输边看，就点「存成 .py」，然后 <code>python sandbox.py</code>。</p>
            ${out.stdout ? `<pre class="res-out">${esc(out.stdout)}</pre>` : ""}
          </div>`;
        setStatus("缺输入", "warn");
        return;
      }

      if (!out.ok) {
        const isSyntax = out.error && /Syntax|Indentation|Tab/.test(out.error.type);
        result.className = "result-panel is-error";
        result.innerHTML = `<div class="res-head"><strong>${isSyntax ? "语法没通过" : "代码没跑通"}</strong>
          <span class="res-sub">这是解释器真的跑出来的报错，行号可以直接定位</span></div>` + renderError(out.error, code);
        setStatus(`报错：${out.error.type}${out.error.line ? " 第 " + out.error.line + " 行" : ""}`, "bad");
        return;
      }

      const lines = out.lines.length;
      result.className = "result-panel is-pass";
      result.innerHTML = `<div class="res-head"><strong>跑通了</strong>
        <span class="res-sub">${lines ? `输出 ${lines} 行` : "没有任何输出"}${inputs.length ? ` · 喂了 ${inputs.length} 行输入` : ""} · ${ms.toFixed(ms < 10 ? 1 : 0)} ms</span></div>
        <pre class="res-out${out.stdout === "" ? " is-empty" : ""}">${esc(out.stdout === "" ? "（这段代码没有任何输出）" : out.stdout)}</pre>`;
      setStatus("跑通了", "ok");
    }

    /* ---------- 导出 / 载入 ---------- */
    function exportPy() {
      const code = editor.value;
      if (!code.trim()) {
        setStatus("代码是空的，没什么可存的", "warn");
        return;
      }
      const name = (activeDraft || draftNameEl.value || "").trim();
      const fileName = (name ? name.replace(/[\\/:*?"<>|]/g, "_") : "sandbox") + ".py";
      try {
        downloadFile(fileName, code, "text/x-python");
        setStatus(`已下载 ${fileName}`, "ok");
        toast(`已下载 ${fileName}，到终端里 python ${fileName} 接着跑`);
      } catch (e) {
        setStatus("下载失败：" + String(e && e.message ? e.message : e), "bad");
      }
    }

    function importPy(file) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        editor.value = String(reader.result == null ? "" : reader.result);
        activeDraft = null;
        dirty = true;
        draftNameEl.value = file.name.replace(/\.(py|txt)$/i, "").slice(0, 30);
        saveCurrentNow();
        renderDrafts();
        setStatus(`已载入 ${file.name}`, "ok");
        editor.focus();
      };
      reader.onerror = () => setStatus("读取文件失败，换一个文件试试", "bad");
      reader.readAsText(file, "utf-8");
    }

    /* ---------- 示例 ---------- */
    function loadExample(id) {
      const ex = EXAMPLES.find(x => x.id === id);
      if (!ex) return;
      editor.value = ex.code;
      if (ex.inputs) inputsEl.value = ex.inputs;
      activeDraft = null;
      dirty = true;
      draftNameEl.value = "";
      saveCurrentNow();
      renderDrafts();
      setStatus(`已载入示例「${ex.label}」，点运行看看`, "ok");
      editor.focus();
    }

    /* ---------- 事件 ---------- */
    editor.addEventListener("input", () => {
      dirty = true;
      scheduleSave();
      if (activeDraft) renderDrafts();
    });
    inputsEl.addEventListener("input", scheduleSave);

    editor.addEventListener("keydown", e => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleRun();
        return;
      }
      if (e.key === "Tab") {
        e.preventDefault();
        const start = editor.selectionStart;
        const end = editor.selectionEnd;
        const value = editor.value;
        editor.value = value.slice(0, start) + "    " + value.slice(end);
        editor.selectionStart = editor.selectionEnd = start + 4;
        dirty = true;
        scheduleSave();
        if (activeDraft) renderDrafts();
      }
    });

    runBtn.addEventListener("click", handleRun);
    saveBtn.addEventListener("click", exportPy);
    loadBtn.addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", () => {
      const file = fileInput.files && fileInput.files[0];
      importPy(file);
      fileInput.value = "";
    });

    clearBtn.addEventListener("click", () => {
      editor.value = "";
      activeDraft = null;
      dirty = true;
      draftNameEl.value = "";
      result.hidden = true;
      saveCurrentNow();
      renderDrafts();
      setStatus("已清空", "ok");
      editor.focus();
    });

    draftSaveBtn.addEventListener("click", saveDraft);
    draftNameEl.addEventListener("keydown", e => {
      if (e.key === "Enter") { e.preventDefault(); saveDraft(); }
    });

    draftListEl.addEventListener("click", e => {
      const del = e.target.closest("[data-draft-del]");
      if (del) { deleteDraft(del.dataset.draftDel); return; }
      const open = e.target.closest("[data-draft-open]");
      if (open) loadDraft(open.dataset.draftOpen);
    });

    exampleListEl.addEventListener("click", e => {
      const btn = e.target.closest("[data-example]");
      if (btn) loadExample(btn.dataset.example);
    });

    /* 关页面前把还没落盘的改动存掉 */
    window.addEventListener("beforeunload", () => { saveCurrentNow(); });

    /* ---------- 启动：恢复上次的代码 / 输入 / 草稿 ---------- */
    const savedCode = lsGet(LS_CURRENT);
    editor.value = savedCode !== null && savedCode !== "" ? savedCode : DEFAULT_CODE;
    const savedInputs = lsGet(LS_INPUTS);
    if (savedInputs) inputsEl.value = savedInputs;

    // 上次打开时正对着某份草稿：按内容匹配回来（草稿被删了就不算）
    const matched = drafts.find(d => d.code === editor.value);
    activeDraft = matched ? matched.name : null;
    dirty = false;
    if (activeDraft) draftNameEl.value = activeDraft;

    renderDrafts();
    setStatus("", "");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
