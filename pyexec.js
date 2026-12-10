/* pyexec.js —— 轻量 Python 子集解释器
 *
 * 目的：让练习场给出「真反馈」——你的代码真的被执行，输出是真的，
 * 报错是真的（带行号和中文解释），而不是拿正则猜你写对没有。
 *
 * 覆盖：字面量 / 精确整数（BigInt）/ 浮点 / 布尔 / 字节串 / 运算 / 变量 /
 *       input-print / f-string（含 {x=} 和 !r !s） / if-elif-else /
 *       while-for / break-continue / 函数 / 默认参数 / *args **kwargs /
 *       列表·元组·字典·集合 / 切片 / 推导式 / 字符串与容器常用方法 /
 *       异常 try-except-else-finally（带继承关系） / 类与对象 / 多继承与 MRO /
 *       super() / @装饰器 / @classmethod @staticmethod @property /
 *       with 上下文管理器 / 海象运算符 / 分号多语句 / del /
 *       math · random · json · time 模块
 * 不覆盖：文件读写、生成器（yield）、线程、async/await、第三方库
 *       （遇到时给出明确的中文提示，说明该在真实 Python 里怎么做）
 *
 * 数值约定（改之前先跑 `node tools/oracle.cjs`）：
 *       int   → BigInt    永远精确
 *       float → PyFloat   IEEE754 双精度，和 CPython float 同宽
 *       bool  → true/false，参与运算时当 1 / 0
 *
 * 安全：纯 JS 解释执行，没有 eval / Function；语句步数有上限，死循环会被中断。
 * 接口：window.PyExec.run(code, {inputs: []}) -> {ok, stdout, lines, error, uses}
 */
(function () {
  "use strict";

  /* ============================================================
     错误
     ============================================================ */
  class PyError extends Error {
    constructor(type, message, line, hint) {
      super(message);
      this.name = "PyError";
      this.pyType = type;
      this.line = line || 0;
      this.hint = hint || "";   // 针对这一处的具体修法；没有就用 TYPE_HINTS 的通用提示
    }
  }
  function raise(type, message, line, hint) {
    throw new PyError(type, message, line, hint);
  }

  /* ============================================================
     类型对象与异常
     ============================================================ */
  /* 内置类型：type(x) 返回的就是它，isinstance / issubclass 也认它，
   * 同时它本身可以当构造函数用（int("5")、list()、ValueError("...")）。 */
  class PyType {
    constructor(name, base, ctor, doc) {
      this.__callable = true;
      this.__type = true;
      this.__builtinType = true;
      this.name = name;
      this.base = base || null;
      this.ctor = ctor || null;
      this.doc = doc || "";
      this.classAttrs = new Map();
    }
    lookup(n) { return this.classAttrs.has(n) ? this.classAttrs.get(n) : null; }
    call(args, kwargs, line) {
      if (this.ctor) return this.ctor(args, kwargs, line);
      raise("TypeError", `不能直接创建 ${this.name} 的对象`, line);
    }
  }

  /* 异常实例：except X as e 拿到的就是它。
   * print(e) 打印消息，e.args 是元组，type(e) 是异常类型。 */
  class PyExc {
    constructor(typeObj, message) {
      this.typeObj = typeObj;
      this.message = message;
      this.dict = new Map();
    }
    lookup(n) { return this.dict.has(n) ? this.dict.get(n) : null; }
  }

  /* 异常继承关系（和 CPython 一致，except 靠它匹配子类） */
  const EXC_TREE = {
    BaseException: null,
    Exception: "BaseException",
    StopIteration: "Exception",
    ArithmeticError: "Exception",
    ZeroDivisionError: "ArithmeticError",
    OverflowError: "ArithmeticError",
    AssertionError: "Exception",
    AttributeError: "Exception",
    EOFError: "Exception",
    ImportError: "Exception",
    LookupError: "Exception",
    IndexError: "LookupError",
    KeyError: "LookupError",
    MemoryError: "Exception",
    NameError: "Exception",
    OSError: "Exception",
    FileNotFoundError: "OSError",
    PermissionError: "OSError",
    RuntimeError: "Exception",
    NotImplementedError: "RuntimeError",
    RecursionError: "RuntimeError",
    SyntaxError: "Exception",
    IndentationError: "SyntaxError",
    TabError: "IndentationError",
    TypeError: "Exception",
    ValueError: "Exception",
    UnicodeError: "ValueError",
    UnicodeDecodeError: "UnicodeError",
  };
  const TYPES = {};
  for (const [name, baseName] of Object.entries(EXC_TREE)) {
    TYPES[name] = new PyType(name, baseName ? TYPES[baseName] : null, null);
  }
  /* 异常类型的构造函数：ValueError("msg") → 一个异常实例 */
  for (const name of Object.keys(EXC_TREE)) {
    const t = TYPES[name];
    t.ctor = (args) => new PyExc(t, args.length ? pyStr(args[0]) : "");
  }

  /* 内置数据类型。构造函数的实现在 buildBuiltins 里补上（见 wireTypeCtors）。 */
  TYPES.object = new PyType("object", null, null);
  TYPES.type = new PyType("type", TYPES.object, null);
  TYPES.int = new PyType("int", TYPES.object, null);
  TYPES.bool = new PyType("bool", TYPES.int, null);
  TYPES.float = new PyType("float", TYPES.object, null);
  TYPES.str = new PyType("str", TYPES.object, null);
  TYPES.bytes = new PyType("bytes", TYPES.object, null);
  TYPES.list = new PyType("list", TYPES.object, null);
  TYPES.tuple = new PyType("tuple", TYPES.object, null);
  TYPES.dict = new PyType("dict", TYPES.object, null);
  TYPES.set = new PyType("set", TYPES.object, null);
  TYPES.NoneType = new PyType("NoneType", TYPES.object, null);
  TYPES.function = new PyType("function", TYPES.object, null);
  TYPES.module = new PyType("module", TYPES.object, null);

  /* type(x) 要能当函数用：type(1) 返回类型对象；type() 本身也是 type 的实例。
   * 没给 type 配构造函数的话，type(None) 这种调用会撞到「不能直接创建 type 的对象」。 */
  TYPES.type.ctor = (args, kwargs, line) => {
    if (args.length === 1) return typeOf(args[0]);
    raise("TypeError", "type() 要么 1 个参数（查类型），要么 3 个参数（造类）", line);
  };

  /* 取一个值的类型对象 */
  function typeOf(v) {
    if (v === null || v === undefined) return TYPES.NoneType;
    if (v === true || v === false) return TYPES.bool;
    if (typeof v === "bigint") return TYPES.int;
    if (typeof v === "number") return Number.isInteger(v) ? TYPES.int : TYPES.float;
    if (v instanceof PyFloat) return TYPES.float;
    if (typeof v === "string") return TYPES.str;
    if (v instanceof PyBytes) return TYPES.bytes;
    if (Array.isArray(v)) return TYPES.list;
    if (v instanceof PyTuple) return TYPES.tuple;
    if (v instanceof PyDict) return TYPES.dict;
    if (v instanceof PySet) return TYPES.set;
    if (v instanceof PyExc) return v.typeObj;
    if (v instanceof PyObj) return v.cls;
    if (v instanceof PyType || v instanceof PyClass) return TYPES.type;
    if (v instanceof PyModule) return TYPES.module;
    if (v instanceof PyFunc || v instanceof PyBoundMethod || v.__builtin) return TYPES.function;
    return TYPES.object;
  }

  /* A 是不是 B 的子类（含自身）。走 MRO，支持多继承。 */
  function isSubclassOf(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    if (a instanceof PyClass) {
      return a.mro().some(c => c === b);
    }
    let c = a.base;
    while (c) {
      if (c === b) return true;
      c = c.base;
    }
    return false;
  }

  /* isinstance 的类型参数：可以是类型，也可以是类型的元组 */
  function matchType(v, spec, line) {
    if (spec instanceof PyTuple) return spec.items.some(s => matchType(v, s, line));
    const t = typeOf(v);
    if (spec instanceof PyType || spec instanceof PyClass) return isSubclassOf(t, spec);
    raise("TypeError", `isinstance() 的第 2 个参数必须是类型或类型的元组，你给的是 ${typeName(spec)}`, line);
  }

  /* 惰性序列的标记：map/filter/zip/enumerate/reversed/dict.keys() 在 Python 里不是列表，
   * 直接 print 出来是 <map object at 0x...>。这里仍然存成数组（方便内部遍历），
   * 但打印时按 Python 的样子来，免得学员以为「print(map(...)) 会列出内容」。 */
  let LAZY_SEQ = 0;
  function lazySeq(arr, label) {
    arr.__lazy = label;
    arr.__lazyId = 0x7f0000 + (++LAZY_SEQ) * 0x40;
    return arr;
  }

  /* ============================================================
     值的表示
     ============================================================ */
  class PyFloat { constructor(v) { this.v = v; } }
  class PyTuple { constructor(items) { this.items = items; } }

  /* bytes：真的按字节存，不是「长得像的字符串」。
   * data 是 Uint8Array，repr 走 Python 的 b'...' 写法。
   * 字面量里 \xNN 转义出来的字节必须原样保留（b"\xff" 就是 [255]），
   * 所以字面量走 fromRaw（按 Latin-1 一一映射），不经过 UTF-8 编码。 */
  class PyBytes {
    constructor(data) { this.data = data instanceof Uint8Array ? data : new Uint8Array(data); }
    static fromText(s) { return new PyBytes(new TextEncoder().encode(s)); }
    /* 字面量：字符串里的每个 UTF-16 码元就是一个字节（词法器保证它们都 <= 0xFF） */
    static fromRaw(s) {
      const out = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
      return new PyBytes(out);
    }
    toText() { return new TextDecoder("utf-8", { fatal: false }).decode(this.data); }
  }
  function bytesEqual(a, b) {
    if (a.data.length !== b.data.length) return false;
    for (let i = 0; i < a.data.length; i++) if (a.data[i] !== b.data[i]) return false;
    return true;
  }
  function bytesCompare(a, b) {
    const n = Math.min(a.data.length, b.data.length);
    for (let i = 0; i < n; i++) {
      if (a.data[i] !== b.data[i]) return a.data[i] < b.data[i] ? -1 : 1;
    }
    return a.data.length === b.data.length ? 0 : (a.data.length < b.data.length ? -1 : 1);
  }
  function bytesConcat(a, b) {
    const out = new Uint8Array(a.data.length + b.data.length);
    out.set(a.data, 0);
    out.set(b.data, a.data.length);
    return new PyBytes(out);
  }
  function bytesRepeat(a, n) {
    const out = new Uint8Array(a.data.length * n);
    for (let i = 0; i < n; i++) out.set(a.data, i * a.data.length);
    return new PyBytes(out);
  }
  /* repr(b'...')：可打印 ASCII 原样，其余按 \xNN 转义。
   * 内容里有单引号且没有双引号时，整串用双引号包起来（和 CPython 一致）。 */
  function bytesRepr(b) {
    let hasSingle = false, hasDouble = false;
    for (const byte of b.data) {
      if (byte === 0x27) hasSingle = true;
      else if (byte === 0x22) hasDouble = true;
    }
    const quote = hasSingle && !hasDouble ? '"' : "'";
    let out = "b" + quote;
    for (const byte of b.data) {
      if (byte === 0x5c) out += "\\\\";
      else if (byte === quote.charCodeAt(0)) out += "\\" + quote;
      else if (byte === 0x0a) out += "\\n";
      else if (byte === 0x0d) out += "\\r";
      else if (byte === 0x09) out += "\\t";
      else if (byte >= 0x20 && byte < 0x7f) out += String.fromCharCode(byte);
      else out += "\\x" + byte.toString(16).padStart(2, "0");
    }
    return out + quote;
  }

  /* 集合成员判断要按 Python 的相等语义（1 和 1.0 和 True 是同一个东西） */
  function setHas(s, item) {
    for (const x of s.set) if (deepEqual(x, item)) return true;
    return false;
  }

  /* 字典的键必须可 hash：列表、字典、集合都不行（Python 报 TypeError） */
  function checkHashable(k, line) {
    if (Array.isArray(k) || k instanceof PyDict || k instanceof PySet || k instanceof PyListProxy) {
      raise("TypeError", `不能把 ${typeName(k)} 当字典的键（unhashable type: '${typeName(k)}'）。可用字符串、数字、元组当键。`, line);
    }
  }

  function dictKeyEqual(a, b) {
    if (a === b) return true;
    const aNumeric = typeof a === "boolean" || isNum(a);
    const bNumeric = typeof b === "boolean" || isNum(b);
    if (aNumeric && bNumeric) return numEqual(a, b);
    if (a instanceof PyBytes && b instanceof PyBytes) return bytesEqual(a, b);
    return false;
  }
  // Map 保留首次插入的键对象，同时让 True/1、False/0 等等价键共用一项。
  class PyDictMap extends Map {
    constructor(entries) {
      super();
      if (entries) for (const [k, v] of entries) this.set(k, v);
    }
    findKey(key) {
      for (const existing of super.keys()) if (dictKeyEqual(existing, key)) return existing;
      return key;
    }
    has(key) { return super.has(this.findKey(key)); }
    get(key) { return super.get(this.findKey(key)); }
    set(key, value) { return super.set(this.findKey(key), value); }
    delete(key) { return super.delete(this.findKey(key)); }
  }
  class PyDict { constructor(map) { this.map = new PyDictMap(map); } }
  class PySet { constructor(set) { this.set = set || new Set(); } }
  class PyModule { constructor(name, members) { this.name = name; this.members = members; } }
  class PyClass {
    constructor(name, methods, bases) {
      this.name = name;
      this.methods = methods;
      // bases 可以是单个类，也可以是数组（多继承）
      this.bases = Array.isArray(bases) ? bases.filter(Boolean) : (bases ? [bases] : []);
      this.base = this.bases.length ? this.bases[0] : null;   // 兼容旧代码
      this.classAttrs = new Map();
      this.__callable = true;   // 类名() 就是造对象
      this.__mro = null;
    }
    /* C3 线性化：和 Python 的方法解析顺序一致。
     * class C(A, B) 的 MRO 是 [C, A, B, object]，所以同名的方法按这个顺序找。 */
    mro() {
      if (this.__mro) return this.__mro;
      const merge = (seqs) => {
        const out = [];
        let seqList = seqs.map(s => s.slice());
        for (;;) {
          seqList = seqList.filter(s => s.length);
          if (!seqList.length) return out;
          let head = null;
          for (const seq of seqList) {
            const cand = seq[0];
            // 候选不能出现在任何序列的尾部（否则它还得排在别人后面）
            if (!seqList.some(s => s.slice(1).includes(cand))) { head = cand; break; }
          }
          if (head === null) {
            raise("TypeError", `类 ${this.name} 的继承顺序有矛盾（C3 线性化失败）。请调整括号里父类的顺序。`, 0);
          }
          out.push(head);
          for (const seq of seqList) {
            const i = seq.indexOf(head);
            if (i >= 0) seq.splice(i, 1);
          }
        }
      };
      const seqList = [[this]];
      for (const b of this.bases) {
        const bm = b instanceof PyClass ? b.mro() : [b];
        seqList.push(bm);
      }
      const result = merge(seqList.map(s => s.slice()));
      // 带上内置类型 / object
      if (!result.includes(TYPES.object)) result.push(TYPES.object);
      this.__mro = result;
      return result;
    }
    lookup(n) {
      for (const c of this.mro()) {
        if (c instanceof PyClass) {
          if (c.methods.has(n)) return c.methods.get(n);
          if (c.classAttrs && c.classAttrs.has(n)) return c.classAttrs.get(n);
        } else if (c instanceof PyType) {
          const f = c.lookup(n);
          if (f) return f;
        }
      }
      return null;
    }
    call(args, kwargs, line) {
      const obj = new PyObj(this);
      // 类属性对实例可见（只读）
      for (const c of this.mro()) {
        if (c instanceof PyClass) {
          for (const [k, v] of c.classAttrs) if (!obj.dict.has(k)) obj.dict.set(k, v);
        }
      }
      const init = this.lookup("__init__");
      if (!init) {
        if (args.length) raise("TypeError", `${this.name}() 不接受参数：这个类没有定义 __init__`, line);
        return obj;
      }
      if (init instanceof PyStaticMethod) {
        if (args.length) raise("TypeError", `${this.name}() 的 __init__ 是静态方法，不能带参数造对象。`, line);
        init.call([], kwargs, line);
        return obj;
      }
      if (init instanceof PyClassMethod) {
        if (args.length) raise("TypeError", `${this.name}() 的 __init__ 是类方法，不能带参数造对象。`, line);
        init.call([this], kwargs, line);
        return obj;
      }
      init.call([obj, ...args], kwargs, line);
      return obj;
    }
  }
  class PyObj {
    constructor(cls) { this.cls = cls; this.dict = new Map(); }
    lookup(n) {
      if (this.dict.has(n)) return this.dict.get(n);
      let c = this.cls;
      while (c) {
        if (c instanceof PyClass) {
          if (c.methods.has(n)) return c.methods.get(n);
          if (c.classAttrs && c.classAttrs.has(n)) return c.classAttrs.get(n);
        } else if (c instanceof PyType) {
          const f = c.lookup(n);
          if (f) return f;
        }
        c = c.base;
      }
      return undefined;
    }
  }
  class PyFunc {
    constructor(name, params, body, closure) {
      this.__callable = true;
      this.name = name;
      this.params = params;
      this.body = body;
      this.closure = closure;
      this.__kind = "function";     // "function" | "classmethod" | "staticmethod" | "property"
      this.__definingScope = null;
      // 默认参数在定义函数时求值，并在多次调用之间共享对象。
      this.defaults = params.list.map(p => p.def ? evalNode(p.def, closure) : null);
    }
    call(args, kwargs, line) {
      const scope = new Scope(this.closure);
      // 记下这次调用的第一个实参（方法调用时就是 self），super() 靠它找对象
      this.__boundSelf = args.length ? args[0] : undefined;
      const positional = this.params.list;      // [{name, def}]
      const star = this.params.star;            // 名字或 null
      const kwstar = this.params.kwstar;        // 名字或 null
      let ai = 0;
      for (const p of positional) {
        if (ai < args.length) { scope.declare(p.name, args[ai++]); }
        else if (kwargs.has(p.name)) { scope.declare(p.name, kwargs.get(p.name)); }
        else if (p.def) { scope.declare(p.name, this.defaults[positional.indexOf(p)]); }
        else if (p.name === this.params.selfName && args.length === 0) {
          raise("TypeError", `${this.name}() 缺少 self`, line);
        } else {
          raise("TypeError", `${this.name}() 少了一个参数：${p.name}`, line);
        }
      }
      const rest = args.slice(ai);
      if (star) scope.declare(star, rest);
      else if (rest.length) {
        raise("TypeError", `${this.name}() 只接受 ${positional.length} 个位置参数，你给了 ${args.length} 个`, line);
      }
      if (kwstar) {
        const d = new PyDict();
        for (const [k, v] of kwargs) {
          if (!positional.some(p => p.name === k)) d.map.set(k, v);
        }
        scope.declare(kwstar, d);
      } else {
        for (const k of kwargs.keys()) {
          if (!positional.some(p => p.name === k)) {
            raise("TypeError", `${this.name}() 没有名为 ${k} 的参数`, line);
          }
        }
      }
      CALL_STACK.push(this);
      try {
        execBlock(this.body, scope);
      } catch (e) {
        if (e instanceof ReturnSig) return e.value;
        throw e;
      } finally {
        CALL_STACK.pop();
      }
      return null;
    }
  }
  /* @classmethod 包装：调用时把「类」当第一个参数传进去 */
  class PyClassMethod {
    constructor(fn) { this.__callable = true; this.fn = fn; this.name = fn.name; this.__kind = "classmethod"; this.__definingScope = fn.__definingScope; }
    call(args, kwargs, line) { return this.fn.call(args, kwargs, line); }
  }
  /* @staticmethod 包装：调用时不传 self */
  class PyStaticMethod {
    constructor(fn) { this.__callable = true; this.fn = fn; this.name = fn.name; this.__kind = "staticmethod"; }
    call(args, kwargs, line) { return this.fn.call(args, kwargs, line); }
  }
  /* @property 包装：读属性时自动调用 */
  class PyProperty {
    constructor(fn) { this.__callable = true; this.fn = fn; this.name = fn.name; this.__kind = "property"; }
    call(args, kwargs, line) { return this.fn.call(args, kwargs, line); }
  }
  class PyBoundMethod {
    constructor(fn, self) { this.__callable = true; this.fn = fn; this.self = self; this.name = fn.name; }
    call(args, kwargs, line) {
      if (this.fn instanceof PyClassMethod) return this.fn.call([this.self.cls || this.self, ...args], kwargs, line);
      if (this.fn instanceof PyStaticMethod) return this.fn.call(args, kwargs, line);
      return this.fn.call([this.self, ...args], kwargs, line);
    }
  }
  function builtin(name, fn) {
    return {
      __callable: true,
      __builtin: true,
      name,
      call(args, kwargs, line) { return fn(args, kwargs, line); }
    };
  }
  function isCallable(v) { return !!(v && v.__callable); }
  /* 判断是不是内置的 classmethod / staticmethod / property。
   * 它们在 Python 里是 type 对象，不接受「被包装的函数」当普通参数用，
   * 所以这里用专门的包装类来表达，而不是当成普通装饰器调用。 */
  function isBuiltinNamed(v, name) {
    return !!(v && v.__builtin && v.name === name);
  }

  /* ============================================================
     数值 / 字符串 / 容器 基础操作

     数值表示（整个解释器里数值行为的唯一来源）：
       int   → BigInt      永远精确：2**64 就是 18446744073709551616，不会退化成浮点
       float → PyFloat(v)  JS number，和 CPython float 同为 IEEE754 双精度
       bool  → true/false  参与算术和比较时当 1 / 0，结果是 int（True + True == 2）
     ============================================================ */
  const isInt = v => typeof v === "bigint";
  const isFloat = v => v instanceof PyFloat;
  const isBool = v => typeof v === "boolean";
  const isNum = v => typeof v === "bigint" || v instanceof PyFloat || typeof v === "boolean";
  /* 取出 JS number：只在确实要浮点运算 / 格式化时用，大整数会丢精度 */
  const fval = v => (v instanceof PyFloat ? v.v
    : (typeof v === "bigint" ? Number(v)
      : (typeof v === "boolean" ? (v ? 1 : 0) : v)));
  /* bool 当整数用：True → 1n */
  const ival = v => (typeof v === "bigint" ? v : (typeof v === "boolean" ? (v ? 1n : 0n) : null));

  /* JS number → BigInt；inf / nan 不能转成整数，返回 null */
  function toBig(v) {
    if (typeof v === "bigint") return v;
    if (typeof v === "boolean") return v ? 1n : 0n;
    if (typeof v !== "number" || !Number.isFinite(v)) return null;
    return BigInt(Math.trunc(v));
  }

  /* Python 的 // 和 % 都是「向下取整」，余数符号跟除数。
   * BigInt 自带的 / % 是「向零截断」，所以要自己修正。 */
  function fdiv(a, b) {
    let q = a / b;
    if (a % b !== 0n && ((a < 0n) !== (b < 0n))) q -= 1n;
    return q;
  }
  function fmod(a, b) {
    let r = a % b;
    if (r !== 0n && ((r < 0n) !== (b < 0n))) r += b;
    return r;
  }

  /* 精确比较 int 和 float。
   * 直接 Number(bigint) 会在 2**53 以上丢精度，所以先把 float 截断成整数再比，
   * 整数部分相等时再看小数部分。返回 -1 / 0 / 1；float 是 nan 时返回 null（和谁都比不出大小）。 */
  function cmpIntFloat(big, f) {
    if (Number.isNaN(f)) return null;
    if (f === Infinity) return -1;
    if (f === -Infinity) return 1;
    const truncated = f < 0 ? Math.ceil(f) : Math.floor(f);
    const tb = toBig(truncated);
    if (tb === null) return null;
    if (tb < big) return 1;
    if (tb > big) return -1;
    const frac = f - truncated;
    if (frac === 0) return 0;
    return frac > 0 ? -1 : 1;
  }

  /* float 的最短可往返表示。
   * Python 的规则：先取最短可往返数字，再决定写法——
   *   绝对值 >= 1e16 或 < 1e-4 用科学计数法（1e16 → "1e+16"，1e-5 → "1e-05"），
   *   其余用定点（1.5 → "1.5"，100.0 → "100.0"）。
   * JS 的 String() 阈值是 1e21 / 1e-6，和 Python 不一样，所以要自己判。 */
  function floatRepr(x) {
    if (Number.isNaN(x)) return "nan";
    if (!Number.isFinite(x)) return x > 0 ? "inf" : "-inf";
    if (x === 0) return Object.is(x, -0) ? "-0.0" : "0.0";
    const abs = Math.abs(x);
    if (abs >= 1e16 || abs < 1e-4) {
      // toExponential() 不带参数 = 取最短可往返尾数；Python 要求指数至少两位
      const m = /^(-?)(\d(?:\.\d+)?)e([+-])(\d+)$/.exec(x.toExponential());
      if (!m) return x.toExponential();
      const [, sign, mant, esign, exp] = m;
      return `${sign}${mant}e${esign}${exp.length < 2 ? "0" + exp : exp}`;
    }
    const s = String(x);
    if (!/[.e]/.test(s)) return s + ".0";
    return s;
  }

  function numRepr(v) {
    if (v instanceof PyFloat) return floatRepr(v.v);
    if (typeof v === "bigint") return v.toString();
    if (typeof v === "boolean") return v ? "True" : "False";
    if (typeof v === "number") return Number.isInteger(v) ? String(v) : floatRepr(v);
    return String(v);
  }

  /* 数值相等：1 == 1.0 == True 成立，但 2**53+1 != float(2**53+1)，必须精确 */
  function numEqual(a, b) {
    if (isBool(a)) return numEqual(a ? 1n : 0n, b);
    if (isBool(b)) return numEqual(a, b ? 1n : 0n);
    if (isInt(a) && isInt(b)) return a === b;
    if (isFloat(a) && isFloat(b)) return a.v === b.v;   // NaN !== NaN，和 Python 一致
    if (isInt(a) && isFloat(b)) return cmpIntFloat(a, b.v) === 0;
    if (isFloat(a) && isInt(b)) return cmpIntFloat(b, a.v) === 0;
    return false;
  }

  /* 数值大小：返回 -1 / 0 / 1；含 nan 时返回 null（所有比较都是 False） */
  function numCompare(a, b) {
    if (isBool(a)) return numCompare(a ? 1n : 0n, b);
    if (isBool(b)) return numCompare(a, b ? 1n : 0n);
    if (isInt(a) && isInt(b)) return a < b ? -1 : (a > b ? 1 : 0);
    if (isFloat(a) && isFloat(b)) {
      if (Number.isNaN(a.v) || Number.isNaN(b.v)) return null;
      return a.v < b.v ? -1 : (a.v > b.v ? 1 : 0);
    }
    if (isInt(a) && isFloat(b)) return cmpIntFloat(a, b.v);
    if (isFloat(a) && isInt(b)) { const r = cmpIntFloat(b, a.v); return r === null ? null : -r; }
    return null;
  }

  /* int / int → float，除法要按真实有理数舍入到最接近的 double。
   * 直接 Number(x) / Number(y) 在 2**53 以上会双舍入出错，所以先放大被除数，
   * 让商有 64 位有效数字，再交给 Number() 一次舍入到 53 位。 */
  function bigDivToFloat(x, y) {
    if (y === 0n) return x === 0n ? NaN : (x > 0n ? Infinity : -Infinity);
    const neg = (x < 0n) !== (y < 0n);
    const ax = x < 0n ? -x : x;
    const ay = y < 0n ? -y : y;
    const bits = v => (v === 0n ? 0 : v.toString(2).length);
    let shift = 64 + bits(ay) - bits(ax);
    if (shift < 0) shift = 0;
    const num = ax << BigInt(shift);
    let q = num / ay;
    const r = num % ay;
    // 真实值是 (q + r/ay) / 2^shift；r/ay >= 1/2 时商要进一
    if (r !== 0n && r * 2n >= ay) q += 1n;
    const f = Number(q) / Math.pow(2, shift);
    return neg ? -f : f;
  }

  /* 四舍六入五成双（银行家舍入），和 CPython 的 round() 一致。
   * 不能用 x * 10**nd 再取整：2.675 乘 100 会变成 267.49999999999994 之类的近似值，
   * 舍入方向就错了。必须把 double 拆成「精确的分数」再做整数运算。 */
  function decomposeDouble(x) {
    // 返回 {num, den}，使得 x == num / den 精确成立，den 是 2 的幂
    if (x === 0) return { num: 0n, den: 1n };
    const buf = new ArrayBuffer(8);
    const dv = new DataView(buf);
    dv.setFloat64(0, x);
    // 必须用 getBigUint64 且大端读：直接 new BigUint64Array(buf) 会按平台字节序读，
    // 小端机器上会把高低位反过来，指数就算错了。
    const bits = dv.getBigUint64(0, false);
    const sign = (bits >> 63n) ? -1n : 1n;
    const exp = Number((bits >> 52n) & 0x7ffn);
    let frac = bits & ((1n << 52n) - 1n);
    if (exp === 0) return { num: sign * frac, den: 1n << 1074n };   // 次正规数
    frac |= (1n << 52n);
    const e = exp - 1075;   // 值 = frac * 2^e，frac 有 53 位
    if (e >= 0) return { num: sign * (frac << BigInt(e)), den: 1n };
    return { num: sign * frac, den: 1n << BigInt(-e) };
  }

  function roundHalfEven(x, nd) {
    if (!Number.isFinite(x)) return x;
    const { num, den } = decomposeDouble(x);
    // scaled = x * 10**nd，写成 num2 / div2
    let num2 = num, div2 = den;
    if (nd >= 0) num2 = num * (10n ** BigInt(nd));
    else div2 = den * (10n ** BigInt(-nd));
    let q = num2 / div2;
    let r = num2 % div2;
    // 改成向下取整：余数跟除数同号
    if (r !== 0n && ((num2 < 0n) !== (div2 < 0n))) { q -= 1n; r += div2; }
    const twice = r * 2n;
    const adiv = div2 < 0n ? -div2 : div2;
    let out;
    if (twice > adiv) out = q + 1n;
    else if (twice < adiv) out = q;
    else out = (((q % 2n) + 2n) % 2n === 0n) ? q : q + 1n;   // 正好一半：取偶数
    if (nd >= 0) return Number(out) / Math.pow(10, nd);
    return Number(out) * Math.pow(10, -nd);
  }

  /* 调用对象身上的 __str__ / __repr__。
   * 递归保护：__str__ 里又去 str(self) 会无限递归，Python 报 RecursionError，
   * 这里给一个明确的中文错误，而不是把 JS 栈撑爆。 */
  let DUNDER_DEPTH = 0;
  const MAX_DUNDER_DEPTH = 60;
  function callDunder(obj, name) {
    const f = obj.lookup(name);
    if (!f) return null;
    if (DUNDER_DEPTH >= MAX_DUNDER_DEPTH) {
      raise("RecursionError", `${name} 里又调用了自己，绕不出来了。检查是不是在 ${name} 里又打印/转字符串了同一个对象。`, 0);
    }
    DUNDER_DEPTH++;
    try {
      const out = f.call([obj], new Map(), 0);
      if (typeof out !== "string") {
        raise("TypeError", `${name} 必须返回字符串（str），你返回的是 ${typeName(out)}。在 return 里用 str(...) 包一下。`, 0);
      }
      return out;
    } finally {
      DUNDER_DEPTH--;
    }
  }

  /* 每个对象有一个唯一编号，repr 默认打印的就是它（Python 打印的是内存地址，道理一样） */
  let OBJ_SEQ = 0;
  function objAddress(obj) {
    if (!obj.__addr) obj.__addr = (0x7f0000 + (++OBJ_SEQ) * 0x40).toString(16);
    return "0x" + obj.__addr;
  }

  function pyRepr(v) {
    if (typeof v === "string") return reprString(v);
    if (v instanceof PyObj) {
      // repr 只认 __repr__；没定义就打印「类名 object at 地址」，不会退回去用 __str__
      const r = callDunder(v, "__repr__");
      if (r !== null) return r;
      return `<${v.cls.name} object at ${objAddress(v)}>`;
    }
    return pyStr(v);
  }
  function reprString(s) {
    const esc = s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t");
    if (esc.includes("'") && !esc.includes('"')) return '"' + esc + '"';
    return "'" + esc.replace(/'/g, "\\'") + "'";
  }
  function pyStr(v) {
    if (v === null || v === undefined) return "None";
    if (v === true) return "True";
    if (v === false) return "False";
    if (typeof v === "string") return v;
    if (isNum(v)) return numRepr(v);
    if (v instanceof PyBytes) return bytesRepr(v);
    if (Array.isArray(v)) {
      if (v.__lazy) return `<${v.__lazy} object at 0x${v.__lazyId.toString(16)}>`;
      return "[" + v.map(pyRepr).join(", ") + "]";
    }
    if (v instanceof PyTuple) {
      if (v.items.length === 1) return "(" + pyRepr(v.items[0]) + ",)";
      return "(" + v.items.map(pyRepr).join(", ") + ")";
    }
    if (v instanceof PyDict) {
      const parts = [];
      for (const [k, val] of v.map) parts.push(pyRepr(k) + ": " + pyRepr(val));
      return "{" + parts.join(", ") + "}";
    }
    if (v instanceof PySet) {
      if (!v.set.size) return "set()";
      return "{" + [...v.set].map(pyRepr).join(", ") + "}";
    }
    if (v instanceof PyExc) return v.message;
    if (v instanceof PyType) return `<class '${v.name}'>`;
    if (v instanceof PyFunc) return `<function ${v.name}>`;
    if (v instanceof PyBoundMethod) return `<bound method ${v.name}>`;
    if (v.__builtin) return `<built-in function ${v.name}>`;
    if (v instanceof PyClass) return `<class '${v.name}'>`;
    if (v instanceof PyObj) {
      // str 先找 __str__，没有再用 __repr__，都没有就打印默认格式
      const s = callDunder(v, "__str__");
      if (s !== null) return s;
      const r = callDunder(v, "__repr__");
      if (r !== null) return r;
      return `<${v.cls.name} object at ${objAddress(v)}>`;
    }
    if (v instanceof PyModule) return `<module '${v.name}'>`;
    return String(v);
  }

  function truthy(v) {
    if (v === null || v === undefined || v === false) return false;
    if (v === true) return true;
    if (isNum(v)) return !numEqual(v, 0n);
    if (typeof v === "string") return v.length > 0;
    if (Array.isArray(v)) return v.length > 0;
    if (v instanceof PyTuple) return v.items.length > 0;
    if (v instanceof PyDict) return v.map.size > 0;
    if (v instanceof PySet) return v.set.size > 0;
    return true;
  }

  const typeName = v => {
    if (v instanceof PyType) return "type";
    if (v instanceof PyExc) return v.typeObj.name;
    const t = typeOf(v);
    if (t === TYPES.object) return "object";
    return t.name;
  };
  const typeLabel = v => {
    if (v instanceof PyType) return `<class '${v.name}'>`;
    if (v instanceof PyExc) return `<class '${v.typeObj.name}'>`;
    if (v instanceof PyObj) return `<class '${v.cls.name}'>`;
    if (v instanceof PyClass) return `<class '${v.name}'>`;
    return `<class '${typeName(v)}'>`;
  };

  function deepEqual(a, b) {
    if (isNum(a) && isNum(b)) return numEqual(a, b);
    if (a === b) return true;
    if (typeof a !== typeof b && !(isNum(a) && isNum(b))) {
      if (!(a && b && typeof a === "object" && typeof b === "object")) return false;
    }
    if (a instanceof PyBytes && b instanceof PyBytes) return bytesEqual(a, b);
    if (Array.isArray(a) && Array.isArray(b)) {
      return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]));
    }
    if (a instanceof PyTuple && b instanceof PyTuple) return deepEqual(a.items, b.items);
    if (a instanceof PyDict && b instanceof PyDict) {
      if (a.map.size !== b.map.size) return false;
      for (const [k, v] of a.map) {
        if (!b.map.has(k)) return false;
        if (!deepEqual(v, b.map.get(k))) return false;
      }
      return true;
    }
    if (a instanceof PySet && b instanceof PySet) {
      if (a.set.size !== b.set.size) return false;
      for (const x of a.set) if (!b.set.has(x)) return false;
      return true;
    }
    return false;
  }

  /* ---- 二元运算 ---- */
  /* 序列重复的次数：Python 只接受整数（bool 也算），浮点要报错 */
  function repeatCount(v, line, what) {
    if (isBool(v)) return v ? 1 : 0;
    if (isInt(v)) {
      if (v > BigInt(MAX_COLLECTION_SIZE)) raise("MemoryError", `${what}太大了，练习里最多创建 ${MAX_COLLECTION_SIZE} 个元素`, line);
      return v < 0n ? 0 : Number(v);
    }
    if (isFloat(v)) {
      raise("TypeError", `${what}的次数必须是整数，你给的是 float。写 2 不要写 2.0。`, line);
    }
    raise("TypeError", `${what}的次数必须是整数，你给的是 ${typeName(v)}`, line);
  }

  function binop(op, a, b, line) {
    // 集合运算：& | - ^
    if (a instanceof PySet && b instanceof PySet) {
      if (op === "&") return new PySet(new Set([...a.set].filter(x => setHas(b, x))));
      if (op === "|") return new PySet(new Set([...a.set, ...b.set]));
      if (op === "-") return new PySet(new Set([...a.set].filter(x => !setHas(b, x))));
      if (op === "^") return new PySet(new Set([...a.set, ...b.set].filter(x => !(setHas(a, x) && setHas(b, x)))));
    }
    if (op === "%" && typeof a === "string") {
      // 老式 % 占位符：'%s 考了 %d 分' % (name, score)
      const vals = b instanceof PyTuple ? b.items.slice() : [b];
      let vi = 0;
      return a.replace(/%([-+ 0#]*)(\d*)(?:\.(\d+))?([sdifxXr%])/g, (m, flag, width, prec, t) => {
        if (t === "%") return "%";
        if (vi >= vals.length) raise("TypeError", "字符串里的 % 占位符比提供的值多。有几个 %s / %d，后面就要给几个值。", line);
        const v = vals[vi++];
        if (t === "s") return formatValue(v, (width || "") + (prec ? "." + prec : "") + "s");
        if (t === "r") return formatValue(pyRepr(v), "");
        if (t === "f") return formatValue(v, (width || "") + (prec ? "." + prec : "") + "f");
        if (t === "d" || t === "i") return formatValue(v, (width || "") + (prec ? "." + prec : "") + "d");
        if (t === "x") return formatValue(v, (width || "") + (prec ? "." + prec : "") + "x");
        if (t === "X") return formatValue(v, (width || "") + (prec ? "." + prec : "") + "X");
        if (t === "c") return String.fromCodePoint(Number(fval(v)));
        return m;
      });
    }
    if (op === "+") {
      if (typeof a === "string" && typeof b === "string") return a + b;
      if (typeof a === "string" || typeof b === "string") {
        if (a instanceof PyBytes || b instanceof PyBytes) {
          raise("TypeError", `不能这样相加：${typeName(a)} 和 ${typeName(b)}。bytes 只能和 bytes 用 + 拼接，文字要先 .encode()。`, line);
        }
        raise("TypeError", `不能这样相加：${typeName(a)} 和 ${typeName(b)}。字符串只能和字符串用 + 拼接，数字要先用 str() 或 f-string 转成文字。`, line);
      }
      if (a instanceof PyBytes && b instanceof PyBytes) return bytesConcat(a, b);
      if (a instanceof PyBytes || b instanceof PyBytes) {
        raise("TypeError", `不能这样相加：${typeName(a)} 和 ${typeName(b)}。bytes 只能和 bytes 用 + 拼接，文字要先 .encode()。`, line);
      }
      if (Array.isArray(a) && Array.isArray(b)) return a.concat(b);
      if (a instanceof PyTuple && b instanceof PyTuple) return new PyTuple(a.items.concat(b.items));
      if (isNum(a) && isNum(b)) return numAdd(a, b, line);
      raise("TypeError", `+ 不支持 ${typeName(a)} 和 ${typeName(b)}`, line);
    }
    if (op === "-" || op === "*" || op === "/" || op === "//" || op === "%" || op === "**"
        || op === "<<" || op === ">>" || op === "&" || op === "|" || op === "^") {
      if (op === "*") {
        if (typeof a === "string" && isNum(b)) {
          const count = repeatCount(b, line, "字符串重复");
          checkCollectionSize(a.length * count, line, "字符串重复");
          return a.repeat(count);
        }
        if (isNum(a) && typeof b === "string") {
          const count = repeatCount(a, line, "字符串重复");
          checkCollectionSize(b.length * count, line, "字符串重复");
          return b.repeat(count);
        }
        if (a instanceof PyBytes && isNum(b)) {
          const count = repeatCount(b, line, "bytes 重复");
          checkCollectionSize(a.data.length * count, line, "bytes 重复");
          return bytesRepeat(a, count);
        }
        if (isNum(a) && b instanceof PyBytes) {
          const count = repeatCount(a, line, "bytes 重复");
          checkCollectionSize(b.data.length * count, line, "bytes 重复");
          return bytesRepeat(b, count);
        }
        if (Array.isArray(a) && isNum(b)) {
          const count = repeatCount(b, line, "列表重复");
          checkCollectionSize(a.length * count, line, "列表重复");
          const out = [];
          for (let i = 0; i < count; i++) for (const item of a) out.push(item);
          return out;
        }
        if (isNum(a) && Array.isArray(b)) {
          const count = repeatCount(a, line, "列表重复");
          checkCollectionSize(b.length * count, line, "列表重复");
          const out = [];
          for (let i = 0; i < count; i++) for (const item of b) out.push(item);
          return out;
        }
        if (a instanceof PyTuple && isNum(b)) {
          const count = repeatCount(b, line, "元组重复");
          checkCollectionSize(a.items.length * count, line, "元组重复");
          const out = [];
          for (let i = 0; i < count; i++) for (const item of a.items) out.push(item);
          return new PyTuple(out);
        }
      }
      if (!isNum(a) || !isNum(b)) {
        if (op === "<<" || op === ">>" || op === "&" || op === "|" || op === "^") {
          if (isNum(a) || isNum(b)) {
            raise("TypeError", `${op} 只能用于整数，你给的是 ${typeName(a)} 和 ${typeName(b)}`, line);
          }
        }
        raise("TypeError", `${op} 只能用于数字，你给的是 ${typeName(a)} 和 ${typeName(b)}`, line);
      }
      return numArith(op, a, b, line);
    }
    raise("TypeError", `不支持的运算符 ${op}`, line);
  }

  /* 数值运算：int 之间永远精确（BigInt），只要有一边是 float 就走浮点 */
  function numAdd(a, b, line) {
    if (isInt(a) && isInt(b)) return a + b;
    const f = isFloat(a) || isFloat(b);
    if (!f) {
      // 两边都是 bool：True + True == 2（结果是 int）
      return (isBool(a) ? (a ? 1n : 0n) : a) + (isBool(b) ? (b ? 1n : 0n) : b);
    }
    return new PyFloat(fval(a) + fval(b));
  }

  function numArith(op, a, b, line) {
    // bool 当整数参与运算
    const x = isBool(a) ? (a ? 1n : 0n) : a;
    const y = isBool(b) ? (b ? 1n : 0n) : b;
    const bothInt = isInt(x) && isInt(y);

    if (op === "<<" || op === ">>") {
      if (!bothInt) {
        raise("TypeError", `${op} 只能用于整数，你给的是 ${typeName(a)} 和 ${typeName(b)}`, line);
      }
      if (y < 0n) raise("ValueError", "移位的位数不能是负数", line);
      if (y > 100000n) raise("MemoryError", "移位位数太大了", line);
      if (op === "<<") return x << y;
      return x >> y;   // BigInt 的 >> 是算术移位（向下取整），和 Python 一致
    }

    if (op === "&" || op === "|" || op === "^") {
      if (!bothInt) {
        raise("TypeError", `${op} 只能用于整数，你给的是 ${typeName(a)} 和 ${typeName(b)}`, line);
      }
      // 两个 bool 做位运算时结果还是 bool（True & True → True），其它情况是 int
      const r = op === "&" ? (x & y) : (op === "|" ? (x | y) : (x ^ y));
      if (isBool(a) && isBool(b)) return r === 1n;
      return r;
    }

    if (op === "-") {
      if (bothInt) return x - y;
      return new PyFloat(fval(x) - fval(y));
    }
    if (op === "*") {
      if (bothInt) return x * y;
      return new PyFloat(fval(x) * fval(y));
    }
    if (op === "/") {
      if (isFloat(y) ? y.v === 0 : y === 0n) raise("ZeroDivisionError", "不能除以 0。先判断一下除数是不是 0 再除。", line);
      if (bothInt) return new PyFloat(bigDivToFloat(x, y));
      return new PyFloat(fval(x) / fval(y));
    }
    if (op === "//") {
      if (isFloat(y) ? y.v === 0 : y === 0n) raise("ZeroDivisionError", "不能整除 0。", line);
      if (bothInt) return fdiv(x, y);
      const fx = fval(x), fy = fval(y);
      return new PyFloat(Math.floor(fx / fy));
    }
    if (op === "%") {
      if (isFloat(y) ? y.v === 0 : y === 0n) raise("ZeroDivisionError", "不能对 0 取余。", line);
      if (bothInt) return fmod(x, y);
      const fx = fval(x), fy = fval(y);
      return new PyFloat(((fx % fy) + fy) % fy);
    }
    if (op === "**") {
      if (bothInt) {
        if (y >= 0n) {
          if (y > 100000n) raise("MemoryError", "指数太大了", line);
          // 结果位数上限：防止 2**100000000 直接把内存吃掉
          if (y > 0n && x !== 0n && x !== 1n && x !== -1n) {
            const bits = x < 0n ? -x : x;
            const bitLen = BigInt(bits.toString(2).length - 1);
            if (bitLen * y > 4000000n) {
              raise("MemoryError", "这个幂运算的结果太大了，浏览器里算不出来。", line);
            }
          }
          return x ** y;
        }
        // 负指数：int ** 负整数 → float
        if (x === 0n) raise("ZeroDivisionError", "0 不能取负数次方。", line);
        return new PyFloat(bigDivToFloat(1n, x ** (-y)));
      }
      const fx = fval(x), fy = fval(y);
      if (fx === 0 && fy < 0) raise("ZeroDivisionError", "0 不能取负数次方。", line);
      if (fx < 0 && !Number.isInteger(fy)) {
        raise("ValueError", "负数不能开非整数次方（结果会变成复数）。", line);
      }
      return new PyFloat(Math.pow(fx, fy));
    }
    raise("TypeError", `不支持的运算符 ${op}`, line);
  }

  function compare(op, a, b, line) {
    if (op === "==") return deepEqual(a, b);
    if (op === "!=") return !deepEqual(a, b);
    if (op === "is") return isIdentical(a, b);
    if (op === "is not") return !isIdentical(a, b);
    if (op === "in") return contains(b, a, line);
    if (op === "not in") return !contains(b, a, line);
    let r;
    if (isNum(a) && isNum(b)) {
      r = numCompare(a, b);
      if (r === null) return false;      // nan 参与的任何大小比较都是 False
    } else if (typeof a === "string" && typeof b === "string") {
      r = a < b ? -1 : (a > b ? 1 : 0);
    } else if (a instanceof PyBytes && b instanceof PyBytes) {
      r = bytesCompare(a, b);
    } else if (Array.isArray(a) && Array.isArray(b)) {
      const n = Math.min(a.length, b.length);
      for (let i = 0; i < n; i++) {
        if (deepEqual(a[i], b[i])) continue;
        return compare(op, a[i], b[i], line);
      }
      r = a.length - b.length === 0 ? 0 : (a.length < b.length ? -1 : 1);
    } else if (a instanceof PyTuple && b instanceof PyTuple) {
      const n = Math.min(a.items.length, b.items.length);
      for (let i = 0; i < n; i++) {
        if (deepEqual(a.items[i], b.items[i])) continue;
        return compare(op, a.items[i], b.items[i], line);
      }
      r = a.items.length === b.items.length ? 0 : (a.items.length < b.items.length ? -1 : 1);
    } else {
      raise("TypeError", `不能比较 ${typeName(a)} 和 ${typeName(b)} 的大小`, line);
    }
    switch (op) {
      case "<": return r < 0;
      case "<=": return r <= 0;
      case ">": return r > 0;
      case ">=": return r >= 0;
    }
    raise("TypeError", `不支持的比较 ${op}`, line);
  }

  /* `is` 比的是「是不是同一个对象」。
   * 小整数和短字符串在 Python 里是缓存的，None/True/False 永远同一份；
   * 其它值只有真同一个引用才算。 */
  function isIdentical(a, b) {
    if (a === null || a === undefined) return b === null || b === undefined;
    if (isBool(a) || isBool(b)) return a === b;
    if (isInt(a) && isInt(b)) {
      // CPython 缓存 -5..256 的小整数
      const inCache = v => v >= -5n && v <= 256n;
      if (inCache(a) && inCache(b)) return a === b;
      return false;
    }
    return a === b;
  }

  function contains(container, item, line) {
    if (typeof container === "string") {
      if (typeof item !== "string") raise("TypeError", "字符串里只能用 in 找另一段文字", line);
      return container.includes(item);
    }
    if (container instanceof PyBytes) {
      if (item instanceof PyBytes) {
        const h = item.data, n = container.data;
        if (h.length === 0) return true;
        for (let i = 0; i + h.length <= n.length; i++) {
          let ok = true;
          for (let k = 0; k < h.length; k++) if (n[i + k] !== h[k]) { ok = false; break; }
          if (ok) return true;
        }
        return false;
      }
      if (isInt(item) || isBool(item)) {
        const b = isBool(item) ? (item ? 1 : 0) : Number(item);
        return b >= 0 && b <= 255 && container.data.includes(b);
      }
      raise("TypeError", "bytes 里只能用 in 找另一个 bytes 或 0-255 的整数", line);
    }
    if (Array.isArray(container)) return container.some(x => deepEqual(x, item));
    if (container instanceof PyTuple) return container.items.some(x => deepEqual(x, item));
    if (container instanceof PyDict) return container.map.has(item);
    if (container instanceof PySet) return setHas(container, item);
    raise("TypeError", `in 不能用在这里：${typeName(container)} 不是可遍历的容器`, line);
  }

  function iterate(v, line) {
    if (Array.isArray(v)) return v.slice();
    if (typeof v === "string") return v.split("");
    if (v instanceof PyTuple) return v.items.slice();
    if (v instanceof PyBytes) return [...v.data].map(x => BigInt(x));   // 遍历 bytes 得到 int
    if (v instanceof PyDict) {
      const keys = [...v.map.keys()];
      const ordered = v.__order || keys;
      return ordered.slice();
    }
    if (v instanceof PySet) return [...v.set];
    if (v && v.__order) return v.__order.slice();
    raise("TypeError", `${typeName(v)} 不能被 for 遍历`, line);
  }

  function length(v, line) {
    if (typeof v === "string") return BigInt(v.length);
    if (Array.isArray(v)) return BigInt(v.length);
    if (v instanceof PyTuple) return BigInt(v.items.length);
    if (v instanceof PyDict) return BigInt(v.map.size);
    if (v instanceof PySet) return BigInt(v.set.size);
    if (v instanceof PyBytes) return BigInt(v.data.length);
    if (v instanceof PyObj) {
      const f = v.lookup("__len__");
      if (f) {
        const n = f.call([v], new Map(), line);
        if (!isInt(n)) raise("TypeError", "__len__ 必须返回整数", line);
        return n;
      }
    }
    raise("TypeError", `len() 不能用于 ${typeName(v)}`, line);
  }

  /* ---- f-string / format() 格式化 ----
   * 支持 Python 的格式规格：[[fill]align][sign][#][0][width][,][.prec][type]
   * 对 int 用 BigInt 精确输出（2**64 的 ,d 就是 18,446,744,073,709,551,616）。 */
  function formatValue(v, spec) {
    if (!spec) return pyStr(v);
    const m = /^(?:(.)?([<>^=]))?([-+ ])?(#)?(0)?(\d+)?(,)?(?:\.(\d+))?([bcdEefFgGnosxX%])?$/.exec(spec);
    if (!m) {
      raise("ValueError", `格式说明「${spec}」看不懂。常用写法：.2f（保留两位小数）、>5（右对齐占 5 格）、,d（千分位）、05d（补零）。`, 0);
    }
    const [, fillChar, alignChar, signChar, alt, zeroFlag, widthStr, commaFlag, precStr, typeChar] = m;
    const prec = precStr === undefined ? null : parseInt(precStr, 10);
    const width = widthStr === undefined ? 0 : parseInt(widthStr, 10);
    const comma = !!commaFlag;
    const type = typeChar || "";
    const numeric = isNum(v);

    // 类型码和值类型不匹配时，Python 报 ValueError
    if (numeric && (type === "d" || type === "b" || type === "o" || type === "x" || type === "X")) {
      if (isFloat(v)) {
        raise("ValueError", `Unknown format code '${type}' for object of type 'float'：${type} 格式只能用于整数。`, 0);
      }
    }
    if (!numeric && type && type !== "s") {
      raise("ValueError", `Unknown format code '${type}' for object of type '${typeName(v)}'`, 0);
    }

    let body;
    let sign = "";
    if (!numeric) {
      if (type === "s" || type === "" ) body = pyStr(v);
      else body = pyStr(v);
      if (prec !== null) body = body.slice(0, prec);
    } else {
      const isBig = isInt(v) || isBool(v);
      const bi = isBool(v) ? (v ? 1n : 0n) : (isInt(v) ? v : null);
      let negative = false;
      let mag = bi;
      if (bi !== null) { negative = bi < 0n; mag = negative ? -bi : bi; }
      else { negative = v.v < 0 || Object.is(v.v, -0); mag = null; }

      if (type === "b" || type === "o" || type === "x" || type === "X" || type === "d") {
        if (bi === null) raise("ValueError", `Unknown format code '${type}' for object of type 'float'`, 0);
        let s = type === "d" ? mag.toString(10)
          : (type === "b" ? mag.toString(2) : (type === "o" ? mag.toString(8) : mag.toString(16)));
        if (type === "X") s = s.toUpperCase();
        if (prec !== null) s = s.padStart(prec, "0");
        body = (alt && type !== "d" ? ({ b: "0b", o: "0o", x: "0x", X: "0X" })[type] : "") + s;
        if (negative) sign = "-";
        else if (signChar === "+") sign = "+";
        else if (signChar === " ") sign = " ";
      } else if (type === "f" || type === "F") {
        const n = fval(v);
        body = Math.abs(n).toFixed(prec === null ? 6 : prec);
        if (negative || (n === 0 && Object.is(n, -0))) sign = "-";
        else if (signChar === "+") sign = "+";
        else if (signChar === " ") sign = " ";
      } else if (type === "e" || type === "E") {
        let s = Math.abs(fval(v)).toExponential(prec === null ? 6 : prec);
        // Python 的指数至少两位：1.5e+00
        s = s.replace(/e([+-])(\d)$/, "e$10$2");
        if (type === "E") s = s.toUpperCase();
        body = s;
        if (negative) sign = "-";
        else if (signChar === "+") sign = "+";
        else if (signChar === " ") sign = " ";
      } else if (type === "%") {
        const n = fval(v) * 100;
        body = Math.abs(n).toFixed(prec === null ? 6 : prec) + "%";
        if (negative) sign = "-";
        else if (signChar === "+") sign = "+";
        else if (signChar === " ") sign = " ";
      } else if (type === "g" || type === "G") {
        let s = formatG(fval(v), prec === null ? 6 : prec);
        if (type === "G") s = s.toUpperCase();
        body = s;
        if (negative) sign = "-";
        else if (signChar === "+") sign = "+";
        else if (signChar === " ") sign = " ";
      } else {
        // 无类型码：整数原样输出，浮点按 repr，.N 视作 .Nf
        if (bi !== null) {
          body = prec === null ? mag.toString(10) : mag.toString(10).padStart(prec, "0");
          if (negative) sign = "-";
          else if (signChar === "+") sign = "+";
          else if (signChar === " ") sign = " ";
        } else {
          body = prec === null ? floatRepr(Math.abs(v.v)) : Math.abs(v.v).toFixed(prec);
          if (negative) sign = "-";
          else if (signChar === "+") sign = "+";
          else if (signChar === " ") sign = " ";
        }
      }
      if (alt && !type) body = body;
    }

    // 千分位：只加在整数部分
    if (comma && numeric) {
      const parts = body.split(".");
      parts[0] = parts[0].replace(/\B(?=([0-9A-Za-z]{3})+(?![0-9A-Za-z]))/g, ",");
      body = parts.join(".");
    }

    let out = sign + body;
    const align = alignChar || (numeric ? ">" : "<");
    const fill = fillChar || (zeroFlag ? "0" : " ");
    if (width > out.length) {
      const pad = width - out.length;
      if (align === "<") out = out + fill.repeat(pad);
      else if (align === "^") out = fill.repeat(Math.floor(pad / 2)) + out + fill.repeat(Math.ceil(pad / 2));
      else if (align === "=" && numeric) out = sign + fill.repeat(pad) + body;
      else if (fill === "0" && numeric) out = sign + "0".repeat(pad) + body;
      else out = fill.repeat(pad) + out;
    }
    return out;
  }

  /* Python 的 'g' 格式：去掉多余的 0，必要时用科学计数法 */
  function formatG(x, prec) {
    if (!Number.isFinite(x)) return floatRepr(x);
    if (x === 0) return "0";
    const p = prec <= 0 ? 1 : prec;
    const exp = Math.floor(Math.log10(Math.abs(x)));
    if (exp < -4 || exp >= p) {
      let s = Math.abs(x).toExponential(p - 1);
      s = s.replace(/\.?0+e/, "e").replace(/e([+-])(\d)$/, "e$10$2");
      return s;
    }
    let s = Math.abs(x).toFixed(Math.max(0, p - 1 - exp));
    if (s.includes(".")) s = s.replace(/\.?0+$/, "");
    return s;
  }

  /* ============================================================
     词法
     ============================================================ */
  const KEYWORDS = new Set([
    "and", "as", "assert", "break", "class", "continue", "def", "del", "elif", "else",
    "except", "finally", "for", "from", "global", "if", "import", "in", "is", "lambda",
    "nonlocal", "not", "or", "pass", "raise", "return", "try", "while", "with", "yield"
  ]);
  const OPS = [
    "**=", "//=", "<<=", ">>=", "==", "!=", "<=", ">=", "//", "**", "+=", "-=", "*=", "/=",
    "%=", "&=", "|=", "^=", "->", ":=", "<<", ">>", "+", "-", "*", "/", "%", "<", ">", "=",
    "(", ")", "[", "]", "{", "}", ",", ":", ".", ";", "&", "|", "^", "~", "@"
  ];

  function tokenize(src) {
    const toks = [];
    const n = src.length;
    let i = 0, line = 1, depth = 0, atBol = true;
    const indents = [0];
    const altIndents = [0];   // 同一缩进栈按 tab=1 算的宽度，用来找 Tab/空格混用
    const push = (t, v) => toks.push({ t, v, line });

    if (src.charCodeAt(0) === 0xfeff) i = 1;

    while (i < n) {
      if (atBol && depth === 0) {
        const startLine = line;
        let j = i, ind = 0, indAlt = 0, hasTab = false, hasSpace = false;
        while (j < n && (src[j] === " " || src[j] === "\t")) {
          if (src[j] === "\t") {
            hasTab = true;
            ind = ind + 8 - (ind % 8);   // tab 补到 8 的倍数（CPython 的规则）
            indAlt += 1;                 // 按 tab=1 算的宽度，用来找「混用」
          } else {
            hasSpace = true;
            ind += 1;
            indAlt += 1;
          }
          j++;
        }
        if (j >= n) { i = j; break; }
        const ch = src[j];
        if (ch === "\n") { i = j + 1; line++; continue; }
        if (ch === "\r") { i = j + 1; continue; }
        if (ch === "#") { while (j < n && src[j] !== "\n") j++; i = j; continue; }
        const top = indents[indents.length - 1];
        const altTop = altIndents[altIndents.length - 1];
        /* Tab 和空格混用：按 tab=8 和 tab=1 两种算法，「这一行是缩进、同一层、还是退格」
         * 结论不一样，就说明写法有歧义。Python 报 TabError，这里也报，并把话说明白。
         * 注意：必须每行都比——即使这一行没有 Tab，前面 Tab 行留下的两套缩进栈也可能已经对不上。 */
        const relA = ind > top ? 1 : (ind < top ? -1 : 0);
        const relB = indAlt > altTop ? 1 : (indAlt < altTop ? -1 : 0);
        if (relA !== relB) {
          raise("TabError", `第 ${startLine} 行的缩进把 Tab 和空格混用了：按 Tab 占 8 格算和按 Tab 占 1 格算，Python 判断这一行「该缩进 / 同一层 / 该退格」的结论不一样。`, startLine,
            "整份代码统一用一种缩进：要么全用 4 个空格（推荐），要么全用 Tab。Python 官方推荐用空格。");
        }
        if (ind > top) {
          indents.push(ind); altIndents.push(indAlt); push("INDENT");
        } else if (ind < top) {
          while (indents.length > 1 && ind < indents[indents.length - 1]) { indents.pop(); altIndents.pop(); push("DEDENT"); }
          if (ind !== indents[indents.length - 1]) {
            raise("IndentationError", `缩进乱了：第 ${startLine} 行缩进 ${ind} 列，对不上前面任何一层的缩进。Python 靠缩进划分代码块，同一个块里必须对齐。`, startLine,
              "把这一行的缩进改成和上面同级的行完全一样（同级行用同样的空格数）。");
          }
        }
        i = j; atBol = false; continue;
      }

      const c = src[i];
      if (c === "\n") {
        line++; i++;
        if (depth === 0) { push("NEWLINE"); atBol = true; }
        continue;
      }
      if (c === " " || c === "\t" || c === "\r") { i++; continue; }
      if (c === "\\" && (src[i + 1] === "\n" || src[i + 1] === "\r")) { i += 2; line++; continue; }
      if (c === "#") { while (i < n && src[i] !== "\n") i++; continue; }

      // 字符串（含 f/r/b 前缀、三引号）
      const pre = /[fFrRbBuU]{0,2}/.exec(src.slice(i, i + 2))[0];
      const qIdx = i + pre.length;
      if ((src[qIdx] === '"' || src[qIdx] === "'") && /^[fFrRbBuU]{0,2}$/.test(pre)) {
        const quote = src[qIdx];
        const triple = src[qIdx + 1] === quote && src[qIdx + 2] === quote;
        const startLine = line;
        const isF = /f/i.test(pre);
        const isB = /b/i.test(pre);
        const isR = /r/i.test(pre);
        if (isF && isB) raise("SyntaxError", "一个字符串不能同时是 f 和 b。要么用 f\"...\" 插值，要么用 b\"...\" 表示字节。", startLine);
        let j = qIdx + (triple ? 3 : 1);
        let out = "";
        // bytes 字面量里的 \xNN 会产生 0x80 以上的字节，这是合法的；
        // 只有「源文件里直接写的中文」才要报错，所以要分开记。
        const escapedHigh = new Set();
        let closed = false;
        while (j < n) {
          if (triple && src[j] === quote && src[j + 1] === quote && src[j + 2] === quote) {
            j += 3; closed = true; break;
          }
          if (!triple && src[j] === quote) { j += 1; closed = true; break; }
          if (!triple && src[j] === "\n") break;
          if (src[j] === "\\") {
            const nx = src[j + 1];
            if (nx === "\n") { line++; j += 2; continue; }     // 行尾续行
            if (isR) { out += "\\" + nx; j += 2; continue; }  // r"..." 原样保留反斜杠
            if (nx === "x") {
              const hex = src.slice(j + 2, j + 4);
              if (/^[0-9a-fA-F]{2}$/.test(hex)) {
                if (!isB) raise("SyntaxError", "\\x 转义只能用在 bytes 里（b\"...\"）。普通字符串请用 \\u。", startLine);
                escapedHigh.add(out.length);
                out += String.fromCharCode(parseInt(hex, 16));
                j += 4; continue;
              }
            }
            if (nx === "u") {
              const hex = src.slice(j + 2, j + 6);
              if (/^[0-9a-fA-F]{4}$/.test(hex)) { out += String.fromCharCode(parseInt(hex, 16)); j += 6; continue; }
            }
            const map = { n: "\n", t: "\t", r: "\r", "\\": "\\", "'": "'", '"': '"', "0": "\0", a: "\x07", b: "\b", f: "\f", v: "\v" };
            out += map[nx] !== undefined ? map[nx] : nx;
            j += 2;
            continue;
          }
          if (src[j] === "\n") line++;
          out += src[j];
          j++;
        }
        if (!closed) {
          raise("SyntaxError", `第 ${startLine} 行的引号没有配对。字符串必须用一个引号开始、同一个引号结束。`, startLine);
        }
        if (isB) {
          // bytes 字面量里不能直接写中文等非 ASCII 字符（\xNN 转义出来的字节是允许的）
          for (let k = 0; k < out.length; k++) {
            if (out.charCodeAt(k) > 0x7f && !escapedHigh.has(k)) {
              raise("SyntaxError", "bytes 字面量里不能直接写中文等非 ASCII 字符。先写成普通字符串再 .encode()：\"中文\".encode()", startLine);
            }
          }
        }
        if (isF) push("FSTRING", out);
        else if (isB) push("BYTES", out);
        else push("STRING", out);
        i = j; continue;
      }

      // 数字：支持 0x / 0o / 0b 进制、下划线分隔、浮点和科学计数法
      if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(src[i + 1] || ""))) {
        const m = /^(0[xX][0-9a-fA-F_]+|0[oO][0-7_]+|0[bB][01_]+|\d[\d_]*\.[\d_]*(?:[eE][+-]?\d+)?|\.\d[\d_]*(?:[eE][+-]?\d+)?|\d[\d_]*(?:[eE][+-]?\d+)?)/.exec(src.slice(i));
        const raw = m[0];
        i += raw.length;
        const clean = raw.replace(/_/g, "");
        if (/^0[xX]/.test(raw)) {
          if (!/^0[xX][0-9a-fA-F]+$/.test(clean)) raise("SyntaxError", `十六进制数 ${raw} 写错了：0x 后面只能跟 0-9 和 a-f。`, line);
          push("NUMBER", clean, false); toks[toks.length - 1].big = BigInt(clean);
        } else if (/^0[oO]/.test(raw)) {
          if (!/^0[oO][0-7]+$/.test(clean)) raise("SyntaxError", `八进制数 ${raw} 写错了：0o 后面只能跟 0-7。`, line);
          push("NUMBER", clean, false); toks[toks.length - 1].big = BigInt(clean);
        } else if (/^0[bB]/.test(raw)) {
          if (!/^0[bB][01]+$/.test(clean)) raise("SyntaxError", `二进制数 ${raw} 写错了：0b 后面只能跟 0 和 1。`, line);
          push("NUMBER", clean, false); toks[toks.length - 1].big = BigInt(clean);
        } else if (/[.eE]/.test(clean)) {
          push("NUMBER", clean, true); toks[toks.length - 1].isFloat = true;
          toks[toks.length - 1].num = parseFloat(clean);
        } else {
          // 十进制整数：前导 0 是语法错误（Python 3 不允许 0123）
          if (/^0\d/.test(clean)) {
            raise("SyntaxError", `数字 ${raw} 不能有前导 0。要写八进制请用 0o 前缀，比如 0o17。`, line);
          }
          push("NUMBER", clean, false); toks[toks.length - 1].big = BigInt(clean);
        }
        continue;
      }

      // 标识符 / 关键字
      if (/[A-Za-z_\u4e00-\u9fff]/.test(c)) {
        let j = i;
        while (j < n && /[A-Za-z0-9_\u4e00-\u9fff]/.test(src[j])) j++;
        const word = src.slice(i, j);
        push(KEYWORDS.has(word) ? "KW" : "NAME", word);
        i = j; continue;
      }

      // 运算符
      let matched = false;
      for (const op of OPS) {
        if (src.startsWith(op, i)) {
          if (op === "(" || op === "[" || op === "{") depth++;
          if (op === ")" || op === "]" || op === "}") depth = Math.max(0, depth - 1);
          push("OP", op);
          i += op.length;
          matched = true;
          break;
        }
      }
      if (matched) continue;

      raise("SyntaxError", `第 ${line} 行有个看不懂的字符：「${c}」。中文标点（，。；：！？）不能出现在代码里，要换成英文的 , . ; : ! ?`, line);
    }

    if (toks.length && toks[toks.length - 1].t !== "NEWLINE" && toks[toks.length - 1].t !== "DEDENT") push("NEWLINE");
    while (indents.length > 1) { indents.pop(); push("DEDENT"); }
    push("EOF");
    return toks;
  }

  /* ============================================================
     语法分析
     ============================================================ */
  class Parser {
    constructor(toks) {
      this.toks = toks;
      this.p = 0;
      this.uses = { for: 0, while: 0, if: 0, def: 0, listcomp: 0, dictcomp: 0, lambda: 0, print: 0, input: 0, try: 0, class: 0, total: 0 };
      this.line = 1;
    }
    peek(o = 0) { return this.toks[this.p + o]; }
    next() {
      const t = this.toks[this.p++];
      if (t) this.line = t.line;
      return t;
    }
    at(t, v) { const x = this.peek(); return x && x.t === t && (v === undefined || x.v === v); }
    eat(t, v) { if (this.at(t, v)) return this.next(); return null; }
    expect(t, v, msg) {
      if (this.at(t, v)) return this.next();
      const got = this.peek();
      raise("SyntaxError", msg || `第 ${got ? got.line : this.line} 行少了东西：这里应该是 ${v || t}，实际是「${got ? got.v : "文件末尾"}」`, got ? got.line : this.line);
    }
    /* 默认的 line 是「最后一个 token 所在行」：表达式用它报错正合适；
     * 语句要在 parseStatement / 各块语句解析里改成起始行，并补上 end（见那两处的说明）。 */
    node(type, props, line) { return Object.assign({ type, line: line === undefined ? this.line : line }, props); }
    /* 块语句（if/for/def…）的末行 = 语句头末行与各分支身体末行的最大值 */
    blockEnd(headEnd, ...bodies) {
      let end = headEnd;
      for (const b of bodies) for (const s of b) end = Math.max(end, s.end);
      return end;
    }

    parseModule() {
      const body = [];
      while (!this.at("EOF")) {
        if (this.eat("NEWLINE")) continue;
        if (this.eat("INDENT")) continue;
        if (this.eat("DEDENT")) continue;
        body.push(this.parseStatement());
      }
      return body;
    }

    parseBlock() {
      /* 冒号属于「语句头」那一行（if x > 1:）。报错行取语句头的最后一行，而不是下一个 token 所在行：
       * 否则「if x > 1 ↵ print("big")」这种漏冒号的代码，错误会指向下面的 print，孩子会去改 print。
       * this.line 是最后一个已消费 token 的行，正好就是语句头末行。 */
      const headLine = this.line;
      if (!this.at("OP", ":")) {
        /* 「程序读到哪才发现」要看下一个真正的语句（换行符之后那个 token）：换行符 token 的行号
         * 是它下一行（词法器先 line++ 再压入），空行还会让它指到一个空白行上，拿它说事只会误导。 */
        const got = this.peek();
        const nxt = got && got.t === "NEWLINE" ? this.peek(1) : got;
        const found = nxt && nxt.t !== "EOF" && nxt.line > headLine
          ? `程序读到了第 ${nxt.line} 行才发现不对，但要改的是上面这一行。` : "";
        raise("SyntaxError", "这一行的末尾要有一个英文冒号 :", headLine,
          "Python 用冒号表示「下面缩进的那几行归它管」。在这一行最后一个字后面补一个英文冒号 :（不是中文的 ：），" +
          "再按回车，下一行缩进 4 个空格。" + found);
      }
      this.next();
      if (this.eat("NEWLINE")) {
        if (!this.at("INDENT")) {
          raise("IndentationError", "冒号后面这一块要有缩进（一般是 4 个空格）。Python 靠缩进判断「哪些行属于这个 if/for/def」。", this.line);
        }
        this.expect("INDENT");
        const body = [];
        while (!this.at("DEDENT") && !this.at("EOF")) {
          if (this.eat("NEWLINE")) continue;
          body.push(this.parseStatement());
        }
        this.eat("DEDENT");
        if (!body.length) raise("SyntaxError", "代码块不能是空的。至少写一行 pass 占位。", this.line);
        return body;
      }
      return [this.parseStatement()];
    }

    /* 语句节点统一带两份行号，执行轨迹靠它们决定「亮哪几行」：
     *  - line：语句起始行（和 Python 自己报的行号一致；报错、轨迹都用它）
     *  - end ：语句末行。括号里换行的列表/字典/调用会跨多行，回放时整段一起亮。
     * 块语句（if/for/while/def/try…）另带 headEnd：「:」所在行，回放只亮到这儿，身体轮到时再亮。
     *
     * 分号：一行里写多条简单语句（a = 1; b = 2）时，这里包成一个 Block 节点，
     * 块语句（if/for/def…）不能出现在分号后面——Python 也是这样。 */
    parseStatement() {
      const first = this.peek();
      if (!first) raise("SyntaxError", "代码在末尾断了，最后一行可能没写完", this.line);
      const start = first.line;
      const stmt = this.parseStatementInner();
      if (stmt.end === undefined) stmt.end = stmt.line;   // 简单语句：默认 line 就是末行
      stmt.line = start;

      if (this.at("OP", ";")) {
        const stmts = [stmt];
        while (this.eat("OP", ";")) {
          // 分号后面可以直接换行：a = 1;
          if (this.at("NEWLINE") || this.at("EOF") || this.at("DEDENT")) break;
          const nxt = this.peek();
          if (!nxt) break;
          // 块语句不能跟在分号后面
          if (nxt.t === "KW" && ["if", "while", "for", "def", "class", "try", "with", "elif", "else", "except", "finally"].includes(nxt.v)) {
            raise("SyntaxError", `分号后面不能写 ${nxt.v} 语句（if/for/def 这类块语句必须另起一行）。`, nxt.line);
          }
          const s2 = this.parseStatementInner();
          if (s2.end === undefined) s2.end = s2.line;
          s2.line = start;
          stmts.push(s2);
        }
        return { type: "Block", line: start, end: stmt.end, stmts };
      }
      return stmt;
    }

    parseStatementInner() {
      const t = this.peek();
      this.uses.total++;
      /* 装饰器：@dec 后面跟 def 或 class */
      if (t.t === "OP" && t.v === "@") {
        const decorators = this.parseDecorators();
        const nxt = this.peek();
        if (nxt && nxt.t === "KW" && nxt.v === "def") return this.parseFuncDef(decorators);
        if (nxt && nxt.t === "KW" && nxt.v === "class") return this.parseClassDef(decorators);
        raise("SyntaxError", "@装饰器 下面必须是 def 或 class。", nxt ? nxt.line : this.line);
      }
      if (t.t === "KW") {
        switch (t.v) {
          case "if": return this.parseIf();
          case "while": this.uses.while++; return this.parseWhile();
          case "for": this.uses.for++; return this.parseFor();
          case "def": this.uses.def++; return this.parseFuncDef();
          case "class": this.uses.class++; return this.parseClassDef();
          case "try": this.uses.try++; return this.parseTry();
          case "return": {
            this.next();
            const has = !this.at("NEWLINE") && !this.at("DEDENT") && !this.at("EOF");
            return this.node("Return", { value: has ? this.parseExprList() : null });
          }
          case "pass": this.next(); return this.node("Pass", {});
          case "break": this.next(); return this.node("Break", {});
          case "continue": this.next(); return this.node("Continue", {});
          case "del": {
            this.next();
            const expr = this.parseExprList();
            const targets = expr.type === "Tuple" ? expr.items : [expr];
            return this.node("Del", { targets });
          }
          case "import": return this.parseImport();
          case "from": return this.parseFromImport();
          case "raise": {
            this.next();
            const has = !this.at("NEWLINE") && !this.at("EOF") && !this.at("OP", ";");
            let exc = has ? this.parseExpr() : null;
            // raise X from Y：from 后面是异常链，这里只解析不处理
            if (this.at("KW", "from")) { this.next(); this.parseExpr(); }
            return this.node("Raise", { exc });
          }
          case "global":
          case "nonlocal": {
            const kind = this.next().v;
            const names = [];
            do {
              names.push(this.expect("NAME", undefined, `${kind} 后面要是变量名`).v);
            } while (this.eat("OP", ","));
            return this.node(kind === "global" ? "Global" : "Nonlocal", { names });
          }
          case "assert": {
            this.next();
            const test = this.parseExpr();
            let msg = null;
            if (this.eat("OP", ",")) msg = this.parseExpr();
            return this.node("Assert", { test, msg });
          }
          case "with": return this.parseWith();
          case "yield":
            raise("SyntaxError", "浏览器版解释器不支持 yield（生成器）。函数里要按顺序产出值，可以用列表把结果攒起来再 return。", this.line);
        }
      }
      return this.parseSimple();
    }

    /* with A() as a, B() as b:  —— 多个上下文管理器用逗号分隔 */
    parseWith() {
      const start = this.peek().line;
      this.next();
      const items = [];
      for (;;) {
        const ctx = this.parseExpr();
        let target = null;
        if (this.at("KW", "as")) {
          this.next();
          target = this.parseTarget();
        }
        items.push({ ctx, target });
        if (!this.eat("OP", ",")) break;
      }
      const headEnd = this.line;
      const body = this.parseBlock();
      return this.node("With", { items, body, headEnd, end: this.blockEnd(headEnd, body) }, start);
    }

    /* 装饰器：@dec / @dec(args) / @module.dec */
    parseDecorators() {
      const decorators = [];
      while (this.at("OP", "@")) {
        const line = this.peek().line;
        this.next();
        decorators.push(this.parseExpr());
        // 装饰器后面必须换行（Python 不允许 @dec def f(): 写在同一行）
        if (!this.at("NEWLINE")) {
          raise("SyntaxError", "@装饰器 要单独占一行，下一行再写 def 或 class。", line);
        }
        while (this.eat("NEWLINE")) { /* 允许装饰器之间有空行 */ }
      }
      return decorators;
    }

    parseSimple() {
      const first = this.parseExprList();
      const t = this.peek();
      if (t && t.t === "OP" && t.v === "=") {
        const targets = [];
        let left = first;
        while (this.at("OP", "=")) {
          this.next();
          if (left.type !== "Name" && left.type !== "Tuple" && left.type !== "List" && left.type !== "Index" && left.type !== "Attr") {
            raise("SyntaxError", "等号左边必须是变量名（或列表元素、对象属性）", t.line);
          }
          targets.push(left);
          left = this.parseExprList();
        }
        return this.node("Assign", { targets, value: left });
      }
      if (t && t.t === "OP" && /^(\+|-|\*|\/|\/\/|%|>>|<<|&|\||\^|\*\*)=$/.test(t.v)) {
        this.next();
        const value = this.parseExprList();
        return this.node("AugAssign", { target: first, op: t.v.slice(0, -1), value });
      }
      if (first.type === "Tuple" && first.items.length > 1) {
        raise("SyntaxError", "这行像是元组表达式；如果是想给多个变量赋值，请写成 a, b = 1, 2", t ? t.line : this.line);
      }
      return this.node("Expr", { value: first });
    }

    parseExprList() {
      const items = [this.parseExpr()];
      while (this.at("OP", ",")) {
        this.next();
        if (this.at("NEWLINE") || this.at("EOF") || this.at("OP", "=")) break;
        items.push(this.parseExpr());
      }
      if (items.length === 1) return items[0];
      return this.node("Tuple", { items });
    }

    parseIf() {
      const start = this.peek().line;
      this.next();
      const test = this.parseCondition();
      const headEnd = this.line;
      const body = this.parseBlock();
      let orelse = [];
      if (this.at("KW", "elif")) {
        orelse = [this.parseIf()];
      } else if (this.at("KW", "else")) {
        this.next();
        orelse = this.parseBlock();
      }
      this.uses.if++;
      return this.node("If", { test, body, orelse, headEnd, end: this.blockEnd(headEnd, body, orelse) }, start);
    }
    parseWhile() {
      const start = this.peek().line;
      this.next();
      const test = this.parseCondition();
      const headEnd = this.line;
      const body = this.parseBlock();
      let orelse = [];
      if (this.at("KW", "else")) { this.next(); orelse = this.parseBlock(); }
      return this.node("While", { test, body, orelse, headEnd, end: this.blockEnd(headEnd, body, orelse) }, start);
    }
    parseFor() {
      const start = this.peek().line;
      this.next();
      const target = this.parseTargetList();
      if (!this.at("KW", "in")) raise("SyntaxError", "for 循环要写成 for 变量 in 可遍历对象:", this.line);
      this.next();
      const iter = this.parseExpr();
      const headEnd = this.line;
      const body = this.parseBlock();
      let orelse = [];
      if (this.at("KW", "else")) { this.next(); orelse = this.parseBlock(); }
      return this.node("For", { target, iter, body, orelse, headEnd, end: this.blockEnd(headEnd, body, orelse) }, start);
    }
    parseTargetList() {
      const items = [this.parseTarget()];
      while (this.at("OP", ",")) {
        this.next();
        if (this.at("KW", "in")) break;
        items.push(this.parseTarget());
      }
      if (items.length === 1) return items[0];
      return this.node("Tuple", { items });
    }
    parseTarget() {
      const e = this.parsePostfix();
      if (!["Name", "Tuple", "List", "Index", "Attr"].includes(e.type)) {
        raise("SyntaxError", "这里应该是一个变量名（比如 i、name、a[0]）", this.line);
      }
      return e;
    }

    parseParams() {
      const list = [];
      let star = null, kwstar = null, selfName = null;
      this.expect("OP", "(");
      while (!this.at("OP", ")")) {
        if (this.eat("OP", "*")) { star = this.expect("NAME").v; }
        else if (this.eat("OP", "**")) { kwstar = this.expect("NAME").v; }
        else {
          const name = this.expect("NAME", undefined, "参数名必须是变量名").v;
          let def = null;
          if (this.eat("OP", "=")) def = this.parseExpr();
          if (this.at("OP", ":")) { this.next(); this.parseExpr(); } // 类型注解，忽略
          list.push({ name, def });
        }
        if (!this.eat("OP", ",")) break;
      }
      this.expect("OP", ")");
      return { list, star, kwstar, self: false, selfName: list.length ? list[0].name : null };
    }

    parseFuncDef(decorators = []) {
      const start = this.peek().line;
      this.next();
      const name = this.expect("NAME").v;
      const params = this.parseParams();
      if (this.at("OP", "->")) { this.next(); this.parseExpr(); }
      const headEnd = this.line;
      const body = this.parseBlock();
      return this.node("FuncDef", { name, params, body, decorators, headEnd, end: this.blockEnd(headEnd, body) }, start);
    }
    parseClassDef(decorators = []) {
      const start = this.peek().line;
      this.next();
      const name = this.expect("NAME").v;
      const bases = [];
      if (this.eat("OP", "(")) {
        if (!this.at("OP", ")")) {
          do {
            if (this.at("OP", ")")) break;
            bases.push(this.parseExpr());
          } while (this.eat("OP", ","));
        }
        this.expect("OP", ")");
      }
      const headEnd = this.line;
      const body = this.parseBlock();
      return this.node("ClassDef", { name, bases, body, decorators, className: name, headEnd, end: this.blockEnd(headEnd, body) }, start);
    }
    parseTry() {
      const start = this.peek().line;
      this.next();
      const headEnd = this.line;
      const body = this.parseBlock();
      const handlers = [];
      let orelse = [], finalbody = [];
      while (this.at("KW", "except")) {
        this.next();
        let type = null, name = null;
        if (!this.at("OP", ":")) {
          type = this.parseExpr();
          if (this.at("KW", "as")) { this.next(); name = this.expect("NAME").v; }
        }
        handlers.push({ type, name, body: this.parseBlock() });
      }
      if (this.at("KW", "else")) { this.next(); orelse = this.parseBlock(); }
      if (this.at("KW", "finally")) { this.next(); finalbody = this.parseBlock(); }
      if (!handlers.length && !finalbody.length) {
        raise("SyntaxError", "try 后面必须跟 except 或 finally", this.line);
      }
      return this.node("Try", { body, handlers, orelse, finalbody, headEnd,
        end: this.blockEnd(headEnd, body, ...handlers.map(h => h.body), orelse, finalbody) }, start);
    }
    parseImport() {
      this.next();
      const names = [];
      do {
        let mod = this.expect("NAME").v;
        while (this.at("OP", ".")) { this.next(); mod += "." + this.expect("NAME").v; }
        let asName = null;
        if (this.at("KW", "as")) { this.next(); asName = this.expect("NAME").v; }
        names.push({ mod, asName });
      } while (this.eat("OP", ","));
      return this.node("Import", { names });
    }
    parseFromImport() {
      this.next();
      let mod = this.expect("NAME").v;
      while (this.at("OP", ".")) { this.next(); mod += "." + this.expect("NAME").v; }
      if (!this.at("KW", "import")) raise("SyntaxError", "from ... import 语句缺了 import 关键字", this.line);
      this.next();
      const names = [];
      do {
        const n = this.expect("NAME").v;
        let asName = null;
        if (this.at("KW", "as")) { this.next(); asName = this.expect("NAME").v; }
        names.push({ name: n, asName });
      } while (this.eat("OP", ","));
      return this.node("FromImport", { mod, names });
    }

    /* ---- 表达式 ---- */
    /* 海象运算符 := 优先级最低：name := value。
     * Python 里它必须出现在括号、if/while 的条件、推导式条件这些位置，
     * 所以默认入口走 parseTernary，只有在允许海象的位置才用 parseNamedExpr。 */
    parseExpr() { return this.parseTernary(); }
    parseNamedExpr() {
      const first = this.parseTernary();
      if (this.at("OP", ":=")) {
        this.next();
        if (first.type !== "Name" && first.type !== "Index" && first.type !== "Attr") {
          raise("SyntaxError", ":= 左边必须是变量名（比如 n := 10）。", first.line || this.line);
        }
        const value = this.parseNamedExpr();
        return this.node("NamedExpr", { target: first, value });
      }
      return first;
    }
    /* 列表/元组/字典字面量的元素：Python 允许元素里出现海象（[y := 2, y**2]） */
    parseElement() { return this.parseNamedExpr(); }
    /* if/while 的条件、推导式的条件：允许海象 */
    parseCondition() { return this.parseNamedExpr(); }
    parseTernary() {
      const body = this.parseOr();
      if (this.at("KW", "if")) {
        this.next();
        const test = this.parseOr();
        if (!this.at("KW", "else")) raise("SyntaxError", "条件表达式要写成 A if 条件 else B，少了 else", this.line);
        this.next();
        const orelse = this.parseExpr();
        return this.node("IfExp", { test, body, orelse });
      }
      return body;
    }
    parseOr() {
      let left = this.parseAnd();
      while (this.at("KW", "or")) {
        this.next();
        const right = this.parseAnd();
        left = this.node("BoolOp", { op: "or", left, right });
      }
      return left;
    }
    parseAnd() {
      let left = this.parseNot();
      while (this.at("KW", "and")) {
        this.next();
        const right = this.parseNot();
        left = this.node("BoolOp", { op: "and", left, right });
      }
      return left;
    }
    parseNot() {
      if (this.at("KW", "not")) { this.next(); return this.node("Un", { op: "not", operand: this.parseNot() }); }
      return this.parseComparison();
    }
    parseComparison() {
      const operands = [this.parseBin(0)];
      const ops = [];
      for (;;) {
        let op = null;
        const t = this.peek();
        if (!t) break;
        if (t.t === "OP" && ["==", "!=", "<", "<=", ">", ">="].includes(t.v)) op = this.next().v;
        else if (t.t === "KW" && t.v === "in") { this.next(); op = "in"; }
        else if (t.t === "KW" && t.v === "is") {
          this.next();
          op = this.at("KW", "not") ? (this.next(), "is not") : "is";
        } else if (t.t === "KW" && t.v === "not" && this.peek(1) && this.peek(1).v === "in") {
          this.next(); this.next(); op = "not in";
        }
        if (!op) break;
        ops.push(op);
        operands.push(this.parseBin(0));
      }
      if (!ops.length) return operands[0];
      return this.node("Compare", { ops, operands });
    }
    parseBin(minPrec) {
      let left = this.parseUnary();
      const PREC = { "+": 6, "-": 6, "*": 7, "/": 7, "//": 7, "%": 7, "**": 9, "<<": 5, ">>": 5, "&": 4, "|": 2, "^": 3 };
      for (;;) {
        const t = this.peek();
        if (!t || t.t !== "OP") break;
        const prec = PREC[t.v];
        if (prec === undefined || prec < minPrec) break;
        this.next();
        const right = t.v === "**" ? this.parseBin(prec) : this.parseBin(prec + 1);
        left = this.node("Bin", { op: t.v, left, right });
      }
      return left;
    }
    /* 一元运算：** 比一元 - 紧，所以 -2**2 == -(2**2) == -4，
     * 而 2**-1 里的 -1 仍然要能当指数。做法是：一元符号后面再解析一个「幂」，
     * 幂的右操作数允许带一元符号。 */
    parseUnary() {
      const t = this.peek();
      if (t && t.t === "OP" && (t.v === "-" || t.v === "+" || t.v === "~")) {
        this.next();
        // operand 是「一元运算 + 幂」，所以 -2**2 解析成 -(2**2)
        return this.node("Un", { op: t.v, operand: this.parseUnary() });
      }
      return this.parsePower();
    }
    parsePower() {
      const base = this.parsePostfix();
      if (this.at("OP", "**")) {
        this.next();
        // ** 是右结合，且右边的指数可以带一元符号：2 ** -1
        const exp = this.parseUnary();
        return this.node("Bin", { op: "**", left: base, right: exp });
      }
      return base;
    }
    parsePostfix() {
      let e = this.parseAtom();
      for (;;) {
        if (this.at("OP", ".")) {
          this.next();
          const name = this.expect("NAME", undefined, "点号后面必须是属性名，比如 s.strip").v;
          e = this.node("Attr", { obj: e, name });
        } else if (this.at("OP", "(")) {
          this.next();
          const args = [], kwargs = new Map();
          while (!this.at("OP", ")")) {
            if (this.at("OP", "*")) {
              this.next();
              const v = this.parseExpr();
              args.push({ star: v });
            } else if (this.at("OP", "**")) {
              this.next();
              const v = this.parseExpr();
              args.push({ starstar: v });
            } else if (this.at("NAME") && this.peek(1) && this.peek(1).t === "OP" && this.peek(1).v === "=") {
              const k = this.next().v;
              this.next();
              kwargs.set(k, this.parseExpr());
            } else {
              const first = this.parseExpr();
              if (this.at("KW", "for")) {
                // 生成器表达式：sum(x for x in ...)
                args.push({ value: this.node("GenExp", { elt: first, clauses: this.parseClauses() }) });
              } else args.push({ value: first });
            }
            if (!this.eat("OP", ",")) break;
          }
          this.expect("OP", ")", "函数调用的括号没有闭合，看看是不是少了 )");
          if (e.type === "Name" && e.id === "print") this.uses.print++;
          if (e.type === "Name" && e.id === "input") this.uses.input++;
          e = this.node("Call", { func: e, args, kwargs });
        } else if (this.at("OP", "[")) {
          this.next();
          const parts = [];
          let lower = null, upper = null, step = null, isSlice = false;
          if (!this.at("OP", ":")) lower = this.parseExpr();
          if (this.at("OP", ":")) {
            isSlice = true;
            this.next();
            if (!this.at("OP", ":") && !this.at("OP", "]")) upper = this.parseExpr();
            if (this.at("OP", ":")) { this.next(); if (!this.at("OP", "]")) step = this.parseExpr(); }
          }
          this.expect("OP", "]", "方括号没有闭合，看看是不是少了 ]");
          if (isSlice) e = this.node("Slice", { obj: e, lower, upper, step });
          else e = this.node("Index", { obj: e, index: lower });
        } else break;
      }
      return e;
    }
    parseAtom() {
      const t = this.next();
      if (!t) raise("SyntaxError", "代码在末尾断了，最后一行可能没写完", this.line);
      if (t.t === "NUMBER") {
        if (t.isFloat) return this.node("Num", { value: t.num !== undefined ? t.num : parseFloat(t.v), isFloat: true });
        return this.node("Num", { value: t.big !== undefined ? t.big : BigInt(t.v), isFloat: false });
      }
      if (t.t === "STRING") {
        const parts = [{ lit: t.v }];
        while (this.at("STRING")) parts.push({ lit: this.next().v });
        return this.node("Str", { value: parts.map(p => p.lit).join("") });
      }
      if (t.t === "BYTES") {
        const parts = [{ lit: t.v }];
        while (this.at("BYTES")) parts.push({ lit: this.next().v });
        return this.node("Bytes", { value: parts.map(p => p.lit).join("") });
      }
      if (t.t === "FSTRING") {
        let fparts = [{ lit: t.v }];
        while (this.at("FSTRING")) fparts = fparts.concat([{ lit: this.next().v }]);
        return this.node("FStr", { raw: fparts.map(p => p.lit).join("") });
      }
      if (t.t === "NAME") return this.node("Name", { id: t.v });
      if (t.t === "KW") {
        if (t.v === "True") return this.node("Const", { value: true });
        if (t.v === "False") return this.node("Const", { value: false });
        if (t.v === "None") return this.node("Const", { value: null });
        if (t.v === "not") return this.node("Un", { op: "not", operand: this.parseNot() });
        if (t.v === "lambda") {
          this.uses.lambda++;
          const params = this.parseLambdaParams();
          this.expect("OP", ":");
          const body = this.parseExpr();
          return this.node("Lambda", { params, body });
        }
        raise("SyntaxError", `第 ${t.line} 行的 ${t.v} 不能出现在这个位置`, t.line);
      }
      if (t.t === "OP") {
        if (t.v === "(") {
          if (this.at("OP", ")")) { this.next(); return this.node("Tuple", { items: [] }); }
          /* 括号里可以是海象表达式（(n := 10)）、也可以是生成器表达式 */
          const first = this.parseNamedExpr();
          if (this.at("KW", "for")) {
            this.uses.listcomp++;
            return this.parseComprehension("GenExp", first, ")");
          }
          if (this.at("OP", ",")) {
            const items = [first];
            while (this.eat("OP", ",")) {
              if (this.at("OP", ")")) break;
              items.push(this.parseNamedExpr());
            }
            this.expect("OP", ")");
            return this.node("Tuple", { items });
          }
          this.expect("OP", ")", "圆括号没有闭合，看看是不是少了 )");
          return first;
        }
        if (t.v === "[") {
          if (this.at("OP", "]")) { this.next(); return this.node("List", { items: [] }); }
          const first = this.parseElement();
          if (this.at("KW", "for")) { this.uses.listcomp++; return this.parseComprehension("ListComp", first, "]", "["); }
          const items = [first];
          while (this.eat("OP", ",")) {
            if (this.at("OP", "]")) break;
            items.push(this.parseElement());
          }
          this.expect("OP", "]", "方括号没有闭合，看看是不是少了 ]");
          return this.node("List", { items });
        }
        if (t.v === "{") {
          if (this.at("OP", "}")) { this.next(); return this.node("Dict", { pairs: [] }); }
          const firstKey = this.parseElement();
          if (this.at("OP", ":")) {
            this.next();
            const firstVal = this.parseElement();
            if (this.at("KW", "for")) {
              this.uses.dictcomp++;
              return this.parseDictComprehension(firstKey, firstVal);
            }
            const pairs = [{ k: firstKey, v: firstVal }];
            while (this.eat("OP", ",")) {
              if (this.at("OP", "}")) break;
              const k = this.parseElement();
              this.expect("OP", ":");
              pairs.push({ k, v: this.parseElement() });
            }
            this.expect("OP", "}", "花括号没有闭合，看看是不是少了 }");
            return this.node("Dict", { pairs });
          }
          if (this.at("KW", "for")) {
            this.uses.listcomp++;
            return this.parseComprehension("SetComp", firstKey, "}", "{");
          }
          const items = [firstKey];
          while (this.eat("OP", ",")) {
            if (this.at("OP", "}")) break;
            items.push(this.parseElement());
          }
          this.expect("OP", "}", "花括号没有闭合，看看是不是少了 }");
          return this.node("Set", { items });
        }
        if (t.v === "-" || t.v === "+") return this.node("Un", { op: t.v, operand: this.parseUnary() });
      }
      raise("SyntaxError", `第 ${t.line} 行这里写错了：「${t.v || t.t}」。检查一下是不是多了逗号、少了括号或引号。`, t.line);
    }
    parseLambdaParams() {
      const list = [];
      while (this.at("NAME")) {
        const name = this.next().v;
        let def = null;
        if (this.at("OP", "=")) { this.next(); def = this.parseExpr(); }
        list.push({ name, def });
        if (!this.eat("OP", ",")) break;
      }
      return { list, star: null, kwstar: null, self: false };
    }
    parseClauses() {
      const clauses = [];
      while (this.at("KW", "for")) {
        this.next();
        const target = this.parseTargetList();
        if (!this.at("KW", "in")) raise("SyntaxError", "推导式里 for 后面要跟 in", this.line);
        this.next();
        const iter = this.parseOr();
        const conds = [];
        while (this.at("KW", "if")) { this.next(); conds.push(this.parseCondition()); }
        clauses.push({ target, iter, conds });
      }
      return clauses;
    }
    parseComprehension(kind, elt, close) {
      const clauses = this.parseClauses();
      this.expect("OP", close);
      return this.node(kind, { elt, clauses });
    }
    parseDictComprehension(k, v) {
      const clauses = this.parseClauses();
      this.expect("OP", "}");
      return this.node("DictComp", { k, v, clauses });
    }
  }

  /* ============================================================
     作用域
     ============================================================ */
  class Scope {
    constructor(parent) {
      this.parent = parent || null;
      this.vars = new Map();
      this.globalNames = new Set();
      this.nonlocalNames = new Set();
    }
    root() { let s = this; while (s.parent) s = s.parent; return s; }
    declare(name, value) { this.vars.set(name, value); }
    declareGlobal(names) { for (const name of names) this.globalNames.add(name); }
    declareNonlocal(names) { for (const name of names) this.nonlocalNames.add(name); }
    get(name, line) {
      let s = this;
      while (s) {
        if (s.vars.has(name)) return s.vars.get(name);
        s = s.parent;
      }
      raise("NameError", `名字 ${name} 没有被定义过。检查拼写（Python 区分大小写），或者是不是在用之前忘了先赋值。`, line);
    }
    has(name) {
      let s = this;
      while (s) { if (s.vars.has(name)) return true; s = s.parent; }
      return false;
    }
    set(name, value, line) {
      if (this.globalNames.has(name)) {
        this.root().vars.set(name, value);
        return;
      }
      if (this.nonlocalNames.has(name)) {
        let s = this.parent;
        // nonlocal 不绑定模块级变量，只找外层函数作用域。
        while (s && s.parent) {
          if (s.vars.has(name)) { s.vars.set(name, value); return; }
          s = s.parent;
        }
        raise("NameError", `nonlocal 变量 ${name} 没有找到外层绑定`, line);
      }
      // 普通赋值属于当前函数/模块作用域，不能意外改写外层变量。
      this.vars.set(name, value);
    }
  }

  class ReturnSig { constructor(v) { this.value = v; } }
  class BreakSig { }
  class ContinueSig { }

  /* ============================================================
     解释执行
     ============================================================ */
  let STEPS = 0;
  const MAX_STEPS = 400000;
  const MAX_COLLECTION_SIZE = 200000;
  let CTX = null; // {out: [], inputs: [], inputIndex}

  function tick() {
    if (++STEPS > MAX_STEPS) {
      raise("RuntimeError", "这段代码跑了 40 万步还没结束，多半是死循环。检查 while 的条件有没有机会变成 False，循环变量有没有在循环体里更新。", 0);
    }
  }

  function checkCollectionSize(size, line, what) {
    if (!Number.isFinite(size) || size > MAX_COLLECTION_SIZE) {
      raise("MemoryError", `${what}太大了，练习里最多创建 ${MAX_COLLECTION_SIZE} 个元素`, line);
    }
  }

  function assignTarget(target, value, scope) {
    switch (target.type) {
      case "Name": scope.set(target.id, value, target.line); return;
      case "Tuple":
      case "List": {
        const items = iterate(value, target.line);
        const targets = target.items;
        if (items.length !== targets.length) {
          raise("ValueError", `解包数量对不上：左边 ${targets.length} 个变量，右边 ${items.length} 个值`, target.line);
        }
        targets.forEach((t, i) => assignTarget(t, items[i], scope));
        return;
      }
      case "Index": {
        const obj = evalNode(target.obj, scope);
        setItem(obj, evalNode(target.index, scope), value, target.line);
        return;
      }
      case "Attr": {
        const obj = evalNode(target.obj, scope);
        // 给实例设属性
        if (obj instanceof PyObj) { obj.dict.set(target.name, value); return; }
        // 给类设属性（cls.n = 1、classmethod 里 cls.n += 1）
        if (obj instanceof PyClass) { obj.classAttrs.set(target.name, value); return; }
        // 内置类型不能改
        if (obj instanceof PyType) {
          raise("TypeError", `不能给内置类型 ${obj.name} 设置属性。`, target.line);
        }
        raise("AttributeError", `不能给 ${typeName(obj)} 设置属性`, target.line);
      }
    }
    raise("SyntaxError", "这个位置不能赋值", target.line);
  }

  function setItem(obj, key, value, line) {
    if (Array.isArray(obj)) {
      const i = normIndex(key, obj.length, line);
      obj[i] = value;
      return;
    }
    if (obj instanceof PyDict) {
      checkHashable(key, line);
      if (!obj.map.has(key)) (obj.__order || (obj.__order = [])).push(key);
      obj.map.set(key, value);
      return;
    }
    if (obj instanceof PyListProxy) { obj.arr[obj.i] = value; return; }
    raise("TypeError", `${typeName(obj)} 不支持用下标赋值`, line);
  }
  class PyListProxy { constructor(arr, i) { this.arr = arr; this.i = i; } }

  /* 下标：Python 只接受整数（bool 也算），浮点要报 TypeError。
   * 大整数先判断范围再转 Number，避免 2**64 直接把 JS 数组索引搞乱。 */
  function normIndex(key, len, line, forSlice) {
    if (key === null || key === undefined) raise("TypeError", "下标不能是 None", line);
    if (isBool(key)) key = key ? 1n : 0n;
    if (!isInt(key)) {
      if (isFloat(key)) raise("TypeError", "下标必须是整数，不能是小数。写 a[1] 不要写 a[1.0]。", line);
      raise("TypeError", `下标必须是整数，你给的是 ${typeName(key)}`, line);
    }
    if (key > BigInt(len) || key < BigInt(-len - 1)) {
      if (forSlice) return key < 0n ? -1 : len;
      raise("IndexError", `下标超出范围：这个对象只有 ${len} 个元素（下标 0 到 ${len - 1}），你取了 ${key}。`, line);
    }
    let i = Number(key);
    if (i < 0) i += len;
    if (!forSlice && (i < 0 || i >= len)) {
      raise("IndexError", `下标超出范围：这个对象只有 ${len} 个元素（下标 0 到 ${len - 1}），你取了 ${key}。`, line);
    }
    return i;
  }

  function getItem(obj, key, line) {
    if (typeof obj === "string") {
      const i = normIndex(key, obj.length, line);
      return obj[i];
    }
    if (Array.isArray(obj)) return obj[normIndex(key, obj.length, line)];
    if (obj instanceof PyTuple) return obj.items[normIndex(key, obj.items.length, line)];
    if (obj instanceof PyBytes) {
      const i = normIndex(key, obj.data.length, line);
      return BigInt(obj.data[i]);      // b"ab"[0] 是 97（int），不是字符
    }
    if (obj instanceof PyDict) {
      if (!obj.map.has(key)) {
        raise("KeyError", `字典里没有这个键：${pyRepr(key)}。用 d.get(键, 默认值) 可以避免报错，或者先用 in 判断键在不在。`, line);
      }
      return obj.map.get(key);
    }
    raise("TypeError", `${typeName(obj)} 不能用下标取值`, line);
  }

  /* 切片的三个边界都必须是整数或 None，Python 对浮点报错 */
  function sliceBound(v, scope, line) {
    const val = evalNode(v, scope);
    if (val === null || val === undefined) return null;
    if (isBool(val)) return val ? 1n : 0n;
    if (isInt(val)) return val;
    if (isFloat(val)) raise("TypeError", "切片的边界必须是整数或 None，不能是小数。", line);
    raise("TypeError", `切片的边界必须是整数或 None，你给的是 ${typeName(val)}`, line);
  }

  function sliceIt(obj, lower, upper, step, scope, line) {
    const isStr = typeof obj === "string";
    const isBytes = obj instanceof PyBytes;
    let seq = isStr ? obj : (isBytes ? obj.data : (Array.isArray(obj) ? obj : (obj instanceof PyTuple ? obj.items : null)));
    if (!seq) raise("TypeError", `${typeName(obj)} 不支持切片`, line);
    const len = seq.length;
    const stBig = step === null ? 1n : sliceBound(step, scope, line);
    if (stBig === 0n) raise("ValueError", "切片步长不能是 0", line);
    /* 步长绝对值大于长度时，结果只有 1 个或 0 个元素；
     * 直接用 BigInt 步长循环会跑很久，所以夹到 len 以内。 */
    let st = stBig > BigInt(len) ? len + 1 : (stBig < BigInt(-len) ? -(len + 1) : Number(stBig));
    if (st === 0) st = len + 1;
    const norm = (v, dflt) => {
      if (v === null) return dflt;
      let n = sliceBound(v, scope, line);
      if (n < 0n) n += BigInt(len);
      // 夹到 [-1, len]
      if (n < -1n) return -1;
      if (n > BigInt(len)) return len;
      return Number(n);
    };
    let start, end;
    if (st > 0) {
      start = lower === null ? 0 : norm(lower, 0);
      end = upper === null ? len : norm(upper, len);
      start = Math.max(0, Math.min(len, start));
      end = Math.max(0, Math.min(len, end));
    } else {
      start = lower === null ? len - 1 : norm(lower, len - 1);
      end = upper === null ? -1 : norm(upper, -1);
      start = Math.max(-1, Math.min(len - 1, start));
      end = Math.max(-1, Math.min(len - 1, end));
    }
    const out = [];
    if (st > 0) for (let i = start; i < end; i += st) out.push(seq[i]);
    else for (let i = start; i > end; i += st) out.push(seq[i]);
    if (isStr) return out.join("");
    if (isBytes) return new PyBytes(out);
    if (obj instanceof PyTuple) return new PyTuple(out);
    return out;
  }

  /* ---- 方法表 ---- */
  /* 字符串对齐类方法的宽度参数：必须是整数 */
  function widthArg(v, line, what) {
    if (isBool(v)) return v ? 1 : 0;
    if (isInt(v)) return v > 100000n ? 100000 : (v < 0n ? 0 : Number(v));
    if (isFloat(v)) raise("TypeError", `${what} 的宽度必须是整数，你给的是 float。`, line);
    raise("TypeError", `${what} 的宽度必须是整数，你给的是 ${typeName(v)}`, line);
  }

  const STR_METHODS = {
    strip: (s) => builtin("strip", (a) => {
      const chars = a.length ? a[0] : null;
      if (chars === null) return s.trim();
      const set = new Set(String(chars).split(""));
      let i = 0, j = s.length;
      while (i < j && set.has(s[i])) i++;
      while (j > i && set.has(s[j - 1])) j--;
      return s.slice(i, j);
    }),
    lstrip: (s) => builtin("lstrip", () => s.replace(/^\s+/, "")),
    rstrip: (s) => builtin("rstrip", () => s.replace(/\s+$/, "")),
    upper: (s) => builtin("upper", () => s.toUpperCase()),
    lower: (s) => builtin("lower", () => s.toLowerCase()),
    title: (s) => builtin("title", () => s.replace(/\w\S*/g, w => w[0].toUpperCase() + w.slice(1).toLowerCase())),
    split: (s) => builtin("split", (a) => {
      const sep = a.length ? a[0] : null;
      if (sep === null) return s.trim().split(/\s+/).filter(Boolean);
      return s.split(String(sep));
    }),
    rsplit: (s) => builtin("rsplit", (a) => s.split(a.length ? String(a[0]) : /\s+/)),
    join: (s, line) => builtin("join", (a) => {
      const seq = iterate(a[0], line);
      seq.forEach(x => { if (typeof x !== "string") raise("TypeError", `join 只能拼接字符串，列表里有 ${typeName(x)}。先用 str(x) 转一下。`, line); });
      return seq.join(s);
    }),
    replace: (s) => builtin("replace", (a) => {
      const [from, to, count] = a;
      if (count === undefined) return s.split(String(from)).join(String(to));
      let out = s;
      let n = count === null ? -1 : (isBool(count) ? (count ? 1n : 0n) : count);
      if (!isInt(n)) raise("TypeError", `replace 的第 3 个参数（替换次数）必须是整数，你给的是 ${typeName(count)}`, 0);
      let idx = 0;
      const f = String(from), t = String(to);
      while (n > 0n || n < 0n) {
        const at = out.indexOf(f, idx);
        if (at < 0) break;
        out = out.slice(0, at) + t + out.slice(at + f.length);
        idx = at + t.length;
        if (n > 0n) n -= 1n;
      }
      return out;
    }),
    find: (s) => builtin("find", (a) => BigInt(s.indexOf(String(a[0])))),
    rfind: (s) => builtin("rfind", (a) => BigInt(s.lastIndexOf(String(a[0])))),
    index: (s, line) => builtin("index", (a) => {
      const i = s.indexOf(String(a[0]));
      if (i < 0) raise("ValueError", `substring not found：字符串里找不到「${a[0]}」`, line);
      return BigInt(i);
    }),
    count: (s) => builtin("count", (a) => BigInt(s.split(String(a[0])).length - 1)),
    startswith: (s) => builtin("startswith", (a) => s.startsWith(String(a[0]))),
    endswith: (s) => builtin("endswith", (a) => s.endsWith(String(a[0]))),
    isdigit: (s) => builtin("isdigit", () => s.length > 0 && /^\d+$/.test(s)),
    isalpha: (s) => builtin("isalpha", () => s.length > 0 && /^\p{L}+$/u.test(s)),
    isspace: (s) => builtin("isspace", () => s.length > 0 && /^\s+$/.test(s)),
    capitalize: (s) => builtin("capitalize", () => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()),
    zfill: (s, line) => builtin("zfill", (a) => s.padStart(widthArg(a[0], line, "zfill"), "0")),
    format: (s) => builtin("format", (a, kw) => {
      // 支持 "{}"、"{0}"、"{name}" 和 "{0:.2f}" 这类格式规格
      let i = 0;
      return s.replace(/\{([^{}]*)\}/g, (m, body) => {
        let key = body, spec = "";
        const ci = body.indexOf(":");
        if (ci >= 0) { key = body.slice(0, ci); spec = body.slice(ci + 1); }
        let val;
        if (key === "") val = a[i++];
        else if (/^\d+$/.test(key)) val = a[parseInt(key, 10)];
        else val = kw.get(key);
        if (val === undefined) {
          raise("KeyError", `format() 里没有名为「${key}」的参数`, 0);
        }
        return formatValue(val, spec);
      });
    }),
    center: (s, line) => builtin("center", (a) => {
      const w = widthArg(a[0], line, "center"), fill = a[1] === undefined ? " " : String(a[1]);
      const pad = Math.max(0, w - s.length);
      return fill.repeat(Math.floor(pad / 2)) + s + fill.repeat(Math.ceil(pad / 2));
    }),
    ljust: (s, line) => builtin("ljust", (a) => s.padEnd(widthArg(a[0], line, "ljust"), a[1] === undefined ? " " : String(a[1]))),
    rjust: (s, line) => builtin("rjust", (a) => s.padStart(widthArg(a[0], line, "rjust"), a[1] === undefined ? " " : String(a[1]))),
    splitlines: (s) => builtin("splitlines", () => {
      // Python 的 splitlines 认所有换行符，且去掉行尾的换行符
      const parts = s.split(/\r\n|\r|\n|\u000b|\u000c|\u001c|\u001d|\u001e|\u0085|\u2028|\u2029/);
      if (parts.length && parts[parts.length - 1] === "") parts.pop();
      return parts;
    }),
    encode: (s) => builtin("encode", () => PyBytes.fromText(s)),
  };

  const BYTES_METHODS = {
    decode: (b) => builtin("decode", () => b.toText()),
    upper: (b) => builtin("upper", () => new PyBytes(b.data.map(x => (x >= 97 && x <= 122 ? x - 32 : x)))),
    lower: (b) => builtin("lower", () => new PyBytes(b.data.map(x => (x >= 65 && x <= 90 ? x + 32 : x)))),
    strip: (b) => builtin("strip", () => {
      const isSpace = x => x === 32 || x === 9 || x === 10 || x === 13 || x === 11 || x === 12;
      let i = 0, j = b.data.length;
      while (i < j && isSpace(b.data[i])) i++;
      while (j > i && isSpace(b.data[j - 1])) j--;
      return new PyBytes(b.data.slice(i, j));
    }),
    split: (b) => builtin("split", (a) => {
      const sep = a.length ? a[0] : null;
      const bytes = b.data;
      const out = [];
      if (sep === null) {
        let cur = [];
        for (const x of bytes) {
          if (x === 32 || x === 9 || x === 10 || x === 13 || x === 11 || x === 12) {
            if (cur.length) { out.push(new PyBytes(cur)); cur = []; }
          } else cur.push(x);
        }
        if (cur.length) out.push(new PyBytes(cur));
        return out;
      }
      if (!(sep instanceof PyBytes)) raise("TypeError", "bytes.split() 的分隔符必须是 bytes", 0);
      const sd = sep.data;
      let cur = [], i = 0;
      while (i < bytes.length) {
        let match = sd.length > 0 && i + sd.length <= bytes.length;
        if (match) for (let k = 0; k < sd.length; k++) if (bytes[i + k] !== sd[k]) { match = false; break; }
        if (match) { out.push(new PyBytes(cur)); cur = []; i += sd.length; }
        else { cur.push(bytes[i]); i++; }
      }
      out.push(new PyBytes(cur));
      return out;
    }),
    hex: (b) => builtin("hex", () => [...b.data].map(x => x.toString(16).padStart(2, "0")).join("")),
    startswith: (b) => builtin("startswith", (a) => {
      const p = a[0];
      if (!(p instanceof PyBytes) || p.data.length > b.data.length) return false;
      for (let i = 0; i < p.data.length; i++) if (b.data[i] !== p.data[i]) return false;
      return true;
    }),
    endswith: (b) => builtin("endswith", (a) => {
      const p = a[0];
      if (!(p instanceof PyBytes) || p.data.length > b.data.length) return false;
      const off = b.data.length - p.data.length;
      for (let i = 0; i < p.data.length; i++) if (b.data[off + i] !== p.data[i]) return false;
      return true;
    }),
    replace: (b) => builtin("replace", (a) => {
      const [from, to] = a;
      if (!(from instanceof PyBytes) || !(to instanceof PyBytes)) raise("TypeError", "bytes.replace() 的参数必须是 bytes", 0);
      const out = [];
      let i = 0;
      while (i < b.data.length) {
        let match = from.data.length > 0 && i + from.data.length <= b.data.length;
        if (match) for (let k = 0; k < from.data.length; k++) if (b.data[i + k] !== from.data[k]) { match = false; break; }
        if (match) { for (const x of to.data) out.push(x); i += from.data.length; }
        else { out.push(b.data[i]); i++; }
      }
      return new PyBytes(out);
    }),
  };

  const LIST_METHODS = {
    append: (arr) => builtin("append", (a) => { arr.push(a[0]); return null; }),
    extend: (arr, line) => builtin("extend", (a) => { arr.push(...iterate(a[0], line)); return null; }),
    insert: (arr) => builtin("insert", (a) => { arr.splice(normIndex(a[0], arr.length + 1, 0, true), 0, a[1]); return null; }),
    remove: (arr, line) => builtin("remove", (a) => {
      const i = arr.findIndex(x => deepEqual(x, a[0]));
      if (i < 0) raise("ValueError", `list.remove(x): ${pyRepr(a[0])} 不在列表里`, line);
      arr.splice(i, 1); return null;
    }),
    pop: (arr, line) => builtin("pop", (a) => {
      if (!arr.length) raise("IndexError", "从空列表里 pop() 会报错。先用 if 列表: 判断一下。", line);
      const i = a.length ? normIndex(a[0], arr.length, line) : arr.length - 1;
      return arr.splice(i, 1)[0];
    }),
    clear: (arr) => builtin("clear", () => { arr.length = 0; return null; }),
    index: (arr, line) => builtin("index", (a) => {
      const i = arr.findIndex(x => deepEqual(x, a[0]));
      if (i < 0) raise("ValueError", `${pyRepr(a[0])} 不在列表里`, line);
      return BigInt(i);
    }),
    count: (arr) => builtin("count", (a) => BigInt(arr.filter(x => deepEqual(x, a[0])).length)),
    sort: (arr, line) => builtin("sort", (a, kw) => {
      const key = kw.get("key");
      const rev = truthy(kw.get("reverse"));
      doSort(arr, key, rev, line);
      return null;
    }),
    reverse: (arr) => builtin("reverse", () => { arr.reverse(); return null; }),
    copy: (arr) => builtin("copy", () => arr.slice()),
  };

  /* 排序：数值按精确大小（BigInt / float 混排不能丢精度），其余按 Python 的类型内比较。
   * 遇到不能互相比较的类型，Python 报 TypeError；这里同样报错而不是偷偷按字符串排。 */
  function doSort(arr, key, reverse, line) {
    const keyed = arr.map((v, i) => ({ v, i, k: key ? key.call([v], new Map(), line) : v }));
    keyed.sort((x, y) => {
      let r;
      if (isNum(x.k) && isNum(y.k)) {
        const c = numCompare(x.k, y.k);
        r = c === null ? 0 : c;          // nan 参与排序时 Python 也不给确定顺序
      } else if (typeof x.k === "string" && typeof y.k === "string") {
        r = x.k < y.k ? -1 : (x.k > y.k ? 1 : 0);
      } else if (x.k instanceof PyBytes && y.k instanceof PyBytes) {
        r = bytesCompare(x.k, y.k);
      } else if (Array.isArray(x.k) && Array.isArray(y.k)) {
        r = compare("<", x.k, y.k, line) ? -1 : (compare(">", x.k, y.k, line) ? 1 : 0);
      } else if (x.k instanceof PyTuple && y.k instanceof PyTuple) {
        r = compare("<", x.k, y.k, line) ? -1 : (compare(">", x.k, y.k, line) ? 1 : 0);
      } else if (x.k === null || x.k === undefined || y.k === null || y.k === undefined) {
        raise("TypeError", `排序时不能比较 ${typeName(x.k)} 和 ${typeName(y.k)}`, line);
      } else {
        raise("TypeError", `排序时不能比较 ${typeName(x.k)} 和 ${typeName(y.k)}。不同类型不能直接排序，先用 key= 转成同一种。`, line);
      }
      if (r === 0) r = x.i - y.i;
      return reverse ? -r : r;
    });
    keyed.forEach((item, i) => { arr[i] = item.v; });
  }

  const DICT_METHODS = {
    get: (d) => builtin("get", (a) => (d.map.has(a[0]) ? d.map.get(a[0]) : (a.length > 1 ? a[1] : null))),
    keys: (d) => builtin("keys", () => { const arr = [...d.map.keys()]; arr.__order = arr.slice(); return arr; }),
    values: (d) => builtin("values", () => [...d.map.values()]),
    items: (d) => builtin("items", () => [...d.map.entries()].map(([k, v]) => new PyTuple([k, v]))),
    update: (d) => builtin("update", (a) => {
      const other = a[0];
      if (other instanceof PyDict) {
        for (const [k, v] of other.map) {
          if (!d.map.has(k)) (d.__order || (d.__order = [])).push(k);
          d.map.set(k, v);
        }
      }
      return null;
    }),
    pop: (d, line) => builtin("pop", (a) => {
      if (!d.map.has(a[0])) raise("KeyError", `字典里没有键 ${pyRepr(a[0])}`, line);
      const v = d.map.get(a[0]);
      d.map.delete(a[0]);
      return v;
    }),
    setdefault: (d) => builtin("setdefault", (a) => {
      if (!d.map.has(a[0])) d.map.set(a[0], a.length > 1 ? a[1] : null);
      return d.map.get(a[0]);
    }),
    copy: (d) => builtin("copy", () => {
      const nd = new PyDict();
      nd.map = new PyDictMap(d.map);
      nd.__order = (d.__order || []).slice();
      return nd;
    }),
  };

  const SET_METHODS = {
    add: (s, line) => builtin("add", (a) => {
      const v = a[0];
      if (Array.isArray(v) || v instanceof PyDict || v instanceof PySet || v instanceof PyListProxy) {
        raise("TypeError", "set 里不能放列表、字典或集合（它们不能被 hash）。要放就放元组。", line);
      }
      if (!setHas(s, v)) s.set.add(v);
      return null;
    }),
    remove: (s, line) => builtin("remove", (a) => {
      if (!setHas(s, a[0])) raise("KeyError", `${pyRepr(a[0])} 不在集合里`, line);
      for (const x of s.set) if (deepEqual(x, a[0])) { s.set.delete(x); break; }
      return null;
    }),
    discard: (s) => builtin("discard", (a) => {
      for (const x of s.set) if (deepEqual(x, a[0])) { s.set.delete(x); break; }
      return null;
    }),
    clear: (s) => builtin("clear", () => { s.set.clear(); return null; }),
    copy: (s) => builtin("copy", () => new PySet(new Set(s.set))),
    pop: (s, line) => builtin("pop", () => {
      if (!s.set.size) raise("KeyError", "pop() 不能用在空集合上。", line);
      const first = s.set.values().next().value;
      s.set.delete(first);
      return first;
    }),
    union: (s, line) => builtin("union", (a) => {
      const out = new PySet(new Set(s.set));
      for (const x of iterate(a[0], line)) if (!setHas(out, x)) out.set.add(x);
      return out;
    }),
    intersection: (s, line) => builtin("intersection", (a) => {
      const other = new PySet(new Set(iterate(a[0], line)));
      return new PySet(new Set([...s.set].filter(x => setHas(other, x))));
    }),
    difference: (s, line) => builtin("difference", (a) => {
      const other = new PySet(new Set(iterate(a[0], line)));
      return new PySet(new Set([...s.set].filter(x => !setHas(other, x))));
    }),
    symmetric_difference: (s, line) => builtin("symmetric_difference", (a) => {
      const other = new PySet(new Set(iterate(a[0], line)));
      const out = new PySet();
      for (const x of s.set) if (!setHas(other, x)) out.set.add(x);
      for (const x of other.set) if (!setHas(s, x)) out.set.add(x);
      return out;
    }),
    issubset: (s, line) => builtin("issubset", (a) => {
      const other = new PySet(new Set(iterate(a[0], line)));
      return [...s.set].every(x => setHas(other, x));
    }),
    issuperset: (s, line) => builtin("issuperset", (a) => {
      const other = new PySet(new Set(iterate(a[0], line)));
      return [...other.set].every(x => setHas(s, x));
    }),
    update: (s, line) => builtin("update", (a) => {
      for (const x of iterate(a[0], line)) if (!setHas(s, x)) s.set.add(x);
      return null;
    }),
  };

  function getAttr(obj, name, line) {
    if (obj instanceof PyModule) {
      if (obj.members.has(name)) return obj.members.get(name);
      raise("AttributeError", `模块 ${obj.name} 里没有 ${name}`, line);
    }
    if (obj instanceof PySuper) {
      const f = obj.lookup(name);
      if (f === null || f === undefined) {
        raise("AttributeError", `super() 对象没有属性 ${name}：父类里没有这个方法或属性。`, line);
      }
      // 父类方法自动绑定 self；property / staticmethod 要按各自的方式调
      if (f instanceof PyProperty) return f.call([obj.self], new Map(), line);
      if (f instanceof PyStaticMethod) return f;
      if (f instanceof PyClassMethod) return new PyBoundMethod(f, { cls: obj.self.cls });
      if (f instanceof PyFunc) return new PyBoundMethod(f, obj.self);
      return f;
    }
    if (obj instanceof PyObj) {
      const v = obj.lookup(name);
      if (v === undefined || v === null) {
        raise("AttributeError", `${obj.cls.name} 对象没有属性 ${name}，检查拼写，或看看 __init__ 里有没有 self.${name} = ...`, line);
      }
      // @property：读属性时自动调用
      if (v instanceof PyProperty) return v.call([obj], new Map(), line);
      if (v instanceof PyFunc || v instanceof PyClassMethod || v instanceof PyStaticMethod) {
        return new PyBoundMethod(v, obj);
      }
      return v;
    }
    if (obj instanceof PyClass) {
      const f = obj.lookup(name);
      if (!f) {
        // 类属性可能写在类体里（class C: n = 0），但也可能在方法里被 cls.n = 1 赋值；
        // 两种都存在 classAttrs 里，这里统一查
        if (obj.classAttrs && obj.classAttrs.has(name)) return obj.classAttrs.get(name);
        raise("AttributeError", `类 ${obj.name} 里没有 ${name}`, line);
      }
      // 通过类名访问 classmethod：绑定 cls；staticmethod：原样；普通函数：还是函数
      if (f instanceof PyClassMethod) {
        const bm = { __callable: true, name: f.name };
        bm.call = (args, kwargs, ln) => f.call([obj, ...args], kwargs, ln);
        return bm;
      }
      if (f instanceof PyStaticMethod) return f;
      return f;
    }
    if (obj instanceof PyExc) {
      if (name === "args") return obj.dict.has("args") ? obj.dict.get("args") : new PyTuple([obj.message]);
      if (name === "__class__") return obj.typeObj;
      if (obj.dict.has(name)) return obj.dict.get(name);
      raise("AttributeError", `异常对象没有属性 ${name}。常用的是 e.args 和 str(e)。`, line);
    }
    if (obj instanceof PyType) {
      if (name === "__name__") return obj.name;
      const f = obj.lookup(name);
      if (f) return f;
      raise("AttributeError", `类型 ${obj.name} 没有属性 ${name}`, line);
    }
    if (typeof obj === "string") {
      const f = STR_METHODS[name];
      if (f) return f(obj, line);
      raise("AttributeError", `字符串没有 ${name} 这个方法。常用的是 strip / split / join / replace / upper / lower / find。`, line);
    }
    if (Array.isArray(obj)) {
      const f = LIST_METHODS[name];
      if (f) return f(obj, line);
      raise("AttributeError", `列表没有 ${name} 这个方法。常用的是 append / pop / remove / insert / sort / reverse / index / count。`, line);
    }
    if (obj instanceof PyDict) {
      const f = DICT_METHODS[name];
      if (f) return f(obj, line);
      raise("AttributeError", `字典没有 ${name} 这个方法。常用的是 get / keys / values / items / update / pop。`, line);
    }
    if (obj instanceof PySet) {
      const f = SET_METHODS[name];
      if (f) return f(obj, line);
      raise("AttributeError", `集合没有 ${name} 这个方法。常用的是 add / remove / discard / union / intersection / difference。`, line);
    }
    if (obj instanceof PyTuple) {
      if (name === "count") return builtin("count", (a) => BigInt(obj.items.filter(x => deepEqual(x, a[0])).length));
      if (name === "index") {
        return builtin("index", (a, kw, ln) => {
          const i = obj.items.findIndex(x => deepEqual(x, a[0]));
          if (i < 0) raise("ValueError", `${pyRepr(a[0])} 不在元组里`, ln);
          return BigInt(i);
        });
      }
      raise("AttributeError", `元组没有 ${name} 方法`, line);
    }
    if (isNum(obj)) {
      if (name === "bit_length") {
        return builtin("bit_length", () => {
          if (isFloat(obj)) raise("AttributeError", "float 没有 bit_length()，只有整数有。", line);
          const bi = isBool(obj) ? (obj ? 1n : 0n) : obj;
          // Python 的 bit_length 对负数取绝对值：(-5).bit_length() == 3
          const mag = bi < 0n ? -bi : bi;
          return BigInt(mag === 0n ? 0 : mag.toString(2).length);
        });
      }
      if (name === "real" || name === "imag") {
        if (name === "real") return obj;
        return 0n;
      }
      raise("AttributeError", `${typeName(obj)} 没有 ${name} 这个方法`, line);
    }
    if (obj instanceof PyBytes) {
      const f = BYTES_METHODS[name];
      if (f) return f(obj, line);
      raise("AttributeError", `bytes 没有 ${name} 这个方法。常用的是 decode / hex / split / strip / upper / lower。`, line);
    }
    raise("AttributeError", `${typeName(obj)} 没有 ${name} 这个方法`, line);
  }

  function evalFString(raw, scope, line) {
    let out = "";
    let i = 0;
    while (i < raw.length) {
      const c = raw[i];
      if (c === "{") {
        if (raw[i + 1] === "{") { out += "{"; i += 2; continue; }
        let depth = 1, j = i + 1;
        let inStr = null;
        while (j < raw.length) {
          const ch = raw[j];
          if (inStr) {
            if (ch === "\\") { j += 2; continue; }
            if (ch === inStr) inStr = null;
            j++; continue;
          }
          if (ch === '"' || ch === "'") { inStr = ch; j++; continue; }
          if (ch === "{" || ch === "(" || ch === "[") depth++;
          else if (ch === "}" || ch === ")" || ch === "]") {
            depth--;
            if (depth === 0) break;
          }
          j++;
        }
        if (depth !== 0) raise("SyntaxError", "f-string 里的花括号没有配对：{ 和 } 要成对出现。", line);
        const inner = raw.slice(i + 1, j);
        /* 先找顶层的 ':'（格式说明）和结尾的 !r / !s / !a（转换），再判断有没有 {x=} 调试写法。
         * 顺序很重要：{x=:>5} 的 = 在 : 前面，{x=!r} 的 = 在 ! 前面。 */
        let d2 = 0, inS = null, colon = -1, conv = null;
        for (let k = 0; k < inner.length; k++) {
          const ch = inner[k];
          if (inS) { if (ch === inS) inS = null; continue; }
          if (ch === '"' || ch === "'") { inS = ch; continue; }
          if ("([{".includes(ch)) d2++;
          else if (")]}".includes(ch)) d2--;
          else if (ch === ":" && d2 === 0) { colon = k; break; }
        }
        let exprSrc = inner, spec = "";
        if (colon >= 0) { exprSrc = inner.slice(0, colon); spec = inner.slice(colon + 1); }
        /* 转换符：{x!r} / {x!s} / {x!a} */
        const convM = /^(.*)!(r|s|a)$/.exec(exprSrc);
        if (convM) { exprSrc = convM[1]; conv = convM[2]; }
        /* 调试写法 {x=}：CPython 的规则很严——= 后面只能是空白、!转换、:格式说明，或直接是 }。
         * 其它任何东西（比如 {x=1}）都是语法错误。
         * 输出是「= 左边的源码原样（含空格）+ = + 值」；值默认用 repr，有格式说明时用格式说明。 */
        let debug = false, debugSrc = "", debugEq = -1;
        {
          let dd = 0, s2 = null;
          for (let k = 0; k < exprSrc.length; k++) {
            const ch = exprSrc[k];
            if (s2) { if (ch === s2) s2 = null; continue; }
            if (ch === '"' || ch === "'") { s2 = ch; continue; }
            if ("([{".includes(ch)) dd++;
            else if (")]}".includes(ch)) dd--;
            else if (ch === "=" && dd === 0) {
              const prev = exprSrc[k - 1], next = exprSrc[k + 1];
              // == <= >= != 里的 = 不算调试写法
              if (prev === "=" || prev === "!" || prev === "<" || prev === ">" || next === "=") continue;
              // = 后面必须是空白、! 或结尾；否则是语法错误（和 CPython 一致）
              const rest = exprSrc.slice(k + 1);
              if (rest.length && !/^\s/.test(rest) && !rest.startsWith("!") && !rest.startsWith(":")) {
                raise("SyntaxError", `f-string 的 {…=} 写法里，= 后面只能是空白、!转换 或 :格式说明，不能跟表达式。`, line);
              }
              debug = true;
              debugEq = k;
              debugSrc = exprSrc.slice(0, k);
              break;
            }
          }
        }
        if (debug) {
          const value = evalInline(debugSrc.trim(), scope, line);
          // CPython 的输出 = 「= 左边的源码原样」+ "=" + 「= 后面的空白原样」+ 格式化后的值
          // 例：{x = } → "x " + "=" + " " + repr(值)
          out += debugSrc + "=" + exprSrc.slice(debugEq + 1);
          if (spec.trim()) out += formatValue(value, spec.trim());
          else if (conv === "s") out += pyStr(value);
          else out += pyRepr(value);
          i = j + 1;
          continue;
        }
        const value = evalInline(exprSrc, scope, line);
        if (conv === "r") out += pyRepr(value);
        else if (conv === "a") out += pyRepr(value);
        else if (conv === "s") out += formatValue(pyStr(value), spec.trim());
        else out += formatValue(value, spec.trim());
        i = j + 1;
        continue;
      }
      if (c === "}") {
        if (raw[i + 1] === "}") { out += "}"; i += 2; continue; }
        raise("SyntaxError", "f-string 里出现了单独的 }，如果不是要输出花括号，请检查配对。", line);
      }
      out += c;
      i++;
    }
    return out;
  }

  function evalInline(src, scope, line) {
    const toks = tokenize(src);
    const p = new Parser(toks);
    const expr = p.parseExprList();
    return evalNode(expr, scope);
  }

  function makeModule(name, scope, line) {
    const M = (members) => new PyModule(name, new Map(Object.entries(members)));
    /* 需要一个整数的参数：float 也接受（Python 的 math.floor(1.5) 返回 int） */
    const numArg = (v, fn) => {
      if (!isNum(v)) raise("TypeError", `${fn}() 的参数必须是数字，你给的是 ${typeName(v)}`, line);
      return v;
    };
    if (name === "math") {
      return M({
        pi: new PyFloat(Math.PI),
        e: new PyFloat(Math.E),
        tau: new PyFloat(Math.PI * 2),
        inf: new PyFloat(Infinity),
        nan: new PyFloat(NaN),
        sqrt: builtin("sqrt", a => {
          const v = numArg(a[0], "sqrt");
          const f = fval(v);
          if (f < 0) raise("ValueError", "sqrt() 不能对负数开方。", line);
          return new PyFloat(Math.sqrt(f));
        }),
        /* floor / ceil / trunc / isqrt 返回 int（Python 3 的行为） */
        floor: builtin("floor", a => {
          const v = numArg(a[0], "floor");
          if (isInt(v) || isBool(v)) return isBool(v) ? (v ? 1n : 0n) : v;
          const f = v.v;
          if (!Number.isFinite(f)) raise("OverflowError", "floor() 的参数不能是无穷大", line);
          return toBig(Math.floor(f));
        }),
        ceil: builtin("ceil", a => {
          const v = numArg(a[0], "ceil");
          if (isInt(v) || isBool(v)) return isBool(v) ? (v ? 1n : 0n) : v;
          const f = v.v;
          if (!Number.isFinite(f)) raise("OverflowError", "ceil() 的参数不能是无穷大", line);
          return toBig(Math.ceil(f));
        }),
        trunc: builtin("trunc", a => {
          const v = numArg(a[0], "trunc");
          if (isInt(v) || isBool(v)) return isBool(v) ? (v ? 1n : 0n) : v;
          return toBig(Math.trunc(v.v));
        }),
        pow: builtin("pow", a => {
          const x = numArg(a[0], "pow"), y = numArg(a[1], "pow");
          return new PyFloat(Math.pow(fval(x), fval(y)));
        }),
        abs: builtin("abs", a => {
          const v = numArg(a[0], "abs");
          if (isInt(v)) return v < 0n ? -v : v;
          if (isBool(v)) return v ? 1n : 0n;
          return new PyFloat(Math.abs(v.v));
        }),
        fabs: builtin("fabs", a => new PyFloat(Math.abs(fval(numArg(a[0], "fabs"))))),
        log: builtin("log", a => {
          const x = fval(numArg(a[0], "log"));
          if (x <= 0) raise("ValueError", "log() 的参数必须大于 0。", line);
          if (a.length > 1) {
            const b = fval(numArg(a[1], "log"));
            if (b <= 0 || b === 1) raise("ValueError", "log() 的底数必须大于 0 且不等于 1。", line);
            return new PyFloat(Math.log(x) / Math.log(b));
          }
          return new PyFloat(Math.log(x));
        }),
        log2: builtin("log2", a => {
          const x = fval(numArg(a[0], "log2"));
          if (x <= 0) raise("ValueError", "log2() 的参数必须大于 0。", line);
          return new PyFloat(Math.log2(x));
        }),
        log10: builtin("log10", a => {
          const x = fval(numArg(a[0], "log10"));
          if (x <= 0) raise("ValueError", "log10() 的参数必须大于 0。", line);
          return new PyFloat(Math.log10(x));
        }),
        exp: builtin("exp", a => new PyFloat(Math.exp(fval(numArg(a[0], "exp"))))),
        sin: builtin("sin", a => new PyFloat(Math.sin(fval(numArg(a[0], "sin"))))),
        cos: builtin("cos", a => new PyFloat(Math.cos(fval(numArg(a[0], "cos"))))),
        tan: builtin("tan", a => new PyFloat(Math.tan(fval(numArg(a[0], "tan"))))),
        atan: builtin("atan", a => new PyFloat(Math.atan(fval(numArg(a[0], "atan"))))),
        atan2: builtin("atan2", a => new PyFloat(Math.atan2(fval(numArg(a[0], "atan2")), fval(numArg(a[1], "atan2"))))),
        degrees: builtin("degrees", a => new PyFloat(fval(numArg(a[0], "degrees")) * 180 / Math.PI)),
        radians: builtin("radians", a => new PyFloat(fval(numArg(a[0], "radians")) * Math.PI / 180)),
        /* gcd 必须是整数，Python 的 gcd 返回非负数 */
        gcd: builtin("gcd", a => {
          let g = 0n;
          for (const v of a) {
            if (!isInt(v) && !isBool(v)) raise("TypeError", "gcd() 的参数必须是整数", line);
            let x = isBool(v) ? (v ? 1n : 0n) : (v < 0n ? -v : v);
            while (x !== 0n) { const t = g % x; g = x; x = t; }
          }
          return g;
        }),
        lcm: builtin("lcm", a => {
          let l = 1n;
          for (const v of a) {
            if (!isInt(v) && !isBool(v)) raise("TypeError", "lcm() 的参数必须是整数", line);
            const x = isBool(v) ? (v ? 1n : 0n) : (v < 0n ? -v : v);
            if (x === 0n) return 0n;
            let g = l, y = x;
            while (y !== 0n) { const t = g % y; g = y; y = t; }
            l = (l / g) * x;
          }
          return l;
        }),
        factorial: builtin("factorial", a => {
          const v = a[0];
          if (!isInt(v) && !isBool(v)) raise("TypeError", "factorial() 的参数必须是整数", line);
          const n = isBool(v) ? (v ? 1n : 0n) : v;
          if (n < 0n) raise("ValueError", "factorial() 不能算负数。", line);
          if (n > 5000n) raise("MemoryError", "factorial() 的参数太大了，浏览器里算不出来。", line);
          let r = 1n;
          for (let i = 2n; i <= n; i++) r *= i;
          return r;
        }),
        isqrt: builtin("isqrt", a => {
          const v = a[0];
          if (!isInt(v) && !isBool(v)) raise("TypeError", "isqrt() 的参数必须是整数", line);
          const n = isBool(v) ? (v ? 1n : 0n) : v;
          if (n < 0n) raise("ValueError", "isqrt() 的参数不能是负数。", line);
          if (n < 2n) return n;
          let x = n, y = (x + 1n) / 2n;
          while (y < x) { x = y; y = (x + n / x) / 2n; }
          return x;
        }),
        isclose: builtin("isclose", (a, kw) => {
          const x = fval(numArg(a[0], "isclose")), y = fval(numArg(a[1], "isclose"));
          const rel = kw.has("rel_tol") ? fval(kw.get("rel_tol")) : 1e-9;
          const abs = kw.has("abs_tol") ? fval(kw.get("abs_tol")) : 0;
          if (x === y) return true;
          if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
          return Math.abs(x - y) <= Math.max(rel * Math.max(Math.abs(x), Math.abs(y)), abs);
        }),
      });
    }
    if (name === "random") {
      return M({
        randint: builtin("randint", (a) => {
          if (!isInt(a[0]) && !isBool(a[0])) raise("TypeError", "randint() 的参数必须是整数", line);
          if (!isInt(a[1]) && !isBool(a[1])) raise("TypeError", "randint() 的参数必须是整数", line);
          const lo = isBool(a[0]) ? (a[0] ? 1n : 0n) : a[0];
          const hi = isBool(a[1]) ? (a[1] ? 1n : 0n) : a[1];
          if (lo > hi) raise("ValueError", "randint(a, b) 要求 a <= b", line);
          const span = hi - lo + 1n;
          if (span > BigInt(Number.MAX_SAFE_INTEGER)) raise("ValueError", "randint() 的范围太大了", line);
          return lo + BigInt(Math.floor(Math.random() * Number(span)));
        }),
        randrange: builtin("randrange", (a) => {
          if (!isInt(a[0]) && !isBool(a[0])) raise("TypeError", "randrange() 的参数必须是整数", line);
          const stop = isBool(a[0]) ? (a[0] ? 1n : 0n) : a[0];
          if (stop <= 0n) raise("ValueError", "randrange() 的上限必须大于 0", line);
          return BigInt(Math.floor(Math.random() * Number(stop)));
        }),
        random: builtin("random", () => new PyFloat(Math.random())),
        uniform: builtin("uniform", (a) => {
          const lo = fval(numArg(a[0], "uniform")), hi = fval(numArg(a[1], "uniform"));
          return new PyFloat(lo + Math.random() * (hi - lo));
        }),
        choice: builtin("choice", (a, kw, ln) => {
          const seq = iterate(a[0], ln);
          if (!seq.length) raise("IndexError", "choice() 不能从空序列里选。", ln);
          return seq[Math.floor(Math.random() * seq.length)];
        }),
        shuffle: builtin("shuffle", (a, kw, ln) => {
          const seq = iterate(a[0], ln);
          for (let i = seq.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [seq[i], seq[j]] = [seq[j], seq[i]];
          }
          if (Array.isArray(a[0])) { a[0].length = 0; a[0].push(...seq); }
          return null;
        }),
        sample: builtin("sample", (a, kw, ln) => {
          const seq = iterate(a[0], ln).slice();
          const k = Number(fval(a[1]));
          if (k < 0 || k > seq.length) raise("ValueError", "sample() 要选的个数不能超过序列长度。", ln);
          for (let i = seq.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [seq[i], seq[j]] = [seq[j], seq[i]];
          }
          return seq.slice(0, k);
        }),
      });
    }
    if (name === "json") {
      return M({
        dumps: builtin("dumps", (a, kw) => {
          const indent = kw.has("indent") ? Number(fval(kw.get("indent"))) : null;
          const ensureAscii = kw.has("ensure_ascii") ? truthy(kw.get("ensure_ascii")) : true;
          const sortKeys = truthy(kw.get("sort_keys"));
          const sep = kw.has("separators") ? kw.get("separators") : null;
          const itemSep = sep instanceof PyTuple ? String(sep.items[0]) : (sep ? String(sep) : (indent === null ? ", " : ","));
          const keySep = sep instanceof PyTuple ? String(sep.items[1]) : (sep ? String(sep) : (indent === null ? ": " : ": "));
          return jsonDumps(a[0], { indent, ensureAscii, sortKeys, itemSep, keySep, line: 0 });
        }),
        loads: builtin("loads", (a, kw) => {
          if (typeof a[0] !== "string") raise("TypeError", "json.loads() 的参数必须是字符串", line);
          return jsonLoads(a[0], line);
        }),
      });
    }
    if (name === "time") {
      return M({
        time: builtin("time", () => new PyFloat(Date.now() / 1000)),
        sleep: builtin("sleep", (a) => {
          const s = fval(numArg(a[0], "sleep"));
          if (s < 0) raise("ValueError", "sleep() 的秒数不能是负数", line);
          if (s > 5) raise("ValueError", "浏览器里 sleep() 最多等 5 秒（页面会卡住）。", line);
          const end = Date.now() + s * 1000;
          while (Date.now() < end) { /* 同步等待，和真实 Python 的 time.sleep 一样占住解释器 */ }
          return null;
        }),
      });
    }
    if (name === "datetime" || name === "os" || name === "sys" || name === "re" || name === "pathlib") {
      /* 这些库在浏览器里给不出有意义的实现，与其造一个空壳让学员撞上
       * 「类 date 里没有 today」这种莫名其妙 AttributeError，不如直接说清楚。 */
      raise("ImportError",
        `浏览器版解释器不支持 ${name} 模块。练习场支持 math、random、json、time。` +
        `${name} 这类要读写文件、查系统或用正则的库，必须在本地终端跑：` +
        `把代码存成 .py，然后 python 文件名.py。`, line);
    }
    raise("ImportError", `浏览器版解释器没有内置 ${name} 这个库。练习场支持 math、random、json、time。pandas / numpy / requests 这些要在本地终端 pip install 后用真实 Python 跑。`, line);
  }

  /* ---- json ----
   * dumps：int 用 BigInt 原样输出（不丢精度），NaN/Infinity 输出成 JSON 不认的字面量（Python 也这样） */
  function jsonDumps(v, o) {
    const ind = o.indent;
    const pad = (n) => (ind === null ? "" : "\n" + " ".repeat(ind * n));
    if (v === null || v === undefined) return "null";
    if (v === true) return "true";
    if (v === false) return "false";
    if (typeof v === "string") return jsonString(v, o.ensureAscii);
    if (typeof v === "bigint") return v.toString();
    if (v instanceof PyFloat) {
      if (Number.isNaN(v.v)) return "NaN";
      if (!Number.isFinite(v.v)) return v.v > 0 ? "Infinity" : "-Infinity";
      return floatRepr(v.v).replace(/\.0$/, ".0");
    }
    if (Array.isArray(v)) {
      if (!v.length) return "[]";
      const items = v.map(x => jsonDumps(x, Object.assign({}, o, { depth: (o.depth || 0) + 1 })));
      if (ind === null) return "[" + items.join(o.itemSep) + "]";
      return "[" + pad((o.depth || 0) + 1) + items.join("," + pad((o.depth || 0) + 1)) + pad(o.depth || 0) + "]";
    }
    if (v instanceof PyTuple) return jsonDumps(v.items, o);
    if (v instanceof PyDict) {
      const entries = [...v.map.entries()].map(([k, val]) => {
        let key;
        if (typeof k === "string") key = k;
        else if (typeof k === "bigint" || isBool(k)) key = pyStr(k);
        else if (k instanceof PyFloat) key = floatRepr(k.v);
        else raise("TypeError", `json.dumps() 的字典键只能是字符串/数字/布尔，你给了 ${typeName(k)}`, o.line);
        return [key, val];
      });
      if (o.sortKeys) entries.sort((a, b) => (a[0] < b[0] ? -1 : (a[0] > b[0] ? 1 : 0)));
      if (!entries.length) return "{}";
      const items = entries.map(([k, val]) =>
        jsonString(k, o.ensureAscii) + o.keySep + jsonDumps(val, Object.assign({}, o, { depth: (o.depth || 0) + 1 })));
      if (ind === null) return "{" + items.join(o.itemSep) + "}";
      return "{" + pad((o.depth || 0) + 1) + items.join("," + pad((o.depth || 0) + 1)) + pad(o.depth || 0) + "}";
    }
    if (v instanceof PySet) raise("TypeError", "json.dumps() 不能直接序列化集合（set）。先转成列表：json.dumps(list(s))", o.line);
    raise("TypeError", `json.dumps() 不能序列化 ${typeName(v)}`, o.line);
  }

  function jsonString(s, ensureAscii) {
    let out = '"';
    for (const ch of s) {
      const code = ch.codePointAt(0);
      if (ch === '"') out += '\\"';
      else if (ch === "\\") out += "\\\\";
      else if (ch === "\n") out += "\\n";
      else if (ch === "\r") out += "\\r";
      else if (ch === "\t") out += "\\t";
      else if (ch === "\b") out += "\\b";
      else if (ch === "\f") out += "\\f";
      else if (code < 0x20) out += "\\u" + code.toString(16).padStart(4, "0");
      else if (ensureAscii && code > 0x7e) {
        // 非 ASCII 按 UTF-16 代理对转义
        if (code > 0xffff) {
          const cp = code - 0x10000;
          const hi = 0xd800 + (cp >> 10), lo = 0xdc00 + (cp & 0x3ff);
          out += "\\u" + hi.toString(16).padStart(4, "0") + "\\u" + lo.toString(16).padStart(4, "0");
        } else out += "\\u" + code.toString(16).padStart(4, "0");
      } else out += ch;
    }
    return out + '"';
  }

  /* loads：自己写解析器，行为对齐 Python 的 json 模块。
   * 整数用 BigInt（2**70 不会变成 1.1805916207174113e+21），浮点保持 float。 */
  function jsonLoads(src, line) {
    let i = 0;
    const n = src.length;
    const err = (msg) => raise("ValueError", `json.loads() 解析失败：${msg}（第 ${line} 行）`, line);
    const skipWs = () => {
      while (i < n && (src[i] === " " || src[i] === "\t" || src[i] === "\n" || src[i] === "\r")) i++;
    };
    const parseValue = () => {
      skipWs();
      if (i >= n) err("内容不完整");
      const c = src[i];
      if (c === "{") {
        i++;
        const d = new PyDict();
        const order = [];
        skipWs();
        if (src[i] === "}") { i++; d.__order = order; return d; }
        for (;;) {
          skipWs();
          if (src[i] !== '"') err("对象的键必须是双引号字符串");
          const k = parseString();
          skipWs();
          if (src[i] !== ":") err("键后面要有冒号");
          i++;
          const v = parseValue();
          if (!d.map.has(k)) order.push(k);
          d.map.set(k, v);
          skipWs();
          if (src[i] === ",") { i++; continue; }
          if (src[i] === "}") { i++; break; }
          err("对象里应该是逗号或右花括号");
        }
        d.__order = order;
        return d;
      }
      if (c === "[") {
        i++;
        const arr = [];
        skipWs();
        if (src[i] === "]") { i++; return arr; }
        for (;;) {
          arr.push(parseValue());
          skipWs();
          if (src[i] === ",") { i++; continue; }
          if (src[i] === "]") { i++; break; }
          err("数组里应该是逗号或右方括号");
        }
        return arr;
      }
      if (c === '"') return parseString();
      if (src.startsWith("true", i)) { i += 4; return true; }
      if (src.startsWith("false", i)) { i += 5; return false; }
      if (src.startsWith("null", i)) { i += 4; return null; }
      if (src.startsWith("NaN", i)) { i += 3; return new PyFloat(NaN); }
      if (src.startsWith("Infinity", i)) { i += 8; return new PyFloat(Infinity); }
      if (src.startsWith("-Infinity", i)) { i += 9; return new PyFloat(-Infinity); }
      const m = /^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(src.slice(i));
      if (!m) err(`这里不该出现「${c}」`);
      i += m[0].length;
      if (/[.eE]/.test(m[0])) return new PyFloat(parseFloat(m[0]));
      return BigInt(m[0]);
    };
    const parseString = () => {
      i++;   // 开头的引号
      let out = "";
      while (i < n) {
        const c = src[i];
        if (c === '"') { i++; return out; }
        if (c === "\\") {
          const nx = src[i + 1];
          const map = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", '"': '"', "\\": "\\", "/": "/" };
          if (map[nx] !== undefined) { out += map[nx]; i += 2; continue; }
          if (nx === "u") {
            const hex = src.slice(i + 2, i + 6);
            if (!/^[0-9a-fA-F]{4}$/.test(hex)) err("\\u 后面要跟 4 位十六进制");
            out += String.fromCharCode(parseInt(hex, 16));
            i += 6;
            continue;
          }
          err(`不认识的转义 \\${nx}`);
        }
        out += c;
        i++;
      }
      err("字符串没有闭合");
    };
    const v = parseValue();
    skipWs();
    if (i < n) err(`末尾多出了内容「${src.slice(i, i + 10)}」`);
    return v;
  }

  function evalNode(node, scope, self) {
    try {
      return evalNodeInner(node, scope);
    } catch (e) {
      if (e instanceof PyError && !e.line) e.line = node.line;
      throw e;
    }
  }

  function evalNodeInner(node, scope) {
    switch (node.type) {
      case "Num": return node.isFloat ? new PyFloat(node.value) : node.value;
      case "Bytes": return PyBytes.fromRaw(node.value);
      case "Str": return node.value;
      case "FStr": return evalFString(node.raw, scope, node.line);
      case "Const": return node.value;
      case "Name": return scope.get(node.id, node.line);
      case "List": return node.items.map(n => evalNode(n, scope));
      case "Tuple": return new PyTuple(node.items.map(n => evalNode(n, scope)));
      case "Set": {
        const s = new PySet();
        for (const n of node.items) {
          const x = evalNode(n, scope);
          if (Array.isArray(x) || x instanceof PyDict || x instanceof PySet || x instanceof PyListProxy) {
            raise("TypeError", `集合里不能放 ${typeName(x)}（它不能被 hash）。要放就放元组。`, node.line);
          }
          if (!setHas(s, x)) s.set.add(x);
        }
        return s;
      }
      case "Dict": {
        const d = new PyDict();
        const order = [];
        for (const { k, v } of node.pairs) {
          const key = evalNode(k, scope);
          checkHashable(key, node.line);
          if (!d.map.has(key)) order.push(key);
          d.map.set(key, evalNode(v, scope));
        }
        d.__order = order;
        return d;
      }
      case "Un": {
        if (node.op === "not") return !truthy(evalNode(node.operand, scope));
        const v = evalNode(node.operand, scope);
        if (!isNum(v)) raise("TypeError", `一元 ${node.op} 只能用于数字，你给的是 ${typeName(v)}`, node.line);
        if (node.op === "-") {
          if (isFloat(v)) return new PyFloat(-v.v);
          return -(isBool(v) ? (v ? 1n : 0n) : v);
        }
        if (node.op === "+") {
          // +True == 1，+1.5 == 1.5
          if (isBool(v)) return v ? 1n : 0n;
          return v;
        }
        // ~ 只对整数有效
        if (isFloat(v)) raise("TypeError", "~ 只能用于整数，你给的是 float。", node.line);
        return ~(isBool(v) ? (v ? 1n : 0n) : v);
      }
      case "BoolOp": {
        const l = evalNode(node.left, scope);
        if (node.op === "and") return truthy(l) ? evalNode(node.right, scope) : l;
        return truthy(l) ? l : evalNode(node.right, scope);
      }
      case "Compare": {
        let left = evalNode(node.operands[0], scope);
        for (let i = 0; i < node.ops.length; i++) {
          const right = evalNode(node.operands[i + 1], scope);
          if (!compare(node.ops[i], left, right, node.line)) return false;
          left = right;
        }
        return true;
      }
      case "Bin": return binop(node.op, evalNode(node.left, scope), evalNode(node.right, scope), node.line);
      case "NamedExpr": {
        const v = evalNode(node.value, scope);
        assignTarget(node.target, v, scope);
        return v;
      }
      case "IfExp":
        return truthy(evalNode(node.test, scope)) ? evalNode(node.body, scope) : evalNode(node.orelse, scope);
      case "Index": return getItem(evalNode(node.obj, scope), evalNode(node.index, scope), node.line);
      case "Slice": {
        const obj = evalNode(node.obj, scope);
        return sliceIt(obj, node.lower, node.upper, node.step, scope, node.line);
      }
      case "Attr": return getAttr(evalNode(node.obj, scope), node.name, node.line);
      case "ListComp":
      case "SetComp":
      case "GenExp": {
        const out = [];
        runComp(node.clauses, 0, scope, node.line, () => {
          out.push(evalNode(node.elt, scope));
        });
        if (node.type === "SetComp") {
          const s = new PySet();
          for (const x of out) {
            if (Array.isArray(x) || x instanceof PyDict || x instanceof PySet) {
              raise("TypeError", "集合推导式里不能放列表、字典或集合（它们不能被 hash）。", node.line);
            }
            if (!setHas(s, x)) s.set.add(x);
          }
          return s;
        }
        if (node.type === "GenExp") return lazySeq(out, "generator");
        return out;
      }
      case "DictComp": {
        const d = new PyDict();
        const order = [];
        runComp(node.clauses, 0, scope, node.line, () => {
          const k = evalNode(node.k, scope);
          checkHashable(k, node.line);
          if (!d.map.has(k)) order.push(k);
          d.map.set(k, evalNode(node.v, scope));
        });
        d.__order = order;
        return d;
      }
      case "Lambda": {
        const f = new PyFunc("<lambda>", node.params, [{ type: "Return", value: node.body, line: node.line }], scope);
        return f;
      }
      case "Call": return evalCall(node, scope);
    }
    raise("SyntaxError", `还不支持这种写法（${node.type}）`, node.line);
  }

  function runComp(clauses, idx, scope, line, emit) {
    if (idx >= clauses.length) { emit(); return; }
    const c = clauses[idx];
    const seq = iterate(evalNode(c.iter, scope), line);
    for (const item of seq) {
      tick();
      assignTarget(c.target, item, scope);
      let ok = true;
      for (const cond of c.conds) {
        if (!truthy(evalNode(cond, scope))) { ok = false; break; }
      }
      if (ok) runComp(clauses, idx + 1, scope, line, emit);
    }
  }

  function evalCall(node, scope) {
    /* super() / super(C, obj)：只能在方法里用，靠「当前函数是谁」找到类和 self。
     * 做法：在调用栈里往上找最近的 PyFunc，它带着 __definingScope 和当前 self。 */
    if (node.func.type === "Name" && node.func.id === "super") {
      return makeSuper(node, scope);
    }
    const fn = evalNode(node.func, scope);
    const args = [];
    const kwargs = new Map();
    for (const a of node.args) {
      if (a.star !== undefined) {
        const seq = iterate(evalNode(a.star, scope), node.line);
        args.push(...seq);
      } else if (a.starstar !== undefined) {
        const d = evalNode(a.starstar, scope);
        if (!(d instanceof PyDict)) raise("TypeError", "** 后面必须是字典", node.line);
        for (const [k, v] of d.map) kwargs.set(String(k), v);
      } else args.push(evalNode(a.value, scope));
    }
    for (const [k, v] of node.kwargs) kwargs.set(k, evalNode(v, scope));

    if (!isCallable(fn)) {
      const name = node.func.type === "Name" ? node.func.id : node.func.name || "这个对象";
      raise("TypeError", `${name} 不是一个函数，不能用 () 调用。是不是把变量名写错了，或者漏了 . 方法名？`, node.line);
    }
    /* 绑定方法要把 self 传进去；这里统一在 callWithSelf 里处理 */
    return callWithSelf(fn, args, kwargs, node.line);
  }

  /* 调用栈上的当前函数（super() 用） */
  const CALL_STACK = [];
  function callWithSelf(fn, args, kwargs, line) {
    CALL_STACK.push(fn);
    try {
      return fn.call(args, kwargs, line);
    } finally {
      CALL_STACK.pop();
    }
  }

  /* super() 的实现在这里：返回一个「从 MRO 的下一个类开始找」的代理对象 */
  function makeSuper(node, scope) {
    const frame = CALL_STACK[CALL_STACK.length - 1];
    if (!frame || !(frame instanceof PyFunc)) {
      raise("RuntimeError", "super() 只能在类的方法里面用。", node.line);
    }
    // 找当前方法和它所属的类
    const definingScope = frame.__definingScope;
    const cls = definingScope ? definingScope.__class : null;
    if (!cls) {
      raise("RuntimeError", "super() 只能在类的方法里面用。", node.line);
    }
    let self = null;
    if (frame.__boundSelf !== undefined) self = frame.__boundSelf;
    if (!self && node.args.length) self = evalNode(node.args[0], scope);
    if (!self) {
      // 从当前作用域里找 self（方法体的第一个参数）
      try { self = scope.get(frame.params.selfName, node.line); } catch (e) { self = null; }
    }
    if (!self) {
      raise("RuntimeError", "super() 找不到 self：只能在实例方法里用。", node.line);
    }
    const mro = cls.mro();
    const idx = mro.indexOf(cls);
    const startFrom = idx >= 0 ? idx + 1 : 1;
    return new PySuper(mro.slice(startFrom), self);
  }

  /* super 代理：属性查找跳过当前类，从 MRO 的下一个类开始；方法自动绑定 self */
  class PySuper {
    constructor(rest, self) { this.rest = rest; this.self = self; this.__callable = false; }
    lookup(n) {
      for (const c of this.rest) {
        if (c instanceof PyClass) {
          if (c.methods.has(n)) return c.methods.get(n);
          if (c.classAttrs && c.classAttrs.has(n)) return c.classAttrs.get(n);
        } else if (c instanceof PyType) {
          const f = c.lookup(n);
          if (f) return f;
        }
      }
      return null;
    }
  }

  /* ============================================================
     语句执行
     ============================================================ */
  /* 执行轨迹（Algo Lab「三重同步反馈」的数据基础）：
   * run(code, {trace:true}) 时按真实执行顺序记录 {line, end, out}，一项 = 一条语句的一次执行。
   * line..end 是回放时该亮的行范围：多行语句整段亮，if/for/while/try 只亮到「:」那一行。
   * out 是截至这条语句产出的原始输出字符数。UI 据此高亮代码并同步揭示输出。 */
  let TRACE = null;
  const BLOCK_HEAD = new Set(["If", "While", "For", "Try"]);

  function tracePush(node) {
    if (!TRACE || TRACE.events.length >= 4000) return;
    TRACE.events.push({ line: node.line, end: Math.max(node.line, node.headEnd || node.end || node.line), out: TRACE.mark() });
  }

  function execBlock(stmts, scope) {
    for (const s of stmts) {
      tick();
      execStmt(s, scope);
    }
  }

  function execStmt(node, scope) {
    /* 块语句先记「头」再跑身体：回放时先亮 if/for/while/try 这一行，身体轮到执行时再逐条亮。
     * 其余语句执行成功后才记，所以出错的那一条不会进轨迹。 */
    const head = TRACE && BLOCK_HEAD.has(node.type);
    if (head) tracePush(node);
    try {
      execStmtInner(node, scope);
      if (!head) tracePush(node);
    } catch (e) {
      if (e instanceof PyError && !e.line) e.line = node.line;
      throw e;
    }
  }

  function execStmtInner(node, scope) {
    switch (node.type) {
      case "Block": {
        for (const s of node.stmts) execStmt(s, scope);
        return;
      }
      case "Expr":
        evalNode(node.value, scope);
        return;
      case "Assign": {
        const v = evalNode(node.value, scope);
        for (const t of node.targets) assignTarget(t, v, scope);
        return;
      }
      case "AugAssign": {
        const cur = evalNode(node.target, scope);
        const v = binop(node.op, cur, evalNode(node.value, scope), node.line);
        assignTarget(node.target, v, scope);
        return;
      }
      case "If": {
        if (truthy(evalNode(node.test, scope))) execBlock(node.body, scope);
        else execBlock(node.orelse, scope);
        return;
      }
      case "While": {
        let guard = 0;
        let broke = false;
        while (truthy(evalNode(node.test, scope))) {
          tick();
          if (++guard > MAX_STEPS) raise("RuntimeError", "while 循环停不下来（死循环）。检查条件里用到的变量有没有在循环体内更新。", node.line);
          try { execBlock(node.body, scope); }
          catch (e) {
            if (e instanceof BreakSig) { broke = true; break; }
            if (e instanceof ContinueSig) continue;
            throw e;
          }
        }
        if (!broke) execBlock(node.orelse, scope);
        return;
      }
      case "For": {
        const seq = iterate(evalNode(node.iter, scope), node.line);
        let broke = false;
        for (const item of seq) {
          tick();
          assignTarget(node.target, item, scope);
          try { execBlock(node.body, scope); }
          catch (e) {
            if (e instanceof BreakSig) { broke = true; break; }
            if (e instanceof ContinueSig) continue;
            throw e;
          }
        }
        if (!broke) execBlock(node.orelse, scope);
        return;
      }
      case "FuncDef": {
        const fn = new PyFunc(node.name, node.params, node.body, scope);
        // 记录定义位置，super() 靠它找「当前类」
        fn.__definingScope = scope;
        let out = fn;
        // 装饰器从下往上套：@a @b def f 相当于 f = a(b(f))，所以倒着应用
        for (let di = node.decorators.length - 1; di >= 0; di--) {
          const d = node.decorators[di];
          const deco = evalNode(d, scope);
          if (isBuiltinNamed(deco, "classmethod")) { out = new PyClassMethod(out); continue; }
          if (isBuiltinNamed(deco, "staticmethod")) { out = new PyStaticMethod(out); continue; }
          if (isBuiltinNamed(deco, "property")) { out = new PyProperty(out); continue; }
          if (!isCallable(deco)) raise("TypeError", `@ 后面必须是函数（装饰器），你给的是 ${typeName(deco)}`, node.line);
          const r = deco.call([out], new Map(), node.line);
          if (r === null || r === undefined) {
            raise("TypeError", `装饰器 ${deco.name || ""} 必须返回一个新函数，现在它返回了 None。`, node.line);
          }
          out = r;
        }
        scope.set(node.name, out, node.line);
        return;
      }
      case "ClassDef": {
        const bodyScope = new Scope(scope);
        const methods = new Map();
        for (const s of node.body) {
          if (s.type === "FuncDef") {
            const fn = new PyFunc(s.name, s.params, s.body, bodyScope);
            fn.__definingScope = bodyScope;
            let out = fn;
            // 装饰器从下往上套
            for (let di = s.decorators.length - 1; di >= 0; di--) {
              const d = s.decorators[di];
              const deco = evalNode(d, bodyScope);
              if (isBuiltinNamed(deco, "classmethod")) { out = new PyClassMethod(out); continue; }
              if (isBuiltinNamed(deco, "staticmethod")) { out = new PyStaticMethod(out); continue; }
              if (isBuiltinNamed(deco, "property")) { out = new PyProperty(out); continue; }
              if (!isCallable(deco)) raise("TypeError", `@ 后面必须是函数（装饰器），你给的是 ${typeName(deco)}`, s.line);
              const r = deco.call([out], new Map(), s.line);
              if (r === null || r === undefined) {
                raise("TypeError", `装饰器 ${deco.name || ""} 必须返回一个新函数，现在它返回了 None。`, s.line);
              }
              out = r;
            }
            methods.set(s.name, out);
          } else if (s.type === "Assign") {
            const v = evalNode(s.value, bodyScope);
            for (const t of s.targets) if (t.type === "Name") bodyScope.declare(t.id, v);
          } else if (s.type === "Pass") {
            /* 空类：pass */
          } else if (s.type === "Expr") {
            // 类体里的文档字符串等表达式：求值后丢弃
            evalNode(s.value, bodyScope);
          }
        }
        const resolvedBases = [];
        for (const b of node.bases || []) {
          const bv = evalNode(b, scope);
          if (bv instanceof PyClass || bv instanceof PyType) resolvedBases.push(bv);
          else raise("TypeError", `类 ${node.name} 的括号里只能是类名，你给的是 ${typeName(bv)}`, node.line);
        }
        const cls = new PyClass(node.name, methods, resolvedBases);
        cls.classAttrs = bodyScope.vars;
        // 让方法里的 super() 能找到「自己在哪个类里」
        bodyScope.__class = cls;
        let out = cls;
        // 类装饰器同样从下往上套
        for (let di = node.decorators.length - 1; di >= 0; di--) {
          const d = node.decorators[di];
          const deco = evalNode(d, scope);
          if (!isCallable(deco)) raise("TypeError", `@ 后面必须是函数（装饰器），你给的是 ${typeName(deco)}`, node.line);
          const r = deco.call([out], new Map(), node.line);
          if (r === null || r === undefined) {
            raise("TypeError", `装饰器 ${deco.name || ""} 必须返回一个新类，现在它返回了 None。`, node.line);
          }
          out = r;
        }
        scope.set(node.name, out, node.line);
        return;
      }
      case "Return": throw new ReturnSig(node.value === null ? null : evalNode(node.value, scope));
      case "Break": throw new BreakSig();
      case "Continue": throw new ContinueSig();
      case "Global": scope.declareGlobal(node.names); return;
      case "Nonlocal": scope.declareNonlocal(node.names); return;
      case "Pass": return;
      case "Del": {
        for (const t of node.targets) {
          if (t.type === "Name") {
            let s = scope, found = false;
            while (s) { if (s.vars.has(t.id)) { s.vars.delete(t.id); found = true; break; } s = s.parent; }
            if (!found) raise("NameError", `删除失败：${t.id} 不存在`, node.line);
          } else if (t.type === "Index") {
            const obj = evalNode(t.obj, scope);
            const key = evalNode(t.index, scope);
            if (Array.isArray(obj)) {
              const i = normIndex(key, obj.length, node.line);
              obj.splice(i, 1);
            } else if (obj instanceof PyDict) {
              if (!obj.map.has(key)) raise("KeyError", `字典里没有这个键：${pyRepr(key)}`, node.line);
              obj.map.delete(key);
              if (obj.__order) obj.__order = obj.__order.filter(k => !dictKeyEqual(k, key));
            } else if (obj instanceof PyTuple) {
              raise("TypeError", "元组不能删元素：tuple 不支持 item deletion。要改就重新建一个元组。", node.line);
            } else if (typeof obj === "string") {
              raise("TypeError", "字符串不能删字符：str 不支持 item deletion。字符串是不可变的。", node.line);
            } else {
              raise("TypeError", `${typeName(obj)} 不支持用 del 删除元素`, node.line);
            }
          } else if (t.type === "Slice") {
            const obj = evalNode(t.obj, scope);
            if (obj instanceof PyTuple) raise("TypeError", "元组不能删元素：tuple 不支持 item deletion。", node.line);
            if (typeof obj === "string") raise("TypeError", "字符串不能删字符：str 不支持 item deletion。", node.line);
            if (!Array.isArray(obj)) raise("TypeError", `${typeName(obj)} 不支持切片删除`, node.line);
            const len = obj.length;
            const bound = (v, dflt) => {
              if (v === null) return dflt;
              const b = sliceBound(v, scope, node.line);
              let n = b;
              if (n < 0n) n += BigInt(len);
              if (n < -1n) return -1;
              if (n > BigInt(len)) return len;
              return Number(n);
            };
            const stBig = t.step === null ? 1n : sliceBound(t.step, scope, node.line);
            if (stBig === 0n) raise("ValueError", "切片步长不能是 0", node.line);
            const st = stBig > BigInt(len) ? len + 1 : (stBig < BigInt(-len) ? -(len + 1) : Number(stBig));
            let start, end;
            if (st > 0) {
              start = Math.max(0, Math.min(len, t.lower === null ? 0 : bound(t.lower, 0)));
              end = Math.max(0, Math.min(len, t.upper === null ? len : bound(t.upper, len)));
            } else {
              start = Math.max(-1, Math.min(len - 1, t.lower === null ? len - 1 : bound(t.lower, len - 1)));
              end = Math.max(-1, Math.min(len - 1, t.upper === null ? -1 : bound(t.upper, -1)));
            }
            const doomed = new Set();
            if (st > 0) for (let i = start; i < end; i += st) doomed.add(i);
            else for (let i = start; i > end; i += st) doomed.add(i);
            for (let i = len - 1; i >= 0; i--) if (doomed.has(i)) obj.splice(i, 1);
          } else if (t.type === "Attr") {
            const obj = evalNode(t.obj, scope);
            if (!(obj instanceof PyObj)) raise("AttributeError", `不能删除 ${typeName(obj)} 的属性`, node.line);
            if (!obj.dict.has(t.name)) raise("AttributeError", `${obj.cls.name} 对象没有属性 ${t.name}`, node.line);
            obj.dict.delete(t.name);
          } else if (t.type === "Tuple" || t.type === "List") {
            for (const sub of t.items) {
              if (sub.type !== "Name" && sub.type !== "Index" && sub.type !== "Slice" && sub.type !== "Attr") {
                raise("SyntaxError", "del 后面只能是变量名、下标、切片或属性", node.line);
              }
            }
            // 逐个复用上面的分支：直接再走一遍
            for (const sub of t.items) execStmtInner({ type: "Del", targets: [sub], line: node.line }, scope);
          } else {
            raise("SyntaxError", "del 后面只能是变量名、下标、切片或属性", node.line);
          }
        }
        return;
      }
      case "With": {
        // 先全部进入（__enter__），再执行身体；退出时逆序调用 __exit__
        const entered = [];
        let bodyErr = null;
        try {
          for (const item of node.items) {
            const mgr = evalNode(item.ctx, scope);
            const enter = mgr instanceof PyObj ? mgr.lookup("__enter__") : null;
            const exit = mgr instanceof PyObj ? mgr.lookup("__exit__") : null;
            if (!enter || !exit) {
              raise("TypeError", `${typeName(mgr)} 不能用在 with 里：它缺少 ${!enter ? "__enter__" : "__exit__"} 方法。`, node.line);
            }
            const val = enter.call([mgr], new Map(), node.line);
            entered.push({ mgr, exit });
            if (item.target) assignTarget(item.target, val, scope);
          }
          try {
            execBlock(node.body, scope);
          } catch (e) {
            if (e instanceof ReturnSig || e instanceof BreakSig || e instanceof ContinueSig) throw e;
            bodyErr = e;
          }
        } finally {
          // 逆序退出；__exit__ 返回真值表示「异常被吞掉」
          for (let i = entered.length - 1; i >= 0; i--) {
            const { mgr, exit } = entered[i];
            const t = bodyErr ? (bodyErr instanceof PyError ? bodyErr.pyType : "Exception") : null;
            const msg = bodyErr ? (bodyErr instanceof PyError ? bodyErr.message : String(bodyErr)) : null;
            const excObj = bodyErr ? new PyExc(TYPES[t] || TYPES.Exception, msg) : null;
            const suppressed = truthy(exit.call([mgr, bodyErr ? (TYPES[t] || TYPES.Exception) : null, excObj, null], new Map(), node.line));
            if (suppressed) bodyErr = null;
          }
        }
        if (bodyErr) throw bodyErr;
        return;
      }
      case "Import": {
        for (const { mod, asName } of node.names) {
          const top = mod.split(".")[0];
          scope.set(asName || top, makeModule(top, scope, node.line), node.line);
        }
        return;
      }
      case "FromImport": {
        const m = makeModule(node.mod, scope, node.line);
        for (const { name, asName } of node.names) {
          if (!m.members.has(name)) raise("ImportError", `${node.mod} 模块里没有 ${name}`, node.line);
          scope.set(asName || name, m.members.get(name), node.line);
        }
        return;
      }
      case "Raise": {
        if (node.exc === null) raise("RuntimeError", "raise 了一个没有说明的错误", node.line);
        const v = evalNode(node.exc, scope);
        if (typeof v === "string") raise("RuntimeError", v, node.line);
        if (v instanceof PyExc) {
          throw new PyError(v.typeObj.name, v.message, node.line);
        }
        if (v instanceof PyObj) {
          const m = v.lookup("__str__");
          raise(v.cls.name, m ? pyStr(m.call([v], new Map(), node.line)) : pyStr(v), node.line);
        }
        if (v instanceof PyType) {
          raise(v.name, "", node.line);
        }
        raise("RuntimeError", pyStr(v), node.line);
      }
      case "Assert": {
        if (!truthy(evalNode(node.test, scope))) {
          const msg = node.msg ? pyStr(evalNode(node.msg, scope)) : "断言失败";
          raise("AssertionError", msg, node.line);
        }
        return;
      }
      case "Try": {
        let completed = false;
        try {
          try {
            execBlock(node.body, scope);
            completed = true;
          } catch (e) {
            if (e instanceof ReturnSig || e instanceof BreakSig || e instanceof ContinueSig) throw e;
            const pyType = e instanceof PyError ? e.pyType : "Exception";
            let handled = false;
            for (const h of node.handlers) {
              let matched = false;
              if (h.type === null) matched = true;       // 裸 except：什么都接
              else {
                const tv = evalNode(h.type, scope);
                // except 可以接一个类型，也可以接类型的元组
                const specs = tv instanceof PyTuple ? tv.items : [tv];
                for (const spec of specs) {
                  if (spec instanceof PyType || spec instanceof PyClass) {
                    // 靠异常继承关系匹配：except ArithmeticError 能接住 ZeroDivisionError
                    const excType = TYPES[pyType];
                    if (excType && isSubclassOf(excType, spec)) { matched = true; break; }
                    if (spec.name === pyType) { matched = true; break; }
                  } else if (typeof spec === "string" && spec === pyType) {
                    matched = true; break;
                  } else if (!(spec instanceof PyType) && !(spec instanceof PyClass) && typeof spec !== "string") {
                    raise("TypeError", `except 后面必须是异常类型，你给的是 ${typeName(spec)}`, node.line);
                  }
                }
              }
              if (matched) {
                handled = true;
                if (h.name) {
                  // except X as e：e 是一个异常对象，str(e) 是消息，e.args 是元组
                  const exc = new PyExc(TYPES[pyType] || TYPES.Exception, e instanceof PyError ? e.message : String(e));
                  exc.dict.set("args", new PyTuple([e instanceof PyError ? e.message : String(e)]));
                  exc.dict.set("__traceback__", null);
                  scope.set(h.name, exc, node.line);
                }
                execBlock(h.body, scope);
                break;
              }
            }
            if (!handled) throw e;
          }
          // else 只在 try 主体无异常时执行，且不再受这些 except 保护。
          if (completed) execBlock(node.orelse, scope);
        } finally {
          execBlock(node.finalbody, scope);
        }
        return;
      }
    }
    raise("SyntaxError", `还不支持这种语句（${node.type}）`, node.line);
  }

  /* ============================================================
     内建函数
     ============================================================ */
  function buildBuiltins(ctx) {
    const B = {};
    const def = (name, fn) => { B[name] = builtin(name, fn); };

    def("print", (args, kw) => {
      const sep = kw.has("sep") ? (kw.get("sep") === null ? " " : String(kw.get("sep"))) : " ";
      const end = kw.has("end") ? (kw.get("end") === null ? "\n" : String(kw.get("end"))) : "\n";
      ctx.push(args.map(pyStr).join(sep) + end);
      return null;
    });
    def("len", (a, k, line) => length(a[0], line));
    def("range", (a, k, line) => {
      const ints = a.map(v => {
        if (isBool(v)) return v ? 1n : 0n;
        if (isInt(v)) return v;
        if (isFloat(v)) raise("TypeError", "range() 的参数必须是整数，你给的是 float。", line);
        raise("TypeError", `range() 的参数必须是整数，你给的是 ${typeName(v)}`, line);
      });
      let start = 0n, stop = 0n, step = 1n;
      if (ints.length === 1) { stop = ints[0]; }
      else if (ints.length === 2) { [start, stop] = ints; }
      else if (ints.length >= 3) { [start, stop, step] = ints; }
      else raise("TypeError", "range() 至少要 1 个参数", line);
      if (step === 0n) raise("ValueError", "range() 的步长不能是 0", line);
      // 先算长度再分配，避免 range(10**9) 先耗尽内存。
      let count;
      if (step > 0n) count = stop > start ? fdiv(stop - start + step - 1n, step) : 0n;
      else count = start > stop ? fdiv(start - stop - step - 1n, -step) : 0n;
      if (count > BigInt(MAX_COLLECTION_SIZE)) {
        raise("MemoryError", `range() 太大了，练习里最多创建 ${MAX_COLLECTION_SIZE} 个元素。`, line);
      }
      const out = [];
      if (step > 0n) for (let i = start; i < stop; i += step) out.push(i);
      else for (let i = start; i > stop; i += step) out.push(i);
      return out;
    });

    /* ---- int()：支持 base 参数、下划线、进制前缀、大整数 ---- */
    const INT_MAX_DIGITS = 4300;
    def("int", (a, k, line) => {
      if (!a.length) return 0n;
      const v = a[0];
      const baseArg = a.length > 1 ? a[1] : (k.has("base") ? k.get("base") : null);
      if (baseArg !== null && baseArg !== undefined) {
        if (typeof v !== "string") raise("TypeError", "int() 带 base 参数时，第 1 个参数必须是字符串", line);
        let base = isInt(baseArg) ? Number(baseArg) : (isBool(baseArg) ? (baseArg ? 1 : 0) : NaN);
        if (!Number.isInteger(base)) raise("TypeError", "int() 的 base 必须是整数", line);
        if (base === 0) base = 10;   // Python 的 base=0 表示自动识别前缀
        if (base < 2 || base > 36) raise("ValueError", "int() base must be >= 2 and <= 36, or 0：base 只能在 2 到 36 之间。", line);
        let s = v.trim();
        if (/^[+-]/.test(s)) s = s.slice(1);
        // 允许和 base 匹配的进制前缀
        const prefix = { 2: "0b", 8: "0o", 16: "0x" }[base];
        if (prefix && s.toLowerCase().startsWith(prefix)) s = s.slice(2);
        else if (base === 0) {
          const m = /^0([xbo])/i.exec(s);
          if (m) {
            base = { x: 16, b: 2, o: 8 }[m[1].toLowerCase()];
            s = s.slice(2);
          } else base = 10;
        }
        const digits = "0123456789abcdefghijklmnopqrstuvwxyz".slice(0, base);
        const body = s.replace(/_/g, "");
        if (!body.length) raise("ValueError", `int() 转不了「${v}」：没有数字`, line);
        for (const ch of body.toLowerCase()) {
          if (!digits.includes(ch)) {
            raise("ValueError", `int() 转不了「${v}」：在 ${base} 进制下「${ch}」不是合法数字。`, line);
          }
        }
        const negative = /^-/.test(v.trim());
        let acc = 0n;
        const B = BigInt(base);
        for (const ch of body.toLowerCase()) acc = acc * B + BigInt(digits.indexOf(ch));
        return negative ? -acc : acc;
      }
      if (typeof v === "string") {
        const s = v.trim();
        if (!/^[+-]?\d+(_\d+)*$/.test(s)) {
          raise("ValueError", `int() 转不了「${v}」：它不是一个纯数字。input() 拿到的是文字，要转成数字用 int()，但内容必须真的能当数字。`, line);
        }
        const body = s.replace(/_/g, "");
        if (body.replace(/^[+-]/, "").length > INT_MAX_DIGITS) {
          raise("ValueError", `int() 转不了：数字超过了 ${INT_MAX_DIGITS} 位。浏览器里处理不了这么大的数。`, line);
        }
        return BigInt(body);
      }
      if (isBool(v)) return v ? 1n : 0n;
      if (isInt(v)) return v;
      if (isFloat(v)) {
        if (!Number.isFinite(v.v)) raise("OverflowError", "int() 不能把无穷大或 NaN 转成整数。", line);
        return toBig(v.v);
      }
      raise("TypeError", `int() 不能把 ${typeName(v)} 转成整数`, line);
    });
    def("float", (a, k, line) => {
      if (!a.length) return new PyFloat(0);
      const v = a[0];
      if (typeof v === "string") {
        const s = v.trim();
        if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s) && !/^[+-]?(inf|infinity)$/i.test(s) && !/^nan$/i.test(s)) {
          raise("ValueError", `float() 转不了「${v}」：不是合法的小数`, line);
        }
        if (/inf/i.test(s)) return new PyFloat(/^-/.test(s) ? -Infinity : Infinity);
        if (/nan/i.test(s)) return new PyFloat(NaN);
        return new PyFloat(parseFloat(s));
      }
      if (isBool(v)) return new PyFloat(v ? 1 : 0);
      if (isInt(v)) {
        // 大整数转 float 会丢精度，这是 Python 的正常行为
        const f = Number(v);
        if (!Number.isFinite(f)) raise("OverflowError", "int too large to convert to float", line);
        return new PyFloat(f);
      }
      if (isFloat(v)) return v;
      raise("TypeError", `float() 不能把 ${typeName(v)} 转成小数`, line);
    });
    def("str", (a) => (a.length ? pyStr(a[0]) : ""));
    def("bool", (a) => truthy(a[0]));
    def("list", (a, k, line) => (a.length ? iterate(a[0], line).slice() : []));
    def("tuple", (a, k, line) => new PyTuple(a.length ? iterate(a[0], line).slice() : []));
    def("set", (a, k, line) => {
      const s = new PySet();
      if (a.length) for (const x of iterate(a[0], line)) {
        if (x instanceof PyListProxy || Array.isArray(x) || x instanceof PyDict || x instanceof PySet) {
          raise("TypeError", "set() 里的元素必须能比较相等：列表、字典、集合不能放进 set。", line);
        }
        if (!setHas(s, x)) s.set.add(x);
      }
      return s;
    });
    def("dict", (a, k, line) => {
      const d = new PyDict();
      const order = [];
      if (a[0] instanceof PyDict) {
        for (const [key, v] of a[0].map) { d.map.set(key, v); order.push(key); }
      } else if (a.length) {
        for (const pair of iterate(a[0], line)) {
          const it = iterate(pair, line);
          if (it.length !== 2) raise("ValueError", "dict() 的每个元素必须是「键, 值」两个东西。", line);
          if (!d.map.has(it[0])) order.push(it[0]);
          d.map.set(it[0], it[1]);
        }
      }
      for (const [key, v] of k) {
        if (!d.map.has(key)) order.push(key);
        d.map.set(key, v);
      }
      d.__order = order;
      return d;
    });
    def("sum", (a, k, line) => {
      const seq = iterate(a[0], line);
      let total = a.length > 1 ? a[1] : 0n;
      for (const x of seq) total = binop("+", total, x, line);
      return total;
    });
    def("max", (a, k, line) => pick(a, k, line, 1));
    def("min", (a, k, line) => pick(a, k, line, -1));
    function pick(a, k, line, dir) {
      const key = k.get("key");
      const seq = a.length === 1 ? iterate(a[0], line) : a;
      if (!seq.length) raise("ValueError", "max()/min() 不能用在空序列上", line);
      let best = seq[0];
      let bestKey = key ? key.call([best], new Map(), line) : best;
      for (const x of seq) {
        const xKey = key ? key.call([x], new Map(), line) : x;
        if (compare(dir > 0 ? ">" : "<", xKey, bestKey, line)) { best = x; bestKey = xKey; }
      }
      return best;
    }
    def("abs", (a, k, line) => {
      const v = a[0];
      if (isBool(v)) return v ? 1n : 0n;
      if (isInt(v)) return v < 0n ? -v : v;
      if (isFloat(v)) return new PyFloat(Math.abs(v.v));
      raise("TypeError", `abs() 需要数字，你给的是 ${typeName(v)}`, line);
    });
    /* round：没有 ndigits 时返回 int，有 ndigits 时返回 float。
     * 对 int 用 BigInt 精确处理（round(2**70) 不能变成 1.18e21）。 */
    def("round", (a, k, line) => {
      const v = a[0];
      const ndArg = a.length > 1 ? a[1] : (k.has("ndigits") ? k.get("ndigits") : undefined);
      const hasNd = ndArg !== undefined && ndArg !== null;
      if (!hasNd) {
        if (isBool(v)) return v ? 1n : 0n;
        if (isInt(v)) return v;
        if (isFloat(v)) {
          if (!Number.isFinite(v.v)) raise("OverflowError", "round() 不能对无穷大取整", line);
          const r = roundHalfEven(v.v, 0);
          if (Math.abs(r) >= 2 ** 1024) raise("OverflowError", "round() 的结果太大了", line);
          return toBig(r);
        }
        raise("TypeError", `round() 需要数字，你给的是 ${typeName(v)}`, line);
      }
      let nd;
      if (isBool(ndArg)) nd = ndArg ? 1 : 0;
      else if (isInt(ndArg)) nd = ndArg > 10000n ? 10000 : (ndArg < -10000n ? -10000 : Number(ndArg));
      else if (isFloat(ndArg)) raise("TypeError", "round() 的 ndigits 必须是整数", line);
      else raise("TypeError", "round() 的 ndigits 必须是整数", line);

      if (isBool(v)) return new PyFloat(roundHalfEven(v ? 1 : 0, nd));
      if (isInt(v)) {
        if (nd >= 0) return new PyFloat(Number(v));
        // 精确的整数舍入：按 10^-nd 的位数取整，四舍六入五成双。
        // round(int, ndigits) 返回 int（Python 的行为），不是 float。
        const p = -nd;
        if (p > 4000) return 0n;
        const div = 10n ** BigInt(p);
        const half = div / 2n;
        const q = v / div;
        const r = v % div;
        const absR = r < 0n ? -r : r;
        const absQ = q < 0n ? -q : q;
        let out;
        if (absR > half) out = (v < 0n ? q - 1n : q + 1n);
        else if (absR < half) out = q;
        else out = (absQ % 2n === 0n) ? q : (v < 0n ? q - 1n : q + 1n);
        return out * div;
      }
      if (isFloat(v)) return new PyFloat(roundHalfEven(v.v, nd));
      raise("TypeError", `round() 需要数字，你给的是 ${typeName(v)}`, line);
    });
    def("sorted", (a, k, line) => {
      const arr = iterate(a[0], line).slice();
      doSort(arr, k.get("key"), truthy(k.get("reverse")), line);
      return arr;
    });
    def("reversed", (a, k, line) => lazySeq(iterate(a[0], line).slice().reverse(), "reversed"));
    def("enumerate", (a, k, line) => {
      let start = 0n;
      if (a.length > 1) {
        if (isBool(a[1])) start = a[1] ? 1n : 0n;
        else if (isInt(a[1])) start = a[1];
        else raise("TypeError", "enumerate() 的 start 必须是整数", line);
      }
      return lazySeq(iterate(a[0], line).map((v, i) => new PyTuple([start + BigInt(i), v])), "enumerate");
    });
    def("zip", (a, k, line) => {
      const seqs = a.map(s => iterate(s, line));
      const n = Math.min(...seqs.map(s => s.length));
      const out = [];
      for (let i = 0; i < n; i++) out.push(new PyTuple(seqs.map(s => s[i])));
      return lazySeq(out, "zip");
    });
    /* type：1 个参数返回类型对象，3 个参数造新类 */
    def("type", (a, k, line) => {
      if (a.length === 1) return typeOf(a[0]);
      if (a.length === 3) {
        const [name, bases, ns] = a;
        const base = bases instanceof PyTuple && bases.items.length ? bases.items[0] : TYPES.object;
        const methods = new Map();
        const cls = new PyClass(pyStr(name), methods, base);
        if (ns instanceof PyDict) {
          for (const [key, v] of ns.map) if (typeof key === "string") cls.classAttrs.set(key, v);
        }
        return cls;
      }
      raise("TypeError", "type() 要么 1 个参数（查类型），要么 3 个参数（造类）", line);
    });
    def("repr", (a) => pyRepr(a[0]));
    def("chr", (a, k, line) => {
      const v = a[0];
      if (!isInt(v) && !isBool(v)) raise("TypeError", `chr() 的参数必须是整数，你给的是 ${typeName(v)}`, line);
      const n = isBool(v) ? (v ? 1n : 0n) : v;
      if (n < 0n || n > 0x10ffffn) raise("ValueError", "chr() arg not in range(0x110000)：chr() 的参数要在 0 到 1114111 之间。", line);
      return String.fromCodePoint(Number(n));
    });
    def("ord", (a, k, line) => {
      const v = a[0];
      if (typeof v !== "string") raise("TypeError", `ord() 的参数必须是长度为 1 的字符串，你给的是 ${typeName(v)}`, line);
      if ([...v].length !== 1) raise("TypeError", "ord() 的参数必须是长度为 1 的字符串", line);
      return BigInt(v.codePointAt(0));
    });
    def("any", (a, k, line) => iterate(a[0], line).some(truthy));
    def("all", (a, k, line) => iterate(a[0], line).every(truthy));
    def("isinstance", (a, k, line) => matchType(a[0], a[1], line));
    def("issubclass", (a, k, line) => {
      const [cls, spec] = a;
      if (!(cls instanceof PyType) && !(cls instanceof PyClass)) {
        raise("TypeError", `issubclass() 的第 1 个参数必须是类型，你给的是 ${typeName(cls)}`, line);
      }
      if (spec instanceof PyTuple) return spec.items.some(s => issubclassOne(cls, s, line));
      return issubclassOne(cls, spec, line);
    });
    function issubclassOne(cls, spec, line) {
      if (!(spec instanceof PyType) && !(spec instanceof PyClass)) {
        raise("TypeError", `issubclass() 的第 2 个参数必须是类型，你给的是 ${typeName(spec)}`, line);
      }
      return isSubclassOf(cls, spec);
    }

    /* ---- 补齐的内置函数 ---- */
    def("map", (a, k, line) => {
      if (!a.length) raise("TypeError", "map() 至少要 2 个参数：函数和可遍历对象", line);
      const fn = a[0];
      const seqs = a.slice(1).map(s => iterate(s, line));
      if (!seqs.length) raise("TypeError", "map() 至少要 1 个可遍历对象", line);
      const n = Math.min(...seqs.map(s => s.length));
      const out = [];
      for (let i = 0; i < n; i++) {
        const args = seqs.map(s => s[i]);
        out.push(isCallable(fn) ? fn.call(args, new Map(), line) : fn);
      }
      return lazySeq(out, "map");
    });
    def("filter", (a, k, line) => {
      if (a.length < 2) raise("TypeError", "filter() 要 2 个参数：判断函数和可遍历对象", line);
      const fn = a[0];
      const seq = iterate(a[1], line);
      const out = [];
      for (const x of seq) {
        const keep = fn === null || fn === undefined ? truthy(x) : (isCallable(fn) ? truthy(fn.call([x], new Map(), line)) : truthy(fn));
        if (keep) out.push(x);
      }
      return lazySeq(out, "filter");
    });
    def("divmod", (a, k, line) => {
      if (a.length < 2) raise("TypeError", "divmod() 要 2 个参数", line);
      const q = binop("//", a[0], a[1], line);
      const r = binop("%", a[0], a[1], line);
      return new PyTuple([q, r]);
    });
    def("pow", (a, k, line) => {
      if (a.length < 2) raise("TypeError", "pow() 要 2 或 3 个参数", line);
      if (a.length >= 3 && a[2] !== null && a[2] !== undefined) {
        // pow(x, y, mod)：先按 Python 的规则处理负指数
        const mod = a[2];
        if ((isInt(mod) && mod === 0n) || (isFloat(mod) && mod.v === 0)) {
          raise("ValueError", "pow() 3rd argument cannot be 0", line);
        }
        if (!isInt(a[0]) || !isInt(a[1]) || !isInt(mod)) {
          raise("TypeError", "pow() 带 3 个参数时都必须是整数", line);
        }
        const base = isBool(a[0]) ? (a[0] ? 1n : 0n) : a[0];
        let exp = isBool(a[1]) ? (a[1] ? 1n : 0n) : a[1];
        const m = mod < 0n ? -mod : mod;
        if (exp < 0n) {
          // 负指数要先求逆元
          let inv = 1n, b = ((base % m) + m) % m, e = -exp;
          while (e > 0n) {
            if (e & 1n) inv = (inv * b) % m;
            b = (b * b) % m;
            e >>= 1n;
          }
          return inv % m;
        }
        let result = 1n;
        let b = ((base % m) + m) % m;
        while (exp > 0n) {
          if (exp & 1n) result = (result * b) % m;
          b = (b * b) % m;
          exp >>= 1n;
        }
        return result;
      }
      return binop("**", a[0], a[1], line);
    });
    def("bin", (a, k, line) => {
      if (!isInt(a[0]) && !isBool(a[0])) raise("TypeError", `bin() 的参数必须是整数，你给的是 ${typeName(a[0])}`, line);
      const n = isBool(a[0]) ? (a[0] ? 1n : 0n) : a[0];
      return (n < 0n ? "-" : "") + "0b" + (n < 0n ? -n : n).toString(2);
    });
    def("hex", (a, k, line) => {
      if (!isInt(a[0]) && !isBool(a[0])) raise("TypeError", `hex() 的参数必须是整数，你给的是 ${typeName(a[0])}`, line);
      const n = isBool(a[0]) ? (a[0] ? 1n : 0n) : a[0];
      return (n < 0n ? "-" : "") + "0x" + (n < 0n ? -n : n).toString(16);
    });
    def("oct", (a, k, line) => {
      if (!isInt(a[0]) && !isBool(a[0])) raise("TypeError", `oct() 的参数必须是整数，你给的是 ${typeName(a[0])}`, line);
      const n = isBool(a[0]) ? (a[0] ? 1n : 0n) : a[0];
      return (n < 0n ? "-" : "") + "0o" + (n < 0n ? -n : n).toString(8);
    });
    def("dir", (a, k, line) => {
      const v = a.length ? a[0] : null;
      const names = new Set();
      if (v === null || v === undefined) {
        // 没参数：列出当前作用域的名字
        names.add("print"); names.add("len"); names.add("range"); names.add("int"); names.add("str");
        names.add("list"); names.add("dict"); names.add("set"); names.add("tuple");
      } else if (v instanceof PyObj) {
        for (const key of v.dict.keys()) names.add(key);
        let c = v.cls;
        while (c) { for (const key of c.methods.keys()) names.add(key); c = c.base; }
      } else if (v instanceof PyClass || v instanceof PyType) {
        for (const key of v.classAttrs.keys()) names.add(key);
        if (v.methods) for (const key of v.methods.keys()) names.add(key);
        let c = v.base;
        while (c) { if (c.methods) for (const key of c.methods.keys()) names.add(key); c = c.base; }
      } else if (v instanceof PyModule) {
        for (const key of v.members.keys()) names.add(key);
      } else if (typeof v === "string") {
        for (const key of Object.keys(STR_METHODS)) names.add(key);
      } else if (Array.isArray(v)) {
        for (const key of Object.keys(LIST_METHODS)) names.add(key);
      } else if (v instanceof PyDict) {
        for (const key of Object.keys(DICT_METHODS)) names.add(key);
      } else if (v instanceof PySet) {
        for (const key of Object.keys(SET_METHODS)) names.add(key);
      } else if (isNum(v)) {
        names.add("bit_length"); names.add("real"); names.add("imag");
      } else if (v instanceof PyBytes) {
        for (const key of Object.keys(BYTES_METHODS)) names.add(key);
      }
      return [...names].sort();
    });
    def("callable", (a) => isCallable(a[0]));
    def("hasattr", (a, k, line) => {
      try {
        getAttr(a[0], pyStr(a[1]), line);
        return true;
      } catch (e) {
        if (e instanceof PyError && (e.pyType === "AttributeError" || e.pyType === "TypeError")) return false;
        throw e;
      }
    });
    def("getattr", (a, k, line) => {
      try {
        return getAttr(a[0], pyStr(a[1]), line);
      } catch (e) {
        if (e instanceof PyError && e.pyType === "AttributeError" && a.length > 2) return a[2];
        throw e;
      }
    });
    def("setattr", (a, k, line) => {
      const obj = a[0];
      if (!(obj instanceof PyObj)) raise("AttributeError", `不能给 ${typeName(obj)} 设置属性`, line);
      obj.dict.set(pyStr(a[1]), a[2]);
      return null;
    });
    def("delattr", (a, k, line) => {
      const obj = a[0];
      const name = pyStr(a[1]);
      if (!(obj instanceof PyObj) || !obj.dict.has(name)) {
        raise("AttributeError", `${typeName(obj)} 没有属性 ${name}`, line);
      }
      obj.dict.delete(name);
      return null;
    });
    def("id", (a) => {
      const v = a[0];
      if (v === null || v === undefined || isBool(v)) return v === true ? 1001n : (v === false ? 1000n : 1002n);
      if (isInt(v)) return v < 0n ? -v : v;
      if (typeof v === "string") return BigInt(0x7f0000 + (v.length * 977 + v.charCodeAt(0) * 31));
      if (!v.__id) v.__id = 0x7f0000 + (++OBJ_SEQ) * 0x40;
      return BigInt(v.__id);
    });
    def("hash", (a, k, line) => {
      const v = a[0];
      if (isBool(v)) return v ? 1n : 0n;
      if (isInt(v)) return v;
      if (isFloat(v)) {
        if (Number.isNaN(v.v)) return 0n;
        if (!Number.isFinite(v.v)) raise("TypeError", "hash() 不能用于无穷大", line);
        return toBig(v.v);
      }
      if (typeof v === "string") return BigInt(0x7f0000 + (v.length * 977 + v.charCodeAt(0) * 31));
      if (v instanceof PyTuple) return v.items.reduce((h, x, i) => h * 31n + def_hash(x), 0n);
      if (v instanceof PyBytes) return BigInt(v.data.length * 31 + (v.data[0] || 0));
      raise("TypeError", `hash() 不能用于 ${typeName(v)}（列表、字典、集合不能被 hash）`, line);
    });
    function def_hash(x) {
      if (isBool(x)) return x ? 1n : 0n;
      if (isInt(x)) return x;
      if (typeof x === "string") return BigInt(0x7f0000 + (x.length * 977 + x.charCodeAt(0) * 31));
      if (x instanceof PyTuple) return x.items.reduce((h, y) => h * 31n + def_hash(y), 0n);
      return 0n;
    }
    def("format", (a, k, line) => formatValue(a[0], a.length > 1 ? pyStr(a[1]) : ""));
    def("iter", (a, k, line) => lazySeq(iterate(a[0], line).slice(), "iterator"));
    def("next", (a, k, line) => {
      const seq = a[0];
      if (!Array.isArray(seq)) raise("TypeError", `next() 的参数必须是迭代器，你给的是 ${typeName(seq)}`, line);
      if (!seq.__iterPos) seq.__iterPos = 0;
      if (seq.__iterPos >= seq.length) {
        if (a.length > 1) return a[1];
        raise("StopIteration", "next() 已经取完了，没有更多元素了。", line);
      }
      return seq[seq.__iterPos++];
    });
    def("bytes", (a, k, line) => {
      if (!a.length) return new PyBytes(new Uint8Array(0));
      const v = a[0];
      if (typeof v === "string") return PyBytes.fromText(v);
      if (isInt(v) || isBool(v)) {
        const n = isBool(v) ? (v ? 1n : 0n) : v;
        if (n < 0n) raise("ValueError", "bytes() 的长度不能是负数", line);
        if (n > BigInt(MAX_COLLECTION_SIZE)) raise("MemoryError", "bytes() 太大了", line);
        return new PyBytes(new Uint8Array(Number(n)));
      }
      const seq = iterate(v, line);
      const out = new Uint8Array(seq.length);
      seq.forEach((x, i) => {
        if (!isInt(x) && !isBool(x)) raise("TypeError", "bytes() 的元素必须是 0 到 255 的整数", line);
        const n = isBool(x) ? (x ? 1n : 0n) : x;
        if (n < 0n || n > 255n) raise("ValueError", "bytes() 的元素必须在 0 到 255 之间", line);
        out[i] = Number(n);
      });
      return new PyBytes(out);
    });
    def("super", (a, k, line) => {
      // super() 的实现在 evalCall 里按调用位置处理（需要知道当前类和 self）。
      // 直接当普通函数调用时给出明确提示。
      raise("RuntimeError", "super() 只能在类的方法里面用，不能单独调用。", line);
    });
    /* classmethod / staticmethod / property：作为装饰器用时由 FuncDef/ClassDef 特殊处理；
     * 单独当函数调用时按 Python 的行为包装一个函数。 */
    def("classmethod", (a, k, line) => {
      if (!a.length || !isCallable(a[0])) raise("TypeError", "classmethod() 的参数必须是函数", line);
      return new PyClassMethod(a[0]);
    });
    def("staticmethod", (a, k, line) => {
      if (!a.length || !isCallable(a[0])) raise("TypeError", "staticmethod() 的参数必须是函数", line);
      return new PyStaticMethod(a[0]);
    });
    def("property", (a, k, line) => {
      if (!a.length || !isCallable(a[0])) raise("TypeError", "property() 的参数必须是函数", line);
      return new PyProperty(a[0]);
    });
    def("help", (a, k, line) => {
      const v = a.length ? a[0] : null;
      const name = v ? (v instanceof PyType || v instanceof PyClass ? v.name : (v.__builtin ? v.name : typeName(v))) : "help";
      ctx.push(`Help on ${v instanceof PyType || v instanceof PyClass ? "class" : "object"} ${name}:\n`);
      ctx.push(`浏览器练习场里没有完整的帮助文档。\n`);
      ctx.push(`想查某个函数怎么用，可以在「速查表」里搜；\n`);
      ctx.push(`或者看官方文档：https://docs.python.org/zh-cn/3/library/functions.html\n`);
      return null;
    });
    def("input", (a, k, line) => {
      const prompt = a.length ? pyStr(a[0]) : "";
      if (ctx.inputIndex >= ctx.inputs.length) {
        raise("EOFError", `代码里用了 input()${prompt ? `（提示语：「${prompt}」）` : ""}，但练习场不知道用户会输入什么。练习时请直接写一个固定的值，比如 n = 5，或者在这道题的「模拟输入」里填好。`, line);
      }
      const val = ctx.inputs[ctx.inputIndex++];
      // 与真实 Python 在管道输入下的行为一致：只输出提示语，不回显输入值
      ctx.push(prompt);
      return String(val);
    });
    def("open", (a, k, line) => {
      const path = a.length ? pyStr(a[0]) : "";
      raise("OSError", `浏览器里不能读写本地文件${path ? `（${path}）` : ""}。文件操作要在真实终端里跑：把代码存成 .py，然后 python 文件名.py。`, line);
    });

    /* 把内置类型接上构造函数：int("5")、list()、ValueError("...") 都走这里 */
    const wire = (name, fn) => { if (TYPES[name]) TYPES[name].ctor = fn; };
    wire("int", (a, k, line) => B.int.call(a, k, line));
    wire("float", (a, k, line) => B.float.call(a, k, line));
    wire("str", (a, k, line) => B.str.call(a, k, line));
    wire("bool", (a, k, line) => B.bool.call(a, k, line));
    wire("list", (a, k, line) => B.list.call(a, k, line));
    wire("tuple", (a, k, line) => B.tuple.call(a, k, line));
    wire("set", (a, k, line) => B.set.call(a, k, line));
    wire("dict", (a, k, line) => B.dict.call(a, k, line));
    wire("bytes", (a, k, line) => B.bytes.call(a, k, line));
    wire("object", (a, k, line) => {
      const obj = new PyObj(new PyClass("object", new Map(), null));
      return obj;
    });
    return B;
  }

  /* ============================================================
     对外接口
     ============================================================ */
  const TYPE_HINTS = {
    SyntaxError: "语法错误：代码的结构不对，Python 读不懂。常见原因是少了冒号、括号没闭合、缩进不一致、引号没配对。",
    IndentationError: "缩进错误：Python 靠缩进（一般是 4 个空格）划分代码块，同一层必须对齐。",
    TabError: "Tab 错误：同一份代码里把 Tab 和空格混着用了。统一用 4 个空格（推荐）或统一用 Tab。",
    NameError: "名字错误：用了一个没定义过的变量或函数。检查拼写、大小写，或者是不是忘了先赋值。",
    TypeError: "类型错误：把不能一起运算的类型放在一起了。比如字符串加数字、对数字取下标。",
    ValueError: "值错误：类型对了，但内容不合法。比如 int(\"abc\")。",
    IndexError: "下标越界：取的元素位置超过了范围。记住下标从 0 开始，最后一个的下标是 len-1。",
    KeyError: "键不存在：字典里没有这个键。可以先用 in 判断，或用 d.get(键, 默认值)。",
    ZeroDivisionError: "除以零：除数不能是 0。",
    AttributeError: "属性错误：这个对象没有这个属性或方法，检查拼写。",
    ImportError: "导入错误：没有这个库，或者浏览器环境装不了。",
    RuntimeError: "运行时错误。",
    RecursionError: "递归太深：函数自己调用自己太多层，或者 __str__ / __repr__ 里又打印了自己。",
    AssertionError: "断言失败：assert 后面的条件不成立。",
    MemoryError: "内存不够：创建的容器或算出来的数太大了。",
    OverflowError: "溢出：这个数大到 float 表示不了。",
    OSError: "系统错误：文件之类的操作在浏览器里做不了。",
    FileNotFoundError: "找不到文件：浏览器里不能读写本地文件。",
    StopIteration: "迭代器已经取完了，没有下一个元素了。",
    EOFError: "缺少输入。",
    NotImplementedError: "这个功能浏览器版解释器还没实现。",
  };

  function run(code, options) {
    const opts = options || {};
    STEPS = 0;
    DUNDER_DEPTH = 0;
    CALL_STACK.length = 0;
    const rawLines = [];
    let outLen = 0;
    TRACE = opts.trace ? { events: [], mark: () => outLen } : null;
    CTX = {
      push(text) {
        // 模拟 Python 的换行：end="\n" 会产生新的一行
        const chunk = String(text);
        rawLines.push(chunk);
        outLen += chunk.length;
      },
      inputs: Array.isArray(opts.inputs) ? opts.inputs.slice() : [],
      inputIndex: 0,
    };

    let uses = { for: 0, while: 0, if: 0, def: 0, listcomp: 0, dictcomp: 0, lambda: 0, print: 0, input: 0, try: 0, class: 0, total: 0 };
    let error = null;
    try {
      const src = String(code == null ? "" : code);
      if (!src.trim()) raise("SyntaxError", "还没写任何代码。", 1);
      const tokens = tokenize(src);
      const parser = new Parser(tokens);
      const ast = parser.parseModule();
      uses = parser.uses;

      const root = new Scope(null);
      const builtins = buildBuiltins(CTX);
      for (const [k, v] of Object.entries(builtins)) root.declare(k, v);
      root.declare("True", true);
      root.declare("False", false);
      root.declare("None", null);
      // 内置类型：int / str / list / ValueError … 全部来自 TYPES，是真的类型对象，
      // 所以 isinstance(x, int)、type(x) is int、except ValueError 都走同一套机制。
      for (const [name, t] of Object.entries(TYPES)) root.declare(name, t);

      execBlock(ast, root);
    } catch (e) {
      if (e instanceof PyError) {
        error = { type: e.pyType, message: e.message, line: e.line || 0, hint: e.hint || TYPE_HINTS[e.pyType] || "" };
      } else if (e instanceof ReturnSig) {
        error = { type: "SyntaxError", message: "return 只能写在函数里面。", line: 0, hint: TYPE_HINTS.SyntaxError };
      } else if (e instanceof BreakSig || e instanceof ContinueSig) {
        error = { type: "SyntaxError", message: "break / continue 只能写在循环里面。", line: 0, hint: TYPE_HINTS.SyntaxError };
      } else if (e instanceof RangeError || /call stack/i.test(String(e && e.message))) {
        /* JS 栈爆了：解释器的递归太深。Python 这时报 RecursionError，
         * 不能把「Maximum call stack size exceeded」这种平台错误甩给学员。 */
        error = {
          type: "RecursionError",
          message: "递归太深了：函数自己调用自己太多层，浏览器栈放不下了。",
          line: 0,
          hint: "检查递归的终止条件（base case）是不是写对了，或者改成循环。真实 Python 默认能递归约 1000 层。",
        };
      } else {
        error = { type: "RuntimeError", message: "解释器内部出错了：" + (e && e.message ? e.message : String(e)), line: 0, hint: "" };
      }
    }

    const raw = rawLines.join("");
    const stdout = raw.replace(/\n$/, "");
    const trace = TRACE ? TRACE.events : null;
    TRACE = null;
    return {
      ok: !error,
      stdout,
      raw,
      lines: stdout === "" ? [] : stdout.split("\n"),
      error,
      uses,
      trace
    };
  }

  const api = Object.freeze({
    run,
    PY_VERSION: "3.12（浏览器子集）",
    /* 能力清单：前端用它判断「练习场能不能跑」，避免把跑不了的写法教给学员 */
    CAPABILITIES: Object.freeze({
      exactInt: true,
      bytes: true,
      decorators: true,
      withStatement: true,
      super: true,
      walrus: true,
      modules: Object.freeze(["math", "random", "json", "time"]),
      unsupported: Object.freeze(["文件读写", "生成器 yield", "线程", "async/await", "第三方库"]),
    }),
  });
  if (typeof window !== "undefined") window.PyExec = api;
  if (typeof globalThis !== "undefined") globalThis.PyExec = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
