// 生成 algolab-全课程报告.md：A/D 手写分析 + B/C 由 JSON 全量生成
import fs from 'node:fs';
const url = (f) => new URL('./' + f, import.meta.url);
const d = JSON.parse(fs.readFileSync(url('algolab-courses.json'), 'utf8'));

const strip = (h) => String(h ?? '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const esc = (s) => strip(s).replace(/\|/g, '\\|');
const firstSentences = (bodyArr, cap = 170) => {
  if (!Array.isArray(bodyArr)) return esc(bodyArr);
  const parts = bodyArr.map((p) => {
    const t = strip(p);
    const sentences = t.match(/[^。！？]*[。！？]?/g) || [t];
    let acc = '';
    for (const s of sentences) {
      if (!s.trim()) continue;
      if (acc && acc.length + s.length > 80) break;
      acc += s;
      if (acc.length >= 60) break;
    }
    return acc.trim();
  }).filter(Boolean);
  let s = parts.join('；');
  if (s.length > cap) s = s.slice(0, cap) + '…';
  return esc(s);
};

const L = [];
const push = (...xs) => L.push(xs.join('\n'));

// ================= 头部 =================
push(`# Algo Lab 全课程提取报告

> 站点：<https://byte-sized-algorithms.vercel.app/>（Algo Lab，设计者 [@DilumSanjaya](https://x.com/DilumSanjaya)）
> 提取时间：${d.meta.extractedAt.slice(0, 10)}　提取方式：纯静态提取（未逐页点击），覆盖率 **86/86 课、529/529 步，0 失败**
> 配套数据：\`research/algolab-courses.json\`（机器可读全量数据，含英文原文 + 官方简体中文翻译）

## 0. 实际规模与任务预期的差异（重要）

| 项目 | 任务预期 | 实际提取结果 |
|---|---|---|
| 分类数 | 约 10 | **14 个分类（章）** |
| 课程数 | 69 | **86 课**（侧栏自述 "86 lessons"，与 chunk 内课程对象逐一核对一致） |
| 每课步数 | 固定 7 步 | **5–8 步不等**：6 步 × 60 课（主流）、7 步 × 12 课、5 步 × 9 课、8 步 × 5 课，共 529 步 |
| 测验题 | 有 | **没有独立测验/quiz 组件**。反馈由「场景动画 + 事实表 + 代码行高亮」三重同步承担（详见 D 节） |
| 语言 | 英文 | 界面与课程支持 **21 种语言**，含官方简体中文（zh-Hans）与繁体中文（zh-Hant）；本报告课程摘要直接采用官方中文译文 |

**提取方法**：首页 HTML → 定位 Vite 主 bundle \`index-BKyL8mWK.js\` → 从 \`__vite__mapDeps\` 与懒加载注册表找出全部课程 chunk（basics 27 课 / structures 32 课 / techniques 27 课）与 2 个场景引擎 chunk → 在 Node + jsdom 中真实执行这些 bundle（补齐 matchMedia/ResizeObserver/canvas.measureText 桩）→ 实例化每课的 \`createScene\` 与卡片工厂，取场景 aria-label 与卡片 DOM → 下载官方 zh-Hans 翻译 chunk（\`{课程id: {英文: 中文}}\` 结构，86 课全覆盖）按站点同款遍历规则合并中文。全程 0 失败；529 步中仅 5 个步骤标题未译（\`push_back\` 等代码标识符与 \`n log n\`，属刻意保留）。

**research\\ 目录留存文件**：原始 bundle 10 个（index / basics / structures / techniques / scene×2 / zh-Hans×4）、\`app-rendered.html\`（jsdom 渲染出的完整应用 DOM，151KB）、\`extract.mjs\` / \`postprocess.mjs\`（可复现脚本）、\`algolab-courses.json\`（约 2MB 全量数据）、本报告。

---

## A. 功能全清单

### A.1 导航与路由
| 功能 | 实现细节 |
|---|---|
| Hash 路由 | \`#/课程slug/步号\`（如 \`#/big-o/3\`）；每步 \`history.replaceState\` 更新 URL，可直接分享/深链到任意一步；无效课程回退默认课并弹 toast |
| 顶栏导航 | Learn（当前）+ Practice / Cheatsheets / Challenges / Progress 四个「coming soon」占位按钮，点击弹 toast 提示 |
| 侧栏课程树 | 14 章可折叠树（role=tree）；每章显示完成数 \`o/n\`；每课图标区分未完成（file）/已完成（fileCheck）；当前课高亮 + aria-current；底部总进度 pill（x/86 + 进度条） |
| 面包屑 | 课头显示「第 N 章 · 章名」+「Lesson n of total」 |
| 等距楼梯进度图 | 课头内嵌 SVG：把本章各课画成一级级台阶，已完成/当前/未完成三种状态（站点标志性视觉语言用在进度上） |
| 课间导航 | 步骤卡底部 Back / Next 按钮；最后一步变为「Next lesson: {下一课标题}」；全课程最后一课变为「Try another: {第一课}」（循环）；无下一课时显示「Lesson complete」 |
| 移动端抽屉 | ≤1260px 侧栏变抽屉：汉堡按钮、scrim 遮罩、Escape 关闭、关闭时 inert、打开时焦点送入当前课 |

### A.2 步骤引擎（核心教学界面）
| 功能 | 实现细节 |
|---|---|
| 步骤条 | 横向轨道，每步一个「编号 + 标题」按钮；is-done / is-active 状态；aria-current="step"；显示「Step n of total」；←/→ 键提示 |
| 自动滚动 | 切换步骤时滚动轨道，保证当前步及前后各一步可见；两端箭头按钮 + 渐隐遮罩（has-earlier/has-later） |
| 步骤卡 | 全部步骤页一次性预渲染，aria-live="polite"；翻页带方向动画（from-left/right、to-left/right）；顶部「Step n / N」+ kind 类型标签（概念/问题/结果…） |
| 下一步预览 | **Next 按钮文案是「Next: {下一步标题}」**——点击前就知道要去哪（详见 D 节） |
| 键盘 | ←/→ 切步（输入框内不拦截）；Ctrl/Cmd+K 搜索；Esc 关对话框/抽屉 |
| 完成判定 | 到达最后一步即标记完成（无测验门槛），写 localStorage 并刷新侧栏/进度 |

### A.3 可视化场景
| 功能 | 实现细节 |
|---|---|
| 等距 SVG 引擎 | 自研 25° 等距投影（prism/plate/project/onFace 矩阵），无第三方图形库；每课一个独立场景，\`role="img"\` + 完整 aria-label 文字描述 |
| 状态驱动动画 | 每步给一个 state 对象，场景 diff 后按 ease/dur/delay/arc/drop/land 参数补间；深度排序保证遮挡正确；进场 drop 动画、移动弧线、落地回弹 |
| 气泡旁白 | state.say 在场景元素旁挂标签气泡，用第一人称短句解释当前发生的事 |
| 自适应 | viewBox 按内容包围盒自动调整；\`--view-w/h\` CSS 变量驱动布局 |
| 动效克制 | prefers-reduced-motion 时全部动画即时化；主题切换的 View Transition 同样尊重该设置 |

### A.4 代码面板（82/86 课）
| 功能 | 实现细节 |
|---|---|
| 统一伪代码语言 | 全站一套方言：\`if / else / while / for each / for / repeat / until / return / error\` 关键字高亮，\`← →\` 赋值/指向运算符高亮，\`//\` 注释高亮，顶格且以 \`:\` 结尾的行识别为函数头 |
| 行号 + 缩进 | 每行带行号，缩进用 CSS 变量 \`--indent\` |
| 步骤联动高亮 | 每步的 \`lines\` 字段指定当前执行到的伪代码行，切步即高亮——代码、动画、讲解三者同步 |
| 多语言关键字 | 关键字表本身可翻译，非英语时用 Unicode 感知正则匹配 |

### A.5 事实卡与特殊交互卡
| 卡片 | 出现 | 内容 |
|---|---|---|
| facts-card | 81 课 | 随步骤更新的动态表（label/detail/value，当前行 active 高亮）+ 一句 note，如 Big-O 课的「Steps taken」步数表 |
| cost-card | arrays | 操作复杂度表：Read a[i] O(1) / Insert middle O(n) / Remove middle O(n) / Append O(1)，随步骤点亮对应行 |
| memory 卡 | linked-lists | 内存布局示意（节点散布 + 指针连线），由场景引擎动态填充 |
| order-card | queues | 「Joined / Left」两行记录入队出队顺序 |
| search-card | binary-search | 搜索空间条：9 个候选值 + 剩余计数 + 已排除轨迹，随折半收缩 |
| scale-card | binary-search | 规模对比 meter：9 项→4 次、1000 项→10 次、100 万→20 次、10 亿→30 次 |
| 无代码面板的 4 课 | matrices / graph-representation / binary-search / stability-and-limits | 用 facts/特殊卡替代 |

### A.6 进度与持久化（全部 localStorage，无账号无后端）
| 键 | 内容 |
|---|---|
| \`algolab:done\` | 已完成课程 id 集合（Set 序列化）；到达最后一步写入 |
| \`algolab:recent\` | 最近 5 条 \`{id, step}\`；搜索对话框空查询时显示「Recent · Continue at step n: {步骤标题}」，一键续读 |
| \`algolab:theme\` | light/dark 手动选择 |
| \`algolab:lang\` | 语言选择 |

### A.7 搜索（Ctrl/Cmd+K）
- 8 级模糊评分：① 标题全等 → ② 整词匹配（容忍复数 s）→ ③ 词前缀 → ④ 标题子串 → ⑤ 首字母缩写（如 bfs→Breadth-First Search）→ ⑥ 章节名/章首字母 → ⑦ 步骤标题或正文 \<strong\> 关键词 → ⑧ 步骤全文子串。
- Unicode 折叠：变音符 NFD 去除、弯引号/长破折号归一，非 ASCII 字符取折叠首字母。
- 命中步骤时**直接深链到该步** \`#/id/n\`；结果按章分组，显示完成数。
- 键盘：↑↓ 循环、PageUp/Down ±6、Enter 打开、Esc 关闭、Tab 锁在对话框内；aria-activedescendant 跟随；打开时整个 app inert。
- 索引在全部课程懒加载完成后构建；未加载完时显示「Fetching the lessons…」。

### A.8 主题
- light/dark 双主题；HTML 内联预绘脚本读 localStorage/系统偏好，**首帧前定主题防闪烁**。
- 未手动选择时跟随系统 \`prefers-color-scheme\` 并实时监听变化；手动选择后锁定。
- 切换用 \`document.startViewTransition\` 平滑过渡（reduced-motion 或不支持时直接切）；同步更新 \`theme-color\` meta（dark #0b0c0e / light #f7f4ee）。

### A.9 多语言（21 种）
en, es, pt, fr, it, de, nl, pl, tr, id, vi, el, uk, ru, **zh-Hans, zh-Hant**, ja, ko, hi, ar, he。
- 首次访问按 \`navigator.languages\` 自动探测；zh 按地区后缀分流 Hant（tw/hk/mo）/Hans；旧代码 iw→he、in→id。
- ar/he 自动 RTL（\`dir\` 属性）；语言名用 \`Intl.DisplayNames\` 本地化显示。
- 翻译按「共享 UI 字典 + 每课字典」两层懒加载；切语言即时重渲染当前课（\`algolab:language\` 事件）。
- 数字本地化（\`toLocaleString\`，阿语保留拉丁数字）。

### A.10 反馈、容错与性能
- toast：role=status、aria-live=polite、2.6s 自动消失、重复触发抖动提示。
- 课程加载失败：toast 提示 + 恢复上一课 URL。
- 路由级代码分割：3 个课程 chunk + 2 个场景引擎 chunk，modulepreload；空闲时（requestIdleCallback，4s 超时）预取全部课程与翻译，\`navigator.connection.saveData\` 时跳过。
- 无任何后端请求（除静态资源）；无账号、无遥测。

### A.11 无障碍清单
role=tree/treeitem/dialog/status、aria-current（page/step）、aria-live（polite）、aria-expanded、aria-keyshortcuts、aria-activedescendant、aria-label（场景全描述）、焦点管理（对话框关闭还原焦点、抽屉焦点送入）、inert 背景、kbd 快捷键提示、prefers-reduced-motion 全量降级。

---

## B. 全部课程目录（14 分类 → 86 课）
`);

// ================= B 目录 =================
let n = 0;
for (const [ci, c] of d.chapters.entries()) {
  const ls = d.lessons.filter((l) => l.chapter === c.title);
  push(`\n### B.${ci + 1} ${c.titleZh}（${c.title}）— ${ls.length} 课 / ${ls.reduce((a, l) => a + l.stepCount, 0)} 步\n`);
  push('| # | 课名（中文） | 课名（英文） | slug | 步数 |', '|---|---|---|---|---|');
  for (const l of ls) {
    n++;
    push(`| ${n} | ${esc(l.titleZh)} | ${esc(l.title)} | \`${l.id}\` | ${l.stepCount} |`);
  }
}

// ================= C 每课摘要 =================
push(`\n---\n\n## C. 每课内容摘要（86 课一课不落，共 529 步）\n\n> 摘要采用官方简体中文译文；「要点」取每段讲解的首句，全文与英文原文见 JSON。\n> 每课结构：可视化描述 → 逐步表（类型 / 标题 / 要点 / 旁注）→ 伪代码（如有）。\n> 旁注图标：⚡=bolt（经验法则/成本），⚠=alert（陷阱警示），💡=无图标（普通提示）。\n`);
const iconMap = { bolt: '⚡', alert: '⚠' };
n = 0;
for (const [ci, c] of d.chapters.entries()) {
  const ls = d.lessons.filter((l) => l.chapter === c.title);
  push(`\n### C.${ci + 1} ${c.titleZh}（${c.title}）\n`);
  for (const l of ls) {
    n++;
    const cards = l.cardTitles.map((t, i) => {
      const cls = l.cards[i].cls.replace('card ', '');
      return t === cls ? t : `${t}（${cls}）`;
    }).join('、');
    push(`#### ${n}. ${esc(l.titleZh)}（${esc(l.title)}）\`${l.id}\`\n`);
    push(`- **步数**：${l.stepCount}　**右栏卡片**：${esc(cards)}`);
    push(`- **可视化**：${esc(l.vizLabelZh || l.vizLabel)}`);
    push('');
    push('| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |', '|---|---|---|---|---|');
    for (let i = 0; i < l.steps.length; i++) {
      const s = l.stepsZh[i];
      const note = s.note ? `${iconMap[s.note.icon] || '💡'} ${esc(s.note.title)}：${esc(s.note.text).slice(0, 130)}` : '—';
      push(`| ${i + 1} | ${esc(s.kind)} | ${esc(s.label)} | ${firstSentences(s.body)} | ${note} |`);
    }
    if (l.pseudocode) {
      push('\n<details><summary>伪代码（' + l.pseudocode.length + ' 行）</summary>\n');
      push('```text\n' + l.pseudocode.join('\n') + '\n```\n');
      push('</details>');
    }
    push('');
  }
}

// ================= D 交互模式分析 =================
push(`---

## D. 交互模式分析：它怎么教、怎么反馈、怎么连接知识

### D.1 微步骤叙事弧：每课都是一幕「问题 → 演示 → 结果 → 代价」的短剧

529 步的类型标签统计暴露了模板：**Step（操作演示）87 次、Problem（问题引入）58 次、Result（结果收束）58 次、Concept（概念铺垫）37 次**，其余是 Insert/Push/Partition/Backtrack 等具体动作标签。几乎每课都有 Problem 开场和 Result 收尾——不是「知识点罗列」，而是「先让你看见问题，再一步步动手解决，最后看见结果并反思代价」。

- 每步只改变一个状态变量（state 是极小的纯数据对象：\`{n:4}\`、\`{stack:[...],op:'push'}\`），认知负荷被切到最小；
- kind 标签（概念/问题/结果/陷阱…）直接显示在步骤卡上，学习者随时知道「这一步在整幕剧里的角色」；
- 5–8 步的弹性长度说明步数服从内容而非模板：操作多的课（reversing-a-list、deques、simple-sorts）给 8 步，概念课给 5–6 步。

### D.2 没有测验，反馈却更密：三重同步 + 旁白 + 预览

站点**没有任何 quiz**，它的反馈是持续、即时、多通道的：

1. **场景动画**：切步即触发补间动画（drop/arc/land），眼睛直接看到「这一步发生了什么」；
2. **事实表**：右栏数字表同步更新并高亮当前行（如步数、剩余搜索空间、已用容量），把视觉变化翻译成可读数据；
3. **代码行高亮**：伪代码面板点亮当前执行的行（lines 字段），把动画锚定到代码；
4. **气泡旁白**（state.say）：场景元素旁的第一人称短句（「6 来了，把 1 挤了出去」），相当于老师在你耳边解说；
5. **Next 按钮预览下一步标题**：「Next: Double the input」——点击前就知道要去哪，导航零不确定性，这是对「下一步会发生什么」的预先反馈。

相比「学完再测」的延迟反馈，这种「每一步都被看见、被解释、被量化」的设计让错误理解在发生的当下就被视觉证据纠正。完成判定也呼应这一点：到达最后一步即完成，不设测验门槛——它信任过程而非考试。

### D.3 知识连接：一套视觉词汇 + 一套伪代码方言 + 显式互引

- **统一等距视觉语言**：86 课全部用同一套 25° 等距方块引擎——数组是方块排、栈是叠盘、树是立架、图是地面节点、DP 是填表格。学过一课，下一课的「读图能力」直接迁移；连进度条都做成等距楼梯。
- **统一伪代码方言**：全站 82 课共用一套关键字（for each / repeat / ←），学会一次读法处处可用；关键字表还可翻译。
- **正文显式互引**：Bellman–Ford 开篇即「Dijkstra with one change」；monotonic-queue 联系 sliding-window 与 monotonic-stack；quickselect 复用 quick-sort 的 partition（伪代码注释直接写 \`// as in quick sort\`）；Big-O 作为第一课成为全站复杂度通用语。
- **Cost 旁注贯穿 82 处**：几乎每课结尾都回答「这要花多少代价」，把新知识挂回复杂度主线；Rule of thumb（10 处）给出可迁移的决策经验（「把 O(n²) 变成 O(n) 是这门课的主旋律」）。
- **章节依赖排序**：基础→数组/链表/栈队→哈希/树/堆/图→排序/贪心/回溯/DP/位运算/难题，前置知识总在前面；搜索支持按步骤正文命中并深链到具体一步，任何知识点都可被精确召回；Recent 五条续读记录降低回访成本。

### D.4 进度动机：四层进度表征 + 宽松完成 + 循环导航

同一次「完成」被表达四次：步骤条 is-done → 课头楼梯图台阶点亮 → 侧栏章计数 o/n + fileCheck 图标 → 底部总进度 pill x/86。多粒度表征让「我走了多远」在任何视野尺度都可见。最后一课的 Next 变成「Try another」循环回第一课，消灭「学完了然后呢」的决策真空。

### D.5 克制：MVP 只做好一件事

Practice / Cheatsheets / Challenges / Progress 四个导航项全部是 coming soon 占位（点击只弹 toast）——站点把全部工程力投入 Learn 单体验：无账号、无后端、无遥测，localStorage 四键持久化，路由级分包 + 空闲预取。21 语言与完整无障碍不是附加项而是架构内建（翻译字典分层懒加载、场景全 aria-label、reduced-motion 全量降级、首帧前定主题）。

### D.6 对 Python 学习工作台最值得借鉴的 5 个细节

1. **「Next: {下一步标题}」预览按钮**：把下一步预告写进按钮文案，导航零悬念，同时天然形成学习路径的「钩子」。实现成本极低，收益极高。
2. **三重同步反馈替代测验**：动画（看见）+ 数据表（量化）+ 代码行高亮（锚定）同帧更新，辅以元素旁的气泡旁白。对 Python 工作台即：执行动画 + 变量/内存表 + 当前执行行高亮三者联动，每步都有即时反馈，不必等章节测验。
3. **Problem→Result 叙事弧 + Cost/Rule of thumb 旁注**：每个知识点用「先看见问题」开场、用「结果 + 代价」收尾；旁注固定回答「什么时候用、花多少代价、有什么陷阱」。可直接作为工作台课稿模板。
4. **8 级模糊搜索 + 步骤级深链 + Recent 续读**：搜索能命中正文关键词并直接跳到那一步（\`#/id/n\`），空查询显示最近 5 条「Continue at step n」。知识可召回、学习可续接，复习成本极低。
5. **多层进度表征 + 宽松完成判定**：步骤→课→章→总进度四级可视化，到达末步即完成（不考试）。配合统一视觉词汇（工作台可统一「内存格子/指针箭头」视觉语言），让迁移学习和动机维持都变容易。

---

## 附录：数据模板与覆盖率核验

### 课程对象精确结构（从 bundle 执行结果核出）

\`\`\`text
lesson = {
  id: slug,                    # 如 'big-o'
  title: 英文标题,              # 中文在 zh-Hans 字典
  createScene(host) -> {show(state,{intro,animate}), destroy()},   # 等距 SVG 场景
  cards: [factory(controller) -> {el, update(stepIndex), destroy?}],
  steps: [step, ...]           # 5–8 个
}
step = {
  label: 步骤标题,
  kind:  类型标签,              # Concept/Problem/Step/Result/Cost/Watch out/…（共 130+ 种）
  body:  [段落HTML, ...],       # 1–2 段，含 <strong>/<em>
  note:  {title, icon?, text}?  # 旁注；icon: bolt(84)/alert(15)/无(79)
  state: {…},                  # 场景状态纯数据（n/stack/tree/say/…），驱动动画
  facts: {rows:[{label,detail,value,active}], note}? | 直接数组,
  lines: [行号, ...]?           # 当前步高亮的伪代码行
}
卡片组合：step-card(86) + code-panel(82) + facts-card(81)；
特殊卡：cost-card(arrays)/memory(linked-lists)/order-card(queues)/search-card+scale-card(binary-search)
\`\`\`

### 覆盖率核验
- 课程：**86/86**（basics 27 + structures 32 + techniques 27，与侧栏注册表、翻译字典键集三方一致）
- 步骤：**529/529**，场景创建与卡片实例化 **0 失败**
- 中文：86 课标题、529 步标题/正文/旁注/事实表全部有官方译文（5 个代码标识符标题刻意保留原文）
- 伪代码：82 课全行提取（含行号与缩进）；场景描述 86/86（其中 32 条有官方中文译文）
- 应用功能：A 节 11 组全部来自主 bundle 源码与渲染 DOM 双重证据

### 原始文件清单（research\\）
| 文件 | 说明 |
|---|---|
| index-BKyL8mWK.js | 主 bundle（路由/搜索/进度/主题/i18n/步骤引擎） |
| basics-D71IzsaR.js / structures-Cs3hQIWB.js / techniques-x3qS0Y78.js | 3 个课程 chunk（27+32+27 课） |
| scene-BZ2kI7q5.js / scene-CIc0CAPu.js | 2 个等距场景引擎 chunk |
| zh-Hans-{basics,structures,techniques,ui}-*.js | 官方简体中文翻译（86 课全覆盖 + UI 396 条） |
| app-rendered.html | jsdom 渲染的完整应用 DOM（功能取证） |
| extract.mjs / postprocess.mjs | 可复现提取脚本 |
| algolab-courses.json | 全量机器可读数据（英中双语） |
`);

fs.writeFileSync(url('algolab-全课程报告.md'), L.join('\n'));
console.log('report bytes:', fs.statSync(url('algolab-全课程报告.md')).size, 'lessons rendered:', n);