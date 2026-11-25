/* 探测出题需要的内置方法：node tools/probe-builtins.cjs */
const { run } = require('../pyexec.js');
const probes = {
  'isdigit': 'print("123".isdigit(), "12a".isdigit())',
  'startswith': 'print("13800138000".startswith("1"))',
  'round': 'print(round(33.333, 1))',
  '类属性累加': 'class Counter:\n    n = 0\n    def __init__(self):\n        Counter.n += 1\na = Counter()\nb = Counter()\nprint(Counter.n)',
  'join': 'print("\\n".join(["a", "b", "c"]))',
  '字典列表打印': 'data = [{"m": "1月", "v": 120}, {"m": "2月", "v": 90}]\nprint(data)',
  'zip推导': 'ms = ["1月", "2月"]\nvs = [120, 90]\nprint([{"m": m, "v": v} for m, v in zip(ms, vs)])',
  'sum循环': 'total = 0\nfor n in [1, 2, 3]:\n    total += n\nprint(total)',
  '字符串累加': 's = ""\nfor ch in "a1b2":\n    if ch.isdigit():\n        s += ch\nprint(s)',
  'max字典key': 'rows = [{"name": "甲", "salary": 8000}, {"name": "乙", "salary": 9500}]\nbest = rows[0]\nfor r in rows:\n    if r["salary"] > best["salary"]:\n        best = r\nprint(best["name"])',
  'f-string字典': 'r = {"name": "甲", "salary": 8000}\nprint(f\'{r["name"]}: {r["salary"]}\')',
  'len判断': 'phone = "13800138000"\nprint(len(phone) == 11 and phone.isdigit() and phone.startswith("1"))',
  'math.floor': 'import math\nprint(math.floor(3.7), math.ceil(3.2))',
  'sorted字典列表': 'rows = [{"n": "b", "v": 2}, {"n": "a", "v": 1}]\nprint(sorted(rows, key=lambda r: r["v"]))',
};
for (const [name, code] of Object.entries(probes)) {
  const r = run(code);
  console.log((r.ok ? '✓' : '✗') + ' ' + name + (r.ok ? '  → ' + JSON.stringify(r.stdout) : '  → ' + r.error.type + ': ' + r.error.message.slice(0, 70)));
}