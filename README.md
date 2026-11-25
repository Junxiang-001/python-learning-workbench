# Python 学习工作台

一个**零依赖、零构建**的浏览器端 Python 学习应用：双击 `index.html` 就能用，不联网也能练（视频需要联网）。

- **互动课堂**（每章核心）：Algo Lab 式逐步交互——读讲解 → 看代码 → 先猜一猜 → 运行看看（代码逐行高亮与输出同步揭示）→ 观察点 → 下一步。18 章 93 步 76 个预测问答，全部代码经真实解释器校验。跑过的步骤复习时直接呈现结果，不依赖视频
- **章节学习**：每章一条四步流水线——互动课堂 → 拆记忆包 → 做练习 → 记笔记，做完一步亮一个 ✓；视频降为选学加餐
- **本章视频**（选学）：B 站「零基础财务 Python」164 节按章切好，页内直接看；装饰器/递归/正则/SQL 缺口配了补充视频
- **练习场**：浏览器里真实执行 Python，真的报错、真的输出（不是正则猜对错）；运行后可「回放执行」——代码逐行高亮与输出同步揭示（真实执行轨迹，不是假动画）；通关后「下一题」直接指引
- **今日复习**：先自己想再看答案，按遗忘曲线（1/3/7/15 天）排期
- **思维导图 / 速查 / 番茄钟**：路线与元信息随查随用

定位：这是一个工作台，不是一门课——每天跑通一件具体的小事。

## 怎么跑测试

需要 Node.js 18+（用到内置 `node:test`）：

```bash
node --test
```

全绿才能提交。测试覆盖：备份/恢复、88 道练习题与参考答案、37 张复习卡片排期、18 章视频映射、18 章互动课堂（93 步代码真实运行 + 输出逐字一致 + 预测问答合法）、pyexec 语法回归、执行轨迹。

浏览器级冒烟测试（jsdom 真实加载 index.html 跑全部脚本，50 项断言，含互动课堂全流程与布局回归）：

```bash
cd research && npm install   # 仅首次，jsdom 只装在 research/，不进应用
node research/smoke.cjs
```

互动课堂内容校验（内容作者迭代用，真实运行每步代码并比对输出）：

```bash
node tools/check-lessons.cjs research/lessons-drafts/part1.json   # 校验单份草稿
node tools/build-lessons.js                                       # 合并草稿 → data-lessons.js
node tools/check-lessons.cjs                                      # 校验合并后的完整数据
```

## 目录说明

| 路径 | 内容 |
|---|---|
| `index.html` | 入口页（双击打开） |
| `app.js` | 应用主控、视图切换、章节学习（互动课堂 + 视频选学 + 四步指南） |
| `lesson.js` | 互动课堂引擎（逐步交互：读→猜→运行→观察，续读/进度持久化） |
| `pyexec.js` | 浏览器内 Python 执行器（被页面与 Node 测试共用） |
| `exercises.js` / `exercises-bank.js` | 练习场逻辑 / 题库数据（88 题，18 章全覆盖） |
| `data-lessons.js` | 互动课堂内容（生成文件，`node tools/build-lessons.js` 重建） |
| `data-videos.js` | 章节视频映射（生成文件，`node tools/build-videos.js` 重建） |
| `review.js`、`method.js`、`fun.js` | 复习排期、学习方法、彩蛋 |
| `data-*.js` | 思维导图 / 内容 / 记忆数据 |
| `tools/` | 题库、视频、课堂构建与校验脚本（`build-bank.js` 由 MBPP 数据生成题库） |
| `tools/mbpp/` | MBPP 基准数据集（题库原料） |
| `research/` | 课程调研：B 站分P数据、Algo Lab 全站提取报告（86 课 529 步）、课堂草稿 `lessons-drafts/` |

## 开发约定

1. **零构建约束**：不引入打包器、框架、npm 依赖；脚本一律普通 `<script>` 标签（保证 `file://` 双击可用）
2. **缓存戳**：改动 `js/css` 后把 `index.html` 里对应 `?v=` 日期戳更新一下，避免浏览器拿旧缓存
3. **渐进拆分**：改到哪个大文件，才把其中独立逻辑块拆成新文件；每次拆分单独提交
4. **提交前**必须 `node --test` 全绿；意外发现先报告，不擅自扩大改动范围
5. 排查报错先看 [排查手册](docs/排查手册.md)
6. **出题边界**：浏览器解释器不支持 `@装饰器`/`super()`/`re`/`with`/文件读写/`del`——相关章节练等价写法或数据准备，真实环境写法在题目概念里讲清（探测脚本：`tools/probe-pyexec.cjs`）
7. **课堂内容**：改 `research/lessons-drafts/part*.json` 草稿 → `node tools/build-lessons.js` 合并 → `node tools/check-lessons.cjs` 校验（每步代码真实运行、输出逐字一致才算过）。每步讲解 ≤220 字、代码 ≤12 行，五岁孩童语言；受限章节（文件/正则/SQL/可视化）必须诚实声明真实操作去本地跑
