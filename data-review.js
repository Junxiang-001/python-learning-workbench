/* 代码评审数据（data-review.js）
 *
 * 自动判分只能判「对不对」，判不了「好不好」。同一个需求有十几种写法，
 * 有的三行、有的十行，有的换个数据就崩。这里给典型题目配几种写法对比，
 * 学员做完题再看「为什么这样写」，学的是取舍而不是答案。
 *
 * 每条：
 *   id     对应题库里的题目 id
 *   title  这一组在比什么
 *   point  一句话结论（先给结论，再看细节）
 *   alts   写法列表：{ name, tag, code, good, bad, when }
 *     tag  可读性 / 性能 / 健壮 / 惯用  —— 这条写法主要在哪一维度上占优
 *     good 好处（1-2 句）
 *     bad  代价（1-2 句，没有就写空串）
 *     when 什么时候该选它（1 句）
 *     local 可选，true = 浏览器版解释器跑不了（缺模块），只在本地终端能跑
 */
const CODE_REVIEWS = [
  {
    id: "mbpp-554",
    title: "筛选列表：循环 + append 还是列表推导式",
    point: "结果一样，推导式更短也更快；但条件复杂时循环更清楚。",
    alts: [
      {
        name: "for 循环 + append",
        tag: "直白",
        code: "def Split(nums):\n    out = []\n    for i in nums:\n        if i % 2 != 0:\n            out.append(i)\n    return out",
        good: "每一步都看得见：建空列表、逐个判断、符合条件的塞进去。调试时能在循环体里打断点或 print。",
        bad: "三行做的事，推导式一行就够。",
        when: "循环体里要做的事情不止「判断 + 收集」时用它。"
      },
      {
        name: "列表推导式",
        tag: "惯用",
        code: "def Split(nums):\n    return [i for i in nums if i % 2 != 0]",
        good: "一行说完「从 nums 里挑出满足条件的」，读起来像读需求本身。CPython 内部优化过，比等价循环快。",
        bad: "一旦条件变复杂（比如要 try/except、要分三种情况），推导式会变得难读。",
        when: "纯粹的「筛选」或「映射」——每个元素独立处理时首选。"
      },
      {
        name: "filter + lambda",
        tag: "函数式",
        code: "def Split(nums):\n    return list(filter(lambda i: i % 2 != 0, nums))",
        good: "和推导式等价，条件抽成一个函数，逻辑可以单独复用或测试。",
        bad: "多套一层 lambda，读起来比推导式绕；Python 里 filter 通常返回惰性对象，要 list() 一下。",
        when: "判断逻辑已经是一个现成的命名函数时（filter(is_valid, rows)）才值得用。"
      }
    ]
  },
  {
    id: "mbpp-436",
    title: "挑负数：三种筛选写法的取舍",
    point: "和上一题同一个道理，但这里多了个坑：列表推导式里别写副作用。",
    alts: [
      {
        name: "for 循环 + append",
        tag: "直白",
        code: "def neg_nos(list1):\n    out = []\n    for num in list1:\n        if num < 0:\n            out.append(num)\n    return out",
        good: "逻辑摊开写，新手一眼看懂；以后要加 elif 分支，直接往循环体里加就行。",
        bad: "比推导式长两倍。",
        when: "写的时候还不确定筛选条件会不会变复杂。"
      },
      {
        name: "列表推导式",
        tag: "惯用",
        code: "def neg_nos(list1):\n    return [n for n in list1 if n < 0]",
        good: "最短、最常见。Python 社区看到这种写法不用停下来想。",
        bad: "条件和结果挤在一行里，再复杂就不好读了。",
        when: "筛选条件是一句就能说完的布尔表达式。"
      },
      {
        name: "推导式里塞 print（反面教材）",
        tag: "别这么写",
        code: "def neg_nos(list1):\n    # 反面：推导式里做打印，副作用藏在表达式里\n    return [print(n) or n for n in list1 if n < 0]",
        good: "没有好处。",
        bad: "推导式是为了「生成列表」存在的，在里面 print 会让读代码的人找不到输出在哪来；而且 print 返回 None，得用 or 硬凑，代码味道很重。",
        when: "任何时候都别这么写。要打印就老老实实写 for 循环。"
      }
    ]
  },
  {
    id: "mbpp-414",
    title: "判断有没有共同元素：双重循环还是集合",
    point: "数据一多，双重循环慢得离谱——这是「换个数据就崩」的典型。",
    alts: [
      {
        name: "双重 for 循环",
        tag: "直白",
        code: "def overlapping(list1, list2):\n    for i in range(len(list1)):\n        for j in range(len(list2)):\n            if list1[i] == list2[j]:\n                return True\n    return False",
        good: "不需要额外数据结构，思路就是「挨个比」。",
        bad: "复杂度是 O(n×m)。两个列表各一千个元素时，最坏要比较一百万次；各一万个就是一亿次，页面直接卡住。",
        when: "两个列表都只有几个元素，且确定不会变大时。"
      },
      {
        name: "转集合再判断",
        tag: "性能",
        code: "def overlapping(list1, list2):\n    return bool(set(list1) & set(list2))",
        good: "集合的 in 判断是哈希查找，复杂度降到 O(n+m)。一万对一万也只是两万次操作。",
        bad: "要先建两个集合，有额外内存开销；元素必须是可 hash 的（列表、字典不能放进去）。",
        when: "默认选这个。数据量不确定时更该选它。"
      },
      {
        name: "any + 生成器",
        tag: "省内存",
        code: "def overlapping(list1, list2):\n    return any(x in set(list2) for x in list1)",
        good: "找到一个就立刻返回（短路），不用先把 set(list1) 也建出来。",
        bad: "set(list2) 放在循环里会被反复重建——必须提到循环外面才划算：\ns = set(list2); return any(x in s for x in list1)",
        when: "list2 比 list1 大得多、且大概率能找到共同元素时。"
      }
    ]
  },
  {
    id: "mbpp-141",
    title: "给列表排序：为什么要自己造轮子",
    point: "这题的官方答案是「煎饼排序」，一个为了出题而存在的算法。真实工作里一行 sorted 就完事。",
    alts: [
      {
        name: "sorted()（真实项目该用的）",
        tag: "惯用",
        code: "def pancake_sort(nums):\n    return sorted(nums)",
        good: "一行，稳定排序，CPython 用 Timsort 实现，真实数据（很多已有序）特别快。原列表不被改动。",
        bad: "没有——这题要求「返回排序后的结果」，sorted 正是这个语义。",
        when: "任何时候。真实工作里 99% 的排序就是它。"
      },
      {
        name: "list.sort()（原地排序）",
        tag: "省内存",
        code: "def pancake_sort(nums):\n    nums.sort()\n    return nums",
        good: "原地排，不产生新列表，大列表能省一份内存。",
        bad: "把调用方的列表改了——如果别处还持有同一个列表，会看到意外的变化。而且返回值是 None，写 nums = nums.sort() 会把 nums 变成 None。",
        when: "明确知道这个列表就是为排序而建、别处不会再用时。"
      },
      {
        name: "煎饼排序（题目要求的）",
        tag: "练思维",
        code: "def pancake_sort(nums):\n    arr_len = len(nums)\n    while arr_len > 1:\n        mi = nums.index(max(nums[0:arr_len]))\n        nums = nums[mi::-1] + nums[mi+1:len(nums)]\n        nums = nums[arr_len-1::-1] + nums[arr_len:len(nums)]\n        arr_len -= 1\n    return nums",
        good: "训练「只用翻转操作能不能排序」这类算法思维，面试里偶尔会考。",
        bad: "慢（每次都 max + 切片重建），难读，换个要求就废。真实代码里绝对不要用。",
        when: "只在这类算法题里出现。做完知道原理就行，别带走。"
      }
    ]
  },
  {
    id: "mbpp-96",
    title: "数因数个数：循环里的无用功",
    point: "这段代码能跑对，但它在循环里做了一件只需要做一次的事。",
    alts: [
      {
        name: "循环里重复计算（题目给的）",
        tag: "别这么写",
        code: "def divisor(n):\n    for i in range(n):\n        x = len([i for i in range(1, n + 1) if not n % i])\n    return x",
        good: "结果是对的。",
        bad: "整个推导式在循环体里，n 个因数算 n 遍，复杂度变成 O(n²)。而且变量 i 被内外两层循环同时用，代码读起来会误导人。",
        when: "任何时候都别这么写。"
      },
      {
        name: "去掉多余循环",
        tag: "性能",
        code: "def divisor(n):\n    return len([i for i in range(1, n + 1) if n % i == 0])",
        good: "同一件事只做一遍，复杂度回到 O(n)。一行，没有嵌套循环。",
        bad: "还会把全部因数都存进列表，只为数个数——数据大时浪费内存。",
        when: "n 很小（几百以内）时无所谓。"
      },
      {
        name: "只数个数，不存列表",
        tag: "省内存",
        code: "def divisor(n):\n    return sum(1 for i in range(1, n + 1) if n % i == 0)",
        good: "生成器不产生中间列表，边算边累加，n 再大内存也是常量。",
        bad: "读起来比 len([...]) 稍绕一点。",
        when: "n 可能很大、或者你在处理成千上万行数据时。"
      }
    ]
  },
  {
    id: "mbpp-90",
    title: "找最长单词长度：变量名和内置函数撞车",
    point: "这题能跑对，但有一个真实项目里很坑的写法：把 max 这个名字占用了。",
    alts: [
      {
        name: "自己维护最大值（题目给的）",
        tag: "直白",
        code: "def len_log(list1):\n    max = len(list1[0])\n    for i in list1:\n        if len(i) > max:\n            max = len(i)\n    return max",
        good: "思路清楚：先假设第一个最长，再逐个比。",
        bad: "变量名 max 把内置函数 max 遮住了（shadow），这个函数之后你再用 max() 就会报错。这是很隐蔽的坑。",
        when: "要保留 max() 这个内置函数可用的话，变量换个名字。"
      },
      {
        name: "内置 max + 生成器",
        tag: "惯用",
        code: "def len_log(list1):\n    return max(len(w) for w in list1)",
        good: "一行表达「最长的那个单词的长度」，不用自己维护变量，也不会有命名冲突。",
        bad: "空列表会抛 ValueError（max() 不能作用于空序列），需要自己先判断。",
        when: "默认选这个。空列表的情况加一句 if not list1: return 0。"
      },
      {
        name: "key 参数（更贴近需求）",
        tag: "可读",
        code: "def len_log(list1):\n    return len(max(list1, key=len))",
        good: "先按长度找出最长的那个词，再取它的长度——这正是需求本身的说法。",
        bad: "多一层嵌套，读的时候要想一下 max 在比什么。",
        when: "你还需要那个最长的词本身（不只是长度）时，这样写能一次拿到。"
      }
    ]
  },
  {
    id: "mbpp-172",
    title: "数子串出现几次：手写滑动窗口还是 str.count",
    point: "又是「出题人为难你」的一题。真实工作里 str.count 一行解决。",
    alts: [
      {
        name: "逐位比对（题目给的）",
        tag: "练思维",
        code: "def count_occurance(s):\n    count = 0\n    for i in range(len(s) - 2):\n        if s[i] == 's' and s[i+1] == 't' and s[i+2] == 'd':\n            count = count + 1\n    return count",
        good: "把「从左到右数三个字符」这件事写清楚了，训练下标操作。",
        bad: "只能数固定的 'std'，换个子串就得重写。而且 s[i:i+3] == 'std' 这种写法更不容易错。",
        when: "只在这类算法题里。真实代码里不要这么写。"
      },
      {
        name: "切片比较",
        tag: "直白",
        code: "def count_occurance(s):\n    count = 0\n    for i in range(len(s) - 2):\n        if s[i:i+3] == 'std':\n            count += 1\n    return count",
        good: "同样是逐位，但比较对象是「切片」而不是三个字符，条件一行说完。",
        bad: "还是只能数固定的 'std'。",
        when: "要保留循环结构（比如循环体里还要做别的事）时。"
      },
      {
        name: "str.count（真实项目该用的）",
        tag: "惯用",
        code: "def count_occurance(s):\n    return s.count('std')",
        good: "一行，标准库实现（内部用 C 优化过），任何子串都能数。",
        bad: "注意语义差别：str.count 是不重叠计数，'aaaa'.count('aa') 是 2 而不是 3。如果题目要求重叠计数，这个写法就是错的。",
        when: "默认选这个。先确认题目要不要算重叠。"
      }
    ]
  },
  {
    id: "mbpp-104",
    title: "子列表排序：lambda 的 key 到底在比什么",
    point: "key 参数是 Python 排序里最有用的东西，但也是最容易写错的地方。",
    alts: [
      {
        name: "key=lambda x: x[0]",
        tag: "惯用",
        code: "def sort_sublists(lst):\n    return [sorted(x, key=lambda x: x[0]) for x in lst]",
        good: "明确告诉 sorted「只比每个字符串的第一个字符」。",
        bad: "外层循环变量和 lambda 参数都叫 x，虽然 Python 作用域上没问题，但读起来容易混。",
        when: "按「对象的某个属性」排序时，这就是标准写法。"
      },
      {
        name: "不写 key（默认排序）",
        tag: "看情况",
        code: "def sort_sublists(lst):\n    return [sorted(x) for x in lst]",
        good: "更短。默认按整个字符串字典序排。",
        bad: "和题目要求的「按首字母」不一定一致：['orange', 'apple'] 按首字母是 apple 在前，但按整串字典序也是；遇到 ['apple', 'apricot'] 这种首字母相同的，两者结果可能不同。",
        when: "确认题目就是要「整个字符串的字典序」时。"
      },
      {
        name: "operator.itemgetter（更快）",
        tag: "性能",
        local: true,
        code: "from operator import itemgetter\n\ndef sort_sublists(lst):\n    return [sorted(x, key=itemgetter(0)) for x in lst]",
        good: "itemgetter 是 C 实现的，比 lambda 快一截，数据量大时明显。而且它自解释：取第 0 个。",
        bad: "多一行 import，小脚本里不划算。浏览器版解释器没有 operator 模块，这一条要在本地终端跑。",
        when: "要排序的数据成千上万行时。"
      }
    ]
  },
  {
    id: "own-max-min",
    title: "找最大最小值：内置函数永远优先",
    point: "只要标准库里有现成的，就别自己写循环——它更快、更对、别人不用读。",
    alts: [
      {
        name: "内置 max / min",
        tag: "惯用",
        code: "scores = [78, 92, 65, 88]\nprint(f\"最高 {max(scores)}，最低 {min(scores)}\")",
        good: "一行一个意图。内置函数用 C 实现，比 Python 循环快一个数量级。",
        bad: "空列表会抛 ValueError。如果数据可能为空，先 if scores: 判断。",
        when: "默认选这个。"
      },
      {
        name: "自己写循环",
        tag: "练思维",
        code: "scores = [78, 92, 65, 88]\nhi = scores[0]\nlo = scores[0]\nfor s in scores:\n    if s > hi:\n        hi = s\n    if s < lo:\n        lo = s\nprint(f\"最高 {hi}，最低 {lo}\")",
        good: "把 max 内部在做什么摊开给你看，学完能理解它的原理。",
        bad: "六行做一行的事，而且漏了空列表的边界情况。",
        when: "只在你还不理解 max 怎么工作、想自己实现一遍时。"
      },
      {
        name: "先排序再取两端",
        tag: "别这么写",
        code: "scores = [78, 92, 65, 88]\nordered = sorted(scores)\nprint(f\"最高 {ordered[-1]}，最低 {ordered[0]}\")",
        good: "没有好处。",
        bad: "排序是 O(n log n)，只为了拿最大最小值是 O(n) 就够——大列表上白花时间。而且 ordered[-1] 这种「倒数第一个」的写法比 max() 难读。",
        when: "任何时候都别这么写。除非你本来就需要完整的排序结果。"
      }
    ]
  },
  {
    id: "mbpp-128",
    title: "挑长单词：split 的参数决定了结果",
    point: "这题最容易错的地方不是筛选，是 split() 给不给参数。",
    alts: [
      {
        name: "split(\" \")（题目给的）",
        tag: "直白",
        code: "def long_words(n, s):\n    out = []\n    for x in s.split(\" \"):\n        if len(x) > n:\n            out.append(x)\n    return out",
        good: "明确「按单个空格切」，行为可预期。",
        bad: "遇到两个连续空格或制表符会切出空字符串，那些空串长度是 0，不会被选中——但列表里会多出空元素，下游处理会踩坑。",
        when: "确定输入就是单个空格分隔的规范文本时。"
      },
      {
        name: "split() 不给参数",
        tag: "健壮",
        code: "def long_words(n, s):\n    return [w for w in s.split() if len(w) > n]",
        good: "不指定分隔符时，split() 按「任意多个空白」切，并且自动丢掉空串。连续空格、制表符、换行都能处理对。",
        bad: "如果文本里用别的符号分隔（比如逗号），这个写法切不开。",
        when: "处理用户输入、日志这类格式不干净的文本时首选。"
      },
      {
        name: "正则切分（过度设计）",
        tag: "别这么写",
        code: "import re\n\ndef long_words(n, s):\n    return [w for w in re.split(r\"\\\\s+\", s) if len(w) > n]",
        good: "能自定义更复杂的切分规则。",
        bad: "为了「按空白切」引入 re 库，多一次 import 和一次编译正则的开销；而且浏览器版解释器没有 re。",
        when: "只有切分规则复杂到 split() 表达不了时才值得。"
      }
    ]
  }
];
