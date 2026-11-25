/* 探测 pyexec 解释器能力边界：node tools/probe-pyexec.cjs */
const { run } = require('../pyexec.js');
const probes = {
  '递归阶乘': 'def fact(n):\n    if n <= 1:\n        return 1\n    return n * fact(n - 1)\nprint(fact(5))',
  '闭包': 'def outer(x):\n    def inner(y):\n        return x + y\n    return inner\nf = outer(10)\nprint(f(5))',
  '手动装饰': 'def bold(fn):\n    def wrap():\n        return "**" + fn() + "**"\n    return wrap\ndef say():\n    return "hi"\nsay = bold(say)\nprint(say())',
  '@装饰器': 'def bold(fn):\n    def wrap():\n        return "**" + fn() + "**"\n    return wrap\n@bold\ndef say():\n    return "hi"\nprint(say())',
  '类继承': 'class A:\n    def __init__(self, x):\n        self.x = x\n    def hello(self):\n        return "A" + str(self.x)\nclass B(A):\n    def hello(self):\n        return "B" + str(self.x)\nb = B(3)\nprint(b.hello())',
  'super': 'class A:\n    def __init__(self, x):\n        self.x = x\nclass B(A):\n    def __init__(self, x, y):\n        super().__init__(x)\n        self.y = y\nb = B(1, 2)\nprint(b.x + b.y)',
  'classmethod': 'class C:\n    n = 0\n    @classmethod\n    def bump(cls):\n        cls.n += 1\n        return cls.n\nC.bump()\nprint(C.bump())',
  'staticmethod': 'class C:\n    @staticmethod\n    def add(a, b):\n        return a + b\nprint(C.add(2, 3))',
  '__str__': 'class P:\n    def __init__(self, n):\n        self.n = n\n    def __str__(self):\n        return "P(" + str(self.n) + ")"\nprint(P(7))',
  'import math': 'import math\nprint(math.sqrt(16))',
  'from math': 'from math import sqrt\nprint(sqrt(16))',
  're模块': 'import re\nprint(re.findall(r"\\d+", "a1b22"))',
  'with语句': 'with open("x.txt") as f:\n    pass',
  '*args': 'def total(*args):\n    return sum(args)\nprint(total(1, 2, 3))',
  '**kwargs': 'def show(**kw):\n    return kw.get("a", 0)\nprint(show(a=9))',
  'lambda排序': 'pairs = [("b", 2), ("a", 1)]\nprint(sorted(pairs, key=lambda p: p[1]))',
  '字典推导式': 'print({x: x * x for x in range(1, 4)})',
  '字符串split': 'line = "张三,8000,财务部"\nparts = line.split(",")\nprint(parts[0], parts[1])',
  'enumerate': 'for i, x in enumerate(["a", "b"]):\n    print(i, x)',
  'zip': 'for a, b in zip([1, 2], ["x", "y"]):\n    print(a, b)',
  'f-string嵌套格式': 'n = 1234.5678\nprint(f"{n:,.2f}")',
  '异常自定义': 'class MyErr(Exception):\n    pass\ntry:\n    raise MyErr("x")\nexcept MyErr as e:\n    print("caught", e)',
  'raise': 'def f(x):\n    if x < 0:\n        raise ValueError("negative")\n    return x\ntry:\n    f(-1)\nexcept ValueError as e:\n    print(e)',
};
for (const [name, code] of Object.entries(probes)) {
  const r = run(code);
  console.log((r.ok ? '✓' : '✗') + ' ' + name + (r.ok ? '  → ' + JSON.stringify(r.stdout) : '  → ' + r.error.type + ': ' + r.error.message.slice(0, 60)));
}