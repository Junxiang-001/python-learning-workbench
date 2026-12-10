const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const PyExec = require(path.join(__dirname, '..', 'pyexec.js'));

function run(code) {
  return PyExec.run(code);
}

function assertOutput(code, expected) {
  const result = run(code);
  assert.equal(result.error, null, result.error ? JSON.stringify(result.error) : '');
  assert.equal(result.stdout, expected);
}

function assertError(code, type, expectedStdout) {
  const result = run(code);
  assert.equal(result.ok, false);
  assert.equal(result.error && result.error.type, type, JSON.stringify(result));
  if (expectedStdout !== undefined) assert.equal(result.stdout, expectedStdout);
}

test('function assignment is local, while global and nonlocal opt out', () => {
  assertOutput(`x = "global"
def f():
    x = "local"
    return x
print(f())
print(x)`, 'local\nglobal');

  assertOutput(`x = 0
def f():
    global x
    x = 1
f()
print(x)`, '1');

  assertOutput(`def outer():
    x = 0
    def inner():
        x = 1
    inner()
    return x
print(outer())`, '0');

  assertOutput(`def outer():
    x = 0
    def inner():
        nonlocal x
        x = 1
    inner()
    return x
print(outer())`, '1');
});

test('default arguments evaluate once at definition time and share mutable defaults', () => {
  assertOutput(`value = 1
def f(arg=value):
    return arg
value = 2
print(f())`, '1');

  assertOutput(`def f(items=[]):
    items.append(1)
    return items
print(f())
print(f())`, '[1]\n[1, 1]');
});

test('chained comparisons use each middle operand once and short circuit', () => {
  assertOutput(`print(1 < 2 < 3)
print(1 < 2 > 3)
print(3 > 2 > 1)
print(1 == 1 == 1)`, 'True\nFalse\nTrue\nTrue');

  assertOutput(`def middle():
    print("evaluated")
    return 2
print(3 < 2 < middle())`, 'False');
});

test('dictionary keys treat booleans and equal numbers as the same key', () => {
  assertOutput(`d = {True: "bool", 1: "int"}
print(len(d))
print(d[1])
print(1 in d)
print(d)
d[False] = "zero"
print(d[0])
print(len(d))`, "1\nint\nTrue\n{True: 'int'}\nzero\n2");
});

test('for else runs only without break', () => {
  assertOutput(`for i in range(3):
    if i == 1:
        break
else:
    print("for else")
print("after break")
for i in range(2):
    pass
else:
    print("for completed")`, 'after break\nfor completed');
});

test('while else runs only without break', () => {
  assertOutput(`n = 0
while n < 3:
    n += 1
    if n == 2:
        break
else:
    print("while else")
print("after break")
while n < 3:
    n += 1
else:
    print("while completed")`, 'after break\nwhile completed');
});

test('try else errors bypass sibling handlers and finally runs once', () => {
  assertError(`try:
    print("body")
except Exception:
    print("caught")
else:
    print(1 / 0)
finally:
    print("finally")`, 'ZeroDivisionError', 'body\nfinally');
});

test('finally is not duplicated for an unhandled exception', () => {
  assertError(`try:
    print("body")
    print(1 / 0)
finally:
    print("finally")`, 'ZeroDivisionError', 'body\nfinally');
});

test('range rejects huge lengths before materializing the sequence', () => {
  const script = `const PyExec = require(${JSON.stringify(path.join(__dirname, '..', 'pyexec.js'))});
const result = PyExec.run('range(1000000000)');
process.stdout.write(JSON.stringify(result));`;
  const child = spawnSync(process.execPath, ['-e', script], {
    encoding: 'utf8',
    timeout: 1500,
    maxBuffer: 1024 * 1024,
  });
  assert.equal(child.error, undefined, child.error && child.error.message);
  assert.equal(child.status, 0, child.stderr);
  const result = JSON.parse(child.stdout);
  assert.equal(result.error && result.error.type, 'MemoryError');
});

test('string and list repetition have allocation limits', () => {
  assertError('"a" * 1000000', 'MemoryError');
  assertError('[1] * 1000000', 'MemoryError');
  assertOutput('print("ab" * 3)\nprint([1] * 2)', 'ababab\n[1, 1]');
});

// ---- 漏冒号：报错指向「语句头」那一行，并给出针对这一处的修法 ----
test('a missing colon is reported on the header line, not on the next statement', () => {
  // 第二行的 if 没有冒号。以前报在第 3 行（程序读到 print 才发现不对），孩子会去改 print。
  const cases = [
    ['x = 1\nif x > 1\n    print("big")\nprint("done")', 2],
    ['for i in range(3)\n    print(i)\n', 1],
    ['def f(x)\n    return x\n', 1],
    ['class A\n    pass\n', 1],
    ['while True\n    break\n', 1],
    ['if x == 1:\n    pass\nelse\n    pass\n', 3],
    ['x = 2\nif (x > 1\n        and y)\n    pass\n', 3],   // 语句头自己折行了：冒号该在头部的最后一行（第 3 行），不是 if 所在的第 2 行
  ];
  for (const [code, line] of cases) {
    const r = run(code);
    assert.equal(r.ok, false, code);
    assert.equal(r.error && r.error.type, 'SyntaxError', JSON.stringify(r.error));
    assert.equal(r.error.line, line, `${JSON.stringify(r.error)} in ${JSON.stringify(code)}`);
    assert.match(r.error.message, /英文冒号/);
    assert.match(r.error.hint, /英文冒号 :（不是中文的 ：）/, JSON.stringify(r.error));
  }
  // 下一条语句隔了几行才出现：提示里点明「程序是在第 N 行才发现的，但要改的是上面这一行」
  // （第 3、4 行是空行，print 在第 5 行）
  const r2 = run('x = 1\nif x > 1\n\n\n    print("big")');
  assert.equal(r2.error.line, 2);
  assert.match(r2.error.hint, /第 5 行才发现/);
  // 冒号没漏的代码不受影响
  assertOutput('x = 2\nif x > 1:\n    print("big")\nprint("done")', 'big\ndone');
  // 两种情况不该说「程序读到了第 N 行」：后面已经没有别的语句；或者下一句就写在同一行
  const tail = run('x = 1\nif x > 1');
  assert.equal(tail.error.line, 2);
  assert.doesNotMatch(tail.error.hint, /才发现/);
  const sameLine = run('x = 1\nif x > 1 print("big")\n');
  assert.equal(sameLine.error.line, 2);
  assert.doesNotMatch(sameLine.error.hint, /才发现/);
});
