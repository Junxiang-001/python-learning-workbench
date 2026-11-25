/* 互动课堂内容测试：node --test lessons.test.js
 * 底线断言：18 章全覆盖、每步代码真实运行成功、out 逐字一致、预测问答合法。
 * 与 tools/check-lessons.cjs 同源逻辑（后者供内容作者迭代用，本文件进测试套件）。
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = __dirname;
const ctx = { console };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'pyexec.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'data-content.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'data-lessons.js'), 'utf8'), ctx);
const ALL_CH = vm.runInContext('CHAPTERS.map(c => c.id)', ctx);
const LESSONS = vm.runInContext('LESSONS', ctx);

test('18 章全覆盖，每章 3–6 步', () => {
  for (const ch of ALL_CH) {
    assert.ok(LESSONS[ch], `${ch} 缺课堂内容`);
    const n = LESSONS[ch].steps.length;
    assert.ok(n >= 3 && n <= 6, `${ch} 步数 ${n} 超出 3–6`);
  }
});

test('每步代码真实运行成功且输出逐字一致（三重同步不撒谎）', () => {
  let steps = 0;
  for (const ch of ALL_CH) {
    LESSONS[ch].steps.forEach((s, i) => {
      steps++;
      const r = ctx.PyExec.run(s.code, { inputs: s.inputs || [], trace: true });
      assert.ok(r.ok, `${ch} 第${i + 1}步运行失败: ${r.error && r.error.type} ${r.error && r.error.message}`);
      assert.equal(r.stdout, s.out, `${ch} 第${i + 1}步 out 与真实输出不符`);
      assert.ok(r.trace && r.trace.length > 0, `${ch} 第${i + 1}步无执行轨迹`);
    });
  }
  assert.ok(steps >= 60, `总步数 ${steps} 过少`);
});

test('讲解字段完整且粒度合规（五岁孩童标准）', () => {
  for (const ch of ALL_CH) {
    for (const [i, s] of LESSONS[ch].steps.entries()) {
      assert.ok(typeof s.t === 'string' && s.t.length >= 2 && s.t.length <= 20, `${ch}#${i} 标题`);
      assert.ok(typeof s.say === 'string' && s.say.length >= 15 && s.say.length <= 220, `${ch}#${i} 讲解`);
      assert.ok(typeof s.watch === 'string' && s.watch.length >= 8 && s.watch.length <= 150, `${ch}#${i} 观察点`);
      assert.ok(s.code.split('\n').length <= 12, `${ch}#${i} 代码超 12 行`);
    }
  }
});

test('预测问答合法：每章至少 2 个，答案下标有效', () => {
  for (const ch of ALL_CH) {
    const asks = LESSONS[ch].steps.filter(s => s.ask);
    assert.ok(asks.length >= 2, `${ch} 预测问答不足 2 个`);
    for (const s of asks) {
      assert.ok(s.ask.q && s.ask.q.trim(), `${ch} 问答缺问题`);
      assert.ok(s.ask.options.length >= 2 && s.ask.options.length <= 4, `${ch} 选项数`);
      assert.ok(Number.isInteger(s.ask.a) && s.ask.a >= 0 && s.ask.a < s.ask.options.length, `${ch} 答案下标`);
    }
  }
});

test('浏览器受限章节诚实声明（文件/正则/SQL/可视化）', () => {
  for (const ch of ['ch10', 'ch15', 'ch16', 'ch17']) {
    const text = LESSONS[ch].steps.map(s => s.say + s.watch).join('') + (LESSONS[ch].intro || '');
    assert.ok(/本地|终端|数据库里/.test(text), `${ch} 应说明真实操作要去本地/终端/数据库跑`);
  }
});

test('关键教学锚点抽查', () => {
  assert.ok(LESSONS.ch01.steps[0].code.includes('print'), 'ch01 第一步从 print 开始');
  assert.ok(LESSONS.ch05.steps.some(s => s.code.includes('break') && s.code.includes('continue')), 'ch05 有 break/continue 对比步');
  assert.ok(LESSONS.ch14.steps.some(s => /=\s*\w+\(\w+\)/.test(s.code) && !s.code.includes('@')), 'ch14 装饰器用手动赋值而非 @');
});