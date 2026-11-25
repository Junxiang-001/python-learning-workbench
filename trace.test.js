/* 执行轨迹测试：node trace.test.js
 * 验证 pyexec 的 trace 选项产出真实、有序、与输出同步的执行轨迹。 */
const { test } = require('node:test');
const assert = require('node:assert');
const PyExec = require('./pyexec.js');

test('trace 记录每条语句的行号与输出进度', () => {
  const code = 'x = 1\nprint(x)\nx = 2\nprint(x)\n';
  const r = PyExec.run(code, { trace: true });
  assert.ok(r.ok);
  assert.ok(Array.isArray(r.trace) && r.trace.length === 4);
  assert.deepEqual(r.trace.map(e => e.line), [1, 2, 3, 4]);
  // 输出进度单调不减，且与 raw 对应
  for (let i = 1; i < r.trace.length; i++) assert.ok(r.trace[i].out >= r.trace[i - 1].out);
  assert.equal(r.trace[0].out, 0);           // 赋值不产出输出
  assert.equal(r.trace[1].out, 2);           // print(1) → "1\n"
  assert.equal(r.trace[3].out, r.raw.length); // 最后一条语句后输出完整
});

test('循环体语句按真实执行顺序重复记录', () => {
  const code = 'for i in range(3):\n    print(i)\n';
  const r = PyExec.run(code, { trace: true });
  assert.ok(r.ok);
  // for 语句本身 + 3 次循环体
  assert.ok(r.trace.length >= 4);
  const bodyLines = r.trace.filter(e => e.line === 2);
  assert.equal(bodyLines.length, 3);
  assert.deepEqual(bodyLines.map(e => e.out), [2, 4, 6]);
});

test('函数调用时记录函数体内语句', () => {
  const code = 'def f():\n    print("in")\nf()\n';
  const r = PyExec.run(code, { trace: true });
  assert.ok(r.ok);
  assert.ok(r.trace.some(e => e.line === 2)); // 函数体真的执行了
});

test('出错时轨迹停在出错语句之前', () => {
  const code = 'print("a")\nprint(1/0)\nprint("b")\n';
  const r = PyExec.run(code, { trace: true });
  assert.ok(!r.ok);
  assert.ok(r.trace.length >= 1);
  assert.ok(r.trace.every(e => e.line <= 2)); // 第 3 行没执行到
  assert.equal(r.trace[r.trace.length - 1].out, 2); // "a\n" 已产出
});

test('不开 trace 时返回 null，不影响原有行为', () => {
  const r = PyExec.run('print(1)');
  assert.equal(r.trace, null);
  assert.equal(r.stdout, '1');
  assert.ok(r.uses.print >= 1);
});

test('死循环保护下轨迹有上限', () => {
  const r = PyExec.run('while True:\n    pass\n', { trace: true });
  assert.ok(!r.ok);
  assert.ok(r.trace.length <= 4000);
});

console.log('trace 测试由 node --test 执行');