/* 补充探测：node research/probe-limits2.cjs */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'pyexec.js'), 'utf8'), ctx);
const cases = {
  'raise': 'raise ValueError("x")',
  'try-else-finally': 'try:\n    x = 1\nexcept ValueError:\n    print("e")\nelse:\n    print("ok")\nfinally:\n    print("fin")',
  'print sep/end': 'print("a", "b", sep="-")\nprint("c", end="!")\nprint("d")',
  'isinstance/type': 'print(isinstance(3, int), type(3))',
  'input无prompt': 'n = input()\nprint(n)',
  '字符串乘法': 'print("█" * 5)',
  'encode': 'print("你好".encode("utf-8"))',
  'json': 'import json\nprint(json.dumps({"a": 1}))',
  '异常传递': 'def f():\n    return 1 / 0\ntry:\n    f()\nexcept ZeroDivisionError:\n    print("caught from f")',
  '字典get默认': 'd = {"a": 1}\nprint(d.get("b", 0))',
  'sorted reverse': 'print(sorted([3,1,2], reverse=True))',
  'max min sum len': 'print(max([1,9]), min([1,9]), sum([1,2]), len([1,2]))',
  'abs int float str bool': 'print(abs(-3), int("7"), float("2.5"), str(9), bool(0))',
  'enumerate start': 'print(list(enumerate(["a","b"], start=1)))',
  '字符遍历isdigit': 'for c in "12a3":\n    if c.isdigit():\n        print(c)',
  '列表嵌套字典+生成器': 'rows = [{"n": "a", "v": 3}, {"n": "b", "v": 5}]\nprint(sum(r["v"] for r in rows))',
  'in 字典': 'd = {"a": 1}\nprint("a" in d, "b" in d)',
  '字符串find/replace': 's = "tel:13800138000"\nprint(s.find("138"), s.replace("tel:", ""))',
  'f-string表达式': 'n = 3\nprint(f"{n}加{5}等于{n + 5}")',
  '百分号格式化': 'print("%s考了%d分" % ("小明", 95))',
  'format': 'print("{}考了{}分".format("小明", 95))',
  'while-else': 'n = 0\nwhile n < 2:\n    n += 1\nelse:\n    print("done", n)',
  'for-else': 'for i in range(2):\n    pass\nelse:\n    print("end")',
  '类内方法互调': 'class C:\n    def a(self):\n        return 1\n    def b(self):\n        return self.a() + 1\nprint(C().b())',
  '对象属性修改': 'class C:\n    def __init__(self):\n        self.n = 0\nc = C()\nc.n = 5\nprint(c.n)',
  '多对象': 'class C:\n    def __init__(self, n):\n        self.n = n\na = C(1)\nb = C(2)\nprint(a.n + b.n)',
};
for (const [name, code] of Object.entries(cases)) {
  const r = ctx.PyExec.run(code, { inputs: ['42'] });
  console.log((r.ok ? '✓' : '✗') + ' ' + name + (r.ok ? '  → ' + JSON.stringify(r.stdout).slice(0, 80) : '  → ' + r.error.type + ': ' + r.error.message.slice(0, 45)));
}