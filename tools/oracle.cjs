/* 对照真实 Python 跑同一段代码，列出浏览器解释器与 CPython 的差异。
 * 用法：node tools/oracle.cjs            （只打印不一致的）
 *       node tools/oracle.cjs --all      （全部打印）
 *       node tools/oracle.cjs --only=名字  （只跑某一条）
 * 真实 Python 路径可用环境变量 REAL_PY 覆盖。 */
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const PyExec = require('../pyexec.js');

const REAL_PY = process.env.REAL_PY || 'C:\\Python314\\python.exe';

/* 每条：name / code（会 print 结果，stdout 即标准答案） */
const CASES = [
  ['isinstance-int', 'print(isinstance(1, int))'],
  ['isinstance-str', 'print(isinstance("a", str))'],
  ['isinstance-bool-int', 'print(isinstance(True, int))'],
  ['isinstance-float', 'print(isinstance(1.5, float))'],
  ['isinstance-list', 'print(isinstance([1], list))'],
  ['isinstance-none', 'print(isinstance(None, type(None)))'],
  ['isinstance-class', 'class A:\n    pass\nprint(isinstance(A(), A))'],
  ['isinstance-subclass', 'class A:\n    pass\nclass B(A):\n    pass\nprint(isinstance(B(), A))'],
  ['issubclass', 'print(issubclass(bool, int))\nprint(issubclass(int, object))'],
  ['type-print', 'print(type(1))\nprint(type(1.5))\nprint(type("a"))\nprint(type([1]))\nprint(type((1,)))\nprint(type({}))\nprint(type(set()))\nprint(type(True))\nprint(type(None))'],
  ['type-is', 'print(type(1) is int)\nprint(type(1) == int)'],
  ['bigint-pow', 'print(2**64)'],
  ['bigint-fact', 'def f(n):\n    r = 1\n    for i in range(2, n + 1):\n        r *= i\n    return r\nprint(f(30))'],
  ['bigint-literal', 'print(18446744073709551616 + 1)'],
  ['bigint-div', 'print(10**30 // 7)\nprint(10**30 % 7)'],
  ['bigint-mixed', 'print(10**30 + 0.5)\nprint(10**30 / 2)'],
  ['bigint-negpow', 'print(2 ** -1)'],
  ['bigint-cmp', 'print(2**64 > 2**63)\nprint(2**64 == 2**64)'],
  ['bigint-str', 'print(str(2**70))\nprint(repr(2**70))'],
  ['bigint-int', 'print(int("123456789012345678901234567890"))'],
  ['bigint-fmt', 'print(f"{2**64:,}")\nprint(f"{2**64:d}")'],
  ['bigint-bin', 'print(bin(2**64))\nprint(hex(255))'],
  ['bigint-bitlength', 'print((2**64).bit_length())'],
  ['bigint-index', 'a = [1, 2, 3]\nprint(a[1])'],
  ['bigint-sort', 'print(sorted([2**64, 1, 2**63]))'],
  ['bool-add', 'print(True + True)\nprint(True * 5)\nprint(False + 1)'],
  ['bool-cmp', 'print(True == 1)\nprint(False == 0)\nprint(True > 0)\nprint(1 < True)'],
  ['bool-int', 'print(int(True))\nprint(sum([True, True, False]))'],
  ['bool-fmt', 'print(f"{True}")\nprint(str(True))'],
  ['bytes-type', 'print(type(b"ab"))'],
  ['bytes-repr', 'print(b"ab")'],
  ['bytes-index', 'print(b"ab"[0])\nprint(len(b"ab"))'],
  ['bytes-decode', 'print(b"ab".decode())'],
  ['bytes-in', 'print(b"a" in b"ab")'],
  ['dunder-str', 'class A:\n    def __str__(self):\n        return "S"\nprint(A())'],
  ['dunder-str-fstring', 'class A:\n    def __str__(self):\n        return "S"\nprint(f"{A()}")'],
  ['dunder-repr', 'class A:\n    def __repr__(self):\n        return "R"\nprint(A())\nprint(repr(A()))'],
  ['dunder-str-list', 'class A:\n    def __repr__(self):\n        return "R"\nprint([A()])'],
  ['dunder-str-str', 'class A:\n    def __str__(self):\n        return "S"\nprint(str(A()))'],
  ['fstring-debug', 'x = 1\nprint(f"{x=}")'],
  ['fstring-debug-expr', 'x = 1\nprint(f"{x + 1=}")'],
  ['fstring-debug-str', 's = "a"\nprint(f"{s=}")'],
  ['fstring-debug-spec', 'x = 1\nprint(f"{x=:>5}")'],
  ['walrus', 'if (n := 10) > 5:\n    print(n)'],
  ['walrus-while', 'n = 0\nwhile (n := n + 1) < 3:\n    print(n)'],
  ['semicolon', 'a = 1; b = 2\nprint(a + b)'],
  ['semicolon-print', 'print(1); print(2)'],
  ['taberror', 'if True:\n\tprint(1)\n        print(2)'],
  ['del-index', 'a = [1, 2, 3]\ndel a[0]\nprint(a)'],
  ['del-dict', 'd = {"x": 1, "y": 2}\ndel d["x"]\nprint(d)'],
  ['del-name', 'x = 1\ndel x\nprint("gone")'],
  ['del-slice', 'a = [1, 2, 3, 4]\ndel a[1:3]\nprint(a)'],
  ['del-attr', 'class A:\n    pass\na = A()\na.x = 1\ndel a.x\nprint(hasattr(a, "x"))'],
  ['del-multi', 'a = [1, 2]\nb = [3]\ndel a[0], b[0]\nprint(a, b)'],
  ['super-init', 'class A:\n    def __init__(self, x):\n        self.x = x\nclass B(A):\n    def __init__(self, x, y):\n        super().__init__(x)\n        self.y = y\nb = B(1, 2)\nprint(b.x, b.y)'],
  ['super-method', 'class A:\n    def hi(self):\n        return "A"\nclass B(A):\n    def hi(self):\n        return "B" + super().hi()\nprint(B().hi())'],
  ['decorator', 'def bold(fn):\n    def wrap():\n        return "**" + fn() + "**"\n    return wrap\n@bold\ndef say():\n    return "hi"\nprint(say())'],
  ['decorator-args', 'def deco(n):\n    def mid(fn):\n        def wrap():\n            return fn() * n\n        return wrap\n    return mid\n@deco(3)\ndef f():\n    return "x"\nprint(f())'],
  ['classmethod', 'class C:\n    n = 0\n    @classmethod\n    def bump(cls):\n        cls.n += 1\n        return cls.n\nprint(C.bump())\nprint(C.bump())'],
  ['staticmethod', 'class C:\n    @staticmethod\n    def add(a, b):\n        return a + b\nprint(C.add(2, 3))\nprint(C().add(2, 3))'],
  ['with-custom', 'class CM:\n    def __enter__(self):\n        print("enter")\n        return 7\n    def __exit__(self, t, v, tb):\n        print("exit")\n        return False\nwith CM() as x:\n    print(x)'],
  ['with-exc', 'class CM:\n    def __enter__(self):\n        return 1\n    def __exit__(self, t, v, tb):\n        print("closed")\n        return False\ntry:\n    with CM() as x:\n        raise ValueError("boom")\nexcept ValueError as e:\n    print("caught", e)'],
  ['builtin-map', 'print(list(map(str, [1, 2])))'],
  ['builtin-filter', 'print(list(filter(lambda x: x > 1, [1, 2, 3])))'],
  ['builtin-divmod', 'print(divmod(7, 2))\nprint(divmod(-7, 2))'],
  ['builtin-bin-hex', 'print(bin(5))\nprint(hex(255))\nprint(oct(8))'],
  ['builtin-dir', 'print("append" in dir([]))'],
  ['builtin-id', 'a = [1]\nprint(id(a) == id(a))'],
  ['builtin-help', 'help(print)'],
  ['builtin-pow', 'print(pow(2, 10))\nprint(pow(2, 10, 1000))'],
  ['builtin-callable', 'print(callable(print))\nprint(callable(1))'],
  ['builtin-hasattr', 'print(hasattr([], "append"))\nprint(hasattr([], "nope"))'],
  ['builtin-getattr', 'print(getattr([], "append") is not None)'],
  ['int-base', 'print(int("ff", 16))\nprint(int("101", 2))\nprint(int("z", 36))'],
  ['int-base-underscore', 'print(int("1_000"))'],
  ['json-dumps', 'import json\nprint(json.dumps({"a": 1, "b": [1, 2]}))'],
  ['json-loads', 'import json\nd = json.loads(\'{"a": 1}\')\nprint(d["a"])'],
  ['str-splitlines', 'print("a\\nb".splitlines())'],
  ['math-more', 'import math\nprint(math.log(math.e))\nprint(math.factorial(5))\nprint(math.gcd(12, 18))\nprint(math.floor(-1.5))'],
  ['fstring-nested', 'd = {"k": "v"}\nprint(f"{d[\'k\']}")'],
  ['str-format-spec', 'print(format(3.14159, ".2f"))'],
  ['round-half', 'print(round(2.5))\nprint(round(3.5))\nprint(round(2.675, 2))'],
  ['negative-mod', 'print(-7 % 3)\nprint(-7 // 3)\nprint(7 % -3)'],
  ['int-div-float', 'print(7 / 2)\nprint(7 // 2)\nprint(-7 / 2)'],
  ['large-range', 'print(len(range(10)))'],
  ['deep-recursion', 'def f(n):\n    if n == 0:\n        return 0\n    return f(n - 1)\nprint(f(100))'],
  ['star-args', 'def f(*a, **k):\n    return len(a) + len(k)\nprint(f(1, 2, x=3))'],
  ['generator-sum', 'print(sum(x * 2 for x in range(4)))'],
  ['try-finally-return', 'def f():\n    try:\n        return 1\n    finally:\n        print("fin")\nprint(f())'],
  ['exception-hierarchy', 'try:\n    1 / 0\nexcept Exception as e:\n    print("caught")'],
  ['list-of-str-join', 'print(", ".join(["a", "b"]))'],
  ['dict-order', 'd = {}\nd["b"] = 1\nd["a"] = 2\nprint(list(d.keys()))'],
  ['set-ops', 'print(sorted({1, 2} | {3}))\nprint(sorted({1, 2} & {2}))\nprint(sorted({1, 2} - {2}))'],
  ['slice-neg', 'a = [1, 2, 3, 4, 5]\nprint(a[::-1])\nprint(a[-2:])\nprint(a[1:4:2])'],
  ['nested-comp', 'print([[y for y in range(x)] for x in range(3)])'],
  ['lambda-sort', 'print(sorted([("b", 2), ("a", 1)], key=lambda p: p[1]))'],
  ['str-methods', 'print("a,b".split(","))\nprint(" ab ".strip())\nprint("ab".find("z"))\nprint("ab".replace("a", "c"))'],
  ['multiple-assign', 'a, b = 1, 2\na, b = b, a\nprint(a, b)'],
  ['aug-assign', 'x = 5\nx //= 2\nx **= 2\nprint(x)'],
  ['chained-cmp', 'print(1 < 2 < 3)\nprint(1 < 2 > 3)'],
  ['bool-op', 'print(0 or "x")\nprint(1 and 2)\nprint(not [])'],
  ['none-cmp', 'x = None\nprint(x is None)\nprint(x == None)'],
  ['tuple-one', 'print((1,))\nprint(())'],
  ['empty-set-repr', 'print(set())'],
  ['float-repr', 'print(1.0)\nprint(0.1 + 0.2)\nprint(1e16)\nprint(1e-5)'],
  ['div-zero', 'print(1 / 0)'],
  ['unhashable-key', 'd = {}\nd[[1]] = 1'],
  ['index-error', 'a = [1]\nprint(a[5])'],
  ['key-error', 'd = {}\nprint(d["x"])'],
  ['name-error', 'print(undefined_thing)'],
  ['attr-error', 'print("a".nope())'],
  ['type-error-str-int', 'print("a" + 1)'],
];

function realPython(code) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oracle-'));
  const file = path.join(dir, 'snippet.py');
  fs.writeFileSync(file, code, 'utf8');
  const r = spawnSync(REAL_PY, ['-X', 'utf8', file], { encoding: 'utf8', timeout: 20000 });
  fs.rmSync(dir, { recursive: true, force: true });
  if (r.error) return { ok: false, out: '', err: 'SPAWN: ' + r.error.message };
  // 真实 Python 的 traceback 最后一行是 `TypeError: xxx`
  const err = (r.stderr || '').trim().split('\n').filter(Boolean).pop() || '';
  // Windows 上的 Python 用 \r\n 换行；统一成 \n 再比，否则每一条都误报不一致。
  const out = (r.stdout || '').replace(/\r\n/g, '\n').replace(/\n$/, '');
  return { ok: r.status === 0, out, err };
}

function browser(code) {
  const r = PyExec.run(code);
  return {
    ok: r.ok,
    out: r.stdout,
    err: r.error ? `${r.error.type}: ${r.error.message}` : '',
  };
}

/* 内部错误（解释器自己崩了）必须单独标出来：这类最要命，孩子看到的是平台的 bug */
function isInternal(err) {
  return /解释器内部出错了/.test(err) || /Maximum call stack/.test(err);
}

const args = process.argv.slice(2);
const showAll = args.includes('--all');
const only = (args.find(a => a.startsWith('--only=')) || '').slice(7);

let bad = 0, internal = 0, total = 0;
const rows = [];
for (const [name, code] of CASES) {
  if (only && !name.includes(only)) continue;
  total++;
  const want = realPython(code);
  const got = browser(code);
  let verdict = 'OK';
  if (want.ok !== got.ok) verdict = 'DIFF';
  else if (want.ok && want.out !== got.out) verdict = 'DIFF';
  else if (!want.ok && !got.ok) {
    const wantType = (want.err.split(':')[0] || '').trim();
    const gotType = (got.err.split(':')[0] || '').trim();
    if (wantType !== gotType) verdict = 'DIFF';
  }
  if (verdict === 'DIFF') bad++;
  if (isInternal(got.err)) internal++;
  rows.push({ name, verdict, want, got, code });
}

for (const row of rows) {
  if (!showAll && row.verdict === 'OK') continue;
  const flag = row.verdict === 'OK' ? '  ok ' : ' DIFF';
  console.log(`${flag} ${row.name}`);
  if (row.verdict !== 'OK') {
    console.log(`      code: ${JSON.stringify(row.code)}`);
    console.log(`      真实 Python: ${row.want.ok ? JSON.stringify(row.want.out) : row.want.err}`);
    console.log(`      浏览器解释器: ${row.got.ok ? JSON.stringify(row.got.out) : row.got.err}`);
  }
}

console.log(`\n共 ${total} 条，不一致 ${bad} 条，内部错误 ${internal} 条。`);
process.exit(bad ? 1 : 0);
