/* 解释器正确性回归测试：每一条对应一个真实 Python 行为。
 *
 * 这些用例都是对照本机 Python 3.14 跑出来的标准答案（见 tools/oracle.cjs），
 * 改动解释器之后这里必须全绿。写法约定：
 *   assertOutput(代码, 期望输出)   —— 跑通且输出逐字一致
 *   assertError(代码, 异常类型)    —— 必须报这个异常
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const PyExec = require(path.join(__dirname, '..', 'pyexec.js'));

function run(code) { return PyExec.run(code); }

function assertOutput(code, expected) {
  const r = run(code);
  assert.equal(r.error, null, r.error ? `${r.error.type}: ${r.error.message}` : '');
  assert.equal(r.stdout, expected, `输出不一致\n代码：${code}\n期望：${JSON.stringify(expected)}\n实际：${JSON.stringify(r.stdout)}`);
}

function assertError(code, type, expectedStdout) {
  const r = run(code);
  assert.equal(r.ok, false, `本该报错（${type}），却跑通了：${r.stdout}`);
  assert.equal(r.error.type, type, `期望 ${type}，实际 ${r.error.type}: ${r.error.message}`);
  if (expectedStdout !== undefined) assert.equal(r.stdout, expectedStdout);
}

/* ============================================================
   1. 精确整数（BigInt）
   ============================================================ */
test('2**64 是精确整数，不会退化成浮点', () => {
  assertOutput('print(2**64)', '18446744073709551616');
  assertOutput('print(18446744073709551616 + 1)', '18446744073709551617');
});

test('30! 是精确整数', () => {
  assertOutput(`def f(n):
    r = 1
    for i in range(2, n + 1):
        r *= i
    return r
print(f(30))`, '265252859812191058636308480000000');
});

test('大整数的整除和取余是精确的，且余数符号跟除数', () => {
  assertOutput('print(10**30 // 7)\nprint(10**30 % 7)', '142857142857142857142857142857\n1');
  assertOutput('print(-10**30 // 7)\nprint(-10**30 % 7)', '-142857142857142857142857142858\n6');
  assertOutput('print(-7 // 3)\nprint(-7 % 3)\nprint(7 // -3)\nprint(7 % -3)', '-3\n2\n-3\n-2');
});

test('int 和 float 混着比较是精确的（2**53 以上不能丢精度）', () => {
  assertOutput('print(2**53 == 9007199254740992.0)', 'True');
  assertOutput('print(2**53 + 1 == 9007199254740992.0)', 'False');
  assertOutput('print(2**53 + 1 > 9007199254740992.0)', 'True');
  assertOutput('print(10**400 > 1e308)', 'True');
});

test('大整数格式化不丢精度', () => {
  assertOutput('print(f"{2**64:,}")', '18,446,744,073,709,551,616');
  assertOutput('print(f"{2**64:d}")', '18446744073709551616');
  assertOutput('print(bin(2**64))', '0b10000000000000000000000000000000000000000000000000000000000000000');
  assertOutput('print((2**64).bit_length())', '65');
});

test('int() 支持 base 参数、下划线、进制前缀和大整数', () => {
  assertOutput('print(int("ff", 16))\nprint(int("101", 2))\nprint(int("z", 36))', '255\n5\n35');
  assertOutput('print(int("1_000"))\nprint(int("  42  "))', '1000\n42');
  assertOutput('print(int("0x1f", 16))\nprint(int("0b101", 2))', '31\n5');
  assertOutput('print(int("123456789012345678901234567890"))', '123456789012345678901234567890');
  assertError('print(int("ff", 10))', 'ValueError');
  assertError('print(int("1", 1))', 'ValueError');
  assertError('print(int("3.9"))', 'ValueError');
});

test('数字字面量支持进制前缀和下划线，前导 0 是语法错误', () => {
  assertOutput('print(1_000)\nprint(0x_FF)\nprint(0b1010_1010)\nprint(0o17)', '1000\n255\n170\n15');
  assertError('print(0123)', 'SyntaxError');
});

/* ============================================================
   2. 布尔值
   ============================================================ */
test('bool 能参与算术，结果是 int', () => {
  assertOutput('print(True + True)\nprint(True * 5)\nprint(False + 1)', '2\n5\n1');
  assertOutput('print(-True)\nprint(~True)\nprint(abs(True))', '-1\n-2\n1');
  assertOutput('print(int(True))\nprint(sum([True, True, False]))', '1\n2');
});

test('bool 和数字比较按数值', () => {
  assertOutput('print(True == 1)\nprint(False == 0)\nprint(True > 0)\nprint(1 < True)\nprint(True <= 1.0)',
    'True\nTrue\nTrue\nFalse\nTrue');
});

test('bool 的打印和格式化还是 True/False', () => {
  assertOutput('print(True)\nprint(str(True))\nprint(f"{True}")\nprint(type(True))', 'True\nTrue\nTrue\n<class \'bool\'>');
});

test('两个 bool 做位运算，结果还是 bool', () => {
  assertOutput('print(True & False)\nprint(True | False)\nprint(True ^ True)\nprint(type(True & True))',
    'False\nTrue\nFalse\n<class \'bool\'>');
});

/* ============================================================
   3. 类型对象、isinstance、issubclass
   ============================================================ */
test('isinstance 对基础类型返回正确结果', () => {
  assertOutput(`print(isinstance(1, int))
print(isinstance("a", str))
print(isinstance(1.5, float))
print(isinstance([1], list))
print(isinstance((1,), tuple))
print(isinstance({}, dict))
print(isinstance(set(), set))
print(isinstance(True, int))
print(isinstance(1, bool))
print(isinstance(None, type(None)))`, `True
True
True
True
True
True
True
True
False
True`);
});

test('isinstance 支持类型的元组', () => {
  assertOutput('print(isinstance(1, (str, int)))\nprint(isinstance("a", (int, float)))', 'True\nFalse');
});

test('isinstance 认继承关系', () => {
  assertOutput(`class A:
    pass
class B(A):
    pass
print(isinstance(A(), A))
print(isinstance(B(), A))
print(isinstance(A(), B))`, 'True\nTrue\nFalse');
});

test('issubclass 认继承关系和内置类型', () => {
  assertOutput('print(issubclass(bool, int))\nprint(issubclass(int, object))\nprint(issubclass(int, int))\nprint(issubclass(int, str))',
    'True\nTrue\nTrue\nFalse');
});

test('type() 返回真正的类型对象，可以比较', () => {
  assertOutput('print(type(1))\nprint(type(1.5))\nprint(type("a"))\nprint(type([1]))\nprint(type(None))',
    `<class 'int'>
<class 'float'>
<class 'str'>
<class 'list'>
<class 'NoneType'>`);
  assertOutput('print(type(1) is int)\nprint(type(1) == int)\nprint(type(True) is bool)\nprint(type(True) is int)',
    'True\nTrue\nTrue\nFalse');
});

test('type() 的 __name__', () => {
  assertOutput('print(type(1).__name__)\nprint(type([]).__name__)\nprint(type(None).__name__)', 'int\nlist\nNoneType');
});

/* ============================================================
   4. bytes
   ============================================================ */
test('bytes 是独立的类型，不是字符串', () => {
  assertOutput('print(b"ab")\nprint(type(b"ab"))\nprint(len(b"ab"))', `b'ab'\n<class 'bytes'>\n2`);
  assertOutput('print(b"ab"[0])\nprint(b"ab" == b"ab")\nprint(b"a" in b"ab")', '97\nTrue\nTrue');
});

test('bytes 的下标返回 int，切片返回 bytes', () => {
  assertOutput('print(b"ab"[0:1])\nprint(list(b"ab"))', `b'a'\n[97, 98]`);
  assertOutput('print([type(x).__name__ for x in b"ab"])', `['int', 'int']`);
});

test('bytes 能解码、拼接、重复', () => {
  assertOutput('print(b"ab".decode())\nprint(b"ab" + b"cd")\nprint(b"ab" * 2)', 'ab\nb\'abcd\'\nb\'abab\'');
  assertOutput('print("ab".encode())\nprint(type("ab".encode()))', `b'ab'\n<class 'bytes'>`);
});

test('bytes 和字符串不能直接相加或比较相等', () => {
  assertError('print(b"ab" + "cd")', 'TypeError');
  assertOutput('print(b"ab" == "ab")', 'False');
});

test('bytes 的 repr 会转义不可见字符', () => {
  assertOutput('print(b"a\\nb")', `b'a\\nb'`);
  assertOutput('print(b"\\x00\\xff")', `b'\\x00\\xff'`);
  assertOutput('print(b"\\x41")', `b'A'`);
  assertOutput('print(b"a\\tb")', `b'a\\tb'`);
});

test('bytes 的 repr 遇到单引号会改用双引号', () => {
  assertOutput(`print(b"a'b")`, `b"a'b"`);
  assertOutput('print(b\'a"b\')', `b'a"b'`);
});

test('bytes 字面量里不能直接写中文', () => {
  assertError('print(b"中文")', 'SyntaxError');
});

/* ============================================================
   5. __str__ / __repr__
   ============================================================ */
test('print 对象时用 __str__', () => {
  assertOutput(`class A:
    def __str__(self):
        return "S"
print(A())
print(str(A()))
print(f"{A()}")`, 'S\nS\nS');
});

test('容器里的对象用 __repr__', () => {
  assertOutput(`class A:
    def __repr__(self):
        return "R"
print([A()])
print((A(),))
print({"k": A()})`, '[R]\n(R,)\n{\'k\': R}');
});

test('同时定义 __str__ 和 __repr__ 时各用各的', () => {
  assertOutput(`class A:
    def __str__(self):
        return "S"
    def __repr__(self):
        return "R"
print(A())
print(str(A()))
print(repr(A()))
print([A()])
print(f"{A()}")`, 'S\nS\nR\n[R]\nS');
});

test('只定义 __repr__ 时，str() 也用它', () => {
  assertOutput(`class A:
    def __repr__(self):
        return "R"
print(A())
print(str(A()))`, 'R\nR');
});

test('没定义魔术方法时打印类名和地址', () => {
  const r = run('class A:\n    pass\nprint(A())');
  assert.equal(r.ok, true);
  assert.match(r.stdout, /^<A object at 0x[0-9a-f]+>$/);
});

test('__str__ 递归调用自己会报 RecursionError，而不是内部错误', () => {
  assertError(`class A:
    def __str__(self):
        return str(self)
print(A())`, 'RecursionError');
});

test('__str__ 必须返回字符串', () => {
  assertError(`class A:
    def __str__(self):
        return 1
print(A())`, 'TypeError');
});

/* ============================================================
   6. f-string
   ============================================================ */
test('f-string 的 {x=} 调试写法输出源码加值', () => {
  assertOutput('x = 1\nprint(f"{x=}")', 'x=1');
  assertOutput('x = 1\nprint(f"{x + 1=}")', 'x + 1=2');
  assertOutput('s = "a"\nprint(f"{s=}")', `s='a'`);
  assertOutput('x = [1, 2]\nprint(f"{x=}")', 'x=[1, 2]');
});

test('f-string 的 {x=} 配合格式说明和空格', () => {
  assertOutput('x = 1\nprint(f"{x=:>5}")', 'x=    1');
  assertOutput('x = 1\nprint(f"{x =}")', 'x =1');
  assertOutput('x = 1\nprint(f"{x= }")', 'x= 1');
  assertOutput('x = 1\nprint(f"{x = }")', 'x = 1');
  assertOutput('x = 1\nprint(f"{x= :>5}")', 'x=     1');
});

test('f-string 的 {x=} 后面跟表达式是语法错误', () => {
  assertError('x = 1\nprint(f"{x=1}")', 'SyntaxError');
});

test('f-string 的转换符 !r !s', () => {
  assertOutput('x = "a"\nprint(f"{x!r}")\nprint(f"{x!s}")', `'a'\na`);
  assertOutput('x = 1\nprint(f"{x=!r}")', 'x=1');
});

test('f-string 里的 == 不会被误认成调试写法', () => {
  assertOutput('x = 1\nprint(f"{x==1=}")', 'x==1=True');
});

test('f-string 能用嵌套的引号取字典值', () => {
  assertOutput(`d = {"k": "v"}
print(f"{d['k']}")`, 'v');
});

/* ============================================================
   7. 海象运算符和分号
   ============================================================ */
test('海象运算符在 if 和 while 条件里', () => {
  assertOutput('if (n := 10) > 5:\n    print(n)', '10');
  assertOutput('n = 0\nwhile (n := n + 1) < 3:\n    print(n)', '1\n2');
});

test('海象运算符在列表和括号里', () => {
  assertOutput('print([y := 2, y**2])', '[2, 4]');
  assertOutput('print((x := 5) + 1)', '6');
});

test('分号可以在一行里写多条语句', () => {
  assertOutput('a = 1; b = 2\nprint(a + b)', '3');
  assertOutput('print(1); print(2)', '1\n2');
  assertOutput('print(1);', '1');
});

test('分号后面不能写块语句', () => {
  assertError('x = 1; if x: print(2)', 'SyntaxError');
});

/* ============================================================
   8. Tab 和空格
   ============================================================ */
test('Tab 和空格混用报 TabError', () => {
  assertError('if True:\n\tprint(1)\n        print(2)', 'TabError');
  assertError('if True:\n        print(1)\n\tprint(2)', 'TabError');
  assertError('if True:\n\tif True:\n\t\tprint(1)\n        print(2)', 'TabError');
});

test('只用 Tab 或只用空格都合法', () => {
  assertOutput('if True:\n\tprint(1)\n\tprint(2)', '1\n2');
  assertOutput('if True:\n    print(1)\n    print(2)', '1\n2');
});

/* ============================================================
   9. del
   ============================================================ */
test('del 能删下标、切片、属性和变量', () => {
  assertOutput('a = [1, 2, 3]\ndel a[0]\nprint(a)', '[2, 3]');
  assertOutput('a = [1, 2, 3, 4]\ndel a[1:3]\nprint(a)', '[1, 4]');
  assertOutput('a = [1, 2, 3, 4, 5]\ndel a[::2]\nprint(a)', '[2, 4]');
  assertOutput('d = {"x": 1, "y": 2}\ndel d["x"]\nprint(d)', `{'y': 2}`);
  assertOutput('x = 1\ndel x\nprint("gone")', 'gone');
  assertOutput(`class A:
    pass
a = A()
a.x = 1
del a.x
print(hasattr(a, "x"))`, 'False');
  assertOutput('a = [1, 2]\nb = [3]\ndel a[0], b[0]\nprint(a, b)', '[2] []');
});

test('del 不能删元组和字符串的元素', () => {
  assertError('a = (1, 2)\ndel a[0]', 'TypeError');
  assertError('s = "ab"\ndel s[0]', 'TypeError');
  assertError('del nope', 'NameError');
});

/* ============================================================
   10. super() 和装饰器
   ============================================================ */
test('super() 调父类的 __init__', () => {
  assertOutput(`class A:
    def __init__(self, x):
        self.x = x
class B(A):
    def __init__(self, x, y):
        super().__init__(x)
        self.y = y
b = B(1, 2)
print(b.x, b.y)`, '1 2');
});

test('super() 调父类的方法', () => {
  assertOutput(`class A:
    def hi(self):
        return "A"
class B(A):
    def hi(self):
        return "B" + super().hi()
print(B().hi())`, 'BA');
});

test('super() 在 classmethod 里也能用', () => {
  assertOutput(`class A:
    @classmethod
    def make(cls):
        return "A"
class B(A):
    @classmethod
    def make(cls):
        return "B" + super().make()
print(B.make())`, 'BA');
});

test('没有父类时 super() 报 AttributeError', () => {
  assertError(`class A:
    def hi(self):
        return super().hi()
A().hi()`, 'AttributeError');
});

test('super() 不能在方法外面用', () => {
  assertError('super()', 'RuntimeError');
});

test('装饰器能包装函数', () => {
  assertOutput(`def bold(fn):
    def wrap():
        return "**" + fn() + "**"
    return wrap
@bold
def say():
    return "hi"
print(say())`, '**hi**');
});

test('带参数的装饰器', () => {
  assertOutput(`def deco(n):
    def mid(fn):
        def wrap():
            return fn() * n
        return wrap
    return mid
@deco(3)
def f():
    return "x"
print(f())`, 'xxx');
});

test('多个装饰器从下往上套', () => {
  assertOutput(`def a(fn):
    def w():
        return "a" + fn()
    return w
def b(fn):
    def w():
        return "b" + fn()
    return w
@a
@b
def f():
    return "f"
print(f())`, 'abf');
});

test('装饰器能用在类上', () => {
  assertOutput(`def deco(cls):
    cls.tag = "t"
    return cls
@deco
class C:
    pass
print(C().tag)`, 't');
});

test('装饰器必须返回函数', () => {
  assertError(`def bad(fn):
    return None
@bad
def f():
    return 1
print(f())`, 'TypeError');
});

test('classmethod 拿到的是类', () => {
  assertOutput(`class C:
    n = 0
    @classmethod
    def bump(cls):
        cls.n += 1
        return cls.n
print(C.bump())
print(C.bump())
print(C().bump())`, '1\n2\n3');
});

test('staticmethod 不传 self', () => {
  assertOutput(`class C:
    @staticmethod
    def add(a, b):
        return a + b
print(C.add(2, 3))
print(C().add(2, 3))`, '5\n5');
});

test('property 读属性时自动调用', () => {
  assertOutput(`class C:
    @property
    def x(self):
        return 1
print(C().x)`, '1');
});

test('多继承按 MRO 找方法', () => {
  assertOutput(`class A:
    def who(self):
        return "A"
class B:
    def who(self):
        return "B"
class C(A, B):
    pass
print(C().who())`, 'A');
});

/* ============================================================
   11. with
   ============================================================ */
test('with 调 __enter__ 和 __exit__', () => {
  assertOutput(`class CM:
    def __enter__(self):
        print("enter")
        return 7
    def __exit__(self, t, v, tb):
        print("exit")
        return False
with CM() as x:
    print(x)`, 'enter\n7\nexit');
});

test('with 里的异常会先跑 __exit__ 再往外抛', () => {
  assertOutput(`class CM:
    def __enter__(self):
        return 1
    def __exit__(self, t, v, tb):
        print("closed")
        return False
try:
    with CM() as x:
        raise ValueError("boom")
except ValueError as e:
    print("caught", e)`, 'closed\ncaught boom');
});

test('__exit__ 返回真值会吞掉异常', () => {
  assertOutput(`class CM:
    def __enter__(self):
        return 1
    def __exit__(self, t, v, tb):
        return True
with CM():
    raise ValueError("x")
print("after")`, 'after');
});

test('with 可以有多个上下文管理器，逆序退出', () => {
  assertOutput(`class CM:
    def __enter__(self):
        print("enter")
        return self
    def __exit__(self, *a):
        print("exit")
with CM() as a, CM() as b:
    print("body")`, 'enter\nenter\nbody\nexit\nexit');
});

test('with 里的 return 也会跑 __exit__', () => {
  assertOutput(`class CM:
    def __enter__(self):
        return 1
    def __exit__(self, *a):
        print("exit")
def f():
    with CM():
        return 1
print(f())`, 'exit\n1');
});

test('没有 __enter__ 的对象不能用在 with 里', () => {
  assertError('class C:\n    pass\nwith C():\n    pass', 'TypeError');
});

/* ============================================================
   12. 补齐的内置函数
   ============================================================ */
test('map / filter / divmod', () => {
  assertOutput('print(list(map(str, [1, 2])))', `['1', '2']`);
  assertOutput('print(list(map(lambda a, b: a + b, [1, 2], [3, 4])))', '[4, 6]');
  assertOutput('print(list(filter(lambda x: x > 1, [1, 2, 3])))', '[2, 3]');
  assertOutput('print(list(filter(None, [0, 1, "", 2])))', '[1, 2]');
  assertOutput('print(divmod(7, 2))\nprint(divmod(-7, 2))', '(3, 1)\n(-4, 1)');
});

test('map / filter 直接打印是惰性对象', () => {
  const r = run('print(map(str, [1]))');
  assert.equal(r.ok, true);
  assert.match(r.stdout, /^<map object at 0x[0-9a-f]+>$/);
});

test('bin / hex / oct', () => {
  assertOutput('print(bin(5))\nprint(hex(255))\nprint(oct(8))', '0b101\n0xff\n0o10');
  assertOutput('print(bin(-5))\nprint(hex(-255))', '-0b101\n-0xff');
  assertError('print(bin(1.5))', 'TypeError');
});

test('pow 支持三个参数', () => {
  assertOutput('print(pow(2, 10))\nprint(pow(2, 10, 1000))\nprint(pow(2.0, 3))', '1024\n24\n8.0');
  assertOutput('print(pow(2, 100, 10**10))', '6703205376');
  assertError('print(pow(2, 10, 0))', 'ValueError');
});

test('dir / callable / hasattr / getattr / setattr', () => {
  assertOutput('print("append" in dir([]))', 'True');
  assertOutput('print(callable(print))\nprint(callable(1))', 'True\nFalse');
  assertOutput('print(hasattr([], "append"))\nprint(hasattr([], "nope"))', 'True\nFalse');
  assertOutput('print(getattr([], "nope", "d"))', 'd');
  assertOutput(`class A:
    pass
a = A()
setattr(a, "x", 1)
print(a.x)`, '1');
});

test('sum / max / min 的结果类型', () => {
  assertOutput('print(sum([1, 2]))\nprint(sum([1.5, 2.5]))\nprint(sum([], 5))', '3\n4.0\n5');
  assertOutput('print(max([1, 2**64, 1.5]))\nprint(min([1, 2**64, 1.5]))', '18446744073709551616\n1');
  assertOutput('print(max([1, -2, 3], key=abs))', '3');
});

test('sorted 排序大整数不丢精度，混合类型报错', () => {
  assertOutput('print(sorted([2**64, 1, 2**63, 1.5]))', '[1, 1.5, 9223372036854775808, 18446744073709551616]');
  assertError('print(sorted([1, "a"]))', 'TypeError');
});

test('enumerate / zip / reversed / iter / next', () => {
  assertOutput('print(list(enumerate("ab", 1)))', `[(1, 'a'), (2, 'b')]`);
  assertOutput('print(list(zip([1, 2], [3])))', '[(1, 3)]');
  assertOutput('print(list(reversed("ab")))', `['b', 'a']`);
  assertOutput('it = iter([1, 2])\nprint(next(it))\nprint(next(it))\nprint(next(it, "end"))', '1\n2\nend');
});

test('chr / ord 支持完整的 Unicode 范围', () => {
  assertOutput('print(chr(65))\nprint(ord("A"))\nprint(chr(128512))\nprint(ord("中"))', 'A\n65\n😀\n20013');
  assertError('print(chr(0x110000))', 'ValueError');
});

test('bytes() 构造函数', () => {
  assertOutput('print(bytes([104, 105]))', `b'hi'`);
  assertOutput('print(bytes(3))', `b'\\x00\\x00\\x00'`);
  assertError('print(bytes([256]))', 'ValueError');
});

test('format() 支持格式规格', () => {
  assertOutput('print(format(255, "x"))\nprint(format(255, "08b"))\nprint(format(3.14159, ".2f"))\nprint(format(2**64, ","))',
    'ff\n11111111\n3.14\n18,446,744,073,709,551,616');
});

/* ============================================================
   13. round
   ============================================================ */
test('round 用四舍六入五成双', () => {
  assertOutput('print(round(2.5))\nprint(round(3.5))\nprint(round(0.5))\nprint(round(1.5))', '2\n4\n0\n2');
  assertOutput('print(round(-2.5))\nprint(round(-1.5))', '-2\n-2');
});

test('round 带 ndigits 时返回 float，且按真实值舍入', () => {
  assertOutput('print(round(2.675, 2))\nprint(round(1.005, 2))', '2.67\n1.0');
  assertOutput('print(round(3.14159, 2))\nprint(type(round(3.14159, 2)).__name__)', '3.14\nfloat');
});

test('round 不带 ndigits 返回 int', () => {
  assertOutput('print(type(round(1.5)).__name__)\nprint(type(round(5)).__name__)', 'int\nint');
});

test('round 对大整数是精确的', () => {
  assertOutput('print(round(2**70))', '1180591620717411303424');
  assertOutput('print(round(1234, -2))\nprint(round(1250, -2))\nprint(round(1350, -2))', '1200\n1200\n1400');
});

/* ============================================================
   14. 数值格式化
   ============================================================ */
test('浮点数的 repr 用 Python 的科学计数法阈值', () => {
  assertOutput('print(1e16)\nprint(1e-5)\nprint(1.5)\nprint(100.0)', '1e+16\n1e-05\n1.5\n100.0');
  assertOutput('print(0.1 + 0.2)', '0.30000000000000004');
});

test('格式说明：宽度、对齐、补零、千分位', () => {
  assertOutput('print(f"{5:5d}")\nprint(f"{5:05d}")\nprint(f"{-5:05d}")', '    5\n00005\n-0005');
  assertOutput('print(f"{5:>5}|")\nprint(f"{5:<5}|")\nprint(f"{5:^5}|")', '    5|\n5    |\n  5  |');
  assertOutput('print(f"{1234567:,d}")\nprint(f"{-1234567:,}")', '1,234,567\n-1,234,567');
});

test('格式说明：进制和前缀', () => {
  assertOutput('print(f"{255:#x}")\nprint(f"{255:x}")\nprint(f"{255:X}")\nprint(f"{5:b}")\nprint(f"{8:o}")',
    '0xff\nff\nFF\n101\n10');
});

test('格式说明：精度和类型码', () => {
  assertOutput('print(f"{3.14159:.2f}")\nprint(f"{1.5:e}")\nprint(f"{0.1234:.1%}")', '3.14\n1.500000e+00\n12.3%');
  assertError('print(f"{3.7:d}")', 'ValueError');
  assertError('print(f"{5:q}")', 'ValueError');
});

test('格式说明：填充字符', () => {
  assertOutput('print(f"{5:*>5}")\nprint(f"{5:*<5}")\nprint(f"{5:*^5}")', '****5\n5****\n**5**');
});

/* ============================================================
   15. 字符串方法
   ============================================================ */
test('splitlines 按所有换行符切分', () => {
  assertOutput('print("a\\nb".splitlines())', `['a', 'b']`);
  assertOutput('print("a\\r\\nb\\nc".splitlines())', `['a', 'b', 'c']`);
});

test('find / index / count 返回 int', () => {
  assertOutput('print(type("ab".find("a")).__name__)\nprint(type([1].index(1)).__name__)\nprint(type([1].count(1)).__name__)',
    'int\nint\nint');
  assertOutput('print("ab".find("z"))', '-1');
  assertError('print("ab".index("z"))', 'ValueError');
});

test('str.format 支持格式规格和关键字', () => {
  assertOutput('print("{} {}".format(1, 2))\nprint("{0:.2f}".format(3.14159))\nprint("{a}".format(a=1))',
    '1 2\n3.14\n1');
});

test('str.encode 返回 bytes', () => {
  assertOutput('print("中".encode())\nprint("中".encode().decode())', `b'\\xe4\\xb8\\xad'\n中`);
});

/* ============================================================
   16. 模块
   ============================================================ */
test('math 模块', () => {
  assertOutput('import math\nprint(math.sqrt(16))\nprint(math.floor(1.5))\nprint(math.ceil(-1.5))',
    '4.0\n1\n-1');
  assertOutput('import math\nprint(math.gcd(12, 18))\nprint(math.factorial(5))\nprint(math.isqrt(17))', '6\n120\n4');
  assertOutput('import math\nprint(type(math.floor(1.5)).__name__)\nprint(math.floor(2**64))', 'int\n18446744073709551616');
  assertOutput('import math\nprint(math.log(math.e))\nprint(math.log2(8))\nprint(math.log10(100))', '1.0\n3.0\n2.0');
  assertError('import math\nprint(math.sqrt(-1))', 'ValueError');
  assertError('import math\nprint(math.gcd(1.5))', 'TypeError');
});

test('json 模块：整数保持精确', () => {
  assertOutput('import json\nprint(json.dumps({"a": 2**64}))', '{"a": 18446744073709551616}');
  assertOutput('import json\nprint(json.loads(\'{"a": 18446744073709551616}\')["a"])', '18446744073709551616');
  assertOutput('import json\nprint(json.dumps({"a": 1, "b": [1, 2]}))', '{"a": 1, "b": [1, 2]}');
  assertOutput('import json\nprint(json.dumps([1, 2.5, "a", True, None]))', '[1, 2.5, "a", true, null]');
  assertOutput('import json\nprint(json.loads("1.5"))\nprint(type(json.loads("1.5")).__name__)', '1.5\nfloat');
  assertOutput('import json\nprint(json.dumps({"b": 1, "a": 2}, sort_keys=True))', '{"a": 2, "b": 1}');
  assertError('import json\nprint(json.loads("{bad}"))', 'ValueError');
});

test('random 模块的结果在范围内', () => {
  const r = run(`import random
for _ in range(50):
    x = random.randint(1, 3)
    assert 1 <= x <= 3
print("ok")`);
  assert.equal(r.ok, true, r.error ? r.error.message : '');
  assert.equal(r.stdout, 'ok');
});

/* ============================================================
   17. 异常
   ============================================================ */
test('except 按继承关系匹配', () => {
  assertOutput('try:\n    1 / 0\nexcept ArithmeticError:\n    print("arith")', 'arith');
  assertOutput('try:\n    1 / 0\nexcept Exception as e:\n    print("caught")', 'caught');
  assertOutput('try:\n    raise IndexError("x")\nexcept LookupError:\n    print("lookup")', 'lookup');
});

test('except 可以接类型的元组', () => {
  assertOutput('try:\n    raise KeyError("k")\nexcept (ValueError, KeyError):\n    print("hit")', 'hit');
});

test('except as e 拿到的是异常对象', () => {
  assertOutput('try:\n    raise ValueError("boom")\nexcept ValueError as e:\n    print(e)\n    print(e.args)', 'boom\n(\'boom\',)');
});

test('不认识的库给出中文说明，不是内部错误', () => {
  const r = run('import pandas');
  assert.equal(r.ok, false);
  assert.equal(r.error.type, 'ImportError');
  assert.match(r.error.message, /浏览器版解释器没有内置/);
});

test('不支持的写法给出中文说明', () => {
  const r = run('def f():\n    yield 1');
  assert.equal(r.ok, false);
  assert.equal(r.error.type, 'SyntaxError');
  assert.match(r.error.message, /不支持 yield/);
});

test('深递归报 RecursionError，而不是 JS 栈错误', () => {
  const r = run('def f(n):\n    if n == 0:\n        return 0\n    return f(n - 1)\nprint(f(5000))');
  assert.equal(r.ok, false);
  assert.equal(r.error.type, 'RecursionError');
  assert.doesNotMatch(r.error.message, /Maximum call stack/);
});

/* ============================================================
   18. 容器和下标
   ============================================================ */
test('下标只接受整数，浮点报错', () => {
  assertOutput('a = [1, 2, 3]\nprint(a[True])\nprint(a[False])', '2\n1');
  assertError('a = [1, 2, 3]\nprint(a[1.0])', 'TypeError');
  assertError('a = [1, 2, 3]\nprint(a[1.0:2])', 'TypeError');
});

test('切片边界是整数或 None', () => {
  assertOutput('a = [1, 2, 3]\nprint(a[0:2**64])\nprint(a[-2**64:2**64])', '[1, 2, 3]\n[1, 2, 3]');
  assertOutput('a = [1, 2, 3]\nprint(a[::2**64])', '[1]');
  assertOutput('a = [1, 2, 3]\nprint(a[True:3])\nprint(a[0:True])', '[2, 3]\n[1]');
});

test('序列重复的次数必须是整数', () => {
  assertOutput('print("ab" * 2)\nprint([1] * True)\nprint("ab" * -1)', 'abab\n[1]\n');
  assertError('print("ab" * 2.0)', 'TypeError');
  assertError('print([1] * 2.0)', 'TypeError');
});

test('字典的键必须可 hash', () => {
  assertError('d = {}\nd[[1]] = 1', 'TypeError');
  assertError('d = {[1]: 1}', 'TypeError');
  assertError('s = {[1]}', 'TypeError');
});

test('集合按 Python 的相等语义去重', () => {
  assertOutput('print(len({1, 1.0, True}))', '1');
  assertOutput('print(2**64 in {2**64, 1})', 'True');
});

test('set 的方法', () => {
  assertOutput('print(sorted({1, 2}.union({3})))\nprint(sorted({1, 2}.intersection({2})))\nprint(sorted({1, 2}.difference({2})))',
    '[1, 2, 3]\n[2]\n[1]');
  assertOutput('print({1, 2}.issubset({1, 2, 3}))\nprint({1, 2, 3}.issuperset({1}))', 'True\nTrue');
});

test('比较不同类型的大小报错', () => {
  assertError('print("a" < 1)', 'TypeError');
});

/* ============================================================
   19. 移位和位运算
   ============================================================ */
test('移位和位运算支持大整数', () => {
  assertOutput('print(1 << 10)\nprint(1024 >> 3)\nprint(-1 >> 1)\nprint(1 << 64)', '1024\n128\n-1\n18446744073709551616');
  assertOutput('print(5 & 3)\nprint(5 | 3)\nprint(5 ^ 3)\nprint(~5)\nprint(2**64 & 0xFF)', '1\n7\n6\n-6\n0');
  assertError('print(1 << -1)', 'ValueError');
  assertError('print(1.5 << 2)', 'TypeError');
});

/* ============================================================
   20. 对外接口
   ============================================================ */
test('对外暴露版本和能力清单', () => {
  assert.equal(typeof PyExec.PY_VERSION, 'string');
  assert.equal(typeof PyExec.CAPABILITIES, 'object');
  assert.equal(PyExec.CAPABILITIES.exactInt, true);
  assert.ok(Array.isArray(PyExec.CAPABILITIES.modules));
});

test('每次 run 之间状态是干净的', () => {
  const a = run('x = 1\nprint(x)');
  const b = run('print(x)');
  assert.equal(a.ok, true);
  assert.equal(b.ok, false);
  assert.equal(b.error.type, 'NameError');
});

test('死循环保护还在', () => {
  const r = run('while True:\n    pass');
  assert.equal(r.ok, false);
  assert.equal(r.error.type, 'RuntimeError');
  assert.match(r.error.message, /40 万步/);
});
