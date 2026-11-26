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

/* ---- 行范围：回放靠 line..end 决定「亮哪几行」 ---- */

test('多行语句整段算一步：从起始行亮到末行', () => {
  const code = 'rows = [\n    {"姓名": "小明"},\n    {"姓名": "小红"},\n]\nprint("共", len(rows), "行")\n';
  const r = PyExec.run(code, { trace: true });
  assert.ok(r.ok);
  assert.deepEqual(r.trace.map(e => [e.line, e.end]), [[1, 4], [5, 5]]);
});

test('块语句先记语句头（亮到冒号那一行），身体轮到执行时再逐条记', () => {
  const code = 'total = 0\nfor i in range(2):\n    total = total + i\nprint(total)\n';
  const r = PyExec.run(code, { trace: true });
  assert.ok(r.ok);
  assert.deepEqual(r.trace.map(e => [e.line, e.end]), [[1, 1], [2, 2], [3, 3], [3, 3], [4, 4]]);
  assert.equal(r.trace[1].out, 0); // 语句头记在身体之前，这时还没有输出
});

test('轨迹的行范围永远落在代码行数之内', () => {
  const samples = [
    'for x in (\n    1,\n    2\n):\n    print(x)\n',                                   // 多行 for 头
    'x = 2\nif x == 1:\n    print("一")\nelif x == 2:\n    print("二")\nelse:\n    print("其他")\n', // elif / else
    'def add(a, b):\n    return a + b\n\nprint(add(\n    1,\n    2\n))\n',               // def + 多行调用
    'try:\n    print(1 / 0)\nexcept ZeroDivisionError as e:\n    print("抓到", e)\nfinally:\n    print("收尾")\n',
    'while True:\n    break\n',                                                       // 块里只有一条
  ];
  for (const code of samples) {
    const r = PyExec.run(code, { trace: true });
    assert.ok(r.ok, code);
    const total = code.replace(/\n$/, '').split('\n').length;
    assert.ok(r.trace.length > 0, '无轨迹');
    for (const e of r.trace) {
      assert.ok(Number.isInteger(e.line) && e.line >= 1 && e.end >= e.line && e.end <= total,
        `${JSON.stringify(e)} 超出了 ${total} 行的代码`);
    }
  }
});

test('块语句自己出错时，行号是语句头那一行（和 Python 一致）', () => {
  const a = PyExec.run('print("开始")\nfor x in 5:\n    print(x)\n', { trace: true });
  assert.ok(!a.ok);
  assert.equal(a.error.line, 2);
  const b = PyExec.run('n = 0\nwhile n < 3:\n    n = n * 0\n', { trace: true });
  assert.ok(!b.ok);
  assert.equal(b.error.line, 2);
});

console.log('trace 测试由 node --test 执行');