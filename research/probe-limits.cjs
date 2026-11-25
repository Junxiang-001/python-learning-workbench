/* 探测浏览器解释器边界：node research/probe-limits.cjs */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'pyexec.js'), 'utf8'), ctx);
const cases = {
  'f-string 格式化': 'x = 3.14159\nprint(f"{x:.2f} | {1234567:,}")',
  'import math': 'import math\nprint(math.sqrt(16))',
  '类+继承(无super)': 'class A:\n    def __init__(self, n):\n        self.n = n\n    def hi(self):\n        return "A" + str(self.n)\nclass B(A):\n    def hi(self):\n        return "B" + str(self.n)\nprint(B(3).hi())',
  'super()': 'class A:\n    def hi(self):\n        return "a"\nclass B(A):\n    def hi(self):\n        return super().hi() + "b"\nprint(B().hi())',
  'try/except': 'try:\n    x = 1 / 0\nexcept ZeroDivisionError:\n    print("caught")',
  '闭包': 'def outer(n):\n    def inner(x):\n        return x + n\n    return inner\nf = outer(10)\nprint(f(5))',
  '装饰器语法': 'def deco(f):\n    def w():\n        return f() + 1\n    return w\n@deco\ndef g():\n    return 1\nprint(g())',
  '手动装饰器': 'def deco(f):\n    def w():\n        return f() + 1\n    return w\ndef g():\n    return 1\ng = deco(g)\nprint(g())',
  'lambda+sorted key': 'a = [{"n": 3}, {"n": 1}]\nprint(sorted(a, key=lambda d: d["n"]))',
  '列表推导': 'print([x * x for x in range(4) if x % 2 == 0])',
  '字典推导': 'print({k: k * 2 for k in range(3)})',
  'input': 'n = input("数:")\nprint(int(n) + 1)',
  '递归': 'def fact(n):\n    if n <= 1:\n        return 1\n    return n * fact(n - 1)\nprint(fact(5))',
  '*args/**kwargs': 'def f(*a, **k):\n    return sum(a) + len(k)\nprint(f(1, 2, x=3))',
  '字符串方法': 's = "a,b,c"\nprint(s.split(","))\nprint("-".join(["x", "y"]))\nprint("123".isdigit())',
  'with 文件': 'with open("a.txt") as f:\n    pass',
  're 模块': 'import re\nprint(re.findall(r"\\d+", "a1b2"))',
  'while+break': 'n = 0\nwhile True:\n    n += 1\n    if n >= 3:\n        break\nprint(n)',
  'enumerate/zip': 'for i, x in enumerate(["a", "b"]):\n    print(i, x)\nprint(list(zip([1, 2], ["a", "b"])))',
  '切片反转': 'a = [1, 2, 3]\nprint(a[::-1], a[-1])',
  '三元/链式比较': 'x = 5\nprint("big" if x > 3 else "small", 1 < x < 10)',
  '多返回值拆包': 'def f():\n    return 1, 2\na, b = f()\nprint(a + b)',
  '类属性/静态方法': 'class C:\n    count = 0\n    @staticmethod\n    def s():\n        return 7\nprint(C.s())',
  '魔术方法__str__': 'class P:\n    def __init__(self, n):\n        self.n = n\n    def __str__(self):\n        return "P" + str(self.n)\nprint(P(2))',
  'global/nonlocal': 'c = 0\ndef f():\n    global c\n    c += 1\nf()\nprint(c)',
  '集合运算': 'a = {1, 2, 3}\nb = {2, 3, 4}\nprint(sorted(a & b), sorted(a | b), sorted(a - b))',
  'round/divmod': 'print(round(2.675, 2), divmod(7, 3))',
  '嵌套函数def': 'def f():\n    def g():\n        return 1\n    return g()\nprint(f())',
};
for (const [name, code] of Object.entries(cases)) {
  const r = ctx.PyExec.run(code, { inputs: ['5'] });
  console.log((r.ok ? '✓' : '✗') + ' ' + name + (r.ok ? '  → ' + JSON.stringify(r.stdout).slice(0, 70) : '  → ' + r.error.type + ': ' + r.error.message.slice(0, 50)));
}