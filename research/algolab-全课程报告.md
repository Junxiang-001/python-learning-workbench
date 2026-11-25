# Algo Lab 全课程提取报告

> 站点：<https://byte-sized-algorithms.vercel.app/>（Algo Lab，设计者 [@DilumSanjaya](https://x.com/DilumSanjaya)）
> 提取时间：2026-11-25　提取方式：纯静态提取（未逐页点击），覆盖率 **86/86 课、529/529 步，0 失败**
> 配套数据：`research/algolab-courses.json`（机器可读全量数据，含英文原文 + 官方简体中文翻译）

## 0. 实际规模与任务预期的差异（重要）

| 项目 | 任务预期 | 实际提取结果 |
|---|---|---|
| 分类数 | 约 10 | **14 个分类（章）** |
| 课程数 | 69 | **86 课**（侧栏自述 "86 lessons"，与 chunk 内课程对象逐一核对一致） |
| 每课步数 | 固定 7 步 | **5–8 步不等**：6 步 × 60 课（主流）、7 步 × 12 课、5 步 × 9 课、8 步 × 5 课，共 529 步 |
| 测验题 | 有 | **没有独立测验/quiz 组件**。反馈由「场景动画 + 事实表 + 代码行高亮」三重同步承担（详见 D 节） |
| 语言 | 英文 | 界面与课程支持 **21 种语言**，含官方简体中文（zh-Hans）与繁体中文（zh-Hant）；本报告课程摘要直接采用官方中文译文 |

**提取方法**：首页 HTML → 定位 Vite 主 bundle `index-BKyL8mWK.js` → 从 `__vite__mapDeps` 与懒加载注册表找出全部课程 chunk（basics 27 课 / structures 32 课 / techniques 27 课）与 2 个场景引擎 chunk → 在 Node + jsdom 中真实执行这些 bundle（补齐 matchMedia/ResizeObserver/canvas.measureText 桩）→ 实例化每课的 `createScene` 与卡片工厂，取场景 aria-label 与卡片 DOM → 下载官方 zh-Hans 翻译 chunk（`{课程id: {英文: 中文}}` 结构，86 课全覆盖）按站点同款遍历规则合并中文。全程 0 失败；529 步中仅 5 个步骤标题未译（`push_back` 等代码标识符与 `n log n`，属刻意保留）。

**research\ 目录留存文件**：原始 bundle 10 个（index / basics / structures / techniques / scene×2 / zh-Hans×4）、`app-rendered.html`（jsdom 渲染出的完整应用 DOM，151KB）、`extract.mjs` / `postprocess.mjs`（可复现脚本）、`algolab-courses.json`（约 2MB 全量数据）、本报告。

---

## A. 功能全清单

### A.1 导航与路由
| 功能 | 实现细节 |
|---|---|
| Hash 路由 | `#/课程slug/步号`（如 `#/big-o/3`）；每步 `history.replaceState` 更新 URL，可直接分享/深链到任意一步；无效课程回退默认课并弹 toast |
| 顶栏导航 | Learn（当前）+ Practice / Cheatsheets / Challenges / Progress 四个「coming soon」占位按钮，点击弹 toast 提示 |
| 侧栏课程树 | 14 章可折叠树（role=tree）；每章显示完成数 `o/n`；每课图标区分未完成（file）/已完成（fileCheck）；当前课高亮 + aria-current；底部总进度 pill（x/86 + 进度条） |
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
| 等距 SVG 引擎 | 自研 25° 等距投影（prism/plate/project/onFace 矩阵），无第三方图形库；每课一个独立场景，`role="img"` + 完整 aria-label 文字描述 |
| 状态驱动动画 | 每步给一个 state 对象，场景 diff 后按 ease/dur/delay/arc/drop/land 参数补间；深度排序保证遮挡正确；进场 drop 动画、移动弧线、落地回弹 |
| 气泡旁白 | state.say 在场景元素旁挂标签气泡，用第一人称短句解释当前发生的事 |
| 自适应 | viewBox 按内容包围盒自动调整；`--view-w/h` CSS 变量驱动布局 |
| 动效克制 | prefers-reduced-motion 时全部动画即时化；主题切换的 View Transition 同样尊重该设置 |

### A.4 代码面板（82/86 课）
| 功能 | 实现细节 |
|---|---|
| 统一伪代码语言 | 全站一套方言：`if / else / while / for each / for / repeat / until / return / error` 关键字高亮，`← →` 赋值/指向运算符高亮，`//` 注释高亮，顶格且以 `:` 结尾的行识别为函数头 |
| 行号 + 缩进 | 每行带行号，缩进用 CSS 变量 `--indent` |
| 步骤联动高亮 | 每步的 `lines` 字段指定当前执行到的伪代码行，切步即高亮——代码、动画、讲解三者同步 |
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
| `algolab:done` | 已完成课程 id 集合（Set 序列化）；到达最后一步写入 |
| `algolab:recent` | 最近 5 条 `{id, step}`；搜索对话框空查询时显示「Recent · Continue at step n: {步骤标题}」，一键续读 |
| `algolab:theme` | light/dark 手动选择 |
| `algolab:lang` | 语言选择 |

### A.7 搜索（Ctrl/Cmd+K）
- 8 级模糊评分：① 标题全等 → ② 整词匹配（容忍复数 s）→ ③ 词前缀 → ④ 标题子串 → ⑤ 首字母缩写（如 bfs→Breadth-First Search）→ ⑥ 章节名/章首字母 → ⑦ 步骤标题或正文 <strong> 关键词 → ⑧ 步骤全文子串。
- Unicode 折叠：变音符 NFD 去除、弯引号/长破折号归一，非 ASCII 字符取折叠首字母。
- 命中步骤时**直接深链到该步** `#/id/n`；结果按章分组，显示完成数。
- 键盘：↑↓ 循环、PageUp/Down ±6、Enter 打开、Esc 关闭、Tab 锁在对话框内；aria-activedescendant 跟随；打开时整个 app inert。
- 索引在全部课程懒加载完成后构建；未加载完时显示「Fetching the lessons…」。

### A.8 主题
- light/dark 双主题；HTML 内联预绘脚本读 localStorage/系统偏好，**首帧前定主题防闪烁**。
- 未手动选择时跟随系统 `prefers-color-scheme` 并实时监听变化；手动选择后锁定。
- 切换用 `document.startViewTransition` 平滑过渡（reduced-motion 或不支持时直接切）；同步更新 `theme-color` meta（dark #0b0c0e / light #f7f4ee）。

### A.9 多语言（21 种）
en, es, pt, fr, it, de, nl, pl, tr, id, vi, el, uk, ru, **zh-Hans, zh-Hant**, ja, ko, hi, ar, he。
- 首次访问按 `navigator.languages` 自动探测；zh 按地区后缀分流 Hant（tw/hk/mo）/Hans；旧代码 iw→he、in→id。
- ar/he 自动 RTL（`dir` 属性）；语言名用 `Intl.DisplayNames` 本地化显示。
- 翻译按「共享 UI 字典 + 每课字典」两层懒加载；切语言即时重渲染当前课（`algolab:language` 事件）。
- 数字本地化（`toLocaleString`，阿语保留拉丁数字）。

### A.10 反馈、容错与性能
- toast：role=status、aria-live=polite、2.6s 自动消失、重复触发抖动提示。
- 课程加载失败：toast 提示 + 恢复上一课 URL。
- 路由级代码分割：3 个课程 chunk + 2 个场景引擎 chunk，modulepreload；空闲时（requestIdleCallback，4s 超时）预取全部课程与翻译，`navigator.connection.saveData` 时跳过。
- 无任何后端请求（除静态资源）；无账号、无遥测。

### A.11 无障碍清单
role=tree/treeitem/dialog/status、aria-current（page/step）、aria-live（polite）、aria-expanded、aria-keyshortcuts、aria-activedescendant、aria-label（场景全描述）、焦点管理（对话框关闭还原焦点、抽屉焦点送入）、inert 背景、kbd 快捷键提示、prefers-reduced-motion 全量降级。

---

## B. 全部课程目录（14 分类 → 86 课）


### B.1 基础（Foundations）— 4 课 / 28 步

| # | 课名（中文） | 课名（英文） | slug | 步数 |
|---|---|---|---|---|
| 1 | 大 O 表示法 | Big-O Notation | `big-o` | 7 |
| 2 | 内存与指针 | Memory & Pointers | `memory` | 7 |
| 3 | 递归 | Recursion | `recursion` | 7 |
| 4 | 分治 | Divide & Conquer | `divide-and-conquer` | 7 |

### B.2 数组与字符串（Arrays & Strings）— 10 课 / 60 步

| # | 课名（中文） | 课名（英文） | slug | 步数 |
|---|---|---|---|---|
| 5 | 数组 | Arrays | `arrays` | 6 |
| 6 | 动态数组 | Dynamic Arrays | `dynamic-arrays` | 7 |
| 7 | 双指针 | Two Pointers | `two-pointers` | 6 |
| 8 | 滑动窗口 | Sliding Window | `sliding-window` | 6 |
| 9 | 前缀和 | Prefix Sums | `prefix-sums` | 6 |
| 10 | 最大子数组 | Maximum Subarray | `maximum-subarray` | 6 |
| 11 | 合并区间 | Merge Intervals | `merge-intervals` | 6 |
| 12 | 模式匹配 | Pattern Matching | `pattern-matching` | 6 |
| 13 | KMP 搜索 | KMP Search | `kmp` | 6 |
| 14 | 二维数组 | 2D Arrays | `matrices` | 5 |

### B.3 链表（Linked Lists）— 6 课 / 40 步

| # | 课名（中文） | 课名（英文） | slug | 步数 |
|---|---|---|---|---|
| 15 | 单向链表 | Singly Linked Lists | `linked-lists` | 7 |
| 16 | 双向链表 | Doubly Linked Lists | `doubly-linked-lists` | 6 |
| 17 | 快慢指针 | Fast & Slow Pointers | `fast-slow` | 7 |
| 18 | 反转链表 | Reversing a List | `reversing-a-list` | 8 |
| 19 | 合并有序链表 | Merging Sorted Lists | `merge-sorted-lists` | 6 |
| 20 | LRU 缓存 | LRU Cache | `lru-cache` | 6 |

### B.4 栈与队列（Stacks & Queues）— 7 课 / 46 步

| # | 课名（中文） | 课名（英文） | slug | 步数 |
|---|---|---|---|---|
| 21 | 栈 | Stacks | `stacks` | 6 |
| 22 | 括号匹配 | Balanced Brackets | `balanced-brackets` | 6 |
| 23 | 队列 | Queues | `queues` | 6 |
| 24 | 环形缓冲区 | Circular Buffer | `circular-buffer` | 6 |
| 25 | 双端队列 | Deques | `deques` | 8 |
| 26 | 单调栈 | Monotonic Stack | `monotonic-stack` | 8 |
| 27 | 单调队列 | Monotonic Queue | `monotonic-queue` | 6 |

### B.5 哈希（Hashing）— 5 课 / 29 步

| # | 课名（中文） | 课名（英文） | slug | 步数 |
|---|---|---|---|---|
| 28 | 哈希表 | Hash Tables | `hash-tables` | 6 |
| 29 | 冲突处理 | Collision Handling | `collision-handling` | 6 |
| 30 | 扩容与再哈希 | Resizing & Rehashing | `resizing` | 5 |
| 31 | 集合与映射 | Sets & Maps | `sets-and-maps` | 6 |
| 32 | 布隆过滤器 | Bloom Filters | `bloom-filters` | 6 |

### B.6 树（Trees）— 8 课 / 47 步

| # | 课名（中文） | 课名（英文） | slug | 步数 |
|---|---|---|---|---|
| 33 | 二叉树 | Binary Trees | `binary-trees` | 6 |
| 34 | 树的遍历 | Tree Traversals | `tree-traversals` | 5 |
| 35 | 最近公共祖先 | Lowest Common Ancestor | `lowest-common-ancestor` | 6 |
| 36 | 二叉搜索树 | Binary Search Trees | `binary-search-trees` | 6 |
| 37 | 二叉搜索树的删除 | BST Deletion | `bst-deletion` | 6 |
| 38 | 平衡树 | Balanced Trees | `balanced-trees` | 6 |
| 39 | 字典树 | Tries | `tries` | 6 |
| 40 | 线段树 | Segment Trees | `segment-trees` | 6 |

### B.7 堆（Heaps）— 6 课 / 36 步

| # | 课名（中文） | 课名（英文） | slug | 步数 |
|---|---|---|---|---|
| 41 | 二叉堆 | Binary Heaps | `binary-heaps` | 6 |
| 42 | 建堆 | Building a Heap | `building-a-heap` | 6 |
| 43 | 优先队列 | Priority Queues | `priority-queues` | 6 |
| 44 | Top-K 问题 | Top-K Problems | `top-k` | 6 |
| 45 | 数据流的中位数 | Median of a Stream | `median-of-a-stream` | 6 |
| 46 | 堆排序 | Heap Sort | `heap-sort` | 6 |

### B.8 图（Graphs）— 13 课 / 75 步

| # | 课名（中文） | 课名（英文） | slug | 步数 |
|---|---|---|---|---|
| 47 | 图的表示 | Graph Representation | `graph-representation` | 6 |
| 48 | 广度优先搜索 | Breadth-First Search | `breadth-first-search` | 5 |
| 49 | 深度优先搜索 | Depth-First Search | `depth-first-search` | 6 |
| 50 | 连通分量 | Connected Components | `connected-components` | 5 |
| 51 | 环检测 | Cycle Detection | `cycle-detection` | 5 |
| 52 | 拓扑排序 | Topological Sort | `topological-sort` | 6 |
| 53 | 强连通分量 | Strongly Connected Components | `strongly-connected-components` | 7 |
| 54 | 最短路径 | Shortest Paths | `shortest-paths` | 6 |
| 55 | Bellman–Ford 算法 | Bellman–Ford | `bellman-ford` | 6 |
| 56 | Floyd–Warshall 算法 | Floyd–Warshall | `floyd-warshall` | 6 |
| 57 | 并查集 | Union-Find | `union-find` | 6 |
| 58 | 最小生成树 | Minimum Spanning Trees | `minimum-spanning-trees` | 5 |
| 59 | Prim 算法 | Prim’s Algorithm | `prims-algorithm` | 6 |

### B.9 排序与搜索（Sorting & Searching）— 8 课 / 54 步

| # | 课名（中文） | 课名（英文） | slug | 步数 |
|---|---|---|---|---|
| 60 | 二分查找 | Binary Search | `binary-search` | 7 |
| 61 | 对答案二分 | Binary Search on the Answer | `binary-search-on-answer` | 6 |
| 62 | 简单排序 | Simple Sorts | `simple-sorts` | 8 |
| 63 | 归并排序 | Merge Sort | `merge-sort` | 6 |
| 64 | 快速排序 | Quick Sort | `quick-sort` | 6 |
| 65 | 快速选择 | Quickselect | `quickselect` | 6 |
| 66 | 计数排序与基数排序 | Counting & Radix Sort | `counting-radix-sort` | 8 |
| 67 | 稳定性与排序的极限 | Stability & the Sorting Limit | `stability-and-limits` | 7 |

### B.10 贪心算法（Greedy Algorithms）— 3 课 / 18 步

| # | 课名（中文） | 课名（英文） | slug | 步数 |
|---|---|---|---|---|
| 68 | 区间调度 | Interval Scheduling | `interval-scheduling` | 6 |
| 69 | 哈夫曼编码 | Huffman Coding | `huffman-coding` | 6 |
| 70 | 贪心失效时 | When Greedy Fails | `when-greedy-fails` | 6 |

### B.11 回溯（Backtracking）— 4 课 / 24 步

| # | 课名（中文） | 课名（英文） | slug | 步数 |
|---|---|---|---|---|
| 71 | 子集 | Subsets | `subsets` | 5 |
| 72 | 排列 | Permutations | `permutations` | 7 |
| 73 | N 皇后 | N-Queens | `n-queens` | 6 |
| 74 | 走迷宫 | Solving a Maze | `maze` | 6 |

### B.12 动态规划（Dynamic Programming）— 8 课 / 47 步

| # | 课名（中文） | 课名（英文） | slug | 步数 |
|---|---|---|---|---|
| 75 | 记忆化 | Memoization | `memoization` | 6 |
| 76 | 制表法 | Tabulation | `tabulation` | 6 |
| 77 | 网格路径 | Grid Paths | `grid-paths` | 6 |
| 78 | 背包问题 | Knapsack | `knapsack` | 6 |
| 79 | 找零钱 | Coin Change | `coin-change` | 6 |
| 80 | 最长递增子序列 | Longest Increasing Subsequence | `longest-increasing-subsequence` | 6 |
| 81 | 序列 | Sequences | `sequences` | 6 |
| 82 | 编辑距离 | Edit Distance | `edit-distance` | 5 |

### B.13 位运算（Bit Manipulation）— 3 课 / 19 步

| # | 课名（中文） | 课名（英文） | slug | 步数 |
|---|---|---|---|---|
| 83 | 位与掩码 | Bits & Masks | `bits-and-masks` | 6 |
| 84 | 位运算技巧 | Bit Tricks | `bit-tricks` | 7 |
| 85 | 位集合 | Bitsets | `bitsets` | 6 |

### B.14 难题（Hard Problems）— 1 课 / 6 步

| # | 课名（中文） | 课名（英文） | slug | 步数 |
|---|---|---|---|---|
| 86 | P 与 NP | P vs NP | `p-vs-np` | 6 |

---

## C. 每课内容摘要（86 课一课不落，共 529 步）

> 摘要采用官方简体中文译文；「要点」取每段讲解的首句，全文与英文原文见 JSON。
> 每课结构：可视化描述 → 逐步表（类型 / 标题 / 要点 / 旁注）→ 伪代码（如有）。
> 旁注图标：⚡=bolt（经验法则/成本），⚠=alert（陷阱警示），💡=无图标（普通提示）。


### C.1 基础（Foundations）

#### 1. 大 O 表示法（Big-O Notation）`big-o`

- **步数**：7　**右栏卡片**：step-card、Pseudocode（code-panel）、Steps taken（facts-card）
- **可视化**：工作量增长的等轴测图：四个方块平台，分别代表常数、对数、线性和平方时间

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 数步数，不数秒数 | 一个算法有多快？秒数取决于机器。所以我们改为数步数，并且问：这个数字如何随输入规模 n 变化。；这里有四种算法，各自处理 2 个项。每个方块是一步工作。它们看起来差不多。 | 💡 注意：输入很小的时候，几乎什么都快。n 变大时，差别才显现出来。 |
| 2 | 扩展 | 输入翻倍 | 给它们 4 个项，而不是 2 个。一个平台没有变化。一个多了一个方块。一个翻了一倍。一个变成了四倍大。；这种对增长的反应，正是大 O 所描述的。 | — |
| 3 | 扩展 | 再翻一倍 | 8 个项。同样的事情再次发生，每个都按自己的方式增长：完全不变、多一步、翻倍、变成四倍。；大 O 说的是增长的形状，忽略细节。2n 步和 n + 5 步都只是 O(n)。 | 💡 可以这样理解：“O(n)”的意思是“工作量随 n 同步增长”。 |
| 4 | 常数 | O(1)：常数 | 工作量完全不取决于 n。按下标读取数组的一个格子、往栈里压入一个值：一步，不管是 8 个项还是 800 万个。；没有比这更好的了。 | — |
| 5 | 对数 | O(log n)：对数 | 每一步都扔掉剩下的一半，就像二分查找那样。输入翻倍，只多一步。；一百万个项大约需要 20 步。十亿个大约需要 30 步。 | — |
| 6 | 线性 | O(n)：线性 | 每个项都看一次：把一个列表加起来，或者在没排序的列表里搜索。输入翻倍，工作量也翻倍。；这往往已经是最好的了，因为你没法跳过从没看过的项。 | — |
| 7 | 平方 | O(n²)：平方 | 每个项都要和其他每个项比较：循环里套循环。输入翻倍，工作量变成四倍。；8 个项没问题。一百万个就是一万亿步，这通常是第一个值得优化的地方。 | ⚡ 经验法则：这门课的很多内容，就是把 O(n²) 的思路变成 O(n) 或 O(n log n)。 |

<details><summary>伪代码（14 行）</summary>

```text
first(a):
    return a[0]
 
search(a, x):
    repeat: look at the middle, keep one half
 
total(a):
    for each item in a:
        add it on
 
any_pair(a):
    for each item in a:
        for each other item in a:
            compare the two
```

</details>

#### 2. 内存与指针（Memory & Pointers）`memory`

- **步数**：7　**右栏卡片**：step-card、Pseudocode（code-panel）、Who holds what（facts-card）
- **可视化**：Isometric diagram of memory: a row of 7 numbered cells, with values, names and pointers

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 带编号的格子 | 计算机的内存是一长排格子。每个格子都有一个编号，即它的地址，并且能存放一个值。；这里有七个，地址从 100 到 106。真实的内存有几十亿个。 | 💡 想象一下：一条街上的房子。地址告诉你在哪里，房子里放着东西。 |
| 2 | 存储 | 变量是有名字的格子 | 写下 x ← 42，就会选一个空闲的格子，把 42 放进去，并记住 x 指的就是这个格子。；你说 x，计算机就去地址 102。 | 💡 注意：名字是给你看的。机器只用地址。 |
| 3 | 指向 | 指针存放地址 | 一个格子可以存放任何数字，而地址也是数字。所以一个格子可以存放另一个格子的地址。；这就是指针。这里 p 位于 105，存放着 102：它指向 x。 | 💡 可以这样理解：是“p 知道 x 在哪里”，而不是“p 是 42”。 |
| 4 | 读取 | 沿着指针走 | 要使用指针，就要沿着它走：读出它存放的地址，去那个格子，取出那里的东西。；沿着 p 走就到了格子 102，里面存着 42。 | ⚡ 代价：多跳了一次。链表的每个节点都要这样跳一次。 |
| 5 | 写入 | 通过它写入 | 你也可以通过指针存值。把 7 放到“p 处”，就会去格子 102，替换掉那里的内容。；没人提到 x，但 x 现在是 7 了。因为是同一个格子。 | ⚠ 当心：程序的一部分就是这样改掉了另一部分以为属于自己的数据。 |
| 6 | 复制 | 两个指针，一个格子 | 复制指针复制的是地址，而不是它指向的东西。q ← p 让 q 也得到数字 102。；现在 p 和 q 都通向同一个格子。通过任何一个修改它，两个都能看到变化。 | — |
| 7 | Null | 什么都不指向 | 指针不一定要指向某处。有一个特殊的值，通常叫 null，意思是“什么都没有”。；p 现在是 null。q 仍然指向 x，x 没有被动过。 | ⚠ 当心：沿着空指针走是一个错误。链表的结尾就是它。 |

<details><summary>伪代码（6 行）</summary>

```text
x ← 42
p ← the address of x
read the value at p        // 42
the value at p ← 7         // x is now 7
q ← p
p ← nothing
```

</details>

#### 3. 递归（Recursion）`recursion`

- **步数**：7　**右栏卡片**：step-card、Pseudocode（code-panel）、Who is waiting（facts-card）
- **可视化**：调用栈的等轴测图：一座由栈帧叠成的塔，每个还在等待完成的调用占一帧

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 调用自己的函数 | 4 的阶乘是 4 × 3 × 2 × 1。但 3 × 2 × 1 是 3 的阶乘，所以 fact(4) = 4 × fact(3)：问题里包含着一个更小的自己。；这样写的函数是递归的。调用它会在调用栈上放一个栈帧：它运行时的笔记。 | 💡 想象一下：提一个问题，而它的答案需要对更小的东西提同一个问题。 |
| 2 | 调用 | 调用越叠越高 | fact(4) 要知道 fact(3) 才能完成，所以它调用 fact(3) 并等待。；每次调用都在顶上加一个栈帧。还什么都没乘：栈只是记着谁在等谁。 | — |
| 3 | 基本情况 | 基本情况 | fact(1) 不一样。它不需要再调用别的：答案就是 1。；这就是基本情况：一个小到可以直接回答的输入。栈就是在这里停止增长的。 | ⚡ 记住：每个递归都需要基本情况，而且每次调用都必须朝它靠近。 |
| 4 | 返回 | 把答案交回去 | fact(1) 返回 1，它的栈帧从栈上移除。这个 1 正是 fact(2) 在等的。；现在 fact(2) 可以做自己的小工作了：2 × 1 = 2。 | — |
| 5 | 返回 | 展开 | 往下一帧也是同样的过程。fact(2) 返回 2，fact(3) 完成：3 × 2 = 6。；调用沿着栈往上走；答案按相反的顺序沿着栈往下回来。 | 💡 注意：最后调用的，最先完成。调用栈就是一个栈。 |
| 6 | 结果 | 答案 | fact(3) 把 6 返回给第一次调用，它一直在等：4 × 6 = 24。；四次调用，四个栈帧。递归占用的内存与它的深度成正比。 | — |
| 7 | 当心 | 没有基本情况 | 去掉基本情况，fact(1) 就会调用 fact(0)，fact(0) 又调用 fact(−1)，没完没了。没有一次调用会返回。；每次调用仍然需要一个栈帧，而栈的空间是有限的。空间用完时，程序就会停止：这就是栈溢出。 | ⚠ 当心：即使有基本情况，太深的递归也会溢出。循环无论运行多久，都只用一个栈帧。 |

<details><summary>伪代码（4 行）</summary>

```text
fact(n):
    if n = 1:
        return 1              // base case
    return n × fact(n − 1)    // smaller copy
```

</details>

#### 4. 分治（Divide & Conquer）`divide-and-conquer`

- **步数**：7　**右栏卡片**：step-card、Pseudocode（code-panel）、The shape of the work（facts-card）
- **可视化**：树的等轴测图：节点立在地面上，每个节点用一根树枝连到它的父节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 太大，没法一次做完 | 有些问题在完整规模时很难，变得很小时就很容易。给八张牌排序要动脑子，给一张牌排序完全不用。；分治是从前者走到后者的方法：拆分问题，解决各部分，再合并它们的答案。 | — |
| 2 | 步骤 | 分 | 把问题切成同类的更小问题。最常见的是对半切：两个规模为 4 的问题。；还什么都没解决。但现在每一半都可以用完全相同的方法处理，这就是递归登场的地方。 | — |
| 3 | 步骤 | 直到变得微不足道 | 每一半再对半切，一次又一次，直到不能再小。规模为 1 的部分不需要任何工作：这就是基本情况。；8 对半切三次就到 1。n 对半切需要 log n 次。 | — |
| 4 | 步骤 | 在返回的路上合并 | 现在答案向上传递。两个已解决的部分合并成它们上一层部分的答案，一直到顶。；数字表示各部分完成的顺序。两半总是在它们所属的整体之前完成。 | — |
| 5 | 代价 | 一层一层地加起来 | 这一共要多少工作？横着看每一层。不管 8 怎么切，同一层的大小加起来仍然是 8。；如果合并所需的时间与部分的大小成正比，就像归并那样，那么每层的代价是 n。一共有 log n + 1 层，所以总量大约是 n log n。 | — |
| 6 | 变体 | 或者只走一个分支 | 有些方法拆分问题后只需要其中一个部分。二分查找看一眼中间，就把另一半扔掉。；那么每层只有一个部分的工作量：总共 log n。数清每层有几个部分、每个部分要多少工作，这类代价都是这样算出来的。 | — |
| 7 | 结果 | 什么时候适用 | 当各部分相互独立时，它就适用：解决一个部分不会告诉你任何关于另一个部分的事。归并排序、快速排序、二分查找和快速选择都是这个方法。；如果同一个小部分在不同的大部分里反复出现，每次都重新解决它就是浪费。这就是该换成动态规划的信号。 | 💡 四种策略：分治、贪心、回溯和动态规划。这门课里的大多数算法都属于其中之一。 |

<details><summary>伪代码（6 行）</summary>

```text
solve(problem):
    if problem is small enough:
        return its answer directly       // base case
    split problem into smaller pieces    // divide
    solve each piece the same way        // conquer
    return their answers, put together   // combine
```

</details>


### C.2 数组与字符串（Arrays & Strings）

#### 5. 数组（Arrays）`arrays`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、What it costs（cost-card）
- **可视化**：Isometric diagram of an array: a strip of 7 numbered cells holding values

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 一排格子 | 数组是一整块内存，切成大小相同的格子，从 0 开始编号。值一个挨一个按顺序排着，中间没有空隙。；这个数组能放七个值，现在放了五个。叫它 a。 | 💡 想象一下：一排带编号的储物柜，大小都一样。 |
| 2 | 读取 | 直接跳过去 | 因为每个格子大小相同，计算机可以算出格子 3 在哪里：数组的起点，再往后数三个格子。；所以它直接跳过去。不管数组多长，它都不会顺路经过格子 0、1 和 2。 | ⚡ 代价：O(1)。链表就得一个节点一个节点地跳过去。 |
| 3 | 插入 | 在中间插入 | 要把 15 放到下标 2，格子 2 必须先空出来。所以 31、25 和 19 从末尾开始，各自右移一格。；然后 15 才能放进去。 | ⚡ 代价：O(n)：插入的位置越靠前，要移动的就越多。 |
| 4 | 删除 | 从中间删除 | 拿掉 12 会在下标 1 留下一个洞，而数组不能有洞。；所以它后面的所有值都左移一格，把空隙填上。 | ⚡ 代价：又是 O(n)：为了删一个值，移动了四个。 |
| 5 | 追加 | 在末尾添加 | 在末尾添加是便宜的情况。40 放进第一个空格子，其他什么都不用动。 | ⚡ 代价：O(1)，只要还有空格子。 |
| 6 | 上限 | 满了怎么办 | 再加 52，所有格子就都用上了。数组不能原地变大：紧挨着它的内存属于别的东西。；要放更多，你需要一个更大的数组，并把所有东西复制过去。动态数组会替你做这件事。 | 💡 经验法则：经常“给我第 i 项”：用数组。经常在中间插入：用链表。 |

<details><summary>伪代码（14 行）</summary>

```text
read(i):
    return a[i]
 
insert(i, x):
    for each item from the last down to i:
        move it one cell right
    a[i] ← x
 
remove(i):
    for each item after i, from left to right:
        move it one cell left
 
append(x):
    put x in the first free cell
```

</details>

#### 6. 动态数组（Dynamic Arrays）`dynamic-arrays`

- **步数**：7　**右栏卡片**：step-card、Pseudocode（code-panel）、Size and capacity（facts-card）
- **可视化**：Isometric diagram of a dynamic array: an array of 3 cells, and the array of 6 cells that replaces it when it fills

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 固定数量的格子 | 数组在创建时得到它的格子，之后不能再多给：紧挨着它的内存可能已经属于别的东西了。；这个数组能放三个。用了两个。这就是它的大小（2）和容量（3）。 | 💡 问题：既然数组不能变大，那些“自己会长”的列表是怎么做到的？ |
| 2 | 追加 | 有空位时追加 | 有空格子时，在末尾添加很容易：把值放进下一个格子，然后计数加一。；13 放进格子 2。其他什么都不用动，所以是 O(1)。但现在数组满了。 | — |
| 3 | 问题 | 没有空位 | 现在追加 21。没有格子 3：数组在格子 2 就结束了，而且不能拉长。；这个值无处可放。 | — |
| 4 | 扩展 | 造一个更大的 | 出路是申请一个全新的数组，放在有空间的地方。；不是只大一格，而是大一倍。正是这个选择让它变得便宜，你马上就会看到。 | 💡 为什么翻倍：只多一格的话，下一次追加就又得把所有东西搬一遍。 |
| 5 | 扩展 | 全部搬过去 | 每一项都被搬进新数组，一次一个，下标保持不变。；这是昂贵的部分：三个项，三次移动。如果有一百万个项，就是一百万次。 | ⚡ 代价：一次扩容是 O(n)。这是触发它的那次追加付出的代价。 |
| 6 | 追加 | 替换，然后追加 | 旧数组被释放，新数组取代它的位置。对程序的其他部分来说，它还是同一个列表：同样的项，同样的下标。；现在有格子 3 了。21 放进去。 | — |
| 7 | 结果 | 又便宜了 | 34 和 55 直接放进去：翻倍换来了三个空格子。然后又满了，下一次扩容会得到 12 格。；每次扩容都比上一次隔得远一倍。把搬运分摊到所有追加上，每次大约只多一步：追加平均是 O(1)。像这样把代价平摊到一整串操作上，叫作均摊分析。 | 💡 在现实中：这就是 Python 的 list、Java 的 ArrayList、C++ 的 vector。 |

<details><summary>伪代码（11 行）</summary>

```text
append(x):
    if size = capacity:
        grow()
    a[size] ← x
    size ← size + 1
 
grow():
    make a new array, twice as big
    for each item:
        move it across
    let the old array go
```

</details>

#### 7. 双指针（Two Pointers）`two-pointers`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、How many looks（facts-card）
- **可视化**：Isometric diagram of the two-pointer technique: a sorted row of 7 values with a marker at each end

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 排好序的一排 | 七个数，按顺序排列。哪两个加起来等于 14？；你可以试遍每一对，但一共有 21 对。因为这一排是排好序的，两个标记看几次就能解决。 | ⚠ 需要：和二分查找一样，这只适用于排好序的数据。 |
| 2 | 比较 | 从两端开始 | 把 left 放在最小的值上，right 放在最大的值上，把它们加起来。；1 + 15 = 16。比 14 大。 | 💡 所以：15 太大，和谁配对都不行：即使配上最小的值也超了。 |
| 3 | 缩小 | 太大：right 往里走 | 所以 15 永远出局了。把 right 往里移一格，再加一次。；1 + 12 = 13。现在比 14 小。 | 💡 所以：1 太小，和剩下的任何值配对都不够。 |
| 4 | 缩小 | 太小：left 往里走 | 1 出局。把 left 往里移一格。；4 + 12 = 16。又太大了，所以轮到 right 移动。 | — |
| 5 | 结果 | 找到了 | 12 出局，right 往里走到 10。；4 + 10 = 14。就是这一对，下标是 1 和 4。；如果两个标记相遇时还没找到，那就不存在这样的一对。 | — |
| 6 | 代价 | 为什么快 | 每看一次就永久排除一个值，而且标记从不后退。；所以在两个标记相遇之前，最多看 n 次：O(n)，而试遍每一对是 O(n²)。 | 💡 其他地方：同样的两端夹逼法，也能原地反转列表、检查回文。 |

<details><summary>伪代码（8 行）</summary>

```text
find_pair(a, target):
    left ← 0, right ← last index
    while left < right:
        sum ← a[left] + a[right]
        if sum = target: return left, right
        if sum < target: left ← left + 1
        else: right ← right − 1
    return not found
```

</details>

#### 8. 滑动窗口（Sliding Window）`sliding-window`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Window sums（facts-card）
- **可视化**：Isometric diagram of a sliding window: a row of 7 values with a window 3 wide

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 最好的连续三个 | 一排七个数。哪三个相邻的数加起来最大？；你可以把每组连续三个都从头加一遍。但每组都和前一组共用两个数，所以大部分加法都是重复的。 | 💡 想象一下：一个三格宽的窗口，沿着这一排滑动。 |
| 2 | 开始 | 第一个窗口 | 把窗口放在前三个值上，用普通的方法加起来。；4 + 2 + 7 = 13。这是目前最好的，因为目前只有它一个。 | — |
| 3 | 滑动 | 滑动，不要重来 | 把窗口右移一格。左边离开一个值，右边进来一个值；中间两个已经算过了。；所以拿旧的和，减去离开的，加上进来的：13 − 4 + 1 = 10。 | 💡 注意：两次运算，不管窗口有多宽。 |
| 4 | 滑动 | 保留最好的 | 再滑一次：10 − 2 + 8 = 16。；比 13 大，所以它成为目前最好的。 | — |
| 5 | 滑动 | 一直到底 | 再滑两次就到这一排的末尾：12，然后是 17。；最好的连续三个是 8、3、6。 | — |
| 6 | 代价 | 为什么快 | 每个值进窗口一次、出窗口一次。全部工作就这么多：O(n)。；每组都从头加是 O(n × k)，窗口越宽越糟。 | 💡 其他地方：同样的思路可以找出最长的没有重复字母的一段文字。那时窗口会变大也会变小。 |

<details><summary>伪代码（8 行）</summary>

```text
best_run(a, k):
    sum ← total of the first k items
    best ← sum
    for each step to the right:
        sum ← sum − the item leaving
        sum ← sum + the item entering
        if sum > best: best ← sum
    return best
```

</details>

#### 9. 前缀和（Prefix Sums）`prefix-sums`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Check it（facts-card）
- **可视化**：Isometric diagram of prefix sums: a row of 6 values and a second row of their running totals

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 把一段加起来 | 格子 1 到 4 加起来是多少？一个一个加：1 + 4 + 1 + 5 = 11。；一次还好。但如果要问一百个不同的区段，你就会一遍又一遍地加同样的数。 | ⚡ 代价：每个问题都是 O(n)：区段越长，要加的越多。 |
| 2 | 构建 | 维护一个累计和 | 先把加法一次做完。沿着这一排走，维护一个累计和，并把它写在每个值的后面。；每个累计和都等于前一个累计和加上它前面的值：3，然后 3 + 1 = 4，然后 4 + 4 = 8，依此类推。 | 💡 可以这样理解：“从开头到这里的全部。” |
| 3 | 查询 | 一次减法 | 现在再问：格子 1 到 4。到格子 4 为止的全部是 14。格子 1 之前的全部是 3。；一个减去另一个，剩下的正好就是这一段：14 − 3 = 11。 | 💡 注意：值本身完全没动。两个累计和就解决了。 |
| 4 | 查询 | 任意一段 | 格子 3 到 5：到格子 5 的累计和是 23，格子 3 之前是 8。；23 − 8 = 15，不管这一段有多长。 | ⚡ 代价：每个问题都是 O(1)。 |
| 5 | 查询 | 从开头开始 | 格子 0 到 3 从最开头开始，所以前面没有什么要减的。；答案就是到格子 3 的累计和：9。 | ⚠ 当心：没有这个情况，你就会去找第一个累计和之前的累计和。 |
| 6 | 回顾 | 用什么换什么 | 一趟构建累计和，之后每个问题都只是一次减法。；代价是多一排内存。而且如果某个值变了，它后面的每个累计和都错了，必须重建。 | 💡 经验法则：对不变的数据问很多问题：用前缀和。数据一直在变：用别的方法。 |

<details><summary>伪代码（8 行）</summary>

```text
build(a):
    total[0] ← a[0]
    for each i from 1 to the last:
        total[i] ← total[i − 1] + a[i]
 
sum(i, j):
    if i = 0: return total[j]
    return total[j] − total[i − 1]
```

</details>

#### 10. 最大子数组（Maximum Subarray）`maximum-subarray`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Totals（facts-card）
- **可视化**：Isometric diagram of a row of 7 values being sorted

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 最好的一段 | 这些数有的是收益，有的是亏损。哪一段连续的数加起来最大？；要试的区段有 n² 个。但只要随身带着对的两个数，沿着这一排走一趟就够了。 | — |
| 2 | 步骤 | 维护一个累计和 | 沿着这一排走，把每个数加到一个累计上。过了第一个格子，累计是 3，这也是目前见过最好的。 | — |
| 3 | 步骤 | 丢掉欠债的累计 | 加上 −4，累计变成 −1。一个已经变成负数的累计，只会拖累后面的任何东西。；所以忘掉它。下一个格子从零开始新的累计。目前最好的仍然是 3。 | 💡 全部的诀窍：任何加起来小于零的东西，都不值得带着往前走。 |
| 4 | 步骤 | 重新开始 | 5 开始了新的累计，而 5 超过了旧的最好值 3。 | — |
| 5 | 步骤 | 下跌也可能值得 | −2 把累计降到 3。仍然是正数，所以保留。然后 4 把它抬到 7：新的最好值。；为了后面的收获，熬过一个小亏损是值得的。 | — |
| 6 | 结果 | 一趟 | −6 和 1 让累计停在 2，永远超不过 7。最好的一段是 5、−2、4。；每个数都只看了一次。这就是 Kadane 算法，它是最小形式的动态规划：以这里结尾的最好累计，只取决于以前一格结尾的最好累计。 | ⚡ 代价：O(n) 时间，内存只要两个变量。 |

<details><summary>伪代码（8 行）</summary>

```text
max_subarray(a):
    run ← 0
    best ← the first item
    for each x in a:
        run ← run + x
        if run > best: best ← run
        if run < 0: run ← 0     // a run in debt is dropped
    return best
```

</details>

#### 11. 合并区间（Merge Intervals）`merge-intervals`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、On the timeline（facts-card）
- **可视化**：Isometric diagram of a table with 4 rows and 8 columns, being filled in cell by cell

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 重叠的区段 | 时间轴上有三个预订。每一行是一个预订；方块是它占用的小时。有些重叠了。；把重叠的合并起来，剩下的就是一张互不相交的忙碌时段列表。日历、内存分配器和基因组工具都需要这个。 | — |
| 2 | 准备 | 按起点排序 | 把区间按开始的位置排好。这些已经排好了：0、1、6。；这样排序后，任何与某个区间重叠的区间，一定紧跟在它后面。一趟就够了。 | — |
| 3 | 步骤 | 开始一段 | 用第一个区间开始结果：一段从 0 到 2。 | — |
| 4 | 步骤 | 重叠了：拉长 | B 从 1 开始。这一段要到 2 才结束，所以它们重叠。把这一段拉长到 B 结束的地方：4。；只比较了两个数：B 的起点和这一段的终点。 | — |
| 5 | 步骤 | 有空隙：重新开始 | C 从 6 开始，这时这一段已经在 4 结束了。有空隙，所以这一段完成了。保留它，从 C 开始新的一段。 | — |
| 6 | 结果 | 两个区段 | 三个预订变成了两个忙碌时段。排序之后，每个区间只看了一次。；先排序才让它变得容易。不排序的话，每个区间都得和其他每个区间比一遍。 | ⚡ 代价：排序 O(n log n)，然后一趟 O(n)。 |

<details><summary>伪代码（9 行）</summary>

```text
merge(intervals):
    sort them by where they start
    run ← the first interval
    for each of the others:
        if it starts before run ends:
            stretch run to cover it
        else:
            keep run, and start a new one here
    keep the last run
```

</details>

#### 12. 模式匹配（Pattern Matching）`pattern-matching`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The search（facts-card）
- **可视化**：Isometric diagram of a row of 6 values being sorted, with a second row behind it to sort into

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 在一个字符串里找另一个 | 字符串是字符的数组。对字符串最常问的，就是它是否包含另一个字符串：ABAC 在 ABABAC 里吗？；文本是后面那一排。模式一开始和它的开头对齐。 | — |
| 2 | 比较 | 逐个字母 | 从左到右，把模式和它下面的文本比较。A 和 A，B 和 B，A 和 A：三个匹配。 | — |
| 3 | 比较 | 不匹配 | 第四个字母失败了：模式要 C，文本是 B。模式不在这里。 | — |
| 4 | 移动 | 往后滑，重新开始 | 简单的方法把模式右移一位，再从它的第一个字母开始。这次马上就失败了：A 对 B。 | — |
| 5 | 结果 | 匹配 | 再往后一位，四个字母全都一致。模式在文本里，从下标 2 开始。 | — |
| 6 | 更快 | 别看两遍 | 九次比较，有些是浪费的。第一次尝试失败时，已经有三个字母匹配了，所以已知那里的文本是 A B A。从下一个位置开始根本不可能成功。；更聪明的方法利用已经匹配的部分，直接跳到下一个可能成功的位置。最有名的 KMP，在文本里从不回头。 | ⚡ 代价：逐位滑动重试最坏是 O(n × m)。KMP 是 O(n + m)。 |

<details><summary>伪代码（5 行）</summary>

```text
find(text, pattern):
    for each place the pattern could start:
        compare it with the text, letter by letter
        if every letter matches: return this place
    return not found
```

</details>

#### 13. KMP 搜索（KMP Search）`kmp`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The search（facts-card）
- **可视化**：Isometric diagram of a row of 6 values being sorted, with a second row behind it to sort into

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 永不看两遍 | 简单的搜索用了九次比较，才在这段文本里找到 A B A C。每次失败，它都右移一位，再从第一个字母重新开始模式，重读已经看过的文本。；Knuth–Morris–Pratt 搜索，即 KMP，文本的每个字母只读一次，从不回头。 | — |
| 2 | 步骤 | 三个匹配，然后失配 | 开头一样。A、B、A 都匹配。第四个字母不匹配：模式要 C，文本是 B。；简单的搜索这时会把这三个匹配全扔掉。 | — |
| 3 | 思路 | 匹配已经告诉了你什么 | 三个字母匹配了，所以不用再看就知道那里的文本是 A B A。匹配能从后一位开始吗？那需要 B 等于 A。不行。；后两位呢？那需要 A 等于 A。可以。之所以可行，是因为匹配的部分结尾和开头一样：都是 A。 | — |
| 4 | 步骤 | 滑动到对齐 | 所以把模式滑两位，让它的第一个 A 对准结束匹配的那个 A。已知那个字母是匹配的，不再比较。；还没做一次新的比较，模式就有一个字母已经确定了。 | — |
| 5 | 找到了 | 从文本停下的地方继续 | 文本停在第四个字母，现在也还在那里。把它和模式的第二个字母比较：B = B。然后 A = A，然后 C = C。；在位置 2 找到，七次比较而不是九次，文本中没有一个字母读了两遍。 | — |
| 6 | 结果 | 让它运转的那张表 | 回退多远只取决于模式，所以在搜索之前算一次就行。；匹配了 m 个字母后失配，就保留其中 table[m − 1] 个，继续往下。 | ⚡ 代价：文本 n 个字母、模式 m 个字母时是 O(n + m)。简单的搜索最坏是 O(n × m)。 |

<details><summary>伪代码（10 行）</summary>

```text
find(text, pattern):
    table ← for each beginning of pattern, the length of
        its longest start, short of the whole, that is also its end
    m ← 0                          // letters matched so far
    for each letter c of text:
        while m > 0 and c ≠ pattern[m]:
            m ← table[m − 1]       // fall back, re-read nothing
        if c = pattern[m]: m ← m + 1
        if m = length of pattern: return found
    return not found
```

</details>

#### 14. 二维数组（2D Arrays）`matrices`

- **步数**：5　**右栏卡片**：step-card、Finding a cell（facts-card）
- **可视化**：Isometric diagram of a table with 3 rows and 4 columns, being filled in cell by cell

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 行与列 | 数组有一个下标。矩阵，也就是二维数组，有两个：行和列。图片、棋盘、电子表格和地图都是这样存储的。；这个矩阵有 3 行 4 列：十二个格子。 | — |
| 2 | 访问 | 两个数确定一个格子 | 给出行和列，就得到了格子：第 1 行，第 2 列。和普通数组一样，不需要搜索。仍然是 O(1)。 | — |
| 3 | 存储 | 其实是一长排 | 内存没有第二个维度。各行只是首尾相接地排着：第 0 行，然后第 1 行，然后第 2 行。；所以一个格子真正的位置是行 × 宽度 + 列。第 1 行第 2 列位于 1 × 4 + 2 = 6，正是写在它上面的数字。 | — |
| 4 | 遍历 | 走的方向很重要 | 沿着一行走，访问的格子在内存中是挨着的。沿着一列往下走，每次都要跳四个位置。；两种走法都会访问每个格子，但在大矩阵上，一行一行地走可能快好几倍，因为计算机是一块一块地读取相邻内存的。 | 💡 经验法则：外层循环遍历行，内层循环遍历列。 |
| 5 | 模式 | 邻居 | 一个格子的邻居在每个方向上都只差一步：上、下、左、右。把行或列加 1 或减 1 即可。；这样不用存一条边，就把网格变成了图，迷宫、泛洪填充和许多动态规划表格都是这样处理的。 | — |


### C.3 链表（Linked Lists）

#### 15. 单向链表（Singly Linked Lists）`linked-lists`

- **步数**：7　**右栏卡片**：step-card、memory、Pseudocode（code-panel）
- **可视化**：链表的等轴测图：用指针相连的节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 一串节点 | 链表把每个值放在它自己的节点里。在值的旁边，节点存着一个指向下一个节点的指针。；链表本身只记得第一个节点在哪里：也就是头节点。最后一个节点什么都不指向。；珠子表示读取链表的顺序：从头节点开始，沿着一个又一个指针走。 | 💡 想象一下：寻宝游戏。每条线索都告诉你下一条在哪里。 |
| 2 | 遍历 | 沿着指针走 | 节点没有下标。要到达第三个节点，你得从头节点出发，沿着指针一次跳一个节点。；看看这张表：这些节点在内存中甚至不是挨着的。只有指针让它们有了顺序。 | ⚡ 代价：到达第 k 项需要跳 k 次：O(n)。数组可以直接跳过去。 |
| 3 | 插入 · 第 1 步，共 3 步 | 一个新节点 | 我们在 27 后面加入 33。先为它造一个节点。；它可以放在内存的任何地方。还没有东西指向它，所以它还不是链表的一部分：它悬在一边，珠子直接从旁边经过。 | 💡 注意：没有谁需要为它腾地方。其他节点都待在原地不动。 |
| 4 | 插入 · 第 2 步，共 3 步 | 让它指向前方 | 把 27 的指针复制到新节点里，这样 33 就指向 45。；链表仍然是 12 → 27 → 45。什么都没坏，也还没有谁能看到 33。 | ⚠ 顺序很重要：先做这一步。如果先改 27 的指针，你就失去了到达 45 的唯一途径。 |
| 5 | 插入 · 第 3 步，共 3 步 | 重新连接 | 现在让 27 指向新节点。33 成了链表的一部分，于是在队列中就位：12 → 27 → 33 → 45。；图上为它腾出了位置，但看看这张表：没有一个节点改变地址。两次指针写入就完成了一切。数组的话就得在内存中移动 45。 | ⚡ 代价：只要你已经站在那个位置，就是 O(1)。 |
| 6 | 删除 | 绕过即删除 | 要删除 27，就让它前面的节点直接越过它：12 现在指向 33。；27 仍然指向 33，但没有东西指向 27 了。它掉出了队列，链表在没有它的情况下重新接上。 | ⚡ 代价：一次指针写入：O(1)，同样前提是你已经在那个位置。 |
| 7 | 回顾 | 用什么换什么 | 无法到达的节点飘走，等着被清理，链表变成 12 → 33 → 45。；链表让添加和删除变得便宜。代价是查找慢，以及每项多一个指针。 | 💡 经验法则：经常在中间插入和删除：用链表。经常“给我第 k 项”：用数组。 |

<details><summary>伪代码（17 行）</summary>

```text
node:
    value
    next → the node after it, or nothing
 
get(head, k):
    cur ← head
    repeat k times:
        cur ← cur.next
    return cur
 
insert_after(prev, value):
    node ← a new node holding value
    node.next ← prev.next
    prev.next ← node
 
delete_after(prev):
    prev.next ← prev.next.next
```

</details>

#### 16. 双向链表（Doubly Linked Lists）`doubly-linked-lists`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Singly or doubly（facts-card）
- **可视化**：双向链表的等轴测图：用指针相连的节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 每个方向一个指针 | 单向链表的节点只知道它后面是什么。双向链表的节点还存着第二个指针 prev，指向前一个节点。；链表也记住两端：head 和 tail。现在两个方向都能读了。 | 💡 想象一下：一列火车，每节车厢都和前一节、后一节挂在一起。 |
| 2 | 遍历 | 反向遍历 | 从 tail 开始，沿着 prev 指针走：27，然后 20，然后 12。；单向链表完全做不到这一点。它的指针只通向一个方向。 | — |
| 3 | 问题 | 手上拿着一个节点 | 假设你已经拿到了 20，想把它从链表里拿掉。；如果每个节点只有一个指针，你就卡住了：删除它意味着要修改它前面的节点，而找到那个节点的唯一方法是从头节点走过去。 | — |
| 4 | 删除 | 从两边解开它 | 这里 20 知道它的两个邻居。告诉前一个节点往前跳过它，告诉后一个节点往回跳过它：改写两个指针，不用遍历。；不再有东西指向 20，所以它离开了链表，链表重新接上。 | ⚡ 代价：O(1)，不管节点在哪里。在两端的话，改为移动 head 或 tail。 |
| 5 | 插入 | 在尾部添加 | 有了 tail 指针，远端和近端一样容易到达。要添加 33，就把它和旧的尾节点双向连起来，再把 tail 移过去。；删除最后一个节点也一样快，因为尾节点知道它前面是谁。 | — |
| 6 | 取舍 | 代价 | 这些都不是免费的。每个节点都多带一个指针，每次修改都有更多指针要保持正确：漏掉一个，链表正着读和反着读就不一样了。；需要双向移动或从中间删除时就用它：浏览器历史、撤销和重做、丢弃最旧条目的缓存。 | 💡 经验法则：只往前走就用单向链表。不是的话就用双向链表。 |

<details><summary>伪代码（15 行）</summary>

```text
walk_back():
    cur ← tail
    while cur is not nothing:
        visit cur
        cur ← cur.prev
 
remove(node):
    node.prev.next ← node.next
    node.next.prev ← node.prev
 
push_back(x):
    make a node n holding x
    n.prev ← tail
    tail.next ← n
    tail ← n
```

</details>

#### 17. 快慢指针（Fast & Slow Pointers）`fast-slow`

- **步数**：7　**右栏卡片**：step-card、Pseudocode（code-panel）、The two cursors（facts-card）
- **可视化**：链表的等轴测图：一排用指针相连的节点，其中一些节点上站着游标

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 两个游标，两种速度 | 链表没有下标，也不知道自己的长度。要找到中间，你可以先走一遍数个数，再走到一半的位置。；或者让两个游标一起走：slow 一次跳一步，fast 一次跳两步。 | 💡 又称：龟兔赛跑。 |
| 2 | 步骤 | 一轮 | 每一轮 slow 沿一个指针走，fast 沿两个指针走。；一轮之后 slow 在 8，fast 在 12。fast 离头节点的距离总是 slow 的两倍。 | — |
| 3 | 结果 | 中间 | 再走一轮，fast 到了最后一个节点：它不能再跳两次了，所以停下。；fast 走完了整个链表。slow 走了一半，所以 slow 正站在中间。 | ⚡ 代价：一趟，不用计数，额外的内存只有两个游标。 |
| 4 | 问题 | 带环的链表 | 现在出了个 bug：最后一个节点不是指向空，而是指回链表里。再也没有尽头了。；任何“一直走到 null”的遍历都会永远绕圈。程序怎样才能发现这一点，而不用记住见过的每个节点？ | — |
| 5 | 步骤 | 让它们绕圈 | 用同样的两个游标。两轮之后 slow 在 12，fast 在 27，和之前一样。；上次遍历在这里就结束了。这次 fast 还有地方可去。 | — |
| 6 | 步骤 | fast 从后面追上来 | fast 沿着指针绕到后面，落在 12 上，而 slow 刚刚离开那里：slow 领先一个节点，在 20 上。；在环里，“领先”维持不了多久。每一轮 fast 都比 slow 多追上一个节点。 | — |
| 7 | 结果 | 它们相遇了 | 再走一轮，它们就在同一个节点上了。两个以不同速度前进的游标，只有在链表绕回自身时才会相遇：有环。；如果没有环，fast 就会像之前那样直接走到尽头。 | ⚡ 代价：O(n) 时间，不用额外内存。记住每个访问过的节点要花 O(n) 内存。 |

<details><summary>伪代码（16 行）</summary>

```text
middle(head):
    slow ← head
    fast ← head
    while fast can make two more hops:
        slow ← slow.next
        fast ← fast.next.next
    return slow
 
has_loop(head):
    slow ← head
    fast ← head
    while fast can make two more hops:
        slow ← slow.next
        fast ← fast.next.next
        if slow = fast: return yes
    return no                // fast ran off the end
```

</details>

#### 18. 反转链表（Reversing a List）`reversing-a-list`

- **步数**：8　**右栏卡片**：step-card、Pseudocode（code-panel）、Two halves（facts-card）
- **可视化**：链表的等轴测图：一排用指针相连的节点，其中一些节点上站着游标

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 把每个指针都掉头 | 这个链表读作 12、20、27、33。把它反转，让它读作 33、27、20、12。；用数组的话你会交换值。用链表的话，节点可以原地不动：只有指针需要掉头。 | — |
| 2 | 准备 | 三个游标 | 把 12 的指针掉头会切断链表剩下的部分，所以先抓住它：next 记住 cur 后面的节点。；prev 是 cur 应该改为指向的东西。对第一个节点来说，那就是空：它会成为新的末尾。 | ⚠ 当心：忘了保存 next，在你改写指针的那一刻，链表剩下的部分就再也到不了了。 |
| 3 | 改写 | 把指针掉头 | 现在安全了。cur.next ← prev：12 不再指向 20，而是指回空。；链表暂时分成了两段，游标各抓着一段的一头。 | — |
| 4 | 前进 | 往前走一步 | 三个游标都往前移一个节点：prev 占据 cur 的位置，cur 占据 next 的位置，next 再往前看一个。；cur 后面的部分都已经反转了。从 cur 往后的部分还没动过。 | — |
| 5 | 改写 | 再来 | 同样的两个动作。20 的指针转回指向 12，然后游标往前走。；每次都有一个节点加入已反转的部分。 | — |
| 6 | 改写 | 再来一次 | 27 现在指回 20。往前看，next 发现 33 后面什么都没有：还剩一个节点。 | — |
| 7 | 改写 | 走出尽头 | 33 转为指向 27，cur 走出了链表的尽头。没有需要掉头的了，循环停止。；prev 站在 33 上：最后处理的那个节点。 | — |
| 8 | 结果 | 新的头节点 | 还有一处不对：head 指向 12，而它现在是末尾。把它移到 prev 所在的地方。；链表读作 33、27、20、12。没有节点移动，也没有节点被复制：一趟，额外内存只有三个游标。 | ⚡ 代价：O(n) 时间，O(1) 额外空间。 |

<details><summary>伪代码（9 行）</summary>

```text
reverse(head):
    prev ← nothing
    cur ← head
    while cur is not nothing:
        next ← cur.next      // remember the rest
        cur.next ← prev      // turn the pointer round
        prev ← cur           // step along
        cur ← next
    return prev              // the new head
```

</details>

#### 19. 合并有序链表（Merging Sorted Lists）`merge-sorted-lists`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The merge（facts-card）
- **可视化**：链表的等轴测图：用指针相连的节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 两个链表合成一个 | 两个链表，各自已经有序：前面是 1、4、6，后面是 2、3、5。把它们合并成一个有序链表。；用数组的话，需要第三个数组来复制。用链表的话，没有节点在内存中被复制或移动。只有指针会变。 | — |
| 2 | 步骤 | 比较队首 | 两个链表都是有序的，所以全部节点中最小的一定在其中一个的队首。1 比 2 小：它成为结果的头节点。 | — |
| 3 | 步骤 | 把较小的接进来 | 现在队首是 4 和 2。2 更小，所以它是下一个：让 1 指向 2，2 再指向后面跟着的东西。；改写了两个指针。节点本身还是原来那个节点。 | — |
| 4 | 步骤 | 再来 | 4 对 3：3 是下一个。它接在 2 后面。 | — |
| 5 | 步骤 | 哪个小取哪个 | 4 对 5：这次胜出的节点本来就在队列里，不需要重新连线。然后 6 对 5：5 插到 6 前面。 | — |
| 6 | 结果 | 一个链表 | 当一个链表用完时，另一个剩下的部分已经有序、已经连好了：接上去就结束。；六个节点，一趟，没有一个被复制。这就是归并排序的合并步骤，只不过是在链表上做的。 | ⚡ 代价：O(n + m) 时间，O(1) 额外空间。 |

<details><summary>伪代码（8 行）</summary>

```text
merge(a, b):
    tail ← a dummy node before the result
    while both lists have nodes:
        take whichever front node is smaller
        tail.next ← that node
        tail ← that node
    tail.next ← whatever list is left
    return the node after the dummy
```

</details>

#### 20. LRU 缓存（LRU Cache）`lru-cache`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The cache（facts-card）
- **可视化**：双向链表的等轴测图：用指针相连的节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 有上限的缓存 | 缓存把最近的答案放在手边，省得再算一遍。它的空间有限，所以满了的时候必须扔掉一些。一个好规则：扔掉最久没用的那个。；这个链表按使用顺序存着三个条目。头部是最新的，尾部是最久没碰过的。 | — |
| 2 | 获取 | 一下就找到 | 请求 A。遍历链表去找它是 O(n)。所以链表旁边有一个哈希表，从每个键映射到它的节点，哈希表直接就能找到。 | — |
| 3 | 获取 | 解开它 | A 刚刚被用过，所以它不再是最旧的了。把它从原来的位置拿出来：因为链表是双向的，只需改两个指针，不用搜索。 | — |
| 4 | 获取 | 放到最前面 | 把它放回头部。链表又是按使用顺序排列的了，现在面临淘汰的是 B。 | — |
| 5 | 放入 | 满了：淘汰最旧的 | 现在存入 D。没有空间了，所以最久没用的条目要走：也就是尾部的那个。那是 B。它的键也从 map 中删除。 | — |
| 6 | 结果 | 两个结构，一份工作 | D 放进头部。这两个结构单独都做不到：哈希表能立刻找到条目，但没有顺序；链表保持顺序，但什么都找不快。；合在一起，每个操作都只是一次查找加几次指针修改。 | ⚡ 代价：不管缓存多大，get 和 put 都是 O(1)。 |

<details><summary>伪代码（10 行）</summary>

```text
get(key):
    node ← map[key]          // straight to it
    unhook node, put it at the front
    return node.value
 
put(key, value):
    if the cache is full:
        remove the node at the back, and its key from the map
    put a new node at the front
    map[key] ← that node
```

</details>


### C.4 栈与队列（Stacks & Queues）

#### 21. 栈（Stacks）`stacks`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）
- **可视化**：栈的等轴测图：方块到达输入托盘，叠成一座塔，再从输出托盘离开

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 栈是什么？ | 栈就是一摞东西。你只能往顶上放，从顶上拿，仅此而已。；所以你最后放上去的，就是你最先拿回来的：LIFO，后进先出。 | 💡 想象一下：一摞盘子。没人会从中间抽出一个。 |
| 2 | 操作 | 入栈 | push(x) 把一个新项放到顶上。这里 40 离开输入托盘，落到这一摞上。；下面的东西都不用动，所以不管栈里有三个项还是三百万个，一次 push 的代价都一样。 | ⚡ 代价：O(1)：一步，不管栈有多高。 |
| 3 | 操作 | 栈顶 | top() 告诉你顶上是什么，但不把它拿走。你也会看到它叫 peek。；之后栈和原来一模一样。 | ⚡ 代价：O(1)：栈顶总在同一个地方。 |
| 4 | 操作 | 出栈 | pop() 拿走顶上的项并把它交给你。这是从栈里取出东西的唯一方法。；40 是最后放进去的方块，所以它最先出来。 | ⚠ 当心：对空栈执行 pop 是一个错误。先检查 empty()。 |
| 5 | 思路 | 后进先出 | 再 pop 一次，30 出来了。方块按 10、20、30、40 进去，现在按 40、30、…… 出来。；栈总是按到达顺序的相反顺序把东西还给你。 | 💡 注意：要拿到底部的 10，上面的所有东西都得先拿走。 |
| 6 | 实践中 | 在哪里会遇到 | 每当一个函数调用另一个函数，计算机就往调用栈上压入一个栈帧。函数返回时，它的栈帧被弹出，调用者继续执行。；撤销历史和浏览器的“后退”按钮也是这样工作的。 | 💡 顺便说一下：“栈溢出”就是这个栈空间用完了，通常是因为递归停不下来。 |

<details><summary>伪代码（13 行）</summary>

```text
push(x):
    put x on top
 
pop():
    if the stack is empty: error
    take the top item off
    return it
 
top():
    return the top item, leaving it there
 
empty():
    return whether nothing is left
```

</details>

#### 22. 括号匹配（Balanced Brackets）`balanced-brackets`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Reading along（facts-card）
- **可视化**：栈的等轴测图：方块到达输入托盘，叠成一座塔，再从输出托盘离开

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 每个括号都闭合了吗？ | ( [ ] ) 是匹配的吗？每个开括号都需要一个同类的闭括号，而且闭合的顺序必须和打开的顺序相反。；“最近的优先”正是栈做的事。从左到右读文本；第一个字符在等待。 | — |
| 2 | 入栈 | 开括号进栈 | ( 是开括号。现在还没什么可检查的，所以把它压入栈，继续往下。它会一直在那里等，直到它的闭括号出现。 | — |
| 3 | 入栈 | 最新的在顶上等 | [ 又是一个开括号。压入栈。现在栈里存着还没闭合的括号，最近的在顶上。 | — |
| 4 | 出栈 | 闭括号检查栈顶 | ] 是闭括号。它必须闭合的，是最后打开的那个：栈顶。那是 [，同一类。弹出它。 | — |
| 5 | 结果 | 最后栈为空 | ) 闭合 (，它现在在栈顶。弹出它。文本读完了，栈也空了：每个括号都找到了自己的另一半。；一趟，一个栈。 | ⚡ 代价：O(n) 时间。栈的大小不会超过最深的嵌套层数。 |
| 6 | 当心 | 三种失败 | 换成 ( ]。闭括号 ] 看向栈顶，发现是 (，类型不对：不匹配。；另外两种失败：闭括号到来时栈是空的，或者文本结束时栈里还有东西。 | 💡 在哪里会遇到：编译器、代码编辑器，以及任何读取 HTML、JSON 这类嵌套文本的东西。 |

<details><summary>伪代码（8 行）</summary>

```text
balanced(text):
    for each character c:
        if c opens a bracket: push it
        if c closes one:
            if the stack is empty: return no
            if the top does not match c: return no
            pop
    return whether the stack is empty
```

</details>

#### 23. 队列（Queues）`queues`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、In and out（order-card）
- **可视化**：队列的等轴测图：方块从队尾加入，从队首离开

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 队列是什么？ | 队列就是排队。你从队尾加入，从队首离开，谁也不能插队。；所以最先进去的就是最先出来的：FIFO，先进先出。 | 💡 想象一下：收银台前的队伍。等得最久的人下一个被服务。 |
| 2 | 操作 | 入队 | enqueue(x) 在队尾加入一个新项。这里 40 离开输入托盘，排到了队伍末尾。；已经在等的人都不用动。 | ⚡ 代价：O(1)：一步，不管队伍有多长。 |
| 3 | 操作 | 队首 | front() 告诉你下一个是谁，但不把它从队伍里拿出来。你也会看到它叫 peek。；之后队列和原来一模一样。 | ⚡ 代价：O(1)：队首总在同一个地方。 |
| 4 | 操作 | 出队 | dequeue() 移除队首的项并把它交给你。10 等得最久，所以 10 离开。；后面的每个人都往前挪一位，现在 20 在队首。 | ⚠ 当心：对空队列执行 dequeue 是一个错误。 |
| 5 | 思路 | 先进先出 | 再 dequeue 一次，20 出来了。它们按 10、20、30、40 加入，现在按 10、20、…… 离开。；队列按到达的顺序原样把东西还给你。栈则是倒过来还。 | 💡 注意：你在一端添加，在另一端移除。栈两件事都在同一端做。 |
| 6 | 实践中 | 在哪里会遇到 | 只要工作来得比做得快，它就会在队列里等着。给打印机发三个文件，它们会按你发送的顺序打印出来。；发往网页服务器的请求、你敲下的按键、程序之间的消息：全都在排队。 | 💡 顺便说一下：一层一层地探索迷宫，或者广度优先地遍历图，也都靠队列。 |

<details><summary>伪代码（10 行）</summary>

```text
enqueue(x):
    put x at the rear
 
dequeue():
    if the queue is empty: error
    take the front item off
    return it
 
front():
    return the front item, leaving it there
```

</details>

#### 24. 环形缓冲区（Circular Buffer）`circular-buffer`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The buffer（facts-card）
- **可视化**：Isometric diagram of a row of 6 values being sorted

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 数组里的队列 | 队列在一端添加、在另一端移除。在普通数组里，从前面移除意味着把其他所有东西往前挪：每次都是 O(n)。；环形缓冲区从不挪动。它改为记住两个下标：head，下一个项从这里离开；tail，下一个项从这里进入。 | — |
| 2 | 入队 | 入队：写在 tail | 每个新项都写在 tail 处，然后 tail 往前移一格。进了四个项：tail 在 4。 | — |
| 3 | 出队 | 出队：从 head 读 | 要移除，就读出 head 处的项，并把 head 往前移。A 和 B 离开了。其他什么都没动：队列只是从更靠里的地方开始了。；格子 0 和 1 又空出来了。 | — |
| 4 | 回绕 | 走出末尾，回到开头 | 又进了两个，在格子 4 和 5。tail 现在应该是 6，但没有格子 6。它回绕到 0。；这就是代码里的“mod capacity”，也是整个思路所在：数组的末尾和开头连在一起。 | — |
| 5 | 回绕 | 重复利用空间 | G 放进格子 0，也就是 A 留下的空位。在数组里它看起来顺序是乱的。从 head 开始读，到末尾就回绕，顺序完全正确：C、D、E、F、G。 | — |
| 6 | 结果 | 一圈又一圈 | C 和 D 离开，head 移到 4。队列中有效的部分现在跨过数组的末尾，又从开头接回来。；从来没有挪动过任何东西，开始之后也没有再申请过内存。 | ⚡ 代价：两种操作都是 O(1)，用的是一块固定的内存。用于音频、网络数据包和键盘输入。 |

<details><summary>伪代码（12 行）</summary>

```text
enqueue(x):
    if size = capacity: error
    buffer[tail] ← x
    tail ← (tail + 1) mod capacity
    size ← size + 1
 
dequeue():
    if size = 0: error
    x ← buffer[head]
    head ← (head + 1) mod capacity
    size ← size − 1
    return x
```

</details>

#### 25. 双端队列（Deques）`deques`

- **步数**：8　**右栏卡片**：step-card、Pseudocode（code-panel）、At a glance（facts-card）
- **可视化**：双端队列的等轴测图：一排方块，两端各有一个托盘，方块可以从两端加入或离开

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 两端都开口 | 栈让你在一端进出。队列让你从一端进、从另一端出。双端队列（deque）是两头都能用的队列：你可以在任意一端添加或移除。；它有前端和后端，每一端都可以进出。 | 💡 想象一下：一列火车：车厢可以在任意一端挂上或摘下，从不在中间。 |
| 2 | 操作 | push_back | push_back(10) 在后端添加。10 成为新的后端；其他什么都不动。；到目前为止，这只是队列的入队。 | — |
| 3 | 操作 | push_front | push_front(50) 在另一端添加，排在所有东西前面。；队列做不到这一点：谁都不许插到队伍最前面。 | — |
| 4 | 操作 | pop_front | pop_front() 把前端的项拿走并交给你。；50 从前端进去，又直接从前端出来。只用这一端的话，双端队列就像一个栈。 | — |
| 5 | 操作 | pop_back | pop_back() 则从后端取。；在一端压入、在另一端弹出，它就是一个队列。双端队列两者兼备，而且四种操作都是 O(1)。 | ⚡ 代价：只有两端会变，所以双端队列有多长都无所谓。 |
| 6 | 例子 | 两端一起用 | 有些工作需要同时用两端。LEVEL 是回文吗？也就是倒着读也一样的词？；把它的字母放进双端队列。如果它是回文，前端的字母必须总是和后端的字母一样。 | — |
| 7 | 例子 | 比较两端 | 从两端各弹出一个字母，比较它们。L 和 L：一样，所以继续处理剩下的。；两次弹出都不需要搜索。每次只用一步。 | — |
| 8 | 结果 | 直到只剩一个 | 再来：E 和 E。也一样。只剩一个字母，单个字母没有什么可以不一样的。；LEVEL 是回文，这是从两端往中间推算出来的。 | 💡 在哪里会遇到：有长度上限的撤销历史、滑动窗口最大值、从任意一端取任务的调度器。 |

<details><summary>伪代码（17 行）</summary>

```text
push_front(x):
    put x at the front
 
push_back(x):
    put x at the back
 
pop_front():
    take the front item off, return it
 
pop_back():
    take the back item off, return it
 
is_palindrome(word):
    put every letter in a deque
    while more than one is left:
        if pop_front() ≠ pop_back(): return no
    return yes
```

</details>

#### 26. 单调栈（Monotonic Stack）`monotonic-stack`

- **步数**：8　**右栏卡片**：step-card、Pseudocode（code-panel）、Where it has got to（facts-card）
- **可视化**：单调栈的等轴测图：按值定大小的方块到达输入托盘，在一座越往上越窄的塔里等待，再从输出托盘离开

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 下一个更大的数 | 对 5、3、2、6、4、8 中的每个数，找出下一个更大的数：在它后面出现的第一个比它大的数。5 的是 6。4 的是 8。；把每个数和它后面的所有数比较也行，但那是 O(n²)。用栈一趟就能完成。 | 💡 思路：存放还在等答案的数。这里每个方块的宽度和它的值一样大。 |
| 2 | 入栈 | 在栈上等待 | 5 还没见过更大的数，因为它什么都还没见过。它进栈等待。；栈里存的正好是目前还没有答案的数。 | — |
| 3 | 入栈 | 小的也等着 | 3 来了。它是 5 的答案吗？不是，它更小。所以 5 继续等，3 也开始等，在 5 的上面。 | — |
| 4 | 不变量 | 始终有序 | 2 又更小，所以它也等着。看看形状：每个方块都比它下面的小。；这就是单调的意思，而且这不是巧合。任何会打乱顺序的东西，都会在新值进栈之前处理掉。 | 💡 注意：等待中的最小值总在顶上，所以新值总是先和它比较。 |
| 5 | 出栈 | 来了个更大的 | 6 比栈顶的 2 大。所以 6 就是 2 在等的数：弹出 2，带着它的答案。3 也一样，然后是 5。；一次到达，得到三个答案。然后 6 自己进栈等待。 | — |
| 6 | 入栈 | 再来个小的 | 4 比 6 小，所以没有谁得到答案。它在顶上等着，栈又是有序的了。 | — |
| 7 | 出栈 | 再清一次 | 8 比 4 大，也比 6 大：两个都出栈，答案都是 8。；然后 8 等待。它是最后一个值，所以不会再有谁来回答它了。 | — |
| 8 | 结果 | 一趟 | 到最后还留在栈里的，从没遇到过更大的数。8 没有下一个更大的数。；不管弹出是怎么扎堆的，每个数都只压入一次、弹出一次。一共 2n 步：O(n)。 | 💡 在哪里会遇到：离下一个更暖和的日子还有几天、股价的跨度、直方图中最大的矩形。 |

<details><summary>伪代码（6 行）</summary>

```text
next_greater(a):
    for each x in a:
        while the stack has a top smaller than x:
            pop it: its answer is x
        push x
    whatever is left has no answer
```

</details>

#### 27. 单调队列（Monotonic Queue）`monotonic-queue`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Candidates（facts-card）
- **可视化**：Isometric diagram of a row of 6 values being sorted

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 每个窗口里最大的 | 让一个三格的窗口沿着这一排滑动，每次报出其中最大的值。；每个窗口都重新扫描，每个窗口要看三次。用一个只保留还可能胜出的值的双端队列，一趟就能完成。 | — |
| 2 | 步骤 | 保留候选 | 4 来了：一个候选。2 来了。它比 4 小，但它也更新，所以它在窗口里会比 4 待得久。它以后可能是最大值。两个都留着。 | — |
| 3 | 步骤 | 又大又新，胜过两者 | 5 来了。它比 2 大，也比 4 大，而且它在窗口里会比它们待得都久。它们俩再也不可能是最大值了：扔掉。；窗口满了，双端队列的前端就是它的最大值：5。 | 💡 为什么叫“单调”：双端队列里剩下的，总是从大到小排列。 |
| 4 | 步骤 | 滑动 | 窗口往前移，1 来了。它谁也胜不过，所以排在 5 后面。最大值仍然是前端：5。 | — |
| 5 | 步骤 | 从后端出去 | 3 来了，把 1 挤了出去，1 更小也更旧。5 仍在窗口里，仍是最大值。 | — |
| 6 | 结果 | 一趟 | 6 来了，清空了双端队列。5 反正也要走了：窗口已经越过了它，掉出窗口的值会从前端丢掉。；每个值都只进入双端队列一次、离开一次。 | ⚡ 代价：总共 O(n)，不管窗口多大。 |

<details><summary>伪代码（7 行）</summary>

```text
window_maximums(a, k):
    for each x in a, at index i:
        while the back of the deque is smaller than x:
            pop it from the back      // it can never win now
        push x at the back
        if the front has left the window: pop it from the front
        once the window is full: the front is its maximum
```

</details>


### C.5 哈希（Hashing）

#### 28. 哈希表（Hash Tables）`hash-tables`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Finding a key（facts-card）
- **可视化**：Isometric diagram of a hash table: 7 numbered buckets, and a tray where a key is turned into a bucket number

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 不用搜索就能找到 | 数组能立刻找到东西，但只能按下标：“格子 4 里是什么？”。真正的问题是关于名字的：“cat 在这里吗？”。用列表回答这个问题，就得一项一项地检查。；哈希表让任何类型的键都能拥有下标的速度。它一开始只是一个由桶组成的普通数组。 | — |
| 2 | 哈希 | 把键变成数字 | 诀窍是哈希函数：一个把键变成数字的固定方法。这里的方法是：把字母的编码加起来。cat 是 99 + 97 + 116 = 312。；没有 312 号桶，所以只保留除以桶数后的余数：312 mod 7 = 4。 | 💡 唯一的规则：同一个键必须总是得到同一个数字。不能有随机的东西，也不能有会变的东西。 |
| 3 | 放入 | 存到那里 | 哈希说是 4 号桶，所以 cat 放进 4 号桶。其他桶连看都没看。 | — |
| 4 | 放入 | 更多的键 | 每个键都用同样的方法哈希，直接进入自己的桶：dog 进 6，owl 进 2。；桶不按任何特定顺序填满。哈希表不会让键保持有序，也不会保持它们到达的顺序。 | — |
| 5 | 查找 | 查找一个 | dog 在表里吗？再哈希一次。方法没变，所以答案还是 6。看看 6 号桶：就在那里。；不管存了多少键，只检查了一个桶。这正是关键所在。 | ⚡ 代价：存储和查找平均都是 O(1)。列表则是 O(n)。 |
| 6 | 查找 | 找不到也一样快 | ant 在表里吗？它哈希到 1，而 1 号桶是空的。如果存了 ant，它只可能在那里。；所以它不在。看一次也回答了这个问题。 | 💡 下一个：两个不同的键可能哈希到同一个桶。那时怎么办，是下一课的内容。 |

<details><summary>伪代码（9 行）</summary>

```text
hash(key):
    add up the codes of its letters
    return the sum mod the number of buckets
 
put(key):
    bucket[hash(key)] ← key
 
has(key):
    return bucket[hash(key)] = key
```

</details>

#### 29. 冲突处理（Collision Handling）`collision-handling`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、How full, how far（facts-card）
- **可视化**：Isometric diagram of a hash table: 7 numbered buckets, and a tray where a key is turned into a bucket number

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 两个键，一个桶 | 存入 bee。它的字母加起来是 300，300 mod 7 是 6。但 dog 已经在 6 号桶里了。；这就是冲突。这不是哈希函数的 bug：可能的键远比桶多，所以总有一些要共用。 | — |
| 2 | 解法一 | 链地址法 | 一种解法：让一个桶可以存多个键。每个桶都是一个小链表的头，冲突的键直接加进去。；bee 加入 6 号桶的链，排在 dog 后面。 | — |
| 3 | 查找 | 沿着链查找 | 要找 bee，照常把它哈希到 6 号桶，然后沿着这个桶的链逐个比较键：dog，不是；bee，是。；只检查发生冲突的键，从不检查整张表。 | ⚡ 代价：到达桶是 O(1)，再加上链的长度。链短就快。 |
| 4 | 解法二 | 开放寻址 | 另一种解法是每个桶只放一个键，不用链表。去掉 bee 重新开始，存入 fox：它哈希到 4，而 cat 已经在那里了。；没有链可挂，fox 必须找另一个桶。 | — |
| 5 | 解法二 | 探测空桶 | 最简单的规则是线性探测：试下一个桶，再下一个，直到找到空的。5 号桶是空的，所以 fox 放在那里。；它不在哈希说的位置。这没关系，只要查找时遵循同样的规则就行。 | — |
| 6 | 查找 | 用同样的方法查找 | 查找 fox：哈希到 4，发现是 cat，不是它。往后移到 5：fox。如果遇到空桶，就意味着“没有存”。；无论哪种方法，表越满，链就越长，探测也越久。所以哈希表会关注自己有多满，在出问题之前把所有东西搬到一个更大的数组里。 | 💡 经验法则：保持在大约三分之二满以下。超过了就扩容，并重新哈希每个键。 |

<details><summary>伪代码（20 行）</summary>

```text
put with chaining(key):
    add key to the list at bucket[hash(key)]
 
has with chaining(key):
    for each item in the list at bucket[hash(key)]:
        if item = key: return yes
    return no
 
put with probing(key):
    i ← hash(key)
    while bucket[i] is taken:
        i ← the next bucket
    bucket[i] ← key
 
has with probing(key):
    i ← hash(key)
    while bucket[i] is taken:
        if bucket[i] = key: return yes
        i ← the next bucket
    return no
```

</details>

#### 30. 扩容与再哈希（Resizing & Rehashing）`resizing`

- **步数**：5　**右栏卡片**：step-card、Pseudocode（code-panel）、How full（facts-card）
- **可视化**：Isometric diagram of a row of 4 values being sorted, with a second row behind it to sort into

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 一张正在变满的表 | 前面这张表有四个桶和三个键：cat 在 0，fox 在 1，dog 在 2。它已经四分之三满了。；一张表有多满，即键数除以桶数，叫作它的负载因子。后面那一排是一张两倍大的表，还没有使用。 | — |
| 2 | 问题 | 冲突越来越可能 | 存入 bee。它的字母加起来是 300，300 mod 4 是 0：cat 已经在那里了。；四个桶占了三个，新键有四分之三的概率发生冲突。链变长，探测走得更远，查找也不再是 O(1)。 | — |
| 3 | 再哈希 | 搬到更大的表 | 所以表扩容了：桶数翻倍。但键不能直接复制过去。键的桶取决于表的大小，所以每个键都必须重新哈希。；cat：312 mod 8 = 0。fox：333 mod 8 = 5。dog：314 mod 8 = 2。fox 从 1 号桶搬到了 5 号桶。 | — |
| 4 | 结果 | 又有空间了 | 现在是 bee：300 mod 8 = 4。4 号桶是空的。冲突消失了，因为同样的键分布在了两倍多的桶里。 | — |
| 5 | 代价 | 昂贵，但少见 | 一次扩容要处理每个键，所以那一次插入的代价是 O(n)。但表每次都翻倍，所以随着表变大，扩容之间的间隔也会翻倍。；分摊到所有插入上，额外的工作平均下来是一个常数：插入的均摊代价是 O(1)。这和动态数组的道理一样。 | ⚡ 代价：每次插入均摊 O(1)，偶尔有一次 O(n) 的停顿。 |

<details><summary>伪代码（10 行）</summary>

```text
put(key):
    if too many buckets are in use:
        grow()
    store key at bucket[hash(key) mod size]
 
grow():
    make a table twice the size
    for each key in the old table:
        put it at its bucket in the new one    // a different bucket
    let the old table go
```

</details>

#### 31. 集合与映射（Sets & Maps）`sets-and-maps`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、What is stored（facts-card）
- **可视化**：Isometric diagram of a hash table: 7 numbered buckets, and a tray where a key is turned into a bucket number

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 集合 | 你很少需要自己实现哈希表。你用的是用哈希表做成的两样东西。第一样是集合：只有键、别无他物的一组东西。；集合能快速回答一个问题：“这个在里面吗？”。它没有顺序，也没有位置。 | — |
| 2 | 集合 | 在里面吗？ | 见过 dog 吗？哈希这个键，看它的桶：见过。；这就是哈希表那一课里的查找，也是集合的全部用途。 | ⚡ 代价：平均 O(1)，而在列表里搜索是 O(n)。 |
| 3 | 集合 | 没有重复 | 再加一次 cat。它哈希到 cat 已经在的那个桶，所以什么都不用做。；集合中每个键只存一次，不管加了多少次。把一个列表倒进集合，重复的就没了。 | — |
| 4 | 概念 | 映射 | 第二样是映射（也叫字典）：同样的表，只是每个键旁边还存着一个值。；键决定放在哪个桶。值跟着它一起走。这里每种动物都带着它被见到的次数。 | — |
| 5 | 映射 | 更新一个值 | 又一只 dog 经过。按它的键找到 dog，读出它的值，写回多一的数。；只有值变了。键还在同一个桶里，因为它的哈希没有变。 | — |
| 6 | 模式 | 什么都能数 | 一只 ant，以前从没见过：它以计数 1 加入。“见过”和“新的”这两种情况，就是整个循环。；数一本书里的词、统计选票、找出重复项，都是这样做的。数据过一遍，每项一步快速操作。 | 💡 经验法则：需要“我见过这个吗？”：用集合。需要“这个对应什么？”：用映射。 |

<details><summary>伪代码（9 行）</summary>

```text
seen ← an empty set
for each animal that goes by:
    if seen has it: skip it
    else: add it to seen
 
count ← an empty map
for each animal that goes by:
    if count has it: count[animal] ← count[animal] + 1
    else: count[animal] ← 1
```

</details>

#### 32. 布隆过滤器（Bloom Filters）`bloom-filters`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The filter（facts-card）
- **可视化**：Isometric diagram of a row of 8 values being sorted

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 一个会忘记键的集合 | 哈希集合能准确回答“这个在里面吗？”，但它得存下每个键。布隆过滤器只用一小部分内存就能回答同样的问题，因为它根本不存键：只存一排位。；代价是它有时会出错，而且只会错向一个方向。 | — |
| 2 | 添加 | 添加就是设置几个位 | 要添加 cat，就让它通过两个不同的哈希函数。它们给出 1 和 4。把这两个位设为 1。；关于 cat 的其他信息都不保留。 | — |
| 3 | 添加 | 位是共用的 | 添加 dog：它的两个哈希值是 4 和 6。第 4 位已经被 cat 设置过了。这没关系：一个位只记录有东西设置过它。 | — |
| 4 | 查询 | 0 表示不在 | bee 在集合里吗？它的哈希值是 3 和 6。第 3 位是 0。如果 bee 曾经被添加过，这个位就会是 1。；所以 bee 肯定不在里面。布隆过滤器从不会错误地说“不在”。 | — |
| 5 | 查询 | 全是 1 表示可能 | owl 在集合里吗？它的哈希值是 1 和 6。两个位都是 1，所以过滤器说在。；这就是假阳性。“在”永远只意味着“可能在”。 | — |
| 6 | 取舍 | 便宜的初步检查 | 这种单向的错误非常有用。把过滤器放在慢的东西前面，比如磁盘或网络调用。“不在”就完全跳过慢的步骤；“可能”才继续做真正的检查。；位越多、哈希函数越多，假阳性就越少。键不能删除，因为一个位可能属于好几个键。 | 💡 在哪里会遇到：数据库检查一个文件是否可能包含某个键；浏览器把网址和不安全网站列表比对。 |

<details><summary>伪代码（8 行）</summary>

```text
add(key):
    for each hash function h:
        bits[h(key)] ← 1
 
might_contain(key):
    for each hash function h:
        if bits[h(key)] = 0: return no     // certain
    return maybe                           // probably
```

</details>


### C.6 树（Trees）

#### 33. 二叉树（Binary Trees）`binary-trees`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、This tree（facts-card）
- **可视化**：树的等轴测图：节点立在地面上，每个节点用一根树枝连到它的父节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 一个节点，两个孩子 | 链表的节点指向另一个节点。给节点两个指针，left 和 right，链表就变成了树。；A 是根：唯一没有东西指向的节点。B 和 C 是它的孩子，A 是它们的父节点。 | 💡 想象一下：一张家谱，最老的祖先画在最上面。 |
| 2 | 概念 | 它不断分叉 | 每个孩子还可以有自己的两个孩子，一直往下。；没有孩子的节点叫叶子。这里 D、E、F 和 G 是叶子：从根往下的每条路都终止于一片叶子。 | — |
| 3 | 测量 | 深度与高度 | 节点的深度是它和根之间有多少条树枝。根的深度是 0，它的孩子的深度是 1。；树的高度是它最深的叶子的深度：这里是 2。使用一棵树的大部分代价都取决于它的高度。 | — |
| 4 | 概念 | 树中有树 | 只看 B 和它下面的一切。那也是一棵树，以 B 为根：一棵子树。；每个节点都是它自己那棵子树的根。这就是为什么那么多处理树的代码都是递归的：为一个节点做事，然后为它的左子树做，再为它的右子树做。 | — |
| 5 | 增长 | 能装多少 | 每一层能装的节点数是上一层的两倍：1、2、4、8。多一层，整棵树大约翻一倍。；所以高度为 3 的满树能装 15 个节点，高度为 20 的能装两百多万个。大量数据离根只有几步之遥。 | ⚡ 记住：n 个节点可以装进大约 log₂ n 的高度。树的速度就来自这里。 |
| 6 | 当心 | 不总是整齐的 | 没有规定二叉树必须是满的。“二叉”只保证最多两个孩子。；这棵树有五个节点，却和那棵十五个节点的树一样高。走到极端，每处都只有一个孩子，树就只是一个链表。 | — |

<details><summary>伪代码（7 行）</summary>

```text
node:
    value
    left       // another node, or nothing
    right      // another node, or nothing
 
tree:
    root       // the one node with no parent
```

</details>

#### 34. 树的遍历（Tree Traversals）`tree-traversals`

- **步数**：5　**右栏卡片**：step-card、Pseudocode（code-panel）、Orders of visiting（facts-card）
- **可视化**：树的等轴测图：节点立在地面上，每个节点用一根树枝连到它的父节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 访问每个节点 | 列表只有一种显而易见的读法。树没有：在每个节点上都有两条路可走。；遍历是让每个节点恰好被访问一次的规则。标准的有四种，它们唯一的区别是每个节点什么时候轮到。 | — |
| 2 | 深度优先 | 前序 | 深度优先地走这棵树：沿左边尽量往下走，退回来，再往右边下去。；前序在第一次走到一个节点时就计数它，早于它的两棵子树。父节点总是排在孩子前面。 | 💡 适用于：复制一棵树，或者把它写出来：在需要挂上孩子之前，你已经先遇到了它们的父节点。 |
| 3 | 深度优先 | 中序 | 走法完全一样。看着游标：它绕着树走的是同一条路。；中序在从左子树返回的路上计数一个节点，然后才往右下去：左、节点、右。 | 💡 适用于：二叉搜索树：中序遍历会从小到大访问它的值。 |
| 4 | 深度优先 | 后序 | 第三次走同样的路。后序只在彻底离开一个节点时才计数它，也就是两棵子树都处理完之后。；孩子总是排在父节点前面，根排在最后。 | 💡 适用于：删除一棵树，或者累加大小：一个节点要等它下面的一切都处理完才处理。 |
| 5 | 广度优先 | 层序 | 第四种顺序完全不沿着树枝走。它像读一页书那样读树：先读最上层，每层从左到右。；它需要一个队列来记住接下来轮到谁的孩子，而深度优先的走法用的是调用栈。 | 💡 适用于：找离根最近的东西：它会先到达较近的节点，再到达较远的。 |

<details><summary>伪代码（13 行）</summary>

```text
walk(node):
    if node is nothing: return
    visit node             // here: pre-order
    walk(node.left)
    visit node             // here: in-order
    walk(node.right)
    visit node             // here: post-order
 
level_order(root):
    put root in a queue
    while the queue is not empty:
        take a node from the front, visit it
        put its children at the back
```

</details>

#### 35. 最近公共祖先（Lowest Common Ancestor）`lowest-common-ancestor`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The question（facts-card）
- **可视化**：树的等轴测图：节点立在地面上，每个节点用一根树枝连到它的父节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 两条路在哪里汇合 | 在家谱里，两个人共有的最近的祖先是谁？在文件夹树里，同时包含两个文件的最小文件夹是哪个？；两个都是同一个问题：两个节点的最近公共祖先。 | — |
| 2 | 概念 | 祖先 | 一个节点的祖先，是从它往上到根的路上的一切。D 的祖先是 B，然后是 A。；每个节点都算是它自己的祖先。 | — |
| 3 | 答案 | 它们共有的第一个 | 取 D 和 G。D 的祖先是 D、B、A。G 的是 G、C、A。从各自往上走，第一个同时出现在两个列表里的节点是 A。；D 在 A 的左子树里，G 在右子树里。这就是判断方法：最近公共祖先就是两个节点落在不同两边的地方。 | — |
| 4 | 答案 | 再往下 | 现在是 D 和 E。两个都在 B 下面，一边一个。所以 B 是它们的最近公共祖先。A 也是公共祖先，但不是最近的。 | — |
| 5 | 边界情况 | 一个在另一个上面 | B 和 E 呢？E 在 B 下面，所以 B 是两者的祖先，包括它自己。答案是 B。；搜索一到达其中任何一个节点就停止：它下面的东西都不会改变答案。 | — |
| 6 | 结果 | 走一遍树 | 一次深度优先遍历就能回答：每个节点向上报告它下面是否找到了两者之一，第一个从两边都收到消息的节点就是答案。；在二叉搜索树里就更简单了：从根往下走，直到两个值落在相反的两边。 | ⚡ 代价：任何树都是 O(n)，搜索树是 O(高度)。 |

<details><summary>伪代码（8 行）</summary>

```text
lca(node, p, q):
    if node is nothing, or is p, or is q:
        return node
    left ← lca(node.left, p, q)
    right ← lca(node.right, p, q)
    if both found something:
        return node            // p and q are on different sides
    return whichever one did
```

</details>

#### 36. 二叉搜索树（Binary Search Trees）`binary-search-trees`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Work done（facts-card）
- **可视化**：树的等轴测图：节点立在地面上，每个节点用一根树枝连到它的父节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 左边小，右边大 | 二叉搜索树是带有一条规则的二叉树。在每个节点上，左子树里的一切都更小，右子树里的一切都更大。；检查一下：50 的左边是 20、30、40。右边是 60、70、80。在 30 和 70 上也是如此。 | 💡 注意：这条规则管的是整棵子树，而不只是两个孩子。 |
| 2 | 操作 | 搜索 | 要找 60，就从根开始比较。60 比 50 大，所以它只可能在右边：整个左半边一下子就被排除了。；60 比 70 小，所以往左走。就在那里。七个节点只看了三个。 | ⚡ 代价：每层比较一次：O(高度)。在形状好的树里，那就是 O(log n)。 |
| 3 | 操作 | 找不到 | 找 45。在 50 往左，在 30 往右，在 40 往右，那里没有节点。；那个空位是 45 唯一可能在的地方，所以它不在树里。不用再去别处找了。 | — |
| 4 | 操作 | 插入 | 插入就是先搜索，再填空。搜索 45 停在了 40 下面的一个空位：45 正应该放在那里。；新节点总是作为叶子放进去。其他什么都不用动。 | — |
| 5 | 性质 | 中序就是有序 | 中序遍历这棵树：左子树、节点、右子树。因为小的总在左边，值就会从小到大地出来。；所以二叉搜索树是一个有序的集合，同时搜索和添加都很快。 | — |
| 6 | 当心 | 这取决于形状 | 现在按 10、20、30、40 的顺序插入来建一棵树。每个都比之前的所有值大，所以每个都放在上一个的右边。；它遵守规则，但毫无用处：一个多带了指针的链表。在它里面搜索是 O(n)。 | 💡 下一个：不管值以什么顺序到来，都让树保持矮，这正是平衡树的用途。 |

<details><summary>伪代码（11 行）</summary>

```text
search(node, x):
    if node is nothing: return not found
    if x = node.value: return node
    if x < node.value: return search(node.left, x)
    return search(node.right, x)
 
insert(node, x):
    if node is nothing: return a new node holding x
    if x < node.value: node.left ← insert(node.left, x)
    else: node.right ← insert(node.right, x)
    return node
```

</details>

#### 37. 二叉搜索树的删除（BST Deletion）`bst-deletion`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Removing a node（facts-card）
- **可视化**：树的等轴测图：节点立在地面上，每个节点用一根树枝连到它的父节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 三种情况 | 从二叉搜索树里取出一个值，比放进一个值更难，因为必须在不破坏顺序的情况下填上空位。；怎么做取决于这个节点有几个孩子：零个、一个还是两个。 | — |
| 2 | 情况一 | 没有孩子 | 20 是叶子。它下面什么都没挂，所以什么都不会受影响：把它从父节点上解开，它就没了。 | — |
| 3 | 情况二 | 一个孩子 | 60 只有一个孩子，65。60 下面的一切本来就属于 70 的这一边，所以这个孩子可以直接上移到它的位置。 | — |
| 4 | 情况三 | 两个孩子：找一个替身 | 现在删除根 50。它有两棵子树，却只有一个地方能挂。；所以保留这个节点，替换它的值，换成按顺序紧接着的下一个值：往右走一步，再尽量往左走。那是 65。它比左边的一切都大，又比右边其余的一切都小。 | — |
| 5 | 情况三 | 换进来 | 65 顶替了根的位置。替身本身很容易删除：作为它所在子树最左边的节点，它没有左孩子，所以属于前两种情况之一。 | — |
| 6 | 结果 | 仍然有序 | 按中序走一遍剩下的：30、40、65、70、80。仍然有序，所以它仍然是搜索树。；每种情况最多沿树往下走一条路径。 | ⚡ 代价：O(高度)，和搜索、插入一样。 |

<details><summary>伪代码（9 行）</summary>

```text
delete(node):
    if it has no children:
        unhook it
    else if it has one child:
        put that child in its place
    else:
        next ← the smallest node in its right subtree
        copy next's value into the node
        delete next              // which has at most one child
```

</details>

#### 38. 平衡树（Balanced Trees）`balanced-trees`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、How tall（facts-card）
- **可视化**：树的等轴测图：节点立在地面上，每个节点用一根树枝连到它的父节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 一棵歪斜的树 | 把 10、20、30 插入一棵搜索树，它就成了一条链。它已经高到不能再高了。；搜索树做的每件事都取决于它的高度，所以这正是要避免的形状。平衡树会在长大的过程中自己调整形状。 | — |
| 2 | 修复 | 旋转 | 修复方法是旋转。20 上移成为根，10 下来成为它的左孩子。；顺序没有被破坏：10 仍在 20 的左边，30 仍在它的右边。它还是同一棵搜索树，只是矮了一层。 | ⚡ 代价：一次旋转只改写几个指针。它是 O(1)，不管树有多大。 |
| 3 | 插入 | 插入，然后检查 | 继续：插入 40，然后 50。每个都照常放到右下方。；插入 50 之后，看看 30。它的右边有两层高，左边是空的：失去平衡了。 | — |
| 4 | 修复 | 在出问题的地方修复 | 在 30 处旋转，它是最低的失衡节点。40 上移到它的位置，30 和 50 分在两边。；只有树的那个角落变了。它上面的一切都和原来一样。 | — |
| 5 | 修复 | 一棵子树换边 | 插入 60，现在根本身歪了：左边一层，右边三层。在 20 处旋转。；40 成为根。它原本就有一个左孩子 30，而那个位置现在需要留给 20。所以 30 挪过去挂在 20 下面，那正是介于 20 和 40 之间的值该在的地方。 | — |
| 6 | 结果 | 不管来什么，都保持矮 | 六个值按已排好的顺序放进来，这对普通搜索树来说是最坏的情况，而结果却是六个节点的树所能达到的最矮形状。；把修复内置到插入和删除中，高度就保持在 log₂ n 附近。一百万个值：大约 20 层。 | 💡 在现实中：AVL 树和红黑树就是这样工作的。大多数有序映射和有序集合背后都是它们。 |

<details><summary>伪代码（11 行）</summary>

```text
insert(x):
    insert x as in any search tree
    on the way back up, at each node:
        if one side is two taller than the other:
            rotate the node towards the short side
 
rotate_left(node):
    child ← node.right
    node.right ← child.left      // the middle subtree changes sides
    child.left ← node
    return child                 // it takes the node's place
```

</details>

#### 39. 字典树（Tries）`tries`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、What is stored（facts-card）
- **可视化**：树的等轴测图：节点立在地面上，每个节点用一根树枝连到它的父节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 每个节点一个字母 | 字典树（trie）把单词沿着一棵树逐个字母拼写出来存储，每个节点一个字母。一个单词就是从根出发的一条路径。；这是 CAT。最后一个字母被标记了：这个标记的意思是“这里有一个单词结束”。 | 💡 想象一下：就像字典页眉一步步缩小范围：C，然后 CA，然后 CAT。 |
| 2 | 插入 | 共用的开头 | 添加 CAR。从根往下走：C 已经在了，A 也在。只有 R 是新的。；开头相同的单词共用最前面的节点。开头只存一次，不管有多少个单词用到它。 | — |
| 3 | 插入 | 单词里的单词 | 添加 DO 和 DOG。还没有以 D 开头的东西，所以从根长出一个新分支。；O 和 G 都被标记了。DO 在 O 处结束，尽管路径还在继续：让它成为单词的是标记，而不是分支的尽头。 | — |
| 4 | 搜索 | 查找一个单词 | DOG 在里面吗？从根开始沿着 D、O、G 走。路径存在，并且结束在一个被标记的节点上：在。；三个字母，三步。字典树里存了四个单词还是四百万个，都没有区别。 | ⚡ 代价：O(单词的长度)。存了多少个单词根本不影响。 |
| 5 | 搜索 | 路径不等于单词 | CA 在里面吗？C，然后 A：路径存在。但 A 没有被标记，所以没有单词在那里结束。；CA 不是这棵字典树里的单词。它是一个前缀：一些单词的开头。 | — |
| 6 | 结果 | 所有以……开头的 | 而这正是字典树最擅长的。走到一个前缀的末尾，所有以它开头的单词都在下面的子树里：CAT 和 CAR。；哈希表能告诉你 CAT 有没有存。但它不检查每个键，就没法告诉你有哪些以 CA 开头。 | 💡 在哪里会遇到：自动补全、拼写检查，还有把数据包送过互联网的路由表。 |

<details><summary>伪代码（13 行）</summary>

```text
insert(word):
    node ← root
    for each letter in word:
        if node has no child for it: add one
        node ← that child
    mark node as the end of a word
 
contains(word):
    node ← root
    for each letter in word:
        if node has no child for it: return no
        node ← that child
    return whether node is marked
```

</details>

#### 40. 线段树（Segment Trees）`segment-trees`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Work done（facts-card）
- **可视化**：树的等轴测图：节点立在地面上，每个节点用一根树枝连到它的父节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 不断变化的区间和 | 前缀和能立刻回答“格子 i 到 j 加起来是多少？”。但改一个值，它后面的每个累计和就都错了：一次更新要 O(n)。；数据一直在变的时候，就需要别的东西。先从数组本身开始：2、5、1、4。 | — |
| 2 | 构建 | 两两相加，再两两相加 | 在每对格子上方放上它们的和：7 和 5。再在它们上方放上它们的和：12。；每个节点都存着它下方那一段数组的总和。这就是线段树。 | — |
| 3 | 查询 | 查询使用整个节点 | 格子 0 到 2 加起来是多少？格子 0 和 1 正好被节点 7 覆盖，所以整个拿来。格子 2 是叶子 1。；7 + 1 = 8，用了两个节点而不是三个格子。在大数组上，一次查询每层最多只需要两个左右的节点。 | — |
| 4 | 更新 | 更新从一片叶子开始 | 把格子 1 从 5 改成 6。只有一片叶子存着这个值。 | — |
| 5 | 更新 | 然后修正它上方的路径 | 包含格子 1 的节点，就是往上到根的路上的那些：7 变成 8，12 变成 13。；树里没有别的节点覆盖这个格子，所以别的都不变。 | — |
| 6 | 结果 | 两种操作都快 | 查询和更新每层都只触及几个节点，而一共大约有 log n 层。；把 + 换成“较小的”或“较大的”，同一棵树就能回答区间最小值或区间最大值。 | ⚡ 代价：查询和更新都是 O(log n)。前缀和是 O(1) 和 O(n)。 |

<details><summary>伪代码（12 行）</summary>

```text
build(node, range):
    if range is one cell: node ← that value
    else: node ← build(left half) + build(right half)
 
query(node, range):
    if the node's range is inside range: return node
    if it is outside: return 0
    return query(left child) + query(right child)
 
update(cell, value):
    change that leaf
    recompute every node on the way up to the root
```

</details>


### C.7 堆（Heaps）

#### 41. 二叉堆（Binary Heaps）`binary-heaps`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The heap（facts-card）
- **可视化**：树的等轴测图：节点立在地面上，每个节点用一根树枝连到它的父节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 最小的在顶上 | 堆是带有一条规则的二叉树：每个节点都比它的孩子小。所以所有值中最小的，总在根上。；这是它唯一的承诺。9 在左边，8 在右边；堆不是有序的，也不是搜索树。它的顺序刚好够立刻找到最小值。 | 💡 两种：这是最小堆。把规则反过来，父节点比孩子大，就是最大堆。 |
| 2 | 存储 | 其实是数组 | 堆总是一层一层、从左到右地填满，不留空隙。按这个顺序给节点编号，树就能放进一个普通数组：完全不需要指针。；下标 i 处节点的孩子在 2i + 1 和 2i + 2，父节点在 (i − 1) ÷ 2，向下取整。下标 1 存着 5；它的孩子在 3 和 4：9 和 7。 | — |
| 3 | 插入 | 插在末尾 | 要添加 4，就把它放到下一个空位：数组的末尾，也就是最底一行的下一个空隙。；形状是对的，但规则被破坏了。4 比它的父节点 8 小。 | — |
| 4 | 插入 | 上浮 | 把 4 和它的父节点交换。然后在上一层再比较一次：4 比 3 大，所以停在那里。；新项只会沿着它自己通往根的路径往上爬。堆的其余部分从不被碰到。 | ⚡ 代价：每层最多交换一次：O(log n)。 |
| 5 | 删除 | 取出最小的 | 最小的就是根，所以取它很容易。但这会在顶上留下一个洞。；用最后一项 8 填上它。这样形状保持完整，但规则又被破坏了：8 比它的两个孩子都大。 | — |
| 6 | 删除 | 下沉 | 把 8 和它较小的孩子 4 交换，这样新的父节点比两个孩子都小。然后再看：8 比 12 小，所以停止。；下一个最小的值现在在顶上，随时可以取走。 | ⚡ 代价：插入或删除 O(log n)，查看最小值 O(1)。 |

<details><summary>伪代码（11 行）</summary>

```text
insert(x):
    put x in the next free place
    while x is smaller than its parent:
        swap them                // sift up
 
take_smallest():
    keep the root to hand back
    move the last item to the root
    while it is bigger than a child:
        swap it with its smaller child   // sift down
    return what was kept
```

</details>

#### 42. 建堆（Building a Heap）`building-a-heap`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The array（facts-card）
- **可视化**：树的等轴测图：节点立在地面上，每个节点用一根树枝连到它的父节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 任何数组都是一棵树 | 一层一层地读，任何数组都是一棵完全二叉树。这个数组 9 7 8 3 5 4 只是还不是堆：到处都是父节点比孩子大。；可以一次插入一项来修好它，代价是 O(n log n)。还有更快的方法。 | — |
| 2 | 步骤 | 从最后一个父节点开始 | 叶子不需要处理：没有孩子的节点不可能破坏规则。所以从最后一个有孩子的节点 8 开始，让它下沉。；8 比它的孩子 4 大。交换它们。 | — |
| 3 | 步骤 | 倒着往前做 | 再往前的父节点是 7。它的孩子是 3 和 5；和较小的 3 交换。；每棵小子树都先变成堆，然后才去看它上面的节点。 | — |
| 4 | 步骤 | 根往下沉 | 最后是根。9 比它的两个孩子 3 和 4 都大。它和较小的 3 交换。；两棵子树都已经是堆了，所以这只是普通的下沉。 | — |
| 5 | 步骤 | 需要多远就走多远 | 9 还是比它的新孩子 7 和 5 大。和 5 交换，它就到了底部。；现在每个父节点都比它的孩子小。这是一个堆了。 | — |
| 6 | 结果 | 比看起来便宜 | 六个项交换了四次。它快的原因是：一半的节点是叶子，什么都不用做；四分之一最多下沉一层，八分之一最多两层。；只有根可能走完整个高度。加起来，工作量与 n 成正比，而不是 n log n。 | ⚡ 代价：从数组建堆是 O(n)。堆排序就是从这一步开始的。 |

<details><summary>伪代码（7 行）</summary>

```text
build_heap(a):
    for i from the last parent back to the root:
        sift a[i] down
 
sift_down(i):
    while a[i] is bigger than a child:
        swap it with its smaller child
```

</details>

#### 43. 优先队列（Priority Queues）`priority-queues`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Who goes next（facts-card）
- **可视化**：树的等轴测图：节点立在地面上，每个节点用一根树枝连到它的父节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 最紧急的优先 | 普通队列服务的是等得最久的人。医院不是这样运作的：最紧急的病人先看，不管他什么时候来的。；优先队列也是这样。每个项都有一个优先级，出来的总是最紧急的那个：这里是数字最小的。 | 💡 它是怎么实现的：优先队列说的是它做什么。堆是实现它的常用方法。 |
| 2 | 入栈 | push：一个普通病例 | 一个优先级为 6 的病人到了。比所有在等的人都不紧急，所以和父节点比较一次后，它留在底部。；其他什么都没动。 | — |
| 3 | 入栈 | push：一个急诊 | 现在一个优先级为 1 的病人最后到达。它像其他人一样从底部开始，但它比父节点 5 更紧急，所以两者交换。 | — |
| 4 | 入栈 | 直接到最前面 | 它也比 3 更紧急，所以也交换。两次交换，最后到达的成了下一个被服务的。；它并没有挤过所有人。它只和自己通往根的路径上的两个节点比较过。 | ⚡ 代价：O(log n)：每层一次比较，不管有多少人在等。 |
| 5 | 出栈 | 出栈 | pop() 取走根：优先级 1 被服务。最后一项 5 填上空位，下沉越过 3。；堆自己把下一个最紧急的病例放到了顶上。那是 3，它几乎比所有人来得都早。 | — |
| 6 | 取舍 | 为什么用堆 | 你可以让等待列表保持无序：添加是即时的，但找最紧急的要检查每个人。或者让它保持有序：最紧急的在最前面，但每次有人到达都得插到正确的位置。；堆两样都快，因为它只保持这项工作所需的那么多顺序。 | 💡 在哪里会遇到：操作系统调度器、事件模拟，以及本课程后面的最短路径搜索。 |

<details><summary>伪代码（9 行）</summary>

```text
push(item, priority):
    insert it into the heap
 
pop():
    take the smallest from the heap
    return it
 
peek():
    return the root, leaving it there
```

</details>

#### 44. Top-K 问题（Top-K Problems）`top-k`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、So far（facts-card）
- **可视化**：树的等轴测图：节点立在地面上，每个节点用一根树枝连到它的父节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 最大的三个 | 数字一个一个地到来：5、9、2、7、1、8……记住目前见过的最大的三个。；全部排序也行，但做得太多了，而且一个流可能永远不会结束。诀窍是只记住三个数，放在一个堆里。 | — |
| 2 | 准备 | 填满堆 | 前三个直接放进去。这是一个最小堆，所以三个中最小的 2 在顶上。；要找最大的，这看起来是反的。但顶上的那个正是最危险的：当前前三名里最弱的。 | 💡 思路：新来的只要胜过最弱的成员，就能留在前三名里。 |
| 3 | 比较 | 新来的 | 7 来了。把它和根比较，只和根比较：7 比 2 大。；所以 7 属于前三名，而 2 不再属于。 | — |
| 4 | 替换 | 换进来 | 取出 2，插入 7。堆自己整理好，新的最弱成员 5 升到顶上。；不管流有多长，堆都不会超过三个项。 | — |
| 5 | 比较 | 不够好 | 1 来了。它比根 5 小，所以比三个都小。；一次比较，它就被淘汰了。流中的大部分数都是这样便宜地被打发掉的。 | — |
| 6 | 结果 | 目前的答案 | 8 胜过 5，所以 5 出去，8 进来。现在堆中是 9、8 和 7：目前见过的所有数中最大的三个。；随时停下这个流，答案都是现成的。 | ⚡ 代价：O(n log k) 时间，只要 O(k) 内存，而排序需要 O(n log n) 并且要存下全部 n 个项。 |

<details><summary>伪代码（8 行）</summary>

```text
top_k(stream, k):
    heap ← an empty min-heap
    for each x in the stream:
        if the heap holds fewer than k: insert x
        else if x > the heap's smallest:
            take the smallest out, insert x
        // otherwise x is not in the top k: drop it
    return what the heap holds
```

</details>

#### 45. 数据流的中位数（Median of a Stream）`median-of-a-stream`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The two halves（facts-card）
- **可视化**：树的等轴测图：节点立在地面上，每个节点用一根树枝连到它的父节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 一个不断变化的列表的中间 | 数字一个一个地到来，每来一个，你都可能被问到中位数：中间的值。每来一个就排一次序太慢了。；诀窍在于中位数只取决于中间两侧的数。所以把数分成两半存放，看它们在哪里相接。 | — |
| 2 | 准备 | 每边一个堆 | 5 和 2 之后：小的放左边，大的放右边。左边是最大堆，所以它最大的在顶上。右边是最小堆，最小的在顶上。；这两个顶部就是最接近中间的数。每边一个时，中位数在它们正中间：3.5。 | — |
| 3 | 添加 | 它属于哪一边？ | 8 来了。它比下半部分的顶部大，所以放到右边，沉到 5 下面。；右边现在多一个。中位数就是较大那一边的顶部：5。 | — |
| 4 | 添加 | 又一样多了 | 1 来了，属于左边，在 2 下面。每边两个：中位数又是两个顶部的平均值，3.5。 | — |
| 5 | 添加 | 一边倒 | 9 和 7 都属于右边。那样右边就有四个，左边只有两个：两半不再是两半了。 | — |
| 6 | 再平衡 | 移一个过去 | 所以当 7 放进右边时，右边的顶部 5 移到左边。它是上半部分中最小的，所以它就成了下半部分中最大的。；每边三个。顶部是 5 和 7，中位数是 6。 | ⚡ 代价：添加一个数 O(log n)，读取中位数 O(1)。 |

<details><summary>伪代码（10 行）</summary>

```text
add(x):
    if x is no bigger than the top of low: push it on low
    else: push it on high
    if one heap has two more than the other:
        move its top across
 
median():
    if the heaps are the same size:
        return the average of their two tops
    return the top of the bigger heap
```

</details>

#### 46. 堆排序（Heap Sort）`heap-sort`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、In the array（facts-card）
- **可视化**：树的等轴测图：节点立在地面上，每个节点用一根树枝连到它的父节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 思路 | 堆知道它最大的是谁 | 这是一个最大堆：每个父节点都比它的孩子大，所以最大的值在根上。；用它排序，说起来很简单。取出最大的，再取出剩下的里面最大的，依此类推。巧妙之处在于取出的值存放在哪里。 | — |
| 2 | 步骤 | 把它换到末尾 | 把根和堆的最后一项交换。9 现在在数组的最后一个格子里，正是最大的值该在的地方。；把那个格子隔开。堆少了一个，而它的根不对了。 | — |
| 3 | 步骤 | 修复堆 | 让新的根下沉，和从任何堆中取值时一样：4 和它较大的孩子 8 交换。隔开的格子不看。；剩下的里面最大的又在顶上了。 | — |
| 4 | 步骤 | 再来 | 把 8 换到堆的末尾，在 9 旁边，把它隔开。让 5 下沉越过 7。；随着堆从前面缩小，已排序的部分从数组后面增长。 | — |
| 5 | 步骤 | 再来一次 | 7 去到堆的末尾并被隔开。现在在顶上的 3 下沉越过 5。；数组排好了一半，堆只剩三个。 | — |
| 6 | 结果 | 直到堆没了 | 再来两轮，堆里就什么都不剩了。一层一层地读这棵树，也就是数组的顺序：3、4、5、7、8、9。；不需要第二个数组。堆和已排序的部分始终共用同一个数组。 | ⚡ 代价：总是 O(n log n)，额外内存 O(1)。它不会让相等的项保持原来的顺序。 |

<details><summary>伪代码（5 行）</summary>

```text
heap_sort(a):
    arrange a as a max-heap
    for end from the last cell down to the second:
        swap a[0] with a[end]      // the biggest goes to the end
        sift a[0] down, ignoring cells from end onwards
```

</details>


### C.8 图（Graphs）

#### 47. 图的表示（Graph Representation）`graph-representation`

- **步数**：6　**右栏卡片**：step-card、How it is stored（facts-card）
- **可视化**：Isometric diagram of a graph: 6 nodes standing on the floor, joined by lines

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 一些东西…… | 列表把东西排成一行。树把它们排成层级。世界上大多数东西两者都不是：用道路相连的城镇、互相认识的人、互相链接的网页。；图就是用来存放这些的。它从一组东西开始，这些东西叫节点（或顶点）。 | — |
| 2 | 概念 | ……以及它们之间的连接 | 然后是边：每条边连接两个节点。图就是这么简单。没有第一个节点，没有根，也没有顺序。；链表是每个节点只有一条出路的图。树是没有环的图。图是一般情况。 | — |
| 3 | 概念 | 邻居 | 由一条边相连的两个节点互为邻居。B 有三个：A、D 和 E。；几乎每个图算法都归结为一个反复进行的动作：“对这个节点的每个邻居……”。所以图的存储方式必须让这个动作很快。 | — |
| 4 | 存储 | 邻接表 | 常用的方法：为每个节点保存一个邻居列表。要访问 E 的邻居，就去 E 的列表读：B、F。；它只为每个节点和每条边占用空间，别无其他。对于大多数节点对没有相连的图，也就是几乎所有真实的图，这正是你想要的。 | ⚡ 代价：空间 O(V + E)。列出一个节点的邻居，所需时间和它的邻居数一样多。 |
| 5 | 存储 | 邻接矩阵 | 另一种方法：一个网格，每个节点占一行一列，两个节点相连的地方写 1。“C 和 F 相连吗？”看一眼就知道：C 行，F 列。；这个答案是即时的。但网格为每一对可能的节点都留了一个格子，不管用没用到，而且找一个节点的邻居要读完它整行。 | ⚡ 代价：空间 O(V²)。适合小的或稠密的图；对大的稀疏图很浪费。 |
| 6 | 变体 | 方向与权重 | 一条边可以多加两样东西。权重：表示使用它的代价的数字，比如距离或时间。还有方向：一条单行道，或者社交网络上的“关注”。；两种存储方式都很容易扩展。邻接表在每个邻居旁边存上权重；邻接矩阵把权重写在原来写 1 的地方。 | — |

#### 48. 广度优先搜索（Breadth-First Search）`breadth-first-search`

- **步数**：5　**右栏卡片**：step-card、Pseudocode（code-panel）、Waiting their turn（facts-card）
- **可视化**：Isometric diagram of a graph: 6 nodes standing on the floor, joined by lines

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 最近的优先 | 从 A 出发，访问所有能到达的节点。图本身没有顺序，所以搜索必须自己选一个。；广度优先搜索一圈一圈地向外扩展：先是一条边之外的一切，然后是两条边之外的一切，依此类推。就像涟漪扩散那样。 | — |
| 2 | 步骤 | 第一圈 | A 的距离是 0。看它的每个邻居：B 和 C 还没见过，所以标记它们，并放进一个队列。；节点上的数字是它离 A 有几条边。 | — |
| 3 | 步骤 | 队列保持顺序 | B 在队首，所以下一个是 B。它没见过的邻居 D 和 E，离 A 有两条边。它们排到队列的末尾，在 C 后面。；因为这是队列，所有距离为 1 的都会在距离为 2 的之前处理完。 | — |
| 4 | 步骤 | 见过就跳过 | 轮到 C。一个邻居 A 已经见过，所以跳过。另一个 F 是新的。；把节点标记为已见，才让搜索不会绕圈子，并且保证每个节点只处理一次。 | — |
| 5 | 结果 | 边数最少 | D、E 和 F 都没有没见过的邻居，所以队列清空，搜索结束。E 和 F 之间的边根本没用上。；现在每个节点都带着它离 A 的距离，着色的边就是最短的路线。在没有权重的图里，广度优先搜索就是最短路径算法。 | ⚡ 代价：O(V + E)：每个节点进队列一次，每条边看两次。 |

<details><summary>伪代码（8 行）</summary>

```text
bfs(start):
    mark start as seen, put it in a queue
    while the queue is not empty:
        node ← take the front of the queue
        for each neighbour of node:
            if it has not been seen:
                mark it as seen
                put it at the back of the queue
```

</details>

#### 49. 深度优先搜索（Depth-First Search）`depth-first-search`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Where it has been（facts-card）
- **可视化**：Isometric diagram of a graph: 6 nodes standing on the floor, joined by lines

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 能走多远走多远 | 广度优先搜索均匀地铺开。深度优先搜索正好相反：选一条路一直走到底，只有在没有新地方可去时才回来。；就像你拿着一团线去探索迷宫。 | — |
| 2 | 步骤 | 往深处走 | 从 A 走向第一个没见过的邻居 B。先不看 A 的另一个邻居。从 B 走向它第一个没见过的邻居 D。；数字是各节点第一次被到达的顺序。 | — |
| 3 | 步骤 | 死路：退回 | D 没有没见过的邻居，所以它完成了。沿着来路退回 B，试试 B 的下一个邻居：E。；往回走就是收线。在代码里，就是函数返回，或者栈弹出。 | — |
| 4 | 步骤 | 再往深处走 | 从 E 到 F，再从 F 到 C。每次搜索都只是走它能走的下一步。；注意 C：它就在 A 旁边，却是最后到达的节点。 | — |
| 5 | 步骤 | 回退 | C 唯一的另一个邻居是 A，已经见过了。所以退回 F、E、B、A，每一个都没有新东西了。；回到起点，什么都不剩：每个节点都被访问了一次。 | ⚡ 代价：O(V + E)，和广度优先一样。只是顺序不同。 |
| 6 | 比较 | 一条路，而不是最好的路 | 深度优先搜索经过 B、E 和 F 才到达 C：四条边，而 C 离 A 只有一条边。它找到的是一条路线，而不是最短的那条。；它擅长的是关于结构的问题：有没有路能通过、有没有环、什么必须在什么之前。而且它只需要一个栈，递归免费就提供了。 | 💡 经验法则：最近的或步数最少：广度优先。全部访问一遍，或者任何关于环的问题：深度优先。 |

<details><summary>伪代码（6 行）</summary>

```text
dfs(node):
    mark node as seen
    for each neighbour of node:
        if it has not been seen:
            dfs(neighbour)        // go deeper
    // nothing left here: go back
```

</details>

#### 50. 连通分量（Connected Components）`connected-components`

- **步数**：5　**右栏卡片**：step-card、Pseudocode（code-panel）、The pieces（facts-card）
- **可视化**：Isometric diagram of a graph: 6 nodes standing on the floor, joined by lines

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 有几个部分？ | 图不一定是连成一整块的。这个图显然不是，但程序没法一眼看出来：它只有一张边的列表。；每个部分中，每个节点都能到达其他所有节点，这样的部分叫作连通分量。 | — |
| 2 | 步骤 | 从任意节点扩展 | 选一个没有标签的节点 A，从它向外搜索：广度优先或深度优先都行。到达的一切都得到标签 1。；这个部分走完时，搜索会自己停下。 | — |
| 3 | 步骤 | 找下一个没有标签的 | 沿着节点列表继续往下。B 和 C 已经有标签了，跳过。D 没有：它开始第 2 部分，从它出发的搜索找到了 E。 | — |
| 4 | 步骤 | 只有一个的部分 | F 没有标签，也没有边。它自己就是一个连通分量：第 3 部分。 | — |
| 5 | 结果 | 油漆桶 | 三个部分。每个节点被标记一次，每条边被看两次。；在网格上，一个格子的邻居就是它旁边的格子，这就是泛洪填充：油漆桶工具、数地图上的岛屿、找出平面图里的房间。 | ⚡ 代价：O(V + E)。当边一条一条地到来时，并查集回答的是同一个问题。 |

<details><summary>伪代码（8 行）</summary>

```text
components(graph):
    count ← 0
    for each node:
        if it has no label yet:
            count ← count + 1
            spread out from it, labelling
                everything reached with count
    return count
```

</details>

#### 51. 环检测（Cycle Detection）`cycle-detection`

- **步数**：5　**右栏卡片**：step-card、Pseudocode（code-panel）、The search（facts-card）
- **可视化**：Isometric diagram of a graph: 5 nodes standing on the floor, joined by arrows

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 绕圈子 | 如果任务 B 等 D，D 等 C，而 C 又等 B，它们谁都永远开始不了。这样的循环叫作环。；构建系统必须拒绝它，电子表格必须报告循环引用，拓扑排序也没有答案。所以：这个图里有环吗？ | — |
| 2 | 步骤 | 记住你来的路 | 从 A 开始深度优先搜索，并记下路径：起点和你现在所站位置之间的节点。；A，然后 B，然后 C。三个都在路径上。 | — |
| 3 | 步骤 | 死路没关系 | 从 C 试试 E。它没有出去的箭头，所以在它后面再也找不到什么了。把它标记为已完成，退回 C。；E 从路径上拿下。一个已完成的节点永远不可能是经过你当前位置的环的一部分。 | — |
| 4 | 找到了 | 一个指回路径上的箭头 | C 的另一个箭头指向 D，而 D 的箭头指向 B。但 B 在路径上：它是通向这里的节点之一。；所以从 B 有路到 D，现在又有一个从 D 指回 B 的箭头。这就是一个环：B、C、D，再绕回来。 | — |
| 5 | 结果 | 只看“访问过”还不够 | 这条规则需要三种节点：新的、在路径上的、已完成的。再次遇到已完成的节点是无害的：两条路通向同一个地方，就像菱形那样。；如果没有箭头，只有普通的边，就更简单了：除了你刚刚来的那个节点，遇到任何访问过的节点都意味着有环。 | ⚡ 代价：O(V + E)：一次深度优先搜索。 |

<details><summary>伪代码（7 行）</summary>

```text
has_cycle(node):
    put node on the path
    for each arrow node → next:
        if next is on the path: return yes
        if next is new and has_cycle(next): return yes
    take node off the path, mark it finished
    return no
```

</details>

#### 52. 拓扑排序（Topological Sort）`topological-sort`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The order（facts-card）
- **可视化**：Isometric diagram of a graph: 6 nodes standing on the floor, joined by arrows

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 什么必须先做 | 六项任务，有些依赖于别的：从 A 指向 C 的箭头表示 A 必须完成后 C 才能开始。有先修要求的课程、构建中的步骤、穿衣服。；拓扑顺序是一种排列任务的方式，让每个箭头都指向前方。没有任务会排在它所依赖的东西之前。 | — |
| 2 | 准备 | 数一数每个在等什么 | 对每项任务，数出指向它的箭头：它还在等几件事。；A 和 B 什么都不等。它们马上就可以做。 | — |
| 3 | 步骤 | 做一个准备好的 | 做 A。A 指向的一切现在都少等一件事：C 从 2 降到 1。；C 还在等 B，所以它还没准备好。 | — |
| 4 | 步骤 | 完成一项会释放别的 | 做 B。它的箭头指向 C 和 D，两个都降到了零。；又有两项任务刚刚准备好。没有搜索任何东西：是完成 B 让它们显现出来的。 | — |
| 5 | 步骤 | 继续 | 做 C，它释放了 E。做 D，F 还剩一件事要等。做 E，F 就自由了。；每当有不止一项任务准备好时，哪个先做都行。有效的顺序通常不止一种。 | — |
| 6 | 结果 | 每个箭头都指向前方 | F 最后。顺序是 A、B、C、D、E、F，每个依赖关系都被遵守了。；如果还剩下任务，却没有一个准备好，它们就是在互相绕圈等待：一个环，不存在任何顺序。所以这也是检测依赖环的方法。 | ⚡ 代价：O(V + E)：每项任务取出一次，每个箭头扣减一次。 |

<details><summary>伪代码（9 行）</summary>

```text
topological_order(graph):
    count the arrows coming in to each node
    ready ← every node with none
    while ready is not empty:
        take a node from ready, add it to the order
        for each node it points at:
            one fewer arrow comes in to that node
            if none are left: add it to ready
    if any node was never taken: there is a loop
```

</details>

#### 53. 强连通分量（Strongly Connected Components）`strongly-connected-components`

- **步数**：7　**右栏卡片**：step-card、Pseudocode（code-panel）、The search（facts-card）
- **可视化**：Isometric diagram of a graph: 6 nodes standing on the floor, joined by arrows

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 能去，但回不来 | 有了箭头，到达某处和回来就是不同的问题了。从 A 你能到达 F。从 F 你哪里都到不了。；当两个节点能互相到达时，它们就是强连通的。问题是图如何分裂成这样的组。 | — |
| 2 | 概念 | 环把一组连在一起 | A 指向 B，B 指向 C，C 又指回 A。从三个中的任何一个出发，你都能到达另外两个，再回家。；这三个构成一个强连通分量。 | — |
| 3 | 概念 | 一条单行道把它们分开 | C 有一条路通向 D，但从 D 那边没有路回来。所以 D 不在第一组里。；D 和 E 互相指向：一个两个节点的组。F 能被到达，但哪里都去不了：一个只有一个节点的组。三个分量，由单行道连接。 | — |
| 4 | 步骤 | 第一遍：尽可能往深处走 | 刚才是用眼睛看的。程序用两次深度优先搜索来做。第一次是普通的：从 A 出发，沿着箭头能走多远走多远。；A、B、C、D、E、F。到了 F 就无处可去了。 | — |
| 5 | 步骤 | 在出来的路上编号 | 搜索沿着来路退出。在每个节点完成时给它编号：F 最先，然后是 E、D、C、B，A 最后。；最后完成的节点，总是在一个没有其他组通向它的组里。第二遍依靠的就是这个事实。 | — |
| 6 | 步骤 | 第二遍：逆着箭头走 | 取编号最大的 A，逆着箭头走。这会到达 C，然后是 B。外面没有东西通向这个组，所以这次行走不会漏出去：第 1 组。；剩下编号最大的是 D。从 D 逆着走到达 E，而 C 已经被占了：第 2 组。然后 F 自己：第 3 组。 | — |
| 7 | 结果 | 组的地图 | 把每个组缩成一个点，剩下的部分完全没有环：第 1 组通向第 2 组，第 2 组通向第 3 组。这可以排成拓扑顺序。；构建工具就是这样找出互相循环依赖的模块的，编译器也是这样找出互相调用的函数的。 | ⚡ 代价：O(V + E)：两次深度优先搜索。这种两遍的方法叫 Kosaraju 算法。 |

<details><summary>伪代码（9 行）</summary>

```text
strong_groups(graph):
    order ← the nodes, as a depth-first search
        finishes with them
    group ← 0
    for each node, last finished first:
        if it has no group yet:
            group ← group + 1
            walk the arrows backwards from it,
                labelling every unlabelled node reached
```

</details>

#### 54. 最短路径（Shortest Paths）`shortest-paths`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Best known distance from A（facts-card）
- **可视化**：Isometric diagram of a graph: 5 nodes standing on the floor, joined by lines

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 不是所有边都一样 | 边有权重时，边数最少就不再是最短的路了。从 A 直达 B 花费 4。A 经 C 到 B 是两条边，花费 3。；Dijkstra 算法找出从一个节点到其他每个节点的最便宜路线。它就是关注代价的广度优先搜索。 | — |
| 2 | 准备 | 最佳估计 | 给每个节点一个已知离 A 最近的距离。A 自己是 0。其他还没到达过，所以其余的一开始都是无穷大。；这些估计只会越来越好。工作就是改进它们，直到它们正确为止。 | — |
| 3 | 步骤 | 确定最近的 | 距离最小的未确定节点是 A，为 0。不可能有更近的了，所以 0 是最终结果：A 确定了。；现在试试 A 出去的每条边。B 花 4 就能到达，C 花 1，都比无穷大好。 | — |
| 4 | 步骤 | 绕一下更好 | 现在最近的未确定节点是 C，为 1，所以确定它。从 C 出发，B 的花费是 1 + 2 = 3。这比原来的 4 好，所以 B 的估计改进了，它的路线也变了。；E 第一次被到达：1 + 7 = 8。 | 💡 为什么确定最近的：通往它的其他任何路线都要先经过更远的地方，所以没有一条能更短。 |
| 5 | 步骤 | 按代价向外扩展 | 下一个是 B，为 3。经过 B，D 花 3 + 3 = 6 就能到达。；已确定的节点按距离顺序从 A 向外扩展：0、1、3。下一个会是 D 和 E 中更近的那个。 | — |
| 6 | 结果 | 每个距离都是最终的 | D 在 6 确定，经过它，E 又改进了一次：6 + 1 = 7，胜过了从 C 直达的路。E 最后确定。；着色的边是通往每个城镇最便宜的路线。去 E 的最好路线用了四条路，而六条路中有两条根本没用上。 | ⚡ 代价：用优先队列找最近的节点，是 O((V + E) log V)。权重不能是负数。 |

<details><summary>伪代码（8 行）</summary>

```text
shortest_paths(start):
    best[start] ← 0, all the others ← ∞
    while some node is not settled:
        node ← the nearest unsettled node
        settle it
        for each neighbour, by an edge w:
            if best[node] + w < best[neighbour]:
                best[neighbour] ← best[node] + w
```

</details>

#### 55. Bellman–Ford 算法（Bellman–Ford）`bellman-ford`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Best known distance from A（facts-card）
- **可视化**：Isometric diagram of a graph: 4 nodes standing on the floor, joined by arrows

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 一条倒贴钱的路 | Dijkstra 算法确定了最近的节点，就再也不看它了。在这里，它会通过直达的路把 B 确定为 4。；但 C 到 B 的花费是 −3。绕道 C 的花费是 5 − 3 = 2。有了负权边，绕远的路可能反而更便宜，过早确定就错了。 | — |
| 2 | 准备 | 什么都不确定 | Bellman–Ford 不做任何过早的决定。开始的方式一样：A 是 0，其他都是无穷大。；然后过一遍每一条边，每次只问一个问题：这条边能让它的另一端得到更好的距离吗？然后把这一整轮一遍又一遍地重复。 | — |
| 3 | 轮 | 第一轮 | B 到 D 和 C 到 B 还什么都做不了：B 和 C 还是无穷大。A 到 B 给了 B 距离 4。A 到 C 给了 C 距离 5。；一轮下来，离 A 一条边的一切都知道了。 | — |
| 4 | 轮 | 第二轮 | B 到 D：4 + 2 给了 D 距离 6。然后 C 到 B：5 − 3 = 2，胜过了 4。B 改进了。；D 的 6 是根据 B 的旧距离算出来的，所以现在过时了。没有人回去修正它。下一轮会修正。 | — |
| 5 | 轮 | 第三轮 | 再次 B 到 D：2 + 2 = 4，比 6 好。其他都没变。；每一轮都把正确的距离再往外推一条边。去 D 最便宜的路有三条边长，所以要三轮。 | — |
| 6 | 结果 | 慢，但从不上当 | 最便宜的路线永远不需要超过 (节点数 − 1) 条边，所以这么多轮总是够的。；再多跑一轮。如果仍然有东西改进，就存在一个总和为负的环：永远绕着它走，代价就会一直下降。Bellman–Ford 就是用来发现这一点的。 | ⚡ 代价：O(V × E)。Dijkstra 快得多，所以只在边可能为负时才用这个。 |

<details><summary>伪代码（8 行）</summary>

```text
bellman_ford(start):
    best[start] ← 0, all the others ← ∞
    repeat (number of nodes − 1) times:
        for each edge u → v, of weight w:
            if best[u] + w < best[v]:
                best[v] ← best[u] + w
    if any edge could still improve something:
        there is a negative cycle
```

</details>

#### 56. Floyd–Warshall 算法（Floyd–Warshall）`floyd-warshall`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The search（facts-card）
- **可视化**：Isometric diagram of a table with 4 rows and 4 columns, being filled in cell by cell

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 一次求出每一对 | Dijkstra 和 Bellman–Ford 给出的是从一个起点出发的距离。路线规划器想要整张表：从每个城镇到其他每个城镇。；先从确定的东西开始：直达的路。每一行是旅程的起点，每一列是终点。没有路就是无穷大。 | — |
| 2 | 步骤 | 允许一个中转站 | 现在让旅程可以经过 A。对每一对，比较表里的值和先到 A 再从那里出发的路线。；只有 D 有路通向 A。D 到 A 是 2，A 到 B 是 3，所以 D 到 B 是 5。同样地，D 到 C 是 2 + 7 = 9。 | — |
| 3 | 步骤 | 然后是第二个 | 再允许 B。A 到 C 走直达的路是 7。经过 B 是 3 + 1 = 4，所以 7 被替换了。；D 到 C 也改进了，从 9 变成 6。这条路线是 D、A、B、C：它用到了刚才找到的经 A 中转。 | — |
| 4 | 步骤 | 再来第三个 | 允许 C。A 到 C 是 4，C 到 D 是 2，所以 A 终于能到达 D 了，花费 6。B 到 D 花费 1 + 2 = 3。；每一轮对每一对只问一个问题：经过新的城镇会更好吗？ | — |
| 5 | 步骤 | 最后一个城镇填满了表 | 允许 D，也就是有路回到 A 的那个城镇。B 到 D 是 3，D 到 A 是 2：B 到 A 是 5。C 到 A 花 4，到 B 花 7。；现在每个城镇都可以作为中转站，所以每一项都是真正的最短距离。 | — |
| 6 | 结果 | 三重循环 | 这就是整个算法：对每个中转站、每个起点、每个终点，比较一次。这是动态规划，第 k 轮之后，表里存的是中间只经过前 k 个城镇的最佳路线。；负权的路也没问题，只要没有总和为负的环。 | ⚡ 代价：O(V³) 时间，O(V²) 内存。几百个节点以内很好用；超过的话，就从每个节点各跑一次 Dijkstra。 |

<details><summary>伪代码（8 行）</summary>

```text
all_pairs(graph):
    dist[i][j] ← the road from i to j, or ∞
    dist[i][i] ← 0
    for each node k:              // one more stopover allowed
        for each node i:
            for each node j:
                if dist[i][k] + dist[k][j] < dist[i][j]:
                    dist[i][j] ← dist[i][k] + dist[k][j]
```

</details>

#### 57. 并查集（Union-Find）`union-find`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Who is with whom（facts-card）
- **可视化**：Isometric diagram of a graph: 6 nodes standing on the floor, joined by arrows

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 这两个连通吗？ | 连接一个一个地到来：A 和 B，C 和 D……任何时候你都可能被问到两个项是否连通，不管是直接的还是通过别的项。；每个问题都去搜索一遍图太慢了。并查集直接记录这些组本身。一开始，每个项都是只有自己的一组。 | — |
| 2 | 合并 | 合并 | 要合并两个组，就让一个项指向另一个。现在 B 指向 A；D 指向 C；F 指向 E。；不指向任何东西的项是根，根就是它所在组的名字。三个根，所以有三个组。 | — |
| 3 | 查找 | 查找 | D 在哪个组？沿着它的箭头走，直到没有箭头为止：D 通向 C，而 C 是根。D 的组是 C。；B 的箭头通向 A。根不同，所以 B 和 D 不连通。整个检查就是这样。 | — |
| 4 | 合并 | 合并两个组 | 现在连接 B 和 D。找到两者的根 A 和 C，让一个指向另一个。；移动一个箭头，就把四个项放进了同一个组。没有谁被重新标记：B 和 D 从没互相指向过，但它们照样连通了。 | — |
| 5 | 查找 | 链在变长 | 再问一次 D。它到根的路径现在有两个箭头长：D、C、A。；每次合并都可能让某些路径变长。放任不管的话，一个组可能变成一条长链，查找就慢得像在步行。 | — |
| 6 | 提速 | 路径压缩 | 修复几乎不花什么代价。从 D 走到根之后，让 D 直接指向它。下次 D 离答案只有一步。；每次查找都会把它走过的路径压平，所以树会自己保持很浅。 | ⚡ 代价：有了这个再加一个小技巧，查找和合并每次都几乎等于 O(1)。 |

<details><summary>伪代码（14 行）</summary>

```text
find(x):
    while x has a parent:
        x ← its parent
    return x                 // the root names the group
 
union(x, y):
    a ← find(x)
    b ← find(y)
    if a ≠ b: make a the parent of b
 
find, with path compression(x):
    root ← find(x)
    point everything on the way straight at root
    return root
```

</details>

#### 58. 最小生成树（Minimum Spanning Trees）`minimum-spanning-trees`

- **步数**：5　**右栏卡片**：step-card、Pseudocode（code-panel）、Kruskal’s algorithm（facts-card）
- **可视化**：Isometric diagram of a graph: 5 nodes standing on the floor, joined by lines

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 便宜地连起一切 | 五个城镇需要连成一个网络。电缆可以沿任何一条路铺设，代价如图所示。应该用哪些路，才能让每个城镇都连通，并且总代价尽可能小？；答案里永远不会有环，因为环总是多了一根电缆。所以它是一棵到达每个节点的树：最小生成树。 | — |
| 2 | 步骤 | 最便宜的边优先 | 把路按代价排序，按顺序取。最便宜的两条各花 1：A 到 C，D 到 E。两条都不形成环，所以都保留。；现在有两个分开的组，B 单独一个。 | — |
| 3 | 步骤 | 继续取最便宜的 | 下一条是 C 到 B，花 2。B 还没和任何东西连通，所以保留这条边。然后是 B 到 D，花 3：它的两端在不同的组里，所以它把两组连了起来。；现在每个城镇都能到达其他每个城镇了。 | — |
| 4 | 步骤 | 跳过任何会形成环的边 | A 到 B 花 4，但 A 和 B 已经通过 C 连通了。加上它只会形成一个环。跳过。C 到 E 也一样。；“这两个已经连通了吗？”正是并查集回答的问题，所以两者总是一起用。 | — |
| 5 | 结果 | 最便宜的网络 | 四条边连起了五个城镇，总计 7。没有其他选路的方法能以更低的代价连起一切。；总是取最便宜的安全边，这是一种贪心方法，而在这里，贪心被证明是对的。 | ⚡ 代价：O(E log E)，几乎全花在排序上。 |

<details><summary>伪代码（7 行）</summary>

```text
spanning_tree(graph):
    sort the edges, cheapest first
    for each edge, in that order:
        if its two ends are not yet connected:
            keep the edge          // union
        // otherwise it would close a loop: skip it
    stop when every node is connected
```

</details>

#### 59. Prim 算法（Prim’s Algorithm）`prims-algorithm`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The tree（facts-card）
- **可视化**：Isometric diagram of a graph: 5 nodes standing on the floor, joined by lines

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 长一棵树 | Kruskal 用最便宜的边构建生成树，不管它们在哪里，再让各部分连起来。Prim 算法用另一种方法得到同样的树：从一个节点开始，向外生长。；每一步树都是一个连通的整体。唯一的问题是接下来沿着哪条边生长。 | — |
| 2 | 步骤 | 离开树的最便宜的边 | 从 A 出去有两条路：到 B 花 4，到 C 花 1。取更便宜的，C 加入树。；每个树外节点上方的数字，是目前把它连到树上的最便宜的路。B 刚刚改进了：经 C 的 2 胜过从 A 出发的 4。D 还到不了。 | — |
| 3 | 步骤 | 再来，从整棵树出发 | 现在离开树最便宜的路是到 B 的 2。取它。；A–B 的两端都在树里了，所以它永远用不上：它只会形成环。经过 B，D 可以用 3 到达了。 | — |
| 4 | 步骤 | 出现了更好的报价 | D 比 E 近：3 对 7。D 加入。；而且 D 有一条到 E 的路只花 1。E 的数字从 7 降到 1。 | — |
| 5 | 步骤 | 全都进来了 | E 通过 1 加入。没有节点留在树外了，所以树完成了：四条边，总代价 7。；这正是 Kruskal 找到的那棵树。两种方法都保证得到一棵最便宜的树。当几棵树代价相同时，它们可能选出不同的树，但总代价总是一样的。 | — |
| 6 | 结果 | Dijkstra 的近亲 | 把树外节点按它们的数字放进一个最小堆，每一步就是一次弹出，再加几次更新。；这就是只改了一处的 Dijkstra 算法。Dijkstra 的数字是离起点的距离。Prim 的是离树的距离。 | ⚡ 代价：用堆是 O(E log V)，和 Kruskal 一样。Prim 不需要排序，也不需要并查集。 |

<details><summary>伪代码（7 行）</summary>

```text
prim(graph, start):
    tree ← { start }
    while some node is outside the tree:
        pick the cheapest edge that joins
            a node inside to a node outside
        add that edge, and its outside node,
            to the tree
```

</details>


### C.9 排序与搜索（Sorting & Searching）

#### 60. 二分查找（Binary Search）`binary-search`

- **步数**：7　**右栏卡片**：step-card、Search space（search-card）、How far it stretches（scale-card）
- **可视化**：Isometric diagram of binary search: a shelf of 9 sorted blocks and the value being looked for

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 排好序的架子 | 九个数，从小到大排列。我们想知道 34 在哪里。；从左边逐个检查每个方块，最终也能找到。但因为架子是排好序的，我们可以做得好得多。 | ⚠ 需要：二分查找只适用于排好序的数据。 |
| 2 | 比较 | 看中间 | 把整个架子标为搜索窗口，从 low 到 high，拿 34 和中间的方块比一比。；它是 28。比 34 小。 | 💡 所以：在排好序的架子上，28 左边的一切都更小。34 不可能在那里。 |
| 3 | 缩小 | 扔掉一半 | 28 和它左边的一切一下子全被排除了。把 low 移到中间的后一位。；窗口现在只有四个方块宽。 | 💡 注意：看一次就排除了五个候选。逐个检查的话，只能排除一个。 |
| 4 | 比较 | 再看中间 | 对剩下的部分做完全相同的事。窗口的中间现在是 42。；它比 34 大，所以 42 和它右边的一切都太大了。 | 💡 注意：这一跳是第一跳的一半长。下一跳又会是一半长。 |
| 5 | 缩小 | 再看另一边 | 把 high 移到中间的前一位。low 和 high 现在指向同一个方块。；只剩一个候选了。 | — |
| 6 | 结果 | 找到了 | 最后再比一次：34 = 34。在下标 5 找到，看了三次。；如果是别的数，窗口就会在里面什么都没有时合上，我们就知道 34 不在架子上。 | 💡 比较：从左边逐个看的话，要看六次。 |
| 7 | 代价 | 为什么快 | 每看一次，窗口就减半。所以要看的次数取决于 n 能减半多少次才剩下一个方块：O(log n)。；架子长度翻倍，搜索只需多看一次。 | ⚡ 规模：一百万个排好序的项，永远不会超过 20 次。 |

#### 61. 对答案二分（Binary Search on the Answer）`binary-search-on-answer`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The search（facts-card）
- **可视化**：Isometric diagram of a row of 8 values being sorted

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 没有数组可搜 | 重 5、3、4 的三个包裹必须按顺序送出，最多送两趟。能做到的最小卡车是多大？；它必须装得下最大的包裹，所以至少是 5。容量 12 的卡车一次就能装下全部。答案在 5 到 12 这一排里的某处，而问题里没有任何东西是排好序的。 | — |
| 2 | 步骤 | 猜中间，然后检查 | 直接找出最佳容量很麻烦。检查一个容量却很容易：装包裹，直到下一个装不下，然后开始新的一趟。；试试 8。第一趟 5 + 3，第二趟 4。两趟：可行。所以更大的也都可行，hi 降到 8。 | — |
| 3 | 步骤 | 太小 | 5 到 8 的中间：试试 6。第一趟装 5，第二趟装 3，4 剩下了。三趟：不行。；所以更小的也都不行。lo 越过它，移到 7。 | — |
| 4 | 步骤 | 逼近 | 试试 7。第一趟装 5，第二趟装 3 + 4。可行，所以 hi 降到 7。；lo 和 hi 现在相遇了。最小的卡车是 7，检查了三次就找到了。 | — |
| 5 | 为什么可行 | 排好序的一排藏起来了 | 把每个容量对“这个容量可行吗？”的回答写下来，这一排读起来就是否、否、是、是、是……所有的“否”在前，然后全是“是”。；这就是一排排好序的东西。二分查找不需要别的：它要找的就是“否”变成“是”的那个位置。 | — |
| 6 | 模式 | 最小的可行值 | 留意这种形式：“满足……的最小 X”或者“满足……的最大 X”，其中检查很容易，而且让 X 变大只会有帮助。；仍能准时到达的最慢速度。物品之间能保持的最大间距。能把一本书装进 k 卷的最小页面大小。 | ⚡ 代价：每次检查 O(n)，检查 log(范围) 次：总共 O(n log 范围)。 |

<details><summary>伪代码（13 行）</summary>

```text
smallest_that_works(lo, hi):
    while lo < hi:
        mid ← halfway between lo and hi
        if works(mid):
            hi ← mid          // mid may be the answer
        else:
            lo ← mid + 1      // mid is too small
    return lo
 
works(size):
    load the parcels in order, starting a new
        trip when the next one will not fit
    return trips used ≤ trips allowed
```

</details>

#### 62. 简单排序（Simple Sorts）`simple-sorts`

- **步数**：8　**右栏卡片**：step-card、Pseudocode（code-panel）、Progress（facts-card）
- **可视化**：Isometric diagram of a row of 6 values being sorted

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 把它们排好序 | 六个数，没有顺序。排序是计算机领域最古老的问题之一，而排好序的数组正是二分查找的前提。；简单排序的原理都一样：在一端扩展一个已排序的部分，一次一项。它们容易写，也容易让人放心。 | — |
| 2 | 选择排序 | 选择：找出最小的 | 看每一项，记住目前见过最小的：5，然后 2，然后 1。把它交换到第一个格子。；格子 0 现在永久存着正确的值。再也不会看它了。 | — |
| 3 | 选择排序 | 然后是第二小的 | 对剩下的做同样的事。其余中最小的是 2，已经就位了。之后是 3，它和 8 交换。；每一趟都扫描所有还没排好的项，并且恰好多确定一个格子。 | — |
| 4 | 选择排序 | 直到什么都不剩 | 再交换两次，这一排就排好了。；六个项用了六趟，每趟都要看所有没排好的：5 + 4 + 3 + 2 + 1 次比较。项数翻倍，工作量就变成四倍。 | ⚡ 代价：比较次数总是 O(n²)。交换最多 n 次，这是它唯一擅长的地方。 |
| 5 | 插入排序 | 插入：一个已排序的部分 | 用同样的六个数重新开始，换一个思路。把第一项当作只有一项的有序列表。；然后一次取一项，把每一项插到那个列表中它该在的位置。大多数人整理手里的扑克牌就是这样做的。 | — |
| 6 | 插入排序 | 拿起、挪动、放下 | 取 2。它比 5 小，所以把它拿出来，把 5 右移一格，再把 2 放进空位。；已排序的部分现在有两项长。 | — |
| 7 | 插入排序 | 只走需要走的距离 | 8 已经比它前面的一切都大：一次比较，不用移动。3 要退过 8 和 5，遇到 2 时停下。；一项只会移动它偏离位置的那么远。 | — |
| 8 | 比较 | 简单，有时正合适 | 1 一路走到最前面；6 往回挪一位。排好了。；最坏情况下插入排序也是 O(n²)。但在已经差不多排好的数据上，它几乎什么都不用做，接近 O(n)，所以真正的排序库会用它来处理小的或几乎有序的片段。 | 💡 另外：冒泡排序交换顺序不对的相邻项，是第三种简单排序。它是 O(n²)，很少是最好的选择。 |

<details><summary>伪代码（10 行）</summary>

```text
selection_sort(a):
    for i from the first cell to the last:
        find the smallest item from i onwards
        swap it into cell i
 
insertion_sort(a):
    for each item, from the second onwards:
        lift it out
        shift every bigger item before it one cell right
        put it down in the gap
```

</details>

#### 63. 归并排序（Merge Sort）`merge-sort`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The work（facts-card）
- **可视化**：Isometric diagram of a row of 8 values being sorted, with a second row behind it to sort into

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 思路 | 分治 | 简单排序大约要 n² 步。归并排序做得好得多，它借用了递归的思路：一个大的排序问题就是两个小的排序问题。；排好左半边。排好右半边。然后把两个排好的半边合成一个，而这件事其实很容易。 | — |
| 2 | 分 | 对半分 | 从中间切开这一排。不做比较，也不移动任何东西：切分只是两个下标范围。；每一半都是原问题的一个更小的副本。 | — |
| 3 | 递归 | 用同样的方法排好每一半 | 每一半都由归并排序自己来排：再切，再切，直到每块只有一项长。单独一项本来就是有序的。这就是基本情况。；现在先相信递归。返回来的是两个排好的半边：2 3 5 8 和 1 4 6 7。 | — |
| 4 | 合并 | 合并：比较队首 | 现在是真正的工作。所有项中最小的一定在某一半的最前面，所以只比较这两个：1 胜过 2。把它移到输出。；再来：2 对 4。每次移动只要一次比较。 | — |
| 5 | 合并 | 一直取较小的 | 3，然后 4，然后 5、6 和 7。每次只看两个队首的项，因为每一半都已经有序。；后一半用完了。 | — |
| 6 | 结果 | n log n | 一半空了之后，另一半剩下的直接移过去。八个项，八次移动就合并好了。；每一层切分都需要对全部 n 个项过一遍，而把 8 对半分到 1 要 3 层：log₂ n 层。所以整个排序是 n × log n，对任何输入都是。 | ⚡ 代价：总是 O(n log n)。代价是第二排：O(n) 额外空间。 |

<details><summary>伪代码（10 行）</summary>

```text
merge_sort(a):
    if a has fewer than two items: return a
    left ← merge_sort(the first half)
    right ← merge_sort(the second half)
    return merge(left, right)
 
merge(left, right):
    while both have items:
        move the smaller of their front items to the output
    move whatever is left over to the output
```

</details>

#### 64. 快速排序（Quick Sort）`quick-sort`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Around the pivot（facts-card）
- **可视化**：Isometric diagram of a row of 8 values being sorted

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 思路 | 选一个基准 | 归并排序盲目地切分，在合并时才干活。快速排序先干活：它按值切分，这样就不需要合并了。；选一项作为基准，这里选最后一项 4。目标是让所有更小的都在它左边，所有更大的都在它右边。 | — |
| 2 | 划分 | 小的去左边 | 用 j 往后扫。格子 i 标记下一个小项该放的位置。5 比基准大：不动。2 更小：把它交换到格子 i，然后 i 前移。 | — |
| 3 | 划分 | 继续扫描 | 8 不动。3 小：把它交换到格子 i。7 不动。1 小：交换。6 不动。；现在 i 之前的一切都比基准小，从 i 到基准之间的一切都更大。两边都没排序，这没关系。 | — |
| 4 | 划分 | 基准落到位 | 最后把基准交换到格子 i，放在两组之间。；4 现在正好在它在有序排列中的位置：前面三个更小的项，后面四个更大的。它再也不会移动了。 | — |
| 5 | 递归 | 两边各做一遍同样的事 | 现在用同样的方法排左边一组和右边一组：选基准、划分、重复。每次划分都让多一个项到达最终位置，并留下两个更小的问题。；当每块只剩一项时，整排就排好了。不需要合并任何东西。 | — |
| 6 | 代价 | 通常很快 | 当基准落在中间附近时，这一排每次都会减半：log n 层，每层 n 的工作，和归并排序一样，但它是原地进行的，复制也更少。；如果基准总是最小或最大的，一边就是空的，什么都没减半。在已经排好序的一排上，“选最后一项”恰好就会这样。 | ⚡ 代价：平均 O(n log n)，最坏 O(n²)。随机选基准能让最坏情况几乎不可能出现。 |

<details><summary>伪代码（14 行）</summary>

```text
quick_sort(a):
    if a has fewer than two items: return
    p ← partition(a)
    quick_sort(everything before p)
    quick_sort(everything after p)
 
partition(a):
    pivot ← the last item
    i ← the first cell
    for each item before the pivot, at j:
        if it is smaller than the pivot:
            swap it into cell i, and move i along
    swap the pivot into cell i
    return i
```

</details>

#### 65. 快速选择（Quickselect）`quickselect`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The search（facts-card）
- **可视化**：Isometric diagram of a row of 8 values being sorted

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 一项，而不是整个顺序 | 这些数中第 2 小的是哪个？或者中位数？你可以把这一排排好序再读出那个格子，但那样做的工作远超问题所需。；在排好序的一排里，第 2 小的在格子 1。唯一重要的是最后落在那一个格子里的是什么。 | — |
| 2 | 步骤 | 划分一次 | 围绕最后一项 4 做一次快速排序的划分。更小的项去它左边，更大的去右边，4 落到格子 3。；那是 4 的最终位置。所以 4 是第 4 小的，而什么都还没排序。 | — |
| 3 | 步骤 | 扔掉一边 | 格子 1 在格子 3 的左边。所以答案是左边三项之一。；快速排序这时会把两边都排好。快速选择则永久丢掉右边：五个它再也不会看的项。 | — |
| 4 | 步骤 | 划分剩下的 | 对这三项再做一次，围绕最后一项 1。没有更小的，所以 1 交换到格子 0。；这次格子 1 在它右边。剩下两项。 | — |
| 5 | 找到了 | 基准落在了那个格子上 | 围绕 2 划分最后两项。它交换到格子 1：正好是问的那个格子。；第 2 小的是 2。这一排的右边还是乱的，但这无所谓。 | — |
| 6 | 结果 | 每次只做一半的工作 | 每一轮只看上一轮留下来的：8 项，然后 3 项，然后 2 项。平均下来，剩下的每次减半，而 n + n/2 + n/4 + … 永远不会达到 2n。；和快速排序一样，一连串糟糕的基准会让它变慢。随机选基准能让这非常不可能发生。 | ⚡ 代价：平均 O(n)，而先排序要 O(n log n)。最坏 O(n²)。 |

<details><summary>伪代码（6 行）</summary>

```text
select(a, k):
    p ← partition(a)        // as in quick sort
    if p = k: return a[p]
    if k < p:
        return select(the part before p, k)
    return select(the part after p, k)
```

</details>

#### 66. 计数排序与基数排序（Counting & Radix Sort）`counting-radix-sort`

- **步数**：8　**右栏卡片**：step-card、Pseudocode（code-panel）、The work（facts-card）
- **可视化**：Isometric diagram of a row of 6 values being sorted, with a second row behind it to sort into

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 思路 | 不用比较的排序 | 到目前为止的每种排序都是靠比较两项来工作的，而这样的排序都不可能快过 n log n。但比较并不是唯一的方法。；如果这些项是小的整数，数字本身就可以当作地址用。这一排后面，每个可能的值都有一个桶，从 0 到 5。 | — |
| 2 | 计数排序 | 各进各的桶 | 按顺序取出每一项，把它丢进和它数字相同的桶。3 进 3 号桶，1 进 1 号桶。；没有任何一项和别的项比较过。每一项都知道自己该去哪里。 | — |
| 3 | 计数排序 | 把桶读回来 | 现在从左到右清空各个桶。值按顺序出来了，因为这些桶本身就是有序的。；两趟，而工作量取决于项数加上桶数，而不是 n log n。 | ⚡ 代价：n 个项、k 种可能的值时为 O(n + k)。只有 k 很小时才合理。 |
| 4 | 基数排序 | 更大的数 | 这些数最大到 51。每个可能的值一个桶，就意味着要几十个桶，大部分是空的；数再大一些，就要几百万个。；基数排序保留这六个桶，改为一次按一个数位排序。 | — |
| 5 | 基数排序 | 按最后一位 | 第一趟：忽略十位，按每个数的最后一位放进桶里。32 进 2 号桶，15 进 5 号桶。；两个数在同一个桶里时，先到的留在前面：32 在 12 前面。 | — |
| 6 | 基数排序 | 读回来 | 按顺序清空各个桶，每个桶先取前面的。这一排现在按最后一位排好了：1、2、2、3、5、5。；看起来还没排好。再来一趟。 | — |
| 7 | 基数排序 | 然后按第一位 | 第二趟：按十位放进桶里。12 和 15 都进 1 号桶，12 先到，因为上一趟把它排在了前面。；诀窍就在这里。保持到达顺序，意味着前一趟的工作不会被打乱。 | 💡 这个性质的名字：让相等的项保持原来顺序的排序叫作稳定排序。基数排序依赖于它。 |
| 8 | 结果 | 一位一位地排好 | 再把桶读回来一次：12、15、23、32、35、51。排好了，两个数之间一次比较都没有。；每一趟都是对一个数位的计数排序，所以总量是数位个数乘以输入的大小。 | ⚡ 代价：d 个数位时为 O(d × (n + k))。非常适合固定长度的键，比如整数、日期和邮政编码。 |

<details><summary>伪代码（10 行）</summary>

```text
counting_sort(a):
    for each item x in a:
        put x in bucket x
    read the buckets back in order
 
radix_sort(a):
    for each digit, from the last to the first:
        put each item in the bucket for that digit,
            keeping the order they arrive in
        read the buckets back in order
```

</details>

#### 67. 稳定性与排序的极限（Stability & the Sorting Limit）`stability-and-limits`

- **步数**：7　**右栏卡片**：step-card、At a glance（facts-card）
- **可视化**：Isometric diagram of a row of 4 values being sorted

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 当两个键相等时 | 这些卡片中有两张是 3。它们是不同的卡片，3a 和 3b，而 3a 在前。；排序只关心数字。那么排序之后，哪个 3 应该在前面？有两个说得通的答案，而不同的排序给出的答案不同。 | — |
| 2 | 不稳定 | 一次远距离交换插了队 | 选择排序：找出最小的，把它交换到最前面。1 和 3a 交换。然后第二小的 2 又和 3a 交换。；第二次交换把 3a 直接带过了 3b。这一排排好了，但两个 3 换了位置。会这样做的排序是不稳定的。 | — |
| 3 | 为什么 | 为什么有人在意 | 再发同样的四张。假设字母是名字，数字是成绩，列表按名字顺序到来。用不稳定的排序按成绩排，每个成绩里的名字就会被打乱。；稳定的排序让相等的键保持它们到达的顺序。正是这一点让“先按名字排，再按成绩排”行得通。 | — |
| 4 | 稳定 | 插入排序从不越过相等的项 | 插入排序拿起每张卡片，把更大的往后挪来腾出位置。1 放到 3a 前面。3b 不比 3a 小，所以它不动。；2 滑到两个 3 的前面，两个 3 各挪一位，保持它们的顺序。从来没有卡片越过和它相等的卡片。 | — |
| 5 | 总结 | 哪些排序是哪种 | 只让卡片越过严格更大的邻居的排序，或者合并时先从左边取的排序，是稳定的：插入、归并、计数和基数。；远距离交换的排序不是：选择排序、快速排序和堆排序。它们都可以通过按 (键, 原始位置) 这一对来排序而变得稳定，代价是额外的内存。 | — |
| 6 | 上限 | 排序最快能有多快？ | 关于同样这些卡片的另一个问题。靠比较工作的排序，每次比较只能得知一件事：是或否。四张卡片可能有 24 种不同的到达顺序，而排序必须找出是哪一种。；一个是或否的回答，最多只能排除仍然可能的顺序中的一半。24、12、6、3、2、1：没有任何方法能用少于五次比较就确定。 | — |
| 7 | 结果 | n log n 是下限 | n 个项有 n! 种顺序，把它减半到只剩一种大约需要 n log n 个回答。所以每种比较排序在最坏情况下都需要这么多次。；计数排序和基数排序之所以更快，只是因为它们从不比较。它们直接读取键，这是另一种玩法，有它自己的条件。 | ⚡ 极限：在最坏情况下，没有比较排序能好过 O(n log n)。 |


### C.10 贪心算法（Greedy Algorithms）

#### 68. 区间调度（Interval Scheduling）`interval-scheduling`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The room（facts-card）
- **可视化**：Isometric diagram of a table with 5 rows and 8 columns, being filled in cell by cell

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 一间会议室，五个请求 | 五个会议想用同一间会议室。每一行是一个请求，每个方块是它需要的一个小时。两个会议不能重叠。；应该接受哪些，才能安排尽可能多的会议？ | — |
| 2 | 走错路 | 听起来对的规则 | 贪心算法一个接一个地做简单的选择，并且从不反悔。整个问题就在于按什么规则来选。；试试“最先开始的”。那是 D，而 D 占用会议室六个小时。其他每个请求都和它重叠：一个会议。 | — |
| 3 | 规则 | 最先结束的 | 行得通的规则是：选最早结束的会议。它最快把会议室交还出来，给其他一切留下最多的时间。；各行已经按这个顺序排好了。A 最先结束，在第 3 小时。接受它。 | — |
| 4 | 步骤 | 跳过重叠的 | 沿着列表往下走。B 在第 2 小时开始，这时 A 还占着会议室。拒绝它。；C 在第 3 小时开始，正好是 A 离开的时候。接受它。会议室现在一直忙到第 5 小时。 | — |
| 5 | 步骤 | 一趟到底 | D 早在第 0 小时就开始了：拒绝。E 在第 5 小时开始，正好 C 离开：接受。；三个会议，A、C 和 E，每个请求只看了一次。 | — |
| 6 | 结果 | 为什么无法被超越 | 取任意一个最佳安排，看它的第一个会议。把它换成 A。A 不会结束得更晚，所以它后面的一切都不受影响，安排也一样长。；所以总存在一个以贪心选择开头的最佳安排。同样的论证也适用于 A 之后的一切。 | ⚡ 代价：排序 O(n log n)，然后一趟。 |

<details><summary>伪代码（7 行）</summary>

```text
most_meetings(requests):
    sort them by when they finish
    free_from ← the start of the day
    for each request, in that order:
        if it starts at or after free_from:
            take it
            free_from ← when it finishes
```

</details>

#### 69. 哈夫曼编码（Huffman Coding）`huffman-coding`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The codes（facts-card）
- **可视化**：树的等轴测图：节点立在地面上，每个节点用一根树枝连到它的父节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 常用字母用短编码 | 一条 13 个字母的消息只用到四个字母：A 八次，B 三次，C 和 D 各一次。给每个字母一个 2 位编码，需要 26 位。；如果占了消息大部分的 A 有一个 1 位编码，就会更短。代价是罕见字母的编码更长。哈夫曼编码能找到最好的取舍。 | — |
| 2 | 步骤 | 合并最罕见的两个 | 找出最小的两个次数：C 和 D，各 1 次。把它们挂在一个新节点下，新节点的值是它们的和 2。；从现在起，这一对被当作一个出现两次的项。 | — |
| 3 | 步骤 | 再来一次 | 剩下三个项：A 为 8，B 为 3，这一对为 2。最小的两个是 B 和这一对。把它们合并到一个值为 5 的节点下。；C 和 D 刚刚又沉下去一层。每次有东西被合并，它下面的一切都会多一位。 | — |
| 4 | 步骤 | 直到只剩一棵树 | 剩下两个项，A 为 8，节点为 5。合并它们：13，正是整条消息的长度。这个节点就是根。；A 从来不是最小的两个之一，所以它最后才被合并，就在根的正下方。 | — |
| 5 | 结果 | 从树枝上读出编码 | 往左是 0，往右是 1。一个字母的编码就是从根到它的路径。；A 是 0。B 是 10。C 是 110，D 是 111。消息需要 8 × 1 + 3 × 2 + 1 × 3 + 1 × 3 = 20 位，比 26 位少。 | — |
| 6 | 解码 | 不需要分隔符 | 字母只会出现在树枝的末端，所以没有一个编码是另一个编码的开头。解码时，从根开始沿着位走，直到落在一个字母上：1、1、0 是 C。；总是合并最罕见的两个是一个贪心规则，而在这里，贪心被证明是最好的。 | ⚡ 代价：用最小堆是 O(n log n)。它是 ZIP、JPEG 和 MP3 的最后一个阶段。 |

<details><summary>伪代码（12 行）</summary>

```text
huffman(letters):
    put every letter in a min-heap, by count
    while the heap holds more than one node:
        a ← pop the smallest
        b ← pop the smallest
        push a new node worth a + b,
            with a and b as its children
    return the last node          // the root
 
code(letter):
    walk from the root down to the letter:
        going left adds a 0, going right a 1
```

</details>

#### 70. 贪心失效时（When Greedy Fails）`when-greedy-fails`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Two walks（facts-card）
- **可视化**：树的等轴测图：节点立在地面上，每个节点用一根树枝连到它的父节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 拿眼前最好的 | 每个贪心算法都是同一个样子：每一步都拿现在看起来最好的东西，并且从不反悔。这正是它们快、而且写起来简单的原因。；这里有一个检验这个思路的例子。从最上面的节点走到最底下，把经过的数加起来。总和最大的赢。 | — |
| 2 | 步骤 | 较大的数 | 最上面的下方是 7 和 3。贪心毫不犹豫：7 更大。总和是 12。；整棵树的右半边就这样被放弃了，连看都没看里面有什么。 | — |
| 3 | 步骤 | 只能接受剩下的 | 在 7 下面，要在 1 和 2 之间选。贪心选 2，最后得到 14。；每一个选择在当时都是可选的最好的一个。 | — |
| 4 | 反例 | 它从没看到的东西 | 在最上面改为往右走。3 看起来是更差的选择，但它通向 9：总和 17。；贪心错过了它，因为 9 藏在一个小数后面。开头一个看起来不错的选择，永远关上了通往最佳答案的门。 | — |
| 5 | 修正 | 把一切都看一遍 | 要确定得到最好的，每条路径都必须考虑到。从下往上做：每个节点出发的最佳总和，是它自己的数加上它两个孩子的总和中较好的那个。；从 7 出发最好是 9。从 3 出发是 12。所以从最上面出发是 5 + 12 = 17。这就是动态规划，每个节点只看一次。 | — |
| 6 | 经验法则 | 贪心什么时候是对的 | 只有当你能论证看起来最好的选择总是某个最佳答案的一部分时，贪心才是安全的。区间调度中的最早结束通过了这个检验。；找零时先给最大的硬币，对 1、5、10、25 有效，对 1、3、4 就不行。在相信一条贪心规则之前，先找找有没有能推翻它的小例子。 | ⚠ 如果找到了一个：退回到动态规划或回溯：慢一些，但它们会考虑每一种选项。 |

<details><summary>伪代码（11 行）</summary>

```text
greedy_walk(node):
    total ← node.value
    while node has children:
        node ← the child with the bigger value
        total ← total + node.value
    return total
 
best_walk(node):
    if node is nothing: return 0
    return node.value + the larger of
        best_walk(node.left) and best_walk(node.right)
```

</details>


### C.11 回溯（Backtracking）

#### 71. 子集（Subsets）`subsets`

- **步数**：5　**右栏卡片**：step-card、Pseudocode（code-panel）、Choices made（facts-card）
- **可视化**：树的等轴测图：节点立在地面上，每个节点用一根树枝连到它的父节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 每一种可能的选择 | 列出 A、B、C 的每个子集：选其中一些、全部或一个都不选的每一种方式。很多问题都归结于此：试遍每种组合，留下行得通的。；回溯是有条理地做这件事的方法。从什么都没选开始。 | — |
| 2 | 选择 | 一次一个决定 | 取第一项，对它做一个决定：A 要还是不要？每个回答都通向不同的地方。；往左表示要它。往右表示不要它。 | — |
| 3 | 选择 | 一棵选择树 | 对每个分支，用同样的方式决定 B。然后是 C。每个决定都让可能的走向翻倍。 | — |
| 4 | 结果 | 叶子就是答案 | 三个决定之后，就没有什么要决定的了。每片叶子都是一组完整的选择：一个子集。一共八个，从 ABC 到空集。；没有子集被遗漏，也没有出现两次的，因为每片叶子都是由一串不同的决定到达的。 | — |
| 5 | 回溯 | 走一遍：退回去再试 | 这棵树从来不会在内存中构建出来。一个递归函数深度优先地走它：一路取项往下走到一片叶子，记录下来，然后退回一个决定，撤销它，走另一个分支。；那一步退回就是回溯。任何时候只保存当前的路径。 | ⚠ 代价：n 个项有 2ⁿ 个子集。当整个分支能被提前排除时，回溯才划算，就像下一课那样。 |

<details><summary>伪代码（8 行）</summary>

```text
subsets(items, chosen so far):
    if no items are left:
        record chosen
        return
    take the next item
    subsets(the rest, chosen + that item)
    put it back                    // undo the choice
    subsets(the rest, chosen)
```

</details>

#### 72. 排列（Permutations）`permutations`

- **步数**：7　**右栏卡片**：step-card、Pseudocode（code-panel）、Arrangements（facts-card）
- **可视化**：Isometric diagram of a row of 3 values being sorted, with a second row behind it to sort into

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 每一种可能的顺序 | 后面一排有三个字母在等着。它们在前面能排成多少种不同的顺序？每种顺序都是一个排列。；第一个位置有 3 种选择，第二个剩 2 种，第三个 1 种：3 × 2 × 1 = 6。任务是把六种全部列出来，不漏也不重复。 | — |
| 2 | 步骤 | 选择，再选择 | 从左往右填位置，每次都取第一个未使用的字母。A 排第一。剩下的里面，B 排第二。第三个只剩 C 了。；没有未使用的了，所以这是一个完整的排列：A B C。 | — |
| 3 | 回溯 | 撤销最后的选择 | 要得到不同的排列，就收回最后一个选择。C 拿下来，但它是第三个位置唯一的选项。所以 B 也拿下来。；A 留在原处。第二个位置还有一个没试过的选项：C。 | — |
| 4 | 步骤 | 试下一个选项 | 这次 C 排第二，第三个只剩 B。A C B。；以 A 开头的就是这些了。 | — |
| 5 | 回溯 | 一路退回去 | 第二个位置的两个选项都用过了，所以搜索退过它。连 A 也拿下来了。；第一个位置还有两个没试过的选项。 | — |
| 6 | 步骤 | 新的第一个字母 | B 排第一。剩下的完全和之前一样，用剩下的字母来排：A 然后 C 得到 B A C，退回一步得到 B C A。 | — |
| 7 | 结果 | 选择、探索、撤销选择 | C 排第一时得到 C A B 和 C B A，搜索结束：六个排列，每个只找到一次。；这就是回溯的完整形状。做一个选择，顺着它走到底，然后把东西原样放回去，再做下一个选择。 | ⚠ 代价：n! 个排列。10 个项有 360 万个；15 个就超过一万亿个。 |

<details><summary>伪代码（8 行）</summary>

```text
permute(arrangement, unused):
    if nothing is unused:
        record the arrangement
        return
    for each item in unused:
        move it onto the end of arrangement   // choose
        permute(arrangement, the rest)        // explore
        move it back                          // un-choose
```

</details>

#### 73. N 皇后（N-Queens）`n-queens`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The search（facts-card）
- **可视化**：Isometric diagram of a table with 4 rows and 4 columns, being filled in cell by cell

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 四个皇后，互不攻击 | 在 4 × 4 的棋盘上放四个皇后，使任意两个都不在同一行、同一列或同一条对角线上。；在十六个格子上放四个皇后，有 1,820 种放法。回溯几乎一种都不用试就能找到一个好的：每行一个皇后，一旦某个棋盘不可能完成就立刻放弃。 | — |
| 2 | 放置 | 放一个，划掉它攻击的格子 | 把第一个皇后放在第 1 行的第一个格子。划掉它下方能攻击到的每个格子：它所在的列和对角线。；只要这个皇后还在，这些格子就永远排除了。 | — |
| 3 | 放置 | 下一行 | 第 2 行还剩两个安全的格子。取第一个 c，划掉新皇后攻击的格子。 | — |
| 4 | 死路 | 死路 | 第 3 行一个安全的格子都没有。不管第 4 行怎么放，这个棋盘都不可能完成。；所以不再在它上面尝试任何东西。原本会接着发生的一切都被一笔勾销：这就是回溯的威力。 | — |
| 5 | 回溯 | 退一步，试下一个 | 拿走最后一个皇后，试它所在行的下一个格子 d。现在第 3 行有一个安全的格子 b。但接着第 4 行一个都没有。；第 2 行的两个格子都失败了。问题出在更早的地方：就在第一个皇后身上。 | — |
| 6 | 结果 | 一个解 | 把第一个皇后移到 b，再来一遍：第 2 行放 d，第 3 行放 a，第 4 行放 c。四个皇后，谁也不攻击谁。；只放了几次，因为每条死路一出现就被放弃了。 | 💡 模式：选择、检查、深入；卡住了就撤销上一个选择，试下一个。数独、迷宫和排课表都是这样解的。 |

<details><summary>伪代码（7 行）</summary>

```text
place(row):
    if row is past the last: a solution
    for each column in this row:
        if no queen attacks that square:
            put a queen there
            place(row + 1)
            take it off again        // backtrack
```

</details>

#### 74. 走迷宫（Solving a Maze）`maze`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The walk（facts-card）
- **可视化**：Isometric diagram of a table with 4 rows and 4 columns, being filled in cell by cell

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 一条出路 | 普通的方块是墙。一个行走者站在左后方的 1 号格子上，要一次走一格，到达右前方的出口。；它没法从上方俯瞰迷宫。它能做的只是试一个方向，看看结果。 | — |
| 2 | 步骤 | 选一个顺序并坚持下去 | 规则是：在每个格子上先试右，然后前，然后左，然后后。走第一条通的路，并在每个格子上留一个带编号的标记。；右边连续三次都是通的。然后前方是墙，各个方向都没有新路了。 | — |
| 3 | 回溯 | 退回到上一个选择 | 捡起 4 号标记，退一步。3 号格子也没有别的出路，所以把它也捡起来。；2 号格子不一样。右边已经试过了，但前还没试，而且是通的。 | — |
| 4 | 步骤 | 从那里继续 | 往前，再往前。现在右边又通了，而右边总是先试。；标记的编号是 3、4、5：旧的 3 和 4 被捡起来了，所以足迹只显示仍然活着的那条路。 | — |
| 5 | 找到了 | 出去了 | 右边是墙，所以往前。然后往右，走到出口上。；留在地上的足迹就是路线：七个格子，从起点到终点。死路不是它的一部分。 | — |
| 6 | 结果 | 到处都是同样的搜索 | 足迹就是递归栈：每个标记都是一次仍在等答案的调用。捡起一个标记，就是那次调用返回了“否”。；数独是同样的搜索，只是用数字代替方向：填一个进去，继续；如果某个格子没有数字可试了，就擦掉上一个，试下一个。 | 💡 值得了解：这找到的是一条出路，而不是最短的。要最短的，就用广度优先搜索。 |

<details><summary>伪代码（8 行）</summary>

```text
solve(square):
    if square is the exit: return yes
    put square on the trail
    for each neighbour: right, forward, left, back:
        if it is open and not on the trail:
            if solve(neighbour): return yes
    take square off the trail      // dead end
    return no
```

</details>


### C.12 动态规划（Dynamic Programming）

#### 75. 记忆化（Memoization）`memoization`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、What is remembered（facts-card）
- **可视化**：树的等轴测图：节点立在地面上，每个节点用一根树枝连到它的父节点

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 会分叉的递归 | 每个斐波那契数都是前两个数的和：fib(n) = fib(n − 1) + fib(n − 2)。写成递归函数，每次调用都会再发起两次调用。；这里是算 fib(4) 时发起的每一次调用。每个节点是一次调用，标着它的 n。九次调用，就为了一个很小的数。 | — |
| 2 | 问题 | 同样的工作做了两遍 | 看看两次 fib(2) 调用。它们是同一个问题，而每次都从头算出同样的答案，各自下面还有自己的调用。；情况很快就变得更糟。fib(5) 把整个 fib(3) 重复了两次。fib(40) 要发起三亿多次调用，几乎全是重复。 | ⚠ 代价：n 每增加 1，调用次数大约变成 1.6 倍：指数级。 |
| 3 | 修正 | 把答案记下来 | 修正方法简单得几乎让人不好意思。一次调用第一次完成时，就把它的答案按 n 存进一张表，也就是备忘录。；沿左边往下走再回来：fib(2) 是 1，然后 fib(3) 是 2。两个现在都记下来了。 | — |
| 4 | 修正 | 改为查表 | 现在右边又要 fib(2)。在做任何工作之前，先查备忘录：答案已经在那里了。；那次调用立刻返回，它原本会发起的调用都不会发生。整棵子树都没了。 | — |
| 5 | 结果 | 每个问题只算一次 | fib(4) 是 2 + 1 = 3，用了七次调用而不是九次。节省得越来越多：有了备忘录，fib(40) 只要 79 次调用，而不是三亿次。；这就是自顶向下的动态规划：普通的递归，加上一张表，让任何子问题都不会被解两次。 | ⚡ 代价：O(n)：只有 n + 1 个不同的问题，每个只回答一次。 |
| 6 | 识别 | 什么时候管用 | 两件事都成立时，记忆化才划算。问题能拆成同类的更小问题。并且这些更小的问题会重叠：同样的问题一再出现。；斐波那契两样都有。归并排序只有第一样：它的两半从不重复，所以没什么要记的。 | 💡 经验法则：一个不断问同样问题的递归，需要一个备忘录。 |

<details><summary>伪代码（6 行）</summary>

```text
fib(n):
    if n < 2: return n
    if memo has n: return memo[n]      // seen it before
    answer ← fib(n − 1) + fib(n − 2)
    memo[n] ← answer                   // write it down
    return answer
```

</details>

#### 76. 制表法（Tabulation）`tabulation`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The table（facts-card）
- **可视化**：Isometric diagram of a table with one row and 8 columns, being filled in cell by cell

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 从底部开始 | 记忆化从大问题开始往下做，边做边保存答案。制表法反过来：先回答最小的问题，再一步步往上搭。；没有递归。只有一张表，每个子问题一个格子，按一定顺序填写，保证每个格子需要的东西都已经在那里了。 | — |
| 2 | 准备 | 基本情况 | 有两个答案不需要算：fib(0) 是 0，fib(1) 是 1。把它们填进去。；这些就是递归里的那些基本情况。在这里，它们只是表开始的地方。 | — |
| 3 | 填写 | 每个都由前两个得出 | fib(2) 是 fib(1) + fib(0)。两个都已经在表里了，所以只是一次加法：1。；没有调用任何东西，也没有查找任何东西。只是读了它左边的两个格子。 | — |
| 4 | 填写 | 从左到右 | 沿着这一排继续。每个新格子读取它左边的两个邻居并相加：2，然后 3，然后 5。；顺序很重要。从左到右意味着一个格子永远不会在被写入之前被读取。 | — |
| 5 | 结果 | 答案在最后一个格子 | 再填两个，表就满了：fib(7) 是 13。；八个格子，六次加法。不保存任何东西的递归版本，要发起 41 次调用才能得到同一个数。 | ⚡ 代价：O(n) 时间：沿着表走一趟，每个格子的工作量是常数。 |
| 6 | 精简 | 只保留需要的 | 看看每个格子实际读了什么：只有它前面的两个。更左边的一切再也不会被用到。；所以整张表可以换成两个变量。哪些格子还需要，用表来看一目了然，用递归就看不出来。 | 💡 备忘录还是表？：同样的思路，同样的速度。表避免了很深的递归；备忘录只解它遇到的子问题。 |

<details><summary>伪代码（6 行）</summary>

```text
fib(n):
    table[0] ← 0
    table[1] ← 1
    for i from 2 to n:
        table[i] ← table[i − 1] + table[i − 2]
    return table[n]
```

</details>

#### 77. 网格路径（Grid Paths）`grid-paths`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Progress（facts-card）
- **可视化**：Isometric diagram of a table with 3 rows and 4 columns, being filled in cell by cell

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 只能向右，只能向前 | 一个机器人站在 3 × 4 网格左后方的格子上。它每步可以向右或向前走一格，从不后退。有多少条不同的路线能把它带到对角？；先从确定的开始：待在它已经在的地方，正好有一种方式。 | — |
| 2 | 基本情况 | 边上很简单 | 沿着最后面那一排，机器人只可能一直向右走。沿着最左边那一列，它只可能一直向前走。；到这些格子都只有一条路线。 | — |
| 3 | 规则 | 从后面或从左边来 | 其他任何格子都只有两种进入方式：从它后面的格子，或者从它左边的格子。；所以到它的路线数，就是到这两个格子的路线数之和。对这个格子来说，1 + 1 = 2。 | — |
| 4 | 步骤 | 填满这一排 | 沿着这一排继续。每个格子把它后面的和左边的加起来，两个都已经填好了。；2 + 1 = 3，然后 3 + 1 = 4。 | — |
| 5 | 步骤 | 对角 | 最前面一排也一样：3，然后 6，然后是对角：后面的 4 加上左边的 6。；十条路线。 | — |
| 6 | 结果 | 一张表，很多问题 | 每个格子只填一次，由两个邻居得出。同一张表还能处理常见的变化。；被挡住的格子直接填 0。如果格子有代价，而你想要最便宜的路线，就取两个邻居中较小的那个，而不是把它们相加。 | ⚡ 代价：O(行数 × 列数) 时间。只会读取前一行，所以一行的内存就够了。 |

<details><summary>伪代码（6 行）</summary>

```text
count_paths(rows, cols):
    ways[0][any c] ← 1,  ways[any r][0] ← 1
    for r from 1 to rows − 1:
        for c from 1 to cols − 1:
            ways[r][c] ← ways[r − 1][c] + ways[r][c − 1]
    return ways[last r][last c]
```

</details>

#### 78. 背包问题（Knapsack）`knapsack`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The items（facts-card）
- **可视化**：Isometric diagram of a table with 4 rows and 6 columns, being filled in cell by cell

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 装什么 | 一个包能装 5 kg。有三个物品，每个都有重量和价值，每个可以拿一次或者不拿。哪种选择价值最高？；试遍每种组合，每多一个物品就翻一倍。换个办法，多次问一个更小的问题：只用前几个物品，在给定大小的包里能得到的最好结果。表格为每个这样的问题准备了一个格子。 | — |
| 2 | 填写 | 一个物品 | 现在允许用物品 A：2 kg，价值 3。在 0 或 1 kg 的包里装不下，所以最好的仍然是 0。；从 2 kg 开始就装得下了，拿它总比什么都没有好：一路都是 3。 | — |
| 3 | 决策 | 拿还是不拿 | 加上物品 B（3 kg，价值 4），看看 5 kg 的包。两个选择。不拿 B：答案是上面的格子，3。；4 + 3 = 7 胜过 3。表里的每个格子都是由同样的比较填出来的。 | — |
| 4 | 填写 | 最后一行 | 物品 C 是 4 kg，价值 5。在 5 kg 的包里，拿它会剩下 1 kg，而 1 kg 最好是 0：所以总共 5。不拿它就保留上面的 7。；7 胜出。右下角的格子就是整个问题的答案。 | 💡 注意：每一行只会读取它上面的那一行。 |
| 5 | 回溯路径 | 那么是哪些物品？ | 表给出的是价值。要找出物品，就从答案往回走。如果一个格子等于它上面的格子，那个物品就没拿。如果不等，就是拿了：往上移一行，再往左移它的重量那么多。；7 等于上面的 7：C 没拿。那个 7 不同于它上面的 3：B 拿了，剩下 2 kg。而 3 不同于 0：A 拿了。 | — |
| 6 | 结果 | 代价是多少 | 三个物品，六种包的大小：24 个格子，每个一次比较。；这种形状，一张以“用了多少输入”和“还有多少空间”为维度的表，在做预算、切割材料和排程中都会出现。 | ⚡ 代价：时间和空间都是 O(物品数 × 容量)；如果只要价值，空间只需一行。 |

<details><summary>伪代码（8 行）</summary>

```text
knapsack(items, capacity):
    best[0][any c] ← 0
    for each item i, of weight w and value v:
        for c from 0 to capacity:
            leave ← best[i − 1][c]
            if w ≤ c: take ← v + best[i − 1][c − w]
            best[i][c] ← the larger of leave and take
    return best[last item][capacity]
```

</details>

#### 79. 找零钱（Coin Change）`coin-change`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Making change（facts-card）
- **可视化**：Isometric diagram of a table with one row and 8 columns, being filled in cell by cell

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 贪心出错的时候 | 用面值 1、3 和 4 的硬币，凑出 6 最少需要几枚？显而易见的方法是先用最大的硬币，得到 4 + 1 + 1：三枚。；贪心并不总是管用。动态规划管用：先算出每个更小金额的答案。凑出 0 不需要硬币。 | — |
| 2 | 填写 | 从下往上搭 | 对 1 和 2，只有 1 元硬币放得进去。所以答案是一枚硬币加上少一元时的答案。 | — |
| 3 | 决策 | 试遍每种最后一枚硬币 | 对 3 就有选择了。如果最后一枚是 1，剩下的是 2，需要两枚：一共三枚。如果最后一枚是 3，剩下的是 0：一枚。；不管最好的方法是什么，它都以某枚硬币结束。每种都试一下，保留最好的。 | — |
| 4 | 填写 | 每个格子都往回读 | 4 是单独一枚硬币。5 往回看 1、3 和 4，也就是 4、2 和 1 的格子，取最小的：4 然后 1。；每个格子都是用同样的方法，从已知的格子填出来的。 | — |
| 5 | 填写 | 贪心错过的情况 | 6 往回看 5、3 和 2，它们分别需要 2、1 和 2 枚。最好的是经过 3：再加一枚就是两枚。也就是 3 + 3。；没有预设哪枚硬币最好。每个选项都只是检查了一遍。 | — |
| 6 | 结果 | 任意金额 | 7 也是两枚，3 + 4。这张表需要多长都可以继续下去。；贪心的选择很快，有时会错。子问题表稍微慢一点，但总是对的。 | ⚡ 代价：O(金额 × 硬币种类数)。 |

<details><summary>伪代码（6 行）</summary>

```text
fewest_coins(coins, amount):
    fewest[0] ← 0
    for a from 1 to amount:
        fewest[a] ← 1 + the smallest of fewest[a − c],
            over every coin c that is not bigger than a
    return fewest[amount]
```

</details>

#### 80. 最长递增子序列（Longest Increasing Subsequence）`longest-increasing-subsequence`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Progress（facts-card）
- **可视化**：Isometric diagram of a table with 2 rows and 5 columns, being filled in cell by cell

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 递增，允许跳过 | 从这一排里从左到右挑数，让每个都比前一个大。想跳过多少个都行。这串数最长能有多长？；3、4、5 就是这样的一串。试遍每种可能的挑法，就是 2ⁿ 种。 | — |
| 2 | 思路 | 以这里结尾的最长一串 | 对每个格子问一个更小的问题：以这个数结尾的最长递增串有多长？；对 3 来说，就是它自己：1。对 1 来说，它前面没有更小的数可以接在后面，所以也是 1。 | — |
| 3 | 步骤 | 接在更小的后面 | 4 可以接在它左边任何一个更小的数后面。3 和 1 都更小，而且各自都结束一串长度为 1 的。；接在任何一个后面，这一串都是 1 + 1 = 2。 | — |
| 4 | 步骤 | 只有更小的才算 | 2 不能接在 3 或 4 后面：它们更大。它可以接在 1 后面，得到 1 + 1 = 2。 | — |
| 5 | 步骤 | 取其中最好的 | 5 比它前面的所有数都大，所以可以接在任何一个后面。可接的最好的串是那两个长度为 2 的。；2 + 1 = 3. | — |
| 6 | 结果 | 这一排中最大的数 | 答案是后面一排里的最大值：3。它不一定在最后一个格子里。；这样的一串是 3、4、5。每个格子都回头看了它前面的每个格子：两重循环，一个套在另一个里面。 | ⚡ 代价：这样做是 O(n²)。用二分查找的更巧妙的版本能把它降到 O(n log n)。 |

<details><summary>伪代码（8 行）</summary>

```text
longest_rising(a):
    for i from the first cell to the last:
        longest[i] ← 1
        for each j before i:
            if a[j] < a[i]:
                longest[i] ← the larger of
                    longest[i] and longest[j] + 1
    return the largest value in longest
```

</details>

#### 81. 序列（Sequences）`sequences`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、Two words（facts-card）
- **可视化**：Isometric diagram of a table with 4 rows and 5 columns, being filled in cell by cell

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 两个序列有什么共同点 | TAN 和 ANTS 有多像？一种衡量方法是它们的最长公共子序列：在两者中都出现、顺序相同但不一定相邻的最长字母串。这里是 AN。；这张表对每一对开头部分都问这个问题：TAN 的每个开头部分占一行，ANTS 的每个开头部分占一列。和空词相比，没有任何共同点：0。 | 💡 在哪里会遇到：文件比较、拼写检查、DNA 比对。 |
| 2 | 规则一 | 字母相同时 | T 行。和 A、AN 相比，T 什么都不匹配：0。和 ANT 相比，最后的字母相同：T 和 T。；一次匹配会延续两个词在这些字母之前共有的东西。那就是左上方的格子，再加一：0 + 1。 | — |
| 3 | 规则二 | 字母不同时 | TA 行，A 列：又是匹配，所以是 1。现在是下一个格子，TA 对 AN。最后的字母 A 和 N 不同，所以其中一个没有帮助。；去掉其中一个，取较好的结果：上面的格子，或者左边的格子。这里是 1。 | — |
| 4 | 填写 | 填满这张表 | TAN 行。和 AN 相比，N 匹配 N，而在这些字母之前两个词共有 1：所以是 2。之后字母不同，2 一直被带下去。；右下角的格子涵盖两个完整的词。最长公共子序列的长度是 2。 | — |
| 5 | 回溯路径 | 把字母读回来 | 要找回这些字母，就从角上往回走。字母不同的地方，走到存着相同数字的那个邻居。字母相同的地方，这个字母就是答案的一部分：沿对角线走。；这条路经过两次匹配，先是 N，然后是 A。按顺序读：AN。 | — |
| 6 | 结果 | 一个模式，很多问题 | 二十个格子，每个都是看三个邻居填出来的。把一个词的每个子序列都和另一个词比较，每多一个字母就要翻倍。；改变格子里的规则，同一张表就能衡量别的东西：把一个词变成另一个词最少要改几次，或者对齐两个基因的最佳方式。 | ⚡ 代价：长度为 n 和 m 的两个词需要 O(n × m)。 |

<details><summary>伪代码（10 行）</summary>

```text
longest_common(a, b):
    same[0][any j] ← 0,  same[any i][0] ← 0
    for i from 1 to length of a:
        for j from 1 to length of b:
            if a[i] = b[j]:
                same[i][j] ← same[i − 1][j − 1] + 1
            else:
                same[i][j] ← the larger of
                    same[i − 1][j] and same[i][j − 1]
    return same[last i][last j]
```

</details>

#### 82. 编辑距离（Edit Distance）`edit-distance`

- **步数**：5　**右栏卡片**：step-card、Pseudocode（code-panel）、Two words（facts-card）
- **可视化**：Isometric diagram of a table with 4 rows and 4 columns, being filled in cell by cell

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 两个词相差多远？ | 用三种修改把 SEA 变成 EAT：删除一个字母、插入一个字母，或者把一个字母替换成另一个。所需的最少修改次数就是编辑距离。；这张表为每一对开头部分准备了一个格子。边上很简单：从空变成 EAT 要插入三次，从 SEA 变成空要删除三次。 | 💡 在哪里会遇到：拼写检查器、“你是不是要找……”、文件比较、DNA 比对。 |
| 2 | 规则一 | 字母不同时 | S 变成 E。字母不同，所以需要一次修改，再加上三个更小问题中最便宜的那个：上面的格子（删除）、左边的格子（插入），或者斜后方的格子（替换）。；其中最便宜的是 0，所以答案是 1：把 S 替换成 E。 | — |
| 3 | 规则二 | 字母相同时 | SE 变成 E。最后的字母相同，所以这个字母不花任何代价。答案就是它之前所需的：斜后方的格子，1。；那个 1 是“删除 S”，现在仍然是。 | — |
| 4 | 填写 | 整张表 | 最后一个格子涵盖两个完整的词。A 和 T 不同，所以它是 1 加上三个邻居中最小的，也就是它左边的 1。；SEA 经过两次修改变成 EAT。 | — |
| 5 | 回溯路径 | 哪两次修改 | 从角上往回走，每次都走到答案来自的那个格子。往左一步是插入，往上一步是删除，斜着一步是匹配或替换。；往左：插入 T。然后两次匹配，A 和 E。然后往上：删除 S。两次修改，而表已经说明了是哪两次。 | ⚡ 代价：长度为 n 和 m 的两个词需要 O(n × m)。 |

<details><summary>伪代码（11 行）</summary>

```text
edit_distance(a, b):
    edits[i][0] ← i,  edits[0][j] ← j
    for each i, and each j:
        if a[i] = b[j]:
            edits[i][j] ← edits[i − 1][j − 1]
        else:
            edits[i][j] ← 1 + the smallest of
                edits[i − 1][j]         // delete
                edits[i][j − 1]         // insert
                edits[i − 1][j − 1]     // replace
    return edits[last i][last j]
```

</details>


### C.13 位运算（Bit Manipulation）

#### 83. 位与掩码（Bits & Masks）`bits-and-masks`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The byte（facts-card）
- **可视化**：Isometric diagram of a row of 8 values being sorted, with a second row behind it to sort into

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 数字是一排开关 | 在机器内部，每个数字都是一排位：开着或关着的开关。每一位的值都是它右边那一位的两倍：1、2、4、8，依此类推。；方块表示这一位是开着的。这里是 32、8、4 和 1，所以这个字节存的是 45。后面那一排空的是给第二个数用的。 | — |
| 2 | 检查 | 掩码指向一个位 | 要问某一位的情况，就做第二个数，只打开那一位：这就是掩码。；AND 只在两排都有的地方保留一位。8 这一位在两排里都开着，所以有东西留下来：这一位是置位的。 | — |
| 3 | 置位 | OR 打开一位 | 现在是一个只有 64 这一位的掩码。OR 在任意一排有 1 的地方都给出 1。；64 这一位打开了，其他什么都没碰。45 变成 109。 | — |
| 4 | 清除 | 和反面做 AND 就把它关掉 | 要关掉 4 这一位，就把掩码里外翻转：除了 4 以外的每一位都打开。然后做 AND。；前面每个方块后面都有一个，只有 4 没有，所以只有它被去掉。109 变成 105。 | — |
| 5 | 切换 | XOR 翻转 | XOR 在两排不同的地方给出 1。掩码中是 1 的地方，前面那一位就会翻转。；这个掩码有 2 和 1。2 这一位打开，1 这一位关掉。105 变成 106。 | — |
| 6 | 结果 | 一个字节里的八个答案 | 这些操作每个都只是一条机器指令，不管数字是多少，花的时间都一样。；这让位非常适合做标志：文件权限、功能开关、哪些键被按住了。一个 64 位的数能存六十四个“是或否”的答案。 | ⚡ 代价：这里的每个操作都是 O(1)。 |

<details><summary>伪代码（12 行）</summary>

```text
test(x, k):
    mask ← only bit k switched on
    return (x AND mask) is not 0
 
set(x, k):
    return x OR mask
 
clear(x, k):
    return x AND (NOT mask)
 
toggle(x, k):
    return x XOR mask
```

</details>

#### 84. 位运算技巧（Bit Tricks）`bit-tricks`

- **步数**：7　**右栏卡片**：step-card、Pseudocode（code-panel）、The byte（facts-card）
- **可视化**：Isometric diagram of a row of 8 values being sorted, with a second row behind it to sort into

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 回顾 | 每一位的值都是两倍 | 这是 5：4 这一位和 1 这一位。这一排中每个位置的值都是它右边位置的两倍。；所以沿着这一排移动这些位就是在做算术。后面那一排暂时空着。 | — |
| 2 | 移动 | 左移就是翻倍 | x << 1 把每一位向左滑一个位置。每一位都落到值是两倍的位置上，所以整个数翻倍：10。；移动 k 个位置就是乘以 2ᵏ。 | — |
| 3 | 移动 | 右移就是减半 | x >> 1 把所有位滑回右边。每一位的值都是原来的一半：10 变成 5。 | — |
| 4 | 移动 | 从末端掉下去的东西 | 再右移一次。1 这一位无处可去，被丢掉了。5 变成 2：减半，余数扔掉。；最后这一位说明一个数是不是奇数。x AND 1 读取它，这是最快的奇偶检查。 | — |
| 5 | 技巧 | 比一个数少一 | 一个新数：12，也就是 8 + 4。它后面站着 12 − 1 = 11。；减去 1 对这些位做的事总是一样的。最低的 1 关掉，它下面的每个 0 都打开。上面的一切保持原样。 | — |
| 6 | 技巧 | 把它们 AND 起来，最低的 1 就没了 | 现在做 x AND (x − 1)。在最低的 1 上面，两排是一样的，所以那些位保留下来。从最低的 1 往下，两排从不同时有方块。；正好消失一位：12 变成 8。 | — |
| 7 | 结果 | 这能带来的两样好处 | 要数一个数里有几个 1，就不断去掉最低的那个，直到什么都不剩。循环每个 1 跑一次，而不是每一位跑一次。；2 的幂恰好只有一位是开着的。所以当去掉那一位后剩下 0 时，x 就是 2 的幂，就像这里这样。 | 💡 值得了解：编译器本来就会把 × 2 和 ÷ 2 变成移位。写出你想表达的算术，把这些技巧留到真正和位打交道的时候用。 |

<details><summary>伪代码（15 行）</summary>

```text
double(x):
    return x << 1
 
halve(x):
    return x >> 1
 
count_ones(x):
    count ← 0
    while x is not 0:
        x ← x AND (x − 1)     // drops the lowest 1
        count ← count + 1
    return count
 
is_power_of_two(x):
    return x is not 0 and (x AND (x − 1)) = 0
```

</details>

#### 85. 位集合（Bitsets）`bitsets`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The sets（facts-card）
- **可视化**：Isometric diagram of a row of 8 values being sorted, with a second row behind it to sort into

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 概念 | 一个数里的集合 | 要存一个由小数字组成的集合，就给每个可能的成员一位：在集合里就开着，不在就关着。格子从 7 往下编号到 0。；这一排就是集合 {1, 3, 4}。3 在里面吗？看第 3 位。不用哈希，也不用搜索。 | — |
| 2 | 步骤 | 添加、删除、查找 | 这些又是掩码操作。添加 6 就是打开第 6 位。删除一个成员就是关掉它的位。询问就是检查一位。；每个都是 O(1)，而且全部八个可能的成员都放得进一个字节。 | — |
| 3 | 准备 | 第二个集合 | 后面是另一个集合，B = {3, 4, 5}。合并两个集合通常意味着把两者的成员都走一遍。；这里每个集合都只是一个数，两排一位对一位地对齐。 | — |
| 4 | 合并 | 交集就是 AND | 哪些成员在两个集合里？把两个数做 AND。只有两排都有方块的地方，那一位才会保留。；1 和 6 掉出去了，剩下 {3, 4}。每个成员都同时处理了，用的是一条指令。 | — |
| 5 | 合并 | 并集就是 OR | 把 A 恢复原样。哪些成员在任意一个集合里？把两个数做 OR：在 A 或 B 中开着的位就是开着的。；5 从 B 来，得到 {1, 3, 4, 5, 6}。把 B 的成员从 A 中去掉就是 A AND (NOT B)。 | — |
| 6 | 结果 | 当成员是小数字时 | 真正的位集合是一个由 64 位字组成的数组。一个有一百万个可能成员的集合大约是 16,000 个字，一次并集就是 16,000 次 OR。；只有当成员是小的整数，或者能被编号时，它才管用。布隆过滤器就是建立在它上面的；图搜索中的“已访问”标记和找素数的筛法也是。 | ⚡ 代价：每个成员 O(1)。合并两个有 n 个可能成员的完整集合要 O(n ÷ 64)。 |

<details><summary>伪代码（14 行）</summary>

```text
contains(set, k):
    return bit k of set is on
 
add(set, k):
    switch bit k on
 
intersection(a, b):
    return a AND b
 
union(a, b):
    return a OR b
 
difference(a, b):
    return a AND (NOT b)
```

</details>


### C.14 难题（Hard Problems）

#### 86. P 与 NP（P vs NP）`p-vs-np`

- **步数**：6　**右栏卡片**：step-card、Pseudocode（code-panel）、The round（facts-card）
- **可视化**：Isometric diagram of a graph: 4 nodes standing on the floor, joined by lines

| # | 类型 | 步骤标题 | 讲解要点 | 旁注 |
|---|---|---|---|---|
| 1 | 问题 | 一圈送货路线 | 一辆货车从 A 出发，必须到每个城镇各一次，然后回家。哪种顺序的一圈最便宜？；这听起来像最短路径问题，而那些都很容易。这个是旅行商问题，它可不容易。 | — |
| 2 | 检查 | 检查一个答案很快 | 有人给你一条路线：A、D、B、C，然后回家。它是一圈花费 21 或更少的路线吗？沿着它走，加起来：3 + 2 + 7 + 9 = 21。；沿着路线走一趟就解决了。检查一个给出的答案很快，不管有多少个城镇。 | — |
| 3 | 搜索 | 找出最好的却不快 | 那条路线每次都去最近的城镇，而它不是最好的。沿着外圈走，A、B、C、D，然后回家，花费 4 + 7 + 6 + 3 = 20。；你怎么知道 20 不能被超越？只有把其他每种顺序都排除掉。每种保证得到最佳答案的已知方法，所需时间都会随着城镇的增加而爆炸。 | — |
| 4 | 规模 | 数量爆炸 | 四个城镇只有 3 种不同的环路。每多一个城镇，数量就会成倍增加：五个城镇 12 种，十个城镇 181,440 种。；二十个城镇时有六京种。一台每秒检查十亿条路线的机器大约需要两年。三十个城镇时，所需时间远远超过宇宙的年龄。 | — |
| 5 | 概念 | P 与 NP | P 是能在多项式时间内解出的问题类：n、n²、n³。排序、最短路径、生成树：这门课里几乎所有东西。；NP 是答案能在多项式时间内验证的问题类。“有没有花费 20 或更少的环路？”属于 NP。P 中的一切也都属于 NP。 | ⚠ 未解决：几乎所有人都相信 P ≠ NP。没有人证明过。为此设有一百万美元的奖金。 |
| 6 | 实践中 | 知道什么时候该停止寻找 | NP 中最难的问题叫作 NP 完全问题：其中任何一个有了快速方法，所有问题就都有了快速方法。这个环路问题就是其中之一。；当一个问题被证明是其中之一时，就别再找快速的精确算法了。输入小的话就用回溯或动态规划，或者退而求其次，用一种能很快接近最佳答案的方法。 | 💡 值得了解：前面那张背包表，只有在容量是个小数字时才快。 |

<details><summary>伪代码（10 行）</summary>

```text
check(route, budget):
    total ← add up the roads along the route
    return total ≤ budget          // one pass: quick
 
find_best(towns):
    best ← nothing
    for each order the towns could be visited in:
        if that round trip is cheaper than best:
            best ← that round trip
    return best                    // every order: hopeless
```

</details>

---

## D. 交互模式分析：它怎么教、怎么反馈、怎么连接知识

### D.1 微步骤叙事弧：每课都是一幕「问题 → 演示 → 结果 → 代价」的短剧

529 步的类型标签统计暴露了模板：**Step（操作演示）87 次、Problem（问题引入）58 次、Result（结果收束）58 次、Concept（概念铺垫）37 次**，其余是 Insert/Push/Partition/Backtrack 等具体动作标签。几乎每课都有 Problem 开场和 Result 收尾——不是「知识点罗列」，而是「先让你看见问题，再一步步动手解决，最后看见结果并反思代价」。

- 每步只改变一个状态变量（state 是极小的纯数据对象：`{n:4}`、`{stack:[...],op:'push'}`），认知负荷被切到最小；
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
- **正文显式互引**：Bellman–Ford 开篇即「Dijkstra with one change」；monotonic-queue 联系 sliding-window 与 monotonic-stack；quickselect 复用 quick-sort 的 partition（伪代码注释直接写 `// as in quick sort`）；Big-O 作为第一课成为全站复杂度通用语。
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
4. **8 级模糊搜索 + 步骤级深链 + Recent 续读**：搜索能命中正文关键词并直接跳到那一步（`#/id/n`），空查询显示最近 5 条「Continue at step n」。知识可召回、学习可续接，复习成本极低。
5. **多层进度表征 + 宽松完成判定**：步骤→课→章→总进度四级可视化，到达末步即完成（不考试）。配合统一视觉词汇（工作台可统一「内存格子/指针箭头」视觉语言），让迁移学习和动机维持都变容易。

---

## 附录：数据模板与覆盖率核验

### 课程对象精确结构（从 bundle 执行结果核出）

```text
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
```

### 覆盖率核验
- 课程：**86/86**（basics 27 + structures 32 + techniques 27，与侧栏注册表、翻译字典键集三方一致）
- 步骤：**529/529**，场景创建与卡片实例化 **0 失败**
- 中文：86 课标题、529 步标题/正文/旁注/事实表全部有官方译文（5 个代码标识符标题刻意保留原文）
- 伪代码：82 课全行提取（含行号与缩进）；场景描述 86/86（其中 32 条有官方中文译文）
- 应用功能：A 节 11 组全部来自主 bundle 源码与渲染 DOM 双重证据

### 原始文件清单（research\）
| 文件 | 说明 |
|---|---|
| index-BKyL8mWK.js | 主 bundle（路由/搜索/进度/主题/i18n/步骤引擎） |
| basics-D71IzsaR.js / structures-Cs3hQIWB.js / techniques-x3qS0Y78.js | 3 个课程 chunk（27+32+27 课） |
| scene-BZ2kI7q5.js / scene-CIc0CAPu.js | 2 个等距场景引擎 chunk |
| zh-Hans-{basics,structures,techniques,ui}-*.js | 官方简体中文翻译（86 课全覆盖 + UI 396 条） |
| app-rendered.html | jsdom 渲染的完整应用 DOM（功能取证） |
| extract.mjs / postprocess.mjs | 可复现提取脚本 |
| algolab-courses.json | 全量机器可读数据（英中双语） |
