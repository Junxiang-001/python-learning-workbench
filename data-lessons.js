/* 互动课堂内容（生成文件，勿手改）
 * 重建：node tools/build-lessons.js   校验：node tools/check-lessons.cjs
 * 草稿源：research/lessons-drafts/part*.json
 * 每步代码均已通过浏览器解释器真实运行校验（输出逐字一致）。
 */
const LESSONS = {
  "ch01": {
    "intro": "不用装任何东西，这里就是 Python 教室。跟着四步，让电脑听你的话。",
    "steps": [
      {
        "t": "让电脑说一句话",
        "say": "print 就是「对电脑喊话」。你把想说的话装进括号里的引号中，电脑就原样喊出来。引号像围栏，把文字圈住，电脑就知道这是要说的话，不是要算的数。",
        "code": "print(\"Hello, Python!\")",
        "out": "Hello, Python!",
        "watch": "电脑一字不差地复述了引号里的话，连感叹号都没丢。",
        "ask": {
          "q": "先猜一猜：运行后会打印什么？",
          "options": [
            "Hello, Python!",
            "hello python",
            "什么都不打印"
          ],
          "a": 0
        },
        "try": "把引号里的话改成你的名字，再运行，看电脑是不是改口了。"
      },
      {
        "t": "电脑是个计算器",
        "say": "括号里不放引号、放算式，电脑就先算出答案再喊出来。加 + 减 - 乘 * 除 /，和数学课一模一样。财务工作里天天用的加减乘除，它一秒算完。",
        "code": "print(3 + 5)\nprint(100 - 37)\nprint(6 * 7)",
        "out": "8\n63\n42",
        "watch": "三行算式各自算出答案：8、63、42。电脑不喊算式本身，只喊结果。",
        "ask": {
          "q": "print(6 * 7) 会打印什么？",
          "options": [
            "6 * 7",
            "42",
            "67"
          ],
          "a": 1
        },
        "try": "把 6 * 7 改成 8 * 9，再运行，看电脑算得对不对。"
      },
      {
        "t": "引号是围栏",
        "say": "对比一下：有引号，文字原样输出；没引号，先算再输出。这是新手最容易混的地方——「3 + 5」是五个字符，3 + 5 是一道算式。围栏一围，算式也变文字。",
        "code": "print(\"3 + 5\")\nprint(3 + 5)",
        "out": "3 + 5\n8",
        "watch": "第一行原样喊出「3 + 5」，第二行喊出答案 8。差别就在引号。",
        "try": "给第二行的 3 + 5 也加上引号，先猜输出会变成什么，再运行验证。"
      },
      {
        "t": "注释是给自己的悄悄话",
        "say": "井号 # 后面的话是注释，电脑直接跳过，只看给人看。写代码时随手记「这行在干嘛」，三天后的你会感谢现在的你。注释可以独占一行，也可以贴在代码尾巴上。",
        "code": "# 这是注释，电脑会跳过它\nprint(\"我会写注释了\")  # 行尾也可以贴一条",
        "out": "我会写注释了",
        "watch": "两条注释都没被打印——电脑眼里只有 print 那一行。",
        "try": "把注释改成今天的日期，再运行：输出变了吗？为什么？"
      }
    ]
  },
  "ch05": {
    "intro": "循环就是「重复做同一件事」。跑步计圈、点名、存钱，全是循环。",
    "steps": [
      {
        "t": "while：跑三圈",
        "say": "while 读作「只要……就一直做」。只要 n <= 3 成立，就喊一圈、把 n 加 1。n 变成 4 时条件不成立了，循环停下。记住：循环里一定要有一行让条件慢慢变假，不然就是死循环。",
        "code": "n = 1\nwhile n <= 3:\n    print(f\"第{n}圈\")\n    n = n + 1",
        "out": "第1圈\n第2圈\n第3圈",
        "watch": "喊了三圈就停。n 从 1 涨到 4，条件一假，循环立刻收工。",
        "ask": {
          "q": "这个循环会喊几圈？",
          "options": [
            "2 圈",
            "3 圈",
            "4 圈"
          ],
          "a": 1
        },
        "try": "把 n <= 3 改成 n <= 5，跑跑看多绕了几圈。"
      },
      {
        "t": "for + range：排队报数",
        "say": "for 是「挨个拿」。range(1, 4) 生成 1、2、3——含头不含尾，就像排队从 1 号到 3 号，4 号不在队里。每拿到一个数，就执行一次缩进里的代码。",
        "code": "for i in range(1, 4):\n    print(i, \"号到\")",
        "out": "1 号到\n2 号到\n3 号到",
        "watch": "1、2、3 号各到一次，没有 4 号。range 的尾巴永远不算数。",
        "ask": {
          "q": "range(1, 4) 会拿出哪些数？",
          "options": [
            "1, 2, 3, 4",
            "1, 2, 3",
            "0, 1, 2, 3"
          ],
          "a": 1
        },
        "try": "把 range(1, 4) 改成 range(1, 6)，报数多了几号？"
      },
      {
        "t": "break 退赛，continue 跳过",
        "say": "跑步时：break 是摔倒了直接退赛，整个循环结束；continue 是鞋带开了，系好跳过这一圈，下一圈照常。下面 i==2 时系鞋带（跳过），i==4 时退赛（结束）。",
        "code": "for i in range(1, 6):\n    if i == 2:\n        continue\n    if i == 4:\n        break\n    print(i)",
        "out": "1\n3",
        "watch": "只打印 1 和 3：2 被 continue 跳过，4 触发 break 退赛，5 根本没机会。",
        "ask": {
          "q": "运行后会打印哪些数？",
          "options": [
            "1, 3",
            "1, 2, 3",
            "1, 3, 4, 5"
          ],
          "a": 0
        },
        "try": "把 i == 4 改成 i == 3，先猜输出剩谁，再运行。"
      },
      {
        "t": "嵌套循环：迷你乘法表",
        "say": "循环里套循环：外层 i 每走一步，内层 j 从头跑一整轮。就像时钟——分针走一格，秒针跑一圈。end=\" \" 让 print 不换行、用空格隔开；空 print() 负责换行。",
        "code": "for i in range(1, 4):\n    for j in range(1, i + 1):\n        print(f\"{j}x{i}={i*j}\", end=\" \")\n    print()",
        "out": "1x1=1 \n1x2=2 2x2=4 \n1x3=3 2x3=6 3x3=9 ",
        "watch": "第 1 行 1 个算式、第 2 行 2 个、第 3 行 3 个——外层管行数，内层管每行几个。",
        "try": "把外层 range(1, 4) 改成 range(1, 5)，乘法表会长到几？"
      },
      {
        "t": "循环 + 累加：存钱罐",
        "say": "先准备一个空罐子 total = 0，循环里每拿到一笔钱就加进去。这是财务最常见的模式：遍历一堆数，累出一个合计。列表 [5, 10, 3, 2] 就是四笔零花钱。",
        "code": "total = 0\nfor money in [5, 10, 3, 2]:\n    total = total + money\nprint(f\"存钱罐共有 {total} 元\")",
        "out": "存钱罐共有 20 元",
        "watch": "5+10+3+2=20。total 从 0 一路涨到 20，循环结束才打印总数。",
        "try": "往列表里再加一个 100，存钱罐会多出多少？"
      }
    ]
  },
  "ch02": {
    "intro": "认识代码里的四个小朋友、便利贴变量和算账工具包。",
    "steps": [
      {
        "t": "字面量：四个小朋友",
        "say": "直接写在代码里的值叫「字面量」，像四个小朋友：100 是整数 int；3.5 带小数点，是浮点数 float；「发票」穿着引号，是字符串 str；True 和 False 是布尔 bool，只回答「是不是」。type() 是点名器，一问就知道它是谁。",
        "code": "print(type(100))\nprint(type(3.5))\nprint(type(\"发票\"))\nprint(type(True))",
        "out": "<class 'int'>\n<class 'float'>\n<class 'str'>\n<class 'bool'>",
        "watch": "type() 报出四个身份：int、float、str、bool。3.5 带小数点，所以是 float 不是 int。",
        "ask": {
          "q": "先猜一猜：print(type(3.5)) 会打印什么？",
          "options": [
            "<class 'int'>",
            "<class 'float'>",
            "<class 'str'>"
          ],
          "a": 1
        },
        "try": "把 3.5 改成 7，type 会给它换一件什么衣服？"
      },
      {
        "t": "变量是便利贴",
        "say": "变量不是盒子，是便利贴！salary = 8000 是把写着 salary 的便利贴贴到 8000 上。再写 salary = 9000，是把同一张便利贴撕下来贴到 9000 上——8000 还在原地，只是没贴条了。所以变量随时可以改贴。行尾 # 后面是注释，给自己的悄悄话，电脑直接跳过。",
        "code": "salary = 8000  # 贴上「salary」便利贴\nprint(salary)\nsalary = 9000  # 撕下来，贴到 9000 上\nprint(salary)",
        "out": "8000\n9000",
        "watch": "同一张便利贴 salary 先贴 8000 再贴 9000，打印的是最新贴上的那个数。",
        "ask": {
          "q": "先猜一猜：第二行 print 会打印什么？",
          "options": [
            "8000",
            "9000",
            "8000 和 9000"
          ],
          "a": 1
        },
        "try": "把 9000 改成你的期望工资，再运行看看。"
      },
      {
        "t": "便利贴的起名规矩",
        "say": "便利贴的名字有规矩：只能用字母、数字、下划线，数字不能打头，大小写算不同的名字。salary_2024 和 Salary_2024 是两张不同的便利贴，各贴各的数。财务起名字要见名知意，比如 tax、salary。",
        "code": "# 2024salary 不行：数字不能打头\nsalary_2024 = 8000\nSalary_2024 = 9000\nprint(salary_2024)\nprint(Salary_2024)",
        "out": "8000\n9000",
        "watch": "两行分别打印 8000 和 9000：大写 S 和小写 s 是两张不同的便利贴，互不影响。",
        "ask": {
          "q": "先猜一猜：第二行 print 会打印什么？",
          "options": [
            "8000",
            "9000",
            "报错"
          ],
          "a": 1
        },
        "try": "把 salary_2024 改名叫 pay_2024（两处都要改），运行看看。"
      },
      {
        "t": "类型转换：换衣服",
        "say": "「100」穿着引号就是文字，文字相加是拼接，像把两张纸条粘一起：100200。想算钱，先换衣服：int() 换成整数，float() 换成小数，str() 换回文字。换好衣服再相加，才是真的算账。",
        "code": "a = \"100\"\nb = \"200\"\nprint(a + b)\nprint(int(a) + int(b))\nprint(float(\"3.5\") + 1)",
        "out": "100200\n300\n4.5",
        "watch": "第一行文字拼接成 100200；int() 换衣服后真的算出 300；float() 让 3.5+1 得 4.5。",
        "ask": {
          "q": "先猜一猜：\"100\" + \"200\" 会打印什么？",
          "options": [
            "300",
            "100200",
            "报错"
          ],
          "a": 1
        },
        "try": "把 \"200\" 改成 \"300\"，两行输出各变成什么？"
      },
      {
        "t": "= 贴标签，== 提问",
        "say": "一个等号 = 是贴标签：把右边的值贴上左边的名字。两个等号 == 是提问：「你俩一样吗？」答案只有 True 或 False。大于 > 小于 < 也是提问。记住：贴标签用一只手，提问用两只手。",
        "code": "money = 100          # 贴标签\nprint(money == 100)  # 提问：是100吗？\nprint(money == 200)\nprint(money > 50)",
        "out": "True\nFalse\nTrue",
        "watch": "== 提问得到 True、False、True。money 还是 100，提问不会改变它的值。",
        "ask": {
          "q": "先猜一猜：money == 200 会打印什么？",
          "options": [
            "True",
            "False",
            "200"
          ],
          "a": 1
        },
        "try": "把 money = 100 改成 money = 200，三个 True/False 会怎么变？"
      },
      {
        "t": "运算符：算账工具包",
        "say": "运算符是算账工具包：/ 是普通除法，结果带小数；// 是整除，只要整数部分，像 10 元分 4 人每人 2 元；% 是取余数，分完还剩 2 元；** 是乘方，2**3 就是 2×2×2。分摊、算利息天天用。",
        "code": "print(10 / 4)   # 普通除法\nprint(10 // 4)  # 整除：每人分几元\nprint(10 % 4)   # 余数：分完剩几元\nprint(2 ** 3)   # 乘方：2×2×2",
        "out": "2.5\n2\n2\n8",
        "watch": "10/4=2.5 带小数；10//4=2 只要整数；10%4=2 是剩下的零头；2**3=8。",
        "ask": {
          "q": "先猜一猜：10 % 4 会打印什么？",
          "options": [
            "2.5",
            "2",
            "4"
          ],
          "a": 1
        },
        "try": "把四处 10 都改成 13：每人分几元、还剩几元？"
      }
    ]
  },
  "ch03": {
    "intro": "让电脑听你说话、帮你填空：print、input 和三种格式化。",
    "steps": [
      {
        "t": "print 的小机关",
        "say": "print 一次能喊好几样东西，默认用空格隔开。sep 是「间隔条」，换成什么就用什么隔；end 是「结尾条」，默认换行，改成别的就不换行，下一句 print 会接在同一行尾巴上。",
        "code": "print(\"工资\", \"奖金\", sep=\"|\")\nprint(\"合计\", end=\"：\")\nprint(8000 + 2000)",
        "out": "工资|奖金\n合计：10000",
        "watch": "第一行用 | 隔开两个词；第二行 end 不换行，所以 10000 直接接在「合计：」后面。",
        "ask": {
          "q": "先猜一猜：第一行会打印什么？",
          "options": [
            "工资 奖金",
            "工资|奖金",
            "工资奖金"
          ],
          "a": 1
        },
        "try": "把 sep=\"|\" 改成 sep=\"＋\"，看两个词中间换了什么。"
      },
      {
        "t": "input 是复读机",
        "say": "input 是复读机：你打什么它收什么，而且永远还你字符串——哪怕你打的是 100，它也给「100」这件文字衣服。提示语会先喊出来。所以 money + money 是拼接不是加法！",
        "code": "money = input(\"请输入金额：\")\nprint(type(money))\nprint(money + money)",
        "inputs": [
          "100"
        ],
        "out": "请输入金额：<class 'str'>\n100100",
        "watch": "提示语先进了输出；type 显示 str——复读机永远给字符串，所以加出来是 100100。",
        "ask": {
          "q": "输入 100 后，money + money 会打印什么？",
          "options": [
            "200",
            "100100",
            "报错"
          ],
          "a": 1
        },
        "try": "把 money + money 改成 int(money) + 100，看复读机怎么变算账。"
      },
      {
        "t": "先换衣服再算账",
        "say": "复读机给的是文字，算账前要换衣服：float() 把「100」变成数字 100.0。两个 input 收两笔钱，换好衣服再相加。注意提示语不换行，会连在一起喊。",
        "code": "money = input(\"报销金额：\")\ntax = input(\"税额：\")\ntotal = float(money) + float(tax)\nprint(f\"合计 {total} 元\")",
        "inputs": [
          "100",
          "6"
        ],
        "out": "报销金额：税额：合计 106.0 元",
        "watch": "两条提示语连在一起；float() 换衣服后 100+6 真的算出 106.0，不再是拼接。",
        "ask": {
          "q": "输入 100 和 6，合计会打印多少？",
          "options": [
            "106",
            "106.0",
            "1006"
          ],
          "a": 1
        },
        "try": "把加号改成减号：float(money) - float(tax)，合计变多少？"
      },
      {
        "t": "f-string：填空",
        "say": "f 就是 fill 填空！引号前写个 f，句子里挖个洞 {名字}，运行时把值填进去。{salary:.2f} 是带要求的填空：保留两位小数、四舍五入，财务金额最爱它。",
        "code": "name = \"小明\"\nsalary = 8500.567\nprint(f\"{name}的工资是{salary:.2f}元\")\nprint(f\"明年涨10%：{salary * 1.1:.2f}元\")",
        "out": "小明的工资是8500.57元\n明年涨10%：9350.62元",
        "watch": "洞被填上了值；:.2f 把 8500.567 四舍五入成 8500.57，洞里的算式也会先算再填。",
        "ask": {
          "q": "先猜一猜：第一行会打印什么？",
          "options": [
            "小明的工资是8500.57元",
            "小明的工资是8500.567元",
            "小明的工资是{salary}元"
          ],
          "a": 0
        },
        "try": "把 :.2f 改成 :.1f，工资显示几位小数？"
      },
      {
        "t": "老前辈：% 和 format",
        "say": "f-string 之前有两代老前辈：% 占位符，%s 填文字、%d 填整数，后面用 % 接一对括号；还有 .format()，{} 挖洞按顺序填，{0}{1} 还能点名填。老代码里常见，要认识它们。",
        "code": "name = \"财务部\"\ncount = 3\nprint(\"%s有%d人\" % (name, count))\nprint(\"{}有{}人\".format(name, count))\nprint(\"{0}的{1}号报表\".format(\"财务部\", 5))",
        "out": "财务部有3人\n财务部有3人\n财务部的5号报表",
        "watch": "三种写法填出同样的话：% 按占位符类型填，format 按顺序或编号填，f-string 最直接。",
        "try": "把 count = 3 改成 count = 8，两行输出跟着变了吗？"
      }
    ]
  },
  "ch04": {
    "intro": "像食堂打饭一样做选择：if、elif、else，命中一个就走人。",
    "steps": [
      {
        "t": "if：有红烧肉才打",
        "say": "if 就是「如果」：如果条件成立，就做缩进里的事。缩进 4 个空格，像排队站在 if 身后的小兵。没缩进的「端盘子走人」不归 if 管，不管怎样都执行。",
        "code": "has_meat = True\nif has_meat:\n    print(\"打一份红烧肉！\")\nprint(\"端盘子走人\")",
        "out": "打一份红烧肉！\n端盘子走人",
        "watch": "条件成立，缩进里的那句执行了；没缩进的最后一句不归 if 管，总会执行。",
        "ask": {
          "q": "如果把 has_meat 改成 False，会打印什么？",
          "options": [
            "端盘子走人",
            "打一份红烧肉！",
            "什么都不打印"
          ],
          "a": 0
        },
        "try": "把 has_meat = True 改成 False，红烧肉还打不打？"
      },
      {
        "t": "if-else：两条路",
        "say": "if-else 是岔路口：条件成立走上面，不成立走 else 下面，二选一，必走一条。报销金额 500 以内组长签，超过找经理——电脑帮你自动分路。",
        "code": "amount = 350\nif amount <= 500:\n    print(\"组长签字就能报\")\nelse:\n    print(\"要找经理签字\")",
        "out": "组长签字就能报",
        "watch": "350 <= 500 成立，走了上面那条路；else 里的话一句也没打印。",
        "ask": {
          "q": "如果把 amount 改成 800，会打印什么？",
          "options": [
            "组长签字就能报",
            "要找经理签字",
            "两句都打印"
          ],
          "a": 1
        },
        "try": "把 amount = 350 改成 800，签字的人变了吗？"
      },
      {
        "t": "elif：再看排骨",
        "say": "食堂打饭：先看红烧肉（if），没有再看排骨（elif），都没有就吃素（else）。elif 想加几个加几个，从上往下一个个问，像阿姨挨个看菜盆。",
        "code": "menu = \"青菜\"\nif menu == \"红烧肉\":\n    print(\"来份红烧肉\")\nelif menu == \"排骨\":\n    print(\"来份排骨\")\nelse:\n    print(\"都没有，吃素吧\")",
        "out": "都没有，吃素吧",
        "watch": "红烧肉、排骨都没命中，落到 else 吃素。三条路只走了一条。",
        "ask": {
          "q": "如果把 menu 改成「排骨」，会打印什么？",
          "options": [
            "来份红烧肉",
            "来份排骨",
            "都没有，吃素吧"
          ],
          "a": 1
        },
        "try": "把 menu 改成 \"排骨\"，这次命中哪条路？"
      },
      {
        "t": "命中一个就走人",
        "say": "注意陷阱：elif 队伍命中一个就走人，后面的不再看！85 分先撞上 >=60，喊完「及格」立刻离开，虽然也 >=80，但「优秀」根本没机会。想评优秀，要把高分条件排前面。",
        "code": "score = 85\nif score >= 60:\n    print(\"及格\")\nelif score >= 80:\n    print(\"优秀\")\nelse:\n    print(\"不及格\")",
        "out": "及格",
        "watch": "85 也满足 >=80，但第一个分支命中后整支队伍立刻收工，「优秀」没机会打印。",
        "ask": {
          "q": "先猜一猜：score = 85 时打印什么？",
          "options": [
            "及格",
            "优秀",
            "及格和优秀都打印"
          ],
          "a": 0
        },
        "try": "把 score = 85 改成 95，还是只打印「及格」吗？想想 elif 的顺序。"
      },
      {
        "t": "嵌套判断：两道门",
        "say": "判断里还能套判断，像过两道门：第一道查有没有发票，进了门第二道再查超不超标。内层 if 缩进 8 个空格，站在外层小兵的身后。每一层只管自己门里的事。",
        "code": "has_invoice = True\namount = 200\nif has_invoice:\n    if amount <= 300:\n        print(\"有发票又不超标，报销！\")\n    else:\n        print(\"有发票但超标，打回\")\nelse:\n    print(\"没发票，不报\")",
        "out": "有发票又不超标，报销！",
        "watch": "两道门都过了才报销。内层 else 配内层 if，外层 else 配外层 if，各管各的门。",
        "ask": {
          "q": "如果把 has_invoice 改成 False，会打印什么？",
          "options": [
            "没发票，不报",
            "有发票但超标，打回",
            "什么都不打印"
          ],
          "a": 0
        },
        "try": "把 amount = 200 改成 500，两道门还过得去吗？"
      },
      {
        "t": "缩进是站队",
        "say": "缩进就是站队：缩进相同的行是一队，归上面的 if 管。两行都缩进，条件成立就都执行；最后一行没缩进，不归 if 管，永远执行。缩进错了，队伍就站错了，意思全变。",
        "code": "age = 20\nif age >= 18:\n    print(\"成年人\")\n    print(\"可以办入职\")\nprint(\"这句永远执行\")",
        "out": "成年人\n可以办入职\n这句永远执行",
        "watch": "两句缩进的都执行了；最后一句没缩进，不管 age 多大都会打印。",
        "ask": {
          "q": "如果把 age 改成 10，会打印什么？",
          "options": [
            "这句永远执行",
            "三句全打印",
            "什么都不打印"
          ],
          "a": 0
        },
        "try": "把 age = 20 改成 15，哪几行不打印了？"
      }
    ]
  },
  "ch06": {
    "intro": "函数是榨汁机：投水果（参数），出汁（return），还能贴说明书。",
    "steps": [
      {
        "t": "榨汁机：def 造机器",
        "say": "def 是造一台榨汁机：起个名字，把步骤写进缩进里。造好不会自己动，喊名字加括号 make_juice() 才开工——这叫调用。喊两次就榨两次，机器不嫌累。",
        "code": "def make_juice():\n    print(\"嗡嗡嗡——\")\n    print(\"榨好一杯汁！\")\n\nmake_juice()\nmake_juice()",
        "out": "嗡嗡嗡——\n榨好一杯汁！\n嗡嗡嗡——\n榨好一杯汁！",
        "watch": "调用两次，机器就完整跑两遍。def 只是造机器，调用才是按下开关。",
        "ask": {
          "q": "如果只写 def、不喊 make_juice()，会打印什么？",
          "options": [
            "什么都不打印",
            "嗡嗡嗡——",
            "榨好一杯汁！"
          ],
          "a": 0
        },
        "try": "在 make_juice 里再加一行 print(\"加冰\")，两杯汁有什么变化？"
      },
      {
        "t": "参数是水果",
        "say": "参数是放进榨汁机的水果：def juice(fruit) 留了个投料口，调用时 juice(\"西瓜\") 就把西瓜塞进去。还能备一个默认水果 fruit=\"苹果\"：不投料就用它，投了就用你的。",
        "code": "def juice(fruit=\"苹果\"):\n    print(f\"榨一杯{fruit}汁\")\n\njuice(\"西瓜\")\njuice()",
        "out": "榨一杯西瓜汁\n榨一杯苹果汁",
        "watch": "第一次投了西瓜就用西瓜；第二次没投料，自动用默认水果苹果。",
        "ask": {
          "q": "先猜一猜：juice() 什么都不传，打印什么？",
          "options": [
            "榨一杯苹果汁",
            "榨一杯fruit汁",
            "报错"
          ],
          "a": 0
        },
        "try": "把 juice(\"西瓜\") 改成 juice(\"芒果\")，默认那杯变了吗？"
      },
      {
        "t": "return 是出汁口",
        "say": "光嗡嗡响不算完，得把汁递出来！return 就是出汁口：把算好的结果送出机器，外面拿杯子接住（total = add_tax(100)）。财务函数算含税价，return 把答案交回给你。",
        "code": "def add_tax(price):\n    return price * 1.06\n\ntotal = add_tax(100)\nprint(total)\nprint(add_tax(200))",
        "out": "106.0\n212.0",
        "watch": "return 把 100×1.06 的结果递出来，total 接住的是 106.0，不是机器里的嗡嗡声。",
        "ask": {
          "q": "先猜一猜：add_tax(100) 送出什么？",
          "options": [
            "100",
            "106.0",
            "6.0"
          ],
          "a": 1
        },
        "try": "把 1.06 改成 1.13（13% 的税），100 元变多少？"
      },
      {
        "t": "没 return？空杯子",
        "say": "有的机器只吆喝不出汁：函数里只有 print 没有 return，调用完接到的就是 None——Python 的「空杯子」。print 是喊给大家听，return 才是递到你手里。只喊不递，手里就是空杯子。",
        "code": "def say_hello():\n    print(\"你好\")\n\nresult = say_hello()\nprint(result)",
        "out": "你好\nNone",
        "watch": "「你好」是机器喊出来的；result 接到的返回值却是 None，因为没有 return。",
        "ask": {
          "q": "先猜一猜：result 接到的是什么？",
          "options": [
            "你好",
            "None",
            "0"
          ],
          "a": 1
        },
        "try": "给 say_hello 加一行 return \"你好呀\"，result 还是 None 吗？"
      },
      {
        "t": "作用域：机器里面",
        "say": "函数里贴的便利贴只在机器里有效，这叫作用域。函数里的 money = 999 是新贴一张，跟外面的 money 同名也不同贴。机器一停，里面那张就撕掉了，外面的 100 纹丝不动。",
        "code": "money = 100\n\ndef change():\n    money = 999\n    print(f\"函数里：{money}\")\n\nchange()\nprint(f\"函数外：{money}\")",
        "out": "函数里：999\n函数外：100",
        "watch": "函数里的 999 只在机器里有效；外面的 money 还是 100，同名也互不干扰。",
        "ask": {
          "q": "先猜一猜：最后一行打印什么？",
          "options": [
            "函数外：999",
            "函数外：100",
            "报错"
          ],
          "a": 1
        },
        "try": "把函数里的 money = 999 改成 1，函数外的 100 会被改掉吗？"
      },
      {
        "t": "说明书与迷你榨汁机",
        "say": "函数第一行的三引号文字是文档字符串——机器的说明书，写给人看的，不参与运行。lambda 是迷你榨汁机：一行造好，lambda x: x/2 就是「进什么，除以 2 出什么」，适合临时用的小计算。",
        "code": "def tax(price):\n    \"\"\"给价格加上6%的税\"\"\"\n    return price * 1.06\n\nhalf = lambda x: x / 2\nprint(tax(100))\nprint(half(10))",
        "out": "106.0\n5.0",
        "watch": "说明书没被打印，它只是存在函数里；lambda 一行顶一个小函数，10 进去 5.0 出来。",
        "ask": {
          "q": "先猜一猜：half(10) 榨出什么？",
          "options": [
            "5",
            "5.0",
            "20"
          ],
          "a": 1
        },
        "try": "把 lambda x: x / 2 改成 lambda x: x * 3，half(10) 变多少？"
      }
    ]
  },
  "ch07": {
    "intro": "糖葫芦串能换能加，塑封的不能动。学会列表、元组、字符串三件套。",
    "steps": [
      {
        "t": "列表是糖葫芦串",
        "say": "列表就像一串糖葫芦：山楂按顺序排好，能加一颗、能换一颗、还能有重复的。用方括号 [] 把内容圈起来，逗号隔开。append 是往尾巴上再串一颗，insert 是往中间插一颗，下标赋值是直接换掉某一颗。下标从 0 开始数——第一颗是 0 号！",
        "code": "fruits = [\"山楂\", \"草莓\", \"山楂\"]\nfruits.append(\"葡萄\")\nfruits.insert(1, \"橘子\")\nfruits[0] = \"苹果\"\nprint(fruits)\nprint(fruits[1])",
        "out": "['苹果', '橘子', '草莓', '山楂', '葡萄']\n橘子",
        "watch": "串上现在有 5 颗：苹果、橘子、草莓、山楂、葡萄。山楂能出现两次（列表允许重复），橘子是插到 1 号位的，fruits[1] 正好拿到它。",
        "ask": {
          "q": "先猜一猜：fruits[1] 是哪一颗？",
          "options": [
            "山楂",
            "橘子",
            "苹果"
          ],
          "a": 1
        },
        "try": "把 append 的「葡萄」改成「西瓜」，串上最后一颗是什么？"
      },
      {
        "t": "摘掉几颗糖葫芦",
        "say": "删东西有三招：remove 按名字摘（摘掉第一个叫这名的），pop 按位置摘（默认摘最后一颗，还会把摘下来的递给你），del 也能按位置删。这里用 pop(1) 摘 1 号位，del 的写法放在注释里供你参考。",
        "code": "fruits = [\"苹果\", \"橘子\", \"草莓\", \"山楂\"]\nfruits.remove(\"草莓\")\nlast = fruits.pop()\nmiddle = fruits.pop(0)\n# del fruits[0] 也能按位置删，这里用 pop 演示\nprint(fruits)\nprint(last, middle)",
        "out": "['橘子']\n山楂 苹果",
        "watch": "remove 摘走了草莓，pop() 摘走最后一颗山楂，pop(0) 摘走第一颗苹果，串上只剩橘子。pop 会把摘下的果子还给你，remove 不会。",
        "ask": {
          "q": "pop() 不带数字时，摘的是哪一颗？",
          "options": [
            "第一颗",
            "最后一颗",
            "随机一颗"
          ],
          "a": 1
        },
        "try": "把 remove(\"草莓\") 改成 remove(\"苹果\")，剩下的串变了吗？"
      },
      {
        "t": "切片：剪一段带走",
        "say": "切片像用剪刀剪一段糖葫芦：nums[1:3] 剪下 1 号到 2 号（含头不含尾，3 号不剪）。nums[::-1] 是整串倒过来，nums[-1] 是倒数第一颗。财务对账时常用切片取「前几条」「后几条」看看。",
        "code": "nums = [10, 20, 30, 40, 50]\nprint(nums[1:3])\nprint(nums[:2])\nprint(nums[3:])\nprint(nums[::-1])\nprint(nums[-1])",
        "out": "[20, 30]\n[10, 20]\n[40, 50]\n[50, 40, 30, 20, 10]\n50",
        "watch": "切片不改变原串，只是剪一份副本给你看。含头不含尾：[1:3] 拿到 1、2 号，没有 3 号。[::-1] 把整串倒序，对账倒着查很方便。",
        "ask": {
          "q": "nums[::-1] 会输出什么？",
          "options": [
            "[10, 20, 30, 40, 50]",
            "[50, 40, 30, 20, 10]",
            "[50, 40, 30]"
          ],
          "a": 1
        },
        "try": "把 nums[1:3] 改成 nums[1:4]，多剪到了哪颗？"
      },
      {
        "t": "元组：塑封糖葫芦",
        "say": "元组用圆括号 ()，像塑封好的糖葫芦：能看、能数、能拿某一颗，但不能换、不能加、不能删。想硬换？电脑会报错 TypeError。适合存「不该改」的数据，比如一年 12 个月、固定的科目编码。",
        "code": "t = (1, 2, 3)\nprint(t[0], len(t))\ntry:\n    t[0] = 9\nexcept TypeError:\n    print(\"塑封的，换不了\")\nprint(t)",
        "out": "1 3\n塑封的，换不了\n(1, 2, 3)",
        "watch": "t[0] 拿到 1，len 数出 3 颗。想改 t[0] 时电脑抛出 TypeError，被 except 接住，元组原封不动还是 (1, 2, 3)。",
        "ask": {
          "q": "运行后最后一行打印什么？",
          "options": [
            "(9, 2, 3)",
            "(1, 2, 3)",
            "报错停住"
          ],
          "a": 1
        },
        "try": "把 t = (1, 2, 3) 改成 (1, 2, 3, 4)，len 和报错有什么变化？"
      },
      {
        "t": "字符串的变身术",
        "say": "字符串是一串文字糖葫芦，自带很多变身术：strip 去掉两头空格，replace 换字，split 按符号切成列表，join 把列表粘回字符串，isdigit 判断是不是纯数字。财务整理摘要、拆分名单天天用。",
        "code": "memo = \"  报销-差旅费  \"\nprint(memo.strip())\nprint(\"差旅费\".replace(\"差旅\", \"办公\"))\nprint(\"张三,李四,王五\".split(\",\"))\nprint(\"|\".join([\"现金\", \"银行\", \"应收\"]))\nprint(\"123\".isdigit())",
        "out": "报销-差旅费\n办公费\n['张三', '李四', '王五']\n现金|银行|应收\nTrue",
        "watch": "strip 削掉两头空格；replace 把差旅换成办公；split 按逗号切成 3 个名字的列表；join 用竖线把列表粘成一串；isdigit 判断 123 全是数字，返回 True。",
        "ask": {
          "q": "\"张三,李四,王五\".split(\",\") 得到什么？",
          "options": [
            "一个字符串",
            "三个名字的列表",
            "报错"
          ],
          "a": 1
        },
        "try": "把 replace(\"差旅\", \"办公\") 里的「办公」改成「团建」，输出变什么？"
      }
    ]
  },
  "ch08": {
    "intro": "集合负责去重和比对，字典负责按名字秒查。选对容器，事半功倍。",
    "steps": [
      {
        "t": "集合：名单去重",
        "say": "集合 set 像个不记重复的签到墙：同一个名字来几次，墙上只留一个。把列表丢进 set() 就自动去重。集合用花括号 {} 显示，里面只有一个个名字，没有键值对。财务合并多份名单时先去重再统计。",
        "code": "names = [\"张三\", \"李四\", \"张三\", \"王五\", \"李四\"]\nunique = set(names)\nprint(unique)\nprint(len(names), len(unique))",
        "out": "{'张三', '李四', '王五'}\n5 3",
        "watch": "原来 5 个名字里有重复，set 一过只剩 3 个：张三、李四、王五。len 一对比就知道去掉了 2 个重复。",
        "ask": {
          "q": "len(unique) 是多少？",
          "options": [
            "5",
            "3",
            "2"
          ],
          "a": 1
        },
        "try": "往 names 里再加一个「赵六」，len(unique) 会变吗？"
      },
      {
        "t": "集合运算：对账神器",
        "say": "两份名单比对，集合三招搞定：& 交集（两边都有的），| 并集（合起来去重），- 差集（我有他没有的）。就像两串糖葫芦找共同的果子。财务对账、找漏报人员特别好用。",
        "code": "a = set([\"张三\", \"李四\", \"王五\"])\nb = set([\"李四\", \"王五\", \"赵六\"])\nprint(a & b)\nprint(a | b)\nprint(a - b)",
        "out": "{'李四', '王五'}\n{'张三', '李四', '王五', '赵六'}\n{'张三'}",
        "watch": "& 找出两边都到的李四、王五；| 把四人合起来去重；- 找出只在 a 里的张三（b 没他）。对账时谁漏了一眼看出。",
        "ask": {
          "q": "a - b 的结果是？",
          "options": [
            "{'张三'}",
            "{'赵六'}",
            "{'李四', '王五'}"
          ],
          "a": 0
        },
        "try": "把 b 里的「赵六」改成「张三」，a - b 还剩谁？"
      },
      {
        "t": "字典是新华字典",
        "say": "字典 dict 像新华字典：键是部首，值是解释。查字不用从第一页翻（那是列表遍历），直接按部首翻到。写法是 {键: 值}。用 subjects[\"1001\"] 秒查科目名；get 更温柔，查不到给个默认值，不会报错。",
        "code": "subjects = {\"1001\": \"库存现金\", \"1002\": \"银行存款\"}\nprint(subjects[\"1001\"])\nprint(subjects.get(\"9999\", \"查无此科目\"))\nprint(\"1002\" in subjects)",
        "out": "库存现金\n查无此科目\nTrue",
        "watch": "按编码 1001 直接翻到库存现金；9999 不存在，get 返回默认值查无此科目而不是报错；in 检查 1002 在不在，True。",
        "ask": {
          "q": "subjects.get(\"9999\", \"查无此科目\") 返回什么？",
          "options": [
            "None",
            "查无此科目",
            "报错"
          ],
          "a": 1
        },
        "try": "给字典加一条 \"1003\": \"应收账款\"，再 print(subjects[\"1003\"])。"
      },
      {
        "t": "遍历字典：工资条",
        "say": "想把字典里每一项都念一遍？用 items() 把键和值成对拿出来，for 一次拆两个变量。就像发工资条：一项一项念基本工资 8000、绩效 2000。values() 只拿值，sum 一加成合计。",
        "code": "pay = {\"基本工资\": 8000, \"绩效\": 2000, \"社保\": -800}\nfor name, money in pay.items():\n    print(f\"{name}: {money}元\")\nprint(sum(pay.values()))",
        "out": "基本工资: 8000元\n绩效: 2000元\n社保: -800元\n9200",
        "watch": "items() 每次给一对（名字, 金额），for 拆成 name 和 money。三项加起来 8000+2000-800=9200，就是实发工资。",
        "ask": {
          "q": "sum(pay.values()) 等于多少？",
          "options": [
            "10000",
            "9200",
            "8000"
          ],
          "a": 1
        },
        "try": "把绩效 2000 改成 3000，sum 会多出多少？"
      },
      {
        "t": "容器怎么选",
        "say": "选容器看需求：要顺序能重复用列表，要去重做比对用集合，要按名字秒查用字典，数据不许改用元组。下面用字典存科目余额，再用集合挑出余额为 0 的科目，最后用差集得到还有钱的科目，综合练一练。",
        "code": "balance = {\"现金\": 100, \"银行\": 0, \"应收\": 500}\nzero = set()\nfor k, v in balance.items():\n    if v == 0:\n        zero.add(k)\nprint(zero)\nprint(set(balance.keys()) - zero)",
        "out": "{'银行'}\n{'现金', '应收'}",
        "watch": "字典管科目到余额的映射，集合管哪些科目余额为 0。两者配合：先挑出零余额科目银行，再用差集得到还有钱的现金、应收。这就是容器选型的力量。",
        "ask": {
          "q": "set(balance.keys()) - zero 得到？",
          "options": [
            "{'银行'}",
            "{'现金', '应收'}",
            "{'现金', '银行', '应收'}"
          ],
          "a": 1
        },
        "try": "把银行 0 改成银行 80，zero 集合里还有谁？"
      }
    ]
  },
  "ch09": {
    "intro": "函数能一次返回多个值、收任意多参数，还能自己调用自己，像套娃。",
    "steps": [
      {
        "t": "一次返回多个值",
        "say": "函数不止能 return 一个东西。return money, tax, net 其实打包成一个元组递出来，外面用三个变量一次拆包接住。就像算工资：一次给出应发、个税、实发三个数，不用调用三遍。",
        "code": "def calc(money):\n    tax = money * 0.1\n    return money, tax, money - tax\ngross, tax, net = calc(10000)\nprint(gross, tax, net)",
        "out": "10000 1000.0 9000.0",
        "watch": "calc 一次返回三个值，gross、tax、net 分别接住。注意 tax 是 1000.0（小数），因为乘了 0.1。拆包让接收变得整整齐齐。",
        "ask": {
          "q": "net 的值是多少？",
          "options": [
            "9000.0",
            "10000",
            "1000.0"
          ],
          "a": 0
        },
        "try": "把 0.1 改成 0.2，三个返回值各变多少？"
      },
      {
        "t": "拆包：把包裹拆开",
        "say": "拆包就是一个包裹分给几个人：a, b = b, a 不用临时变量就交换了两颗糖。print(*nums) 里的星号把列表拆成一个个参数递进去，sep 决定它们之间用什么隔开。一颗星在调用处是拆开摊平。",
        "code": "a, b = 1, 2\na, b = b, a\nprint(a, b)\nnums = [1, 2, 3]\nprint(*nums, sep=\"-\")\nx, y, z = (10, 20, 30)\nprint(x + y + z)",
        "out": "2 1\n1-2-3\n60",
        "watch": "a、b 互换成功（2 1）；*nums 把列表摊平成三个参数，sep=\"-\" 让它们用横杠相连；元组也能一次拆给三个变量，加起来 60。",
        "ask": {
          "q": "print(*nums, sep=\"-\") 输出什么？",
          "options": [
            "[1, 2, 3]",
            "1-2-3",
            "1 2 3"
          ],
          "a": 1
        },
        "try": "把 nums = [1, 2, 3] 改成 [4, 5, 6]，哪几行输出跟着变？"
      },
      {
        "t": "*args：一颗星排队",
        "say": "定义函数时写 *nums，意思是来的参数都排进这个队。调用时给几个都行：add(1,2,3) 或 add(5,10)。nums 在函数里是个元组，for 一遍累加。就像收银台：来几件商品都能扫。",
        "code": "def add(*nums):\n    total = 0\n    for n in nums:\n        total = total + n\n    return total\nprint(add(1, 2, 3))\nprint(add(5, 10))",
        "out": "6\n15",
        "watch": "第一次排队进来 1、2、3，累加得 6；第二次只有 5、10，得 15。*args 让函数不挑客人数量，来多少收多少。",
        "ask": {
          "q": "add(5, 10) 返回多少？",
          "options": [
            "15",
            "510",
            "报错"
          ],
          "a": 0
        },
        "try": "给 add(1, 2, 3) 多加一个参数 100，和变多少？"
      },
      {
        "t": "**kwargs：两颗星对号入座",
        "say": "两颗星 **items 收的是带名字的参数，自动装进字典：姓名=\"张三\" 就变成 {\"姓名\": \"张三\"}。调用时像对号入座，每个值都有自己的座位名。函数里用 items() 遍历，就能逐项打印工资条。",
        "code": "def payslip(**items):\n    for k, v in items.items():\n        print(f\"{k}={v}\")\npayslip(姓名=\"张三\", 实发=9200)",
        "out": "姓名=张三\n实发=9200",
        "watch": "姓名、实发两个带名参数被 **items 收进字典，items() 遍历逐行打印。一颗星收排队的，两颗星收对号入座的，别记混。",
        "ask": {
          "q": "**items 在函数里是什么类型？",
          "options": [
            "列表",
            "元组",
            "字典"
          ],
          "a": 2
        },
        "try": "给 payslip 再加一个参数 部门=\"财务部\"，工资条多哪行？"
      },
      {
        "t": "lambda：匿名小函数",
        "say": "lambda 是用完就扔的小函数，不用起名字。lambda x: x*2 表示给我 x，还你 x 的两倍。它常配合 sorted 的 key 用：sorted(words, key=lambda s: len(s)) 按长度排序，短的先排。",
        "code": "f = lambda x: x * 2\nprint(f(5))\nwords = [\"ccc\", \"a\", \"bb\"]\nprint(sorted(words, key=lambda s: len(s)))",
        "out": "10\n['a', 'bb', 'ccc']",
        "watch": "f(5) 得 10；sorted 用 lambda 算每个词的长度当排序依据，a(1)、bb(2)、ccc(3) 从短到长排好。lambda 让临时的小规则写起来很轻。",
        "ask": {
          "q": "sorted 按长度排后，第一个是？",
          "options": [
            "ccc",
            "a",
            "bb"
          ],
          "a": 1
        },
        "try": "把 key=lambda s: len(s) 改成 key=lambda s: s，排序按什么排了？"
      },
      {
        "t": "递归：俄罗斯套娃",
        "say": "递归是函数自己调用自己，像俄罗斯套娃：大娃里套小娃，一直套到最小的实心娃为止。那个最小的实心娃就是出口条件（n==1 时直接 return 1），没有它套娃就无穷无尽，程序会崩。阶乘 5! = 5×4×3×2×1。",
        "code": "def fact(n):\n    if n == 1:\n        return 1\n    return n * fact(n - 1)\nprint(fact(5))",
        "out": "120",
        "watch": "fact(5) 要 fact(4)，fact(4) 要 fact(3)，直到 fact(1) 碰到实心娃返回 1，再一层层乘回来：1×2×3×4×5=120。出口条件救了整个套娃。",
        "ask": {
          "q": "fact(5) 的结果是？",
          "options": [
            "24",
            "120",
            "60"
          ],
          "a": 1
        },
        "try": "把 fact(5) 改成 fact(10)，结果是多少？"
      }
    ]
  },
  "ch11": {
    "intro": "try试着做、except兜底、finally收尾。模块是借来的工具箱。",
    "steps": [
      {
        "t": "try：试着做",
        "say": "try 是试着做这件事，except 是万一出错了这么办。把可能出错的代码放 try 里，比如 int(\"abc\") 想把文字转数字会失败。出错时电脑抛出 ValueError，except 接住它，程序不会崩，还能继续往下跑。",
        "code": "try:\n    money = int(\"abc\")\nexcept ValueError:\n    print(\"这不是数字，请重新输入\")\nprint(\"程序继续跑\")",
        "out": "这不是数字，请重新输入\n程序继续跑",
        "watch": "int(\"abc\") 失败抛出 ValueError，except 接住并提示。注意最后一行照常打印——异常被处理后，程序没有死，继续往下走。",
        "ask": {
          "q": "运行后会打印几行？",
          "options": [
            "1 行",
            "2 行",
            "程序崩溃"
          ],
          "a": 1
        },
        "try": "把 int(\"abc\") 改成 int(\"123\")，except 还会触发吗？"
      },
      {
        "t": "except 分类型接",
        "say": "不同的错用不同的 except 接：除以 0 是 ZeroDivisionError，转数字失败是 ValueError。就像医院分科：骨折去骨科，发烧去内科。写多个 except，谁匹配谁接手，提示也能更准确。财务算占比时除数为 0 很常见。",
        "code": "def ratio(a, b):\n    return a / b\ntry:\n    print(ratio(10, 0))\nexcept ZeroDivisionError:\n    print(\"除数不能是0\")\nexcept ValueError:\n    print(\"数字不对\")",
        "out": "除数不能是0",
        "watch": "ratio(10,0) 触发 ZeroDivisionError，第一个 except 接住，打印除数不能是0。ValueError 那个没匹配上，不会执行。分类型接，提示更贴心。",
        "ask": {
          "q": "这次是哪个 except 接住了错误？",
          "options": [
            "ValueError",
            "ZeroDivisionError",
            "两个都接"
          ],
          "a": 1
        },
        "try": "把 ratio(10, 0) 改成 ratio(10, 2)，这次走哪条路？"
      },
      {
        "t": "else 和 finally",
        "say": "try 还有两个帮手：else 在没出错时才执行，finally 是不管怎样都收尾——出错也好、成功也好，它一定跑。就像做饭：try 炒菜，except 糊了补救，else 没糊就装盘，finally 不管成败都要关火洗锅。",
        "code": "try:\n    n = int(\"8\")\nexcept ValueError:\n    print(\"转换失败\")\nelse:\n    print(f\"转换成功：{n}\")\nfinally:\n    print(\"不管怎样都收尾\")",
        "out": "转换成功：8\n不管怎样都收尾",
        "watch": "int(\"8\") 成功，所以 except 跳过、else 执行打印转换成功：8；finally 无论如何都跑，打印收尾。把 else 换成出错的情况，finally 依然会执行。",
        "ask": {
          "q": "这次 else 会执行吗？",
          "options": [
            "会，因为没出错",
            "不会，因为出错了",
            "不确定"
          ],
          "a": 0
        },
        "try": "把 int(\"8\") 改成 int(\"八\")，else 和 finally 各说什么？"
      },
      {
        "t": "异常会往上传",
        "say": "函数里出的错，如果自己不接，会冒泡传给调用它的上层，直到有人接住为止。就像员工搞不定的事交给主管，主管搞不定交给经理。inner 里除以 0，outer 没接，最外层 try 接住了。",
        "code": "def inner():\n    return 1 / 0\ndef outer():\n    return inner()\ntry:\n    outer()\nexcept ZeroDivisionError:\n    print(\"外层接住了里层的错\")",
        "out": "外层接住了里层的错",
        "watch": "错误从 inner 冒到 outer，再冒到最外层 try，被 except 接住。里层不用每个函数都写 try，让合适的上层统一处理就好。",
        "ask": {
          "q": "错误最终在哪里被接住？",
          "options": [
            "inner 里",
            "outer 里",
            "最外层 try"
          ],
          "a": 2
        },
        "try": "把 inner 里的 1 / 0 改成 1 / 2，外层还会接到错吗？"
      },
      {
        "t": "import math：借工具箱",
        "say": "模块是别人写好的工具箱，import math 就是把数学工具箱借来。math.sqrt 开平方、math.pi 圆周率、math.ceil 向上取整、math.floor 向下取整。包则是装了一堆模块的大工具柜。不用自己造轮子，借来就用。",
        "code": "import math\nprint(math.sqrt(16))\nprint(math.pi)\nprint(math.ceil(3.2))\nprint(math.floor(3.8))",
        "out": "4.0\n3.141592653589793\n4\n3",
        "watch": "sqrt(16)=4.0；pi 是圆周率；ceil(3.2) 向上取整得 4；floor(3.8) 向下取整得 3。财务里不足一分按一分算就能用 ceil。",
        "ask": {
          "q": "math.ceil(3.2) 等于？",
          "options": [
            "3",
            "4",
            "3.2"
          ],
          "a": 1
        },
        "try": "把 math.sqrt(16) 改成 math.sqrt(144)，结果是多少？"
      }
    ]
  },
  "ch12": {
    "intro": "类是月饼模具，对象是压出来的月饼。给账户画图纸，再开真账户。",
    "steps": [
      {
        "t": "类是模具，对象是月饼",
        "say": "做月饼要先有模具。类就是模具，规定月饼长什么样；拿模具一压，就得到一个真月饼——对象。财务也一样：先画一张「账户」图纸（class），再照着开出真账户。Account(\"小雨\", 100) 就是压月饼的那一下，__init__ 负责把数据填进去。",
        "code": "class Account:\n    def __init__(self, owner, balance):\n        self.owner = owner\n        self.balance = balance\n\na = Account(\"小雨\", 100)\nprint(a.owner)\nprint(a.balance)",
        "out": "小雨\n100",
        "watch": "模具 Account 压出了对象 a：a.owner 是「小雨」，a.balance 是 100。图纸上的空格被填上了真数据。",
        "ask": {
          "q": "先猜一猜：运行后会打印哪两样东西？",
          "options": [
            "小雨 和 100",
            "Account 和 a",
            "owner 和 balance"
          ],
          "a": 0
        },
        "try": "把 Account(\"小雨\", 100) 改成你的名字和存款，再运行。"
      },
      {
        "t": "__init__ 和 self",
        "say": "__init__ 是「出厂设置」：每压一个月饼，它自动跑一次，把馅料填好。self 就是「这个对象自己」——self.owner = owner 意思是把传进来的名字贴到我自己的额头上。创建 a 时 self 指 a，创建 b 时 self 指 b，各贴各的，绝不串门。",
        "code": "class Account:\n    def __init__(self, owner, balance):\n        print(f\"正在给 {owner} 开账户\")\n        self.owner = owner\n        self.balance = balance\n\na = Account(\"小雨\", 100)\nb = Account(\"阿明\", 50)\nprint(a.balance, b.balance)",
        "out": "正在给 小雨 开账户\n正在给 阿明 开账户\n100 50",
        "watch": "「正在给…开账户」打印了两次——__init__ 每创建一个对象自动跑一次。self 分别指 a 和 b，各贴各的数据。",
        "ask": {
          "q": "创建 a 和 b 两个对象，「正在给…开账户」会打印几次？",
          "options": [
            "1 次",
            "2 次",
            "0 次，要手动调用"
          ],
          "a": 1
        },
        "try": "把 b = Account(\"阿明\", 50) 的 50 改成 5000，开户消息变了吗？"
      },
      {
        "t": "方法：对象会的动作",
        "say": "属性是对象「有什么」，方法是对象「会干什么」。方法就是住在类里的函数，第一个参数固定写 self。存钱时 self.balance 找到的是「我自己的余额」，加完钱还记在我身上。调用 a.deposit(50) 不用传 self，Python 自动把 a 塞进去。",
        "code": "class Account:\n    def __init__(self, balance):\n        self.balance = balance\n    def deposit(self, money):\n        self.balance = self.balance + money\n        print(f\"存入 {money} 元，余额 {self.balance}\")\n\na = Account(100)\na.deposit(50)\na.deposit(20)",
        "out": "存入 50 元，余额 150\n存入 20 元，余额 170",
        "watch": "余额 100→150→170，一直记在 a 自己身上。调用时没传 self，是 Python 自动把 a 塞进去的。",
        "try": "把 a.deposit(20) 改成 a.deposit(200)，余额变多少？"
      },
      {
        "t": "两个对象互不影响",
        "say": "同一个模具压出的月饼，咬掉一口，另一个不会少。对象也一样：a 存了钱，b 的余额纹丝不动，因为 self 各指各的，数据各存各的。财务对账时，每个账户就是一本独立的账，谁也别想串改谁。",
        "code": "class Account:\n    def __init__(self, balance):\n        self.balance = balance\n    def deposit(self, money):\n        self.balance = self.balance + money\n\na = Account(100)\nb = Account(100)\na.deposit(50)\nprint(\"a:\", a.balance)\nprint(\"b:\", b.balance)",
        "out": "a: 150\nb: 100",
        "watch": "a 涨了 50 变 150，b 还是 100。两个对象共用一个类，数据却完全独立，互不影响。",
        "ask": {
          "q": "a 存了 50 元后，b 的余额打印出来是多少？",
          "options": [
            "150",
            "100",
            "50"
          ],
          "a": 1
        },
        "try": "给 b 也存一笔 b.deposit(999)，a 的余额会被影响吗？"
      },
      {
        "t": "封装：钱要走正门",
        "say": "封装就是「数据藏进对象里，改动必须走规定的方法」。像银行柜台：不能伸手进金库抓钱，必须走存取款窗口。窗口里还能立规矩——存钱必须是正数，负数直接拒收。数据有了门卫，就不怕被乱改。",
        "code": "class Account:\n    def __init__(self, balance):\n        self.balance = balance\n    def deposit(self, money):\n        if money <= 0:\n            print(\"金额必须大于 0，拒收\")\n            return\n        self.balance = self.balance + money\na = Account(100)\na.deposit(-50)\na.deposit(30)\nprint(a.balance)",
        "out": "金额必须大于 0，拒收\n130",
        "watch": "-50 被门卫拦下，余额没变；30 走正门进来，100 变 130。规矩写在方法里，谁来存钱都得守。",
        "ask": {
          "q": "-50 被拒收、又存入 30 后，最后打印的余额是多少？",
          "options": [
            "50",
            "100",
            "130"
          ],
          "a": 2
        },
        "try": "把 a.deposit(-50) 改成 a.deposit(0)，正门收不收？"
      }
    ]
  },
  "ch13": {
    "intro": "儿子继承老爸的手艺还能改良；一声令下，猫狗各叫各的。",
    "steps": [
      {
        "t": "继承：儿子接老爸的手艺",
        "say": "老爸会做账，儿子不用从头学。写 class TravelBill(Bill)，括号里放上老爸的名字，老爸的本事就全继承过来了。差旅报销单「是一种」报销单，所以它生来就会老爸的 __init__ 和 show。这就是继承：手艺传下来，不用重学。",
        "code": "class Bill:\n    def __init__(self, amount):\n        self.amount = amount\n    def show(self):\n        print(f\"报销金额：{self.amount} 元\")\n\nclass TravelBill(Bill):\n    pass\n\nt = TravelBill(300)\nt.show()",
        "out": "报销金额：300 元",
        "watch": "TravelBill 里只有一个 pass（占位空着），却直接用了老爸的 __init__ 和 show。继承就是白拿手艺。",
        "ask": {
          "q": "TravelBill 里只有 pass，t.show() 会打印什么？",
          "options": [
            "报销金额：300 元",
            "什么都不打印",
            "会报错"
          ],
          "a": 0
        },
        "try": "把 TravelBill(300) 改成 TravelBill(999)，儿子会用老爸的手艺吗？"
      },
      {
        "t": "重写：儿子改良手艺",
        "say": "继承不是照抄。儿子觉得老爸的做法不够好，就在自己类里写一个同名方法，把老爸的盖掉——这叫重写。差旅报销要贴发票，所以 TravelBill 自己写了新版 show。从此 t.show() 用的是儿子的新版，b.show() 还是老爸的原版。",
        "code": "class Bill:\n    def show(self):\n        print(\"普通报销单\")\n\nclass TravelBill(Bill):\n    def show(self):\n        print(\"差旅报销单：请附发票和行程单\")\n\nb = Bill()\nt = TravelBill()\nb.show()\nt.show()",
        "out": "普通报销单\n差旅报销单：请附发票和行程单",
        "watch": "同一个名字 show，两个类各有一份。对象调用时先找自己类里的，找到就用——儿子的新版盖过老爸的。",
        "try": "把儿子的 print 改成「差旅报销单：已电子审批」，老爸那句变了吗？"
      },
      {
        "t": "点名调用老爸的方法",
        "say": "重写之后还想用老爸的原版怎么办？直接点名：Bill.show(self)，意思是「用老爸那份做法，作用在我自己身上」。就像儿子改良了菜谱，偶尔还想按老方子做一次。注意：self 要亲手传进去，先跑老爸的步骤，再跑自己新加的。",
        "code": "class Bill:\n    def show(self):\n        print(\"核对金额\")\n\nclass TravelBill(Bill):\n    def show(self):\n        Bill.show(self)\n        print(\"再核对发票\")\n\nt = TravelBill()\nt.show()",
        "out": "核对金额\n再核对发票",
        "watch": "Bill.show(self) 先跑老爸的「核对金额」，再跑儿子新加的「再核对发票」。两段都没丢，继承且改良。",
        "ask": {
          "q": "t.show() 会打印几行？",
          "options": [
            "1 行",
            "2 行",
            "3 行"
          ],
          "a": 1
        },
        "try": "把 Bill.show(self) 那行删掉，输出少了哪句？"
      },
      {
        "t": "多态：一声令下各显神通",
        "say": "多态就是「同一个命令，不同对象各自响应」。像喊一声「叫！」：猫喵喵，狗汪汪，不用先问它是谁。财务也一样：喊一声 summary，普通单、差旅单、餐费单各打各的格式。循环里只管喊命令，不管对方是谁。",
        "code": "class Bill:\n    def summary(self):\n        print(\"单据：普通报销\")\nclass TravelBill(Bill):\n    def summary(self):\n        print(\"单据：差旅报销\")\nclass MealBill(Bill):\n    def summary(self):\n        print(\"单据：餐费报销\")\n\nfor b in [Bill(), TravelBill(), MealBill()]:\n    b.summary()",
        "out": "单据：普通报销\n单据：差旅报销\n单据：餐费报销",
        "watch": "循环只写了一句 b.summary()，三种单据却打出三种内容。命令相同，响应各不同——这就是多态。",
        "ask": {
          "q": "循环喊三次 summary，第二句打印什么？",
          "options": [
            "单据：普通报销",
            "单据：差旅报销",
            "单据：餐费报销"
          ],
          "a": 1
        },
        "try": "往列表里再加一个 MealBill()，一声令下多几种回答？"
      },
      {
        "t": "类属性：全班共用的黑板",
        "say": "实例属性是每人自己的小本子（self.amount），类属性是挂在教室墙上的大黑板——直接写在类里、不带 self 的 limit。所有对象抬头看到的是同一块黑板：公司统一报销上限 500 元，人人遵守。黑板共享，本子各记各的。",
        "code": "class Bill:\n    limit = 500\n    def __init__(self, amount):\n        self.amount = amount\n\na = Bill(300)\nb = Bill(400)\nprint(a.limit, b.limit)\nprint(a.amount, b.amount)",
        "out": "500 500\n300 400",
        "watch": "a.limit 和 b.limit 都是 500：类属性全员共享；amount 一个 300 一个 400：实例属性各记各的。",
        "ask": {
          "q": "a.limit 和 b.limit 打印出来是？",
          "options": [
            "500 500",
            "300 400",
            "500 400"
          ],
          "a": 0
        },
        "try": "把 limit = 500 改成 limit = 800，a 和 b 的 limit 一起变了吗？"
      }
    ]
  },
  "ch14": {
    "intro": "函数背上书包记住变量，再套个外壳加功能。汇率工厂开工。",
    "steps": [
      {
        "t": "函数里还能住函数",
        "say": "函数里面可以再定义一个小函数，就像大房子里隔出一个小房间。小房间能直接用大房子里的东西。下面 outer 里住着 inner，inner 张嘴就能喊出 outer 的 message，不用递纸条（传参数）。这是闭包的第一步：函数套函数。",
        "code": "def outer():\n    message = \"发票已收到\"\n    def inner():\n        print(message)\n    inner()\n\nouter()",
        "out": "发票已收到",
        "watch": "inner 住在 outer 里，直接用到了 outer 的 message，没传一个参数。小房间拿大房间的东西，天经地义。",
        "try": "把 message 改成「报销已打款」，inner 打印跟着变吗？"
      },
      {
        "t": "闭包：函数背了个书包",
        "say": "outer 把 inner 返回出去，inner 走到哪都背着 outer 的变量——像书包里装着课本，离开教室也忘不了。make_rate(7) 造出一个「记住 1 美元换 7 元」的换算函数，之后每次调用都带着这个 7。函数背书包，这就是闭包。",
        "code": "def make_rate(rate):\n    def convert(dollars):\n        return dollars * rate\n    return convert\n\nto_yuan = make_rate(7)\nprint(to_yuan(100))\nprint(to_yuan(200))",
        "out": "700\n1400",
        "watch": "make_rate 早执行完了，to_yuan 还记得 rate=7——变量被装进书包带走了。100 变 700，200 变 1400。",
        "ask": {
          "q": "to_yuan(200) 会打印多少？",
          "options": [
            "200",
            "1400",
            "207"
          ],
          "a": 1
        },
        "try": "把 make_rate(7) 改成 make_rate(6.5)，100 美元换多少？"
      },
      {
        "t": "工厂：一条生产线",
        "say": "工厂模式就是「一条生产线，按需出货」。make_rate 是生产线：传 7 产出记着 7 的函数，传 8 产出记着 8 的函数。两个函数各背各的书包，互不干扰。财务要几套汇率、几档换算率，一条生产线全搞定，不用复制粘贴代码。",
        "code": "def make_rate(rate):\n    def convert(dollars):\n        return dollars * rate\n    return convert\n\nr7 = make_rate(7)\nr8 = make_rate(8)\nprint(r7(100))\nprint(r8(100))",
        "out": "700\n800",
        "watch": "同样 100 美元，r7 算出 700，r8 算出 800。工厂每开工一次，就产出一个记住不同汇率的新函数。",
        "ask": {
          "q": "r8(100) 会打印多少？",
          "options": [
            "700",
            "800",
            "100"
          ],
          "a": 1
        },
        "try": "把 r8 = make_rate(8) 改成 make_rate(9)，两条生产线差多少？"
      },
      {
        "t": "装饰器：给函数套外壳",
        "say": "装饰器就是「给函数套层外壳，加功能不改本体」，像给手机套壳：手机还是那部手机，多了防摔。audit 是外壳工厂，造出的 wrapper 先喊「审核开始」，再调用原函数，最后喊「审核结束」。在 def 上面写 @audit，就等于自动做了 submit = audit(submit)——一行顶两行。",
        "code": "def audit(fn):\n    def wrapper(money):\n        print(\"审核开始\")\n        result = fn(money)\n        print(\"审核结束\")\n        return result\n    return wrapper\n@audit\ndef submit(money):\n    print(f\"提交报销 {money} 元\")\n    return money\nprint(submit(300))",
        "out": "审核开始\n提交报销 300 元\n审核结束\n300",
        "watch": "submit 本体一行没改，套壳后前后自动多了审核提示。最后的 300 是原函数的返回值，外壳原样递回。",
        "ask": {
          "q": "套壳后调用 submit(300)，第一句打印什么？",
          "options": [
            "提交报销 300 元",
            "审核开始",
            "审核结束"
          ],
          "a": 1
        },
        "try": "把 @audit 那一行删掉，改成 submit = audit(submit) 写在 print 前面，输出一样吗？"
      },
      {
        "t": "书包里的数还能涨",
        "say": "闭包不光能「记住」，还能「养」一个数。make_counter 造出一台报销单取号机：box 是它私有的号码本，每取一次号加 1。外面碰不到 box，只有机器自己能改。书包里的东西一直在长，这就是闭包记状态的本事。",
        "code": "def make_counter():\n    box = [0]\n    def count():\n        box[0] = box[0] + 1\n        return box[0]\n    return count\n\nc = make_counter()\nprint(c())\nprint(c())\nprint(c())",
        "out": "1\n2\n3",
        "watch": "三次调用打印 1、2、3——box 一直活在书包里没被重置，每次都在上次基础上加 1。",
        "ask": {
          "q": "第三次调用 c() 打印什么？",
          "options": [
            "1",
            "2",
            "3"
          ],
          "a": 2
        },
        "try": "再多 print 两次 c()，数会涨到几？"
      }
    ]
  },
  "ch10": {
    "intro": "浏览器不能真开文件，用列表扮演文件，学会 r/w/a 的道理。",
    "steps": [
      {
        "t": "把列表当成一个文件",
        "say": "先说实话：这个浏览器教室不能真的打开你电脑上的文件，真实文件操作要去本地终端跑。所以我们用列表来「扮演」文件：lines 里每个字符串就是一行。先把读写的道理学会，道理和真文件一模一样。",
        "code": "lines = [\"1月报销 300 元\", \"2月报销 500 元\", \"3月报销 200 元\"]\nprint(\"文件共有\", len(lines), \"行\")\nfor line in lines:\n    print(line)",
        "out": "文件共有 3 行\n1月报销 300 元\n2月报销 500 元\n3月报销 200 元",
        "watch": "列表的三个元素就是文件的三行。for 走一遍，等于把文件从头读了一遍——真文件也是这样逐行读的。",
        "try": "往 lines 里再加一行「4月报销 100 元」，行数变几？"
      },
      {
        "t": "r 模式：只读一行行看",
        "say": "r 是 read，只读模式：从头看到尾，一个字都不改，像翻账本只能看不能涂。真实写法是 open(\"账本.txt\", \"r\", encoding=\"utf-8\")，再 for line in f 逐行读。这里用遍历列表演同一件事：一行行拿出来看，看完列表原封不动。",
        "code": "lines = [\"收入 1000\", \"支出 300\", \"支出 200\"]\nfor line in lines:\n    print(\"读到:\", line)\nprint(\"共读取\", len(lines), \"行\")",
        "out": "读到: 收入 1000\n读到: 支出 300\n读到: 支出 200\n共读取 3 行",
        "watch": "遍历前后 lines 一个样：r 模式只看不改。逐行读的好处是文件再大也一行行进内存，不会一口撑爆。",
        "ask": {
          "q": "最后一行会打印什么？",
          "options": [
            "共读取 3 行",
            "共读取 0 行",
            "读到: 支出 200"
          ],
          "a": 0
        },
        "try": "把「支出 300」改成「支出 3000」，读到的内容跟着变吗？"
      },
      {
        "t": "w 模式：清空重写",
        "say": "w 是 write，霸道模式：一打开就把旧内容全部清空，再写新的，像把黑板擦干净重写。真实文件里 w 很危险——旧账瞬间没了！这里用「重新赋值」来演：lines 直接换成新列表，旧的三行彻底消失。用 w 之前一定想清楚。",
        "code": "lines = [\"旧账 1\", \"旧账 2\", \"旧账 3\"]\nprint(\"重写前:\", len(lines), \"行\")\nlines = [\"新账：本月合计 1000 元\"]\nprint(\"重写后:\", len(lines), \"行\")\nfor line in lines:\n    print(line)",
        "out": "重写前: 3 行\n重写后: 1 行\n新账：本月合计 1000 元",
        "watch": "重新赋值后只剩 1 行，旧三行全没了。真实 w 模式就是这样：先清空再写入，旧账一笔不剩。",
        "ask": {
          "q": "「重写后」打印几行？",
          "options": [
            "3 行",
            "1 行",
            "4 行"
          ],
          "a": 1
        },
        "try": "把新账那行改成你自己的话，重写后还剩几行？"
      },
      {
        "t": "a 模式：往后追加",
        "say": "a 是 append，追加模式：不动旧内容，新内容乖乖排到末尾，像记账本接着往下记，前面的账一笔不丢。列表的 append 就是它的替身。每天记一笔流水就该用 a，千万别用 w 把历史擦掉。",
        "code": "lines = [\"1日 收入 100\", \"2日 支出 30\"]\nlines.append(\"3日 支出 20\")\nlines.append(\"4日 收入 50\")\nfor line in lines:\n    print(line)\nprint(\"现在共\", len(lines), \"行\")",
        "out": "1日 收入 100\n2日 支出 30\n3日 支出 20\n4日 收入 50\n现在共 4 行",
        "watch": "旧两行原封不动，新两行排在后面，共 4 行。a 模式只加不删，是记流水账的标配。",
        "ask": {
          "q": "追加两笔后，「现在共几行」？",
          "options": [
            "2 行",
            "4 行",
            "6 行"
          ],
          "a": 1
        },
        "try": "再 append 一行「5日 支出 999」，现在共几行？"
      },
      {
        "t": "with：自动关门器",
        "say": "with 的本事是「无论如何都自动关门」。它靠两个约定：__enter__ 负责开门并把东西交给你，__exit__ 负责关门——出了异常也会关。这里用 账本 类演一遍；真实文件写 with open(… , encoding=\"utf-8\")，浏览器读不了本地文件，那句去终端跑。",
        "code": "class 账本:\n    def __init__(self):\n        self.lines = [\"1日 收入 100\"]\n    def __enter__(self):\n        return self\n    def __exit__(self, t, v, tb):\n        print(\"自动关门：文件已关闭\")\nwith 账本() as f:\n    f.lines.append(\"2日 支出 30\")\n    print(\"正在写入…\")\nfor line in f.lines:\n    print(line)",
        "out": "正在写入…\n自动关门：文件已关闭\n1日 收入 100\n2日 支出 30",
        "watch": "进 with 先打印「打开账本」，出 with 一定打印「自动关门」——这就是 with 替你做的收尾。",
        "ask": {
          "q": "「自动关门」这句在什么时候打印？",
          "options": [
            "写入之前",
            "写入之后，一定会执行",
            "不会打印"
          ],
          "a": 1
        },
        "try": "把 __exit__ 里的 return False 改成 return True，再在 with 块里故意写错，看异常会不会被吞掉。"
      }
    ]
  },
  "ch15": {
    "intro": "浏览器没有 re 库，用字符串方法手搓正则的活，先懂概念。",
    "steps": [
      {
        "t": "数字藏在文字里",
        "say": "正则表达式是一张「找字模板」：\\d 代表任意数字，\\w 代表字母数字下划线，. 代表任意字符，* 是重复零次或多次，+ 是至少一次。浏览器没有 re 库，我们先用 isdigit() 手搓筛子，把发票文字里的数字逐个挑出来。真 re 要去本地终端跑。",
        "code": "text = \"发票A20240513金额350元\"\ndigits = \"\"\nfor ch in text:\n    if ch.isdigit():\n        digits = digits + ch\nprint(digits)",
        "out": "20240513350",
        "watch": "数字全被挑出来串成一串：20240513 和 350 粘在一起。真正的正则 \\d+ 会把它们分成两段，这里先体会「筛」的动作。",
        "ask": {
          "q": "先猜一猜：这个筛子筛出什么？",
          "options": [
            "20240513350",
            "只有 350",
            "发票A20240513金额350元"
          ],
          "a": 0
        },
        "try": "把 text 改成你自己的发票句子（带数字），提取结果变什么？"
      },
      {
        "t": "find：定位关键词",
        "say": "search 是「找到第一处就停」。手搓版用 find()：返回子串第一次出现的位置，从 0 数起，找不到给 -1。像在账本里翻到「发票号」那页，记下页码，再顺着页码用切片把整段切出来。",
        "code": "text = \"报销单：发票号FP2024001，金额350元\"\ni = text.find(\"发票号\")\nprint(\"发票号在第\", i, \"个字符处\")\nprint(text[i:i+12])",
        "out": "发票号在第 4 个字符处\n发票号FP2024001",
        "watch": "find 返回 4（从 0 数），切片 [4:16] 正好切出发票号那一段。这就是 search 定位加分组提取的手搓版。",
        "try": "把 find(\"发票号\") 改成 find(\"金额\")，位置变到第几个字符？"
      },
      {
        "t": "split：切成小段",
        "say": "findall 是「把符合条件的全找出来」。手搓版用 split()：按分隔符把长文本切成小段，像切香肠。先按 ; 切成三笔报销，再按 , 把每笔切成名字和金额两半，name, money 两个变量一次接住。",
        "code": "line = \"餐费,350;车费,120;住宿,480\"\nfor part in line.split(\";\"):\n    name, money = part.split(\",\")\n    print(name, money)",
        "out": "餐费 350\n车费 120\n住宿 480",
        "watch": "先按 ; 切三段，再按 , 切两半，两层筛子。解包让 name、money 一次接住两个值。",
        "ask": {
          "q": "运行后会打印几行？",
          "options": [
            "1 行",
            "3 行",
            "6 行"
          ],
          "a": 1
        },
        "try": "给 line 再加一段 \";文具,60\"，输出多哪行？"
      },
      {
        "t": "startswith：查开头",
        "say": "match 要求「从开头就匹配」。startswith() 是手搓版：只问开头是不是 FP。正则里 ^ 符号也表示开头锚点。财务验收发票号，第一关就是看开头对不对，不对直接退回。",
        "code": "for no in [\"FP2024001\", \"2024001\", \"FP2024002\"]:\n    if no.startswith(\"FP\"):\n        print(no, \"合格\")\n    else:\n        print(no, \"缺FP开头\")",
        "out": "FP2024001 合格\n2024001 缺FP开头\nFP2024002 合格",
        "watch": "只有 2024001 开头不是 FP，被判不合格。startswith 像门卫，只看开头那几个字符。",
        "try": "把 \"FP\" 改成 \"2024\"，哪几个号码合格了？"
      },
      {
        "t": "手搓提取手机号",
        "say": "综合演练：从文字里挑出 11 位手机号。真正则写 1\\d{10}，1 开头、后面恰好 10 个数字。手搓思路：遇数字就攒进 cur，遇非数字就结算，长度正好 11 才收下。这就是 \\d+ 连续数字的思想。",
        "code": "text = \"联系会计13812345678或010-88886666\"\nnums = []\ncur = \"\"\nfor ch in text + \" \":\n    if ch.isdigit():\n        cur = cur + ch\n    else:\n        if len(cur) == 11:\n            nums.append(cur)\n        cur = \"\"\nprint(nums)",
        "out": "['13812345678']",
        "watch": "只有 11 位的手机号被收下；010 和 88886666 被连字符打断、又不够长，丢掉。末尾补一个空格逼最后一段结算。真 re.findall 一行搞定，去本地跑。",
        "ask": {
          "q": "nums 里装着什么？",
          "options": [
            "['13812345678']",
            "['13812345678', '010', '88886666']",
            "[]"
          ],
          "a": 0
        },
        "try": "把 len(cur) == 11 改成 len(cur) >= 7，座机号会被收进来吗？"
      }
    ]
  },
  "ch16": {
    "intro": "浏览器没有数据库，用「列表套字典」模拟数据表，先学会 SQL 的思考方式。",
    "steps": [
      {
        "t": "表就是列表套字典",
        "say": "数据库表像 Excel：一行一条记录，一列一个字段。Python 用「列表套字典」模拟：每个字典是一行，键是列名。CREATE TABLE（DDL）定义有哪些列，INSERT（DML）插入一行。真 SQL 要去数据库里跑。",
        "code": "rows = [\n    {\"姓名\": \"小明\", \"部门\": \"财务部\", \"金额\": 100},\n    {\"姓名\": \"小红\", \"部门\": \"销售部\", \"金额\": 250},\n    {\"姓名\": \"小刚\", \"部门\": \"财务部\", \"金额\": 180},\n]\nprint(\"共\", len(rows), \"行\")\nprint(rows[0][\"姓名\"], rows[0][\"金额\"])",
        "out": "共 3 行\n小明 100",
        "watch": "rows[0] 取第一行这个字典，再取「姓名」列的值，像 Excel 定位第 1 行姓名列。len 数出共 3 行。",
        "try": "给 rows 再加一行你自己的记录，共几行？"
      },
      {
        "t": "SELECT 取列，WHERE 筛行",
        "say": "SELECT 是「挑想要的列」，WHERE 是「按条件筛行」。手搓版：for 遍历每行，if 判断金额够不够大，只 print 想要的列。对应 SQL：SELECT 姓名,金额 FROM 表 WHERE 金额>150。",
        "code": "rows = [\n    {\"姓名\": \"小明\", \"金额\": 100},\n    {\"姓名\": \"小红\", \"金额\": 250},\n    {\"姓名\": \"小刚\", \"金额\": 180},\n]\nfor r in rows:\n    if r[\"金额\"] > 150:\n        print(r[\"姓名\"], r[\"金额\"])",
        "out": "小红 250\n小刚 180",
        "watch": "小明的 100 没过 >150 这道门。if 就是 WHERE，取 r 的姓名和金额就是 SELECT。",
        "ask": {
          "q": "谁被筛掉了？",
          "options": [
            "小明",
            "小红",
            "小刚"
          ],
          "a": 0
        },
        "try": "把 > 150 改成 > 200，筛出来剩谁？"
      },
      {
        "t": "ORDER BY：排排队",
        "say": "ORDER BY 是排序。sorted 加 key=lambda 指定「按哪一列排」，reverse=True 表示从大到小（DESC）。像把报销单按金额排队，最大的站最前面。",
        "code": "rows = [\n    {\"姓名\": \"小明\", \"金额\": 100},\n    {\"姓名\": \"小红\", \"金额\": 250},\n    {\"姓名\": \"小刚\", \"金额\": 180},\n]\nfor r in sorted(rows, key=lambda r: r[\"金额\"], reverse=True):\n    print(r[\"姓名\"], r[\"金额\"])",
        "out": "小红 250\n小刚 180\n小明 100",
        "watch": "250 > 180 > 100，从大到小排好。sorted 不改原列表，而是产出一个排好序的新列表。",
        "try": "把 reverse=True 改成 False，队伍怎么排了？"
      },
      {
        "t": "GROUP BY + SUM：分堆加总",
        "say": "GROUP BY 是「同部门的放同一堆」，SUM 是「每堆加总」。手搓：用字典当堆，键是部门、值是累计金额；get(部门, 0) 表示这堆还没有就从 0 起。对应 SELECT 部门, SUM(金额) GROUP BY 部门。",
        "code": "rows = [\n    {\"部门\": \"财务部\", \"金额\": 100},\n    {\"部门\": \"销售部\", \"金额\": 250},\n    {\"部门\": \"财务部\", \"金额\": 180},\n]\ntotal = {}\nfor r in rows:\n    total[r[\"部门\"]] = total.get(r[\"部门\"], 0) + r[\"金额\"]\nfor k in total:\n    print(k, total[k])",
        "out": "财务部 280\n销售部 250",
        "watch": "财务部两笔 100+180=280 堆一起，销售部一笔 250。get(键, 0) 防止「堆还没建」时报错。",
        "ask": {
          "q": "财务部的合计是多少？",
          "options": [
            "280",
            "180",
            "530"
          ],
          "a": 0
        },
        "try": "把小刚的部门改成销售部，两个部门各合计多少？"
      },
      {
        "t": "COUNT 与 AVG",
        "say": "COUNT 数行数，AVG 求平均 = SUM 除以 COUNT。手搓：len 数个数、sum 加总、相除得平均。round 保留两位小数，像会计保留到分。除之前先判断个数大于 0，免得除以零崩溃。",
        "code": "money = [100, 250, 180]\nn = len(money)\ns = sum(money)\nprint(\"笔数:\", n)\nprint(\"合计:\", s)\nif n > 0:\n    print(\"平均:\", round(s / n, 2))",
        "out": "笔数: 3\n合计: 530\n平均: 176.67",
        "watch": "len 是 COUNT，sum 是 SUM，相除是 AVG。530 除以 3 约等于 176.67，round 留下两位小数。",
        "ask": {
          "q": "平均金额打印成多少？",
          "options": [
            "176.67",
            "177",
            "176.6"
          ],
          "a": 0
        },
        "try": "往 money 里再加一个 1000，平均被拉高到多少？"
      }
    ]
  },
  "ch17": {
    "intro": "浏览器没有 pyecharts，用 █ 方块画文本柱状图，先懂图表的思想。",
    "steps": [
      {
        "t": "先有数据，再有图",
        "say": "可视化第一步：把数据整理成「标签加数值」。字典或列表套字典就是图表的数据源。真 pyecharts 吃 JSON 数据画出可交互的图，JSON 是一种数据交换的文本格式。浏览器没有这些库，我们先打印文本图，真交互图去本地跑。",
        "code": "data = {\"餐费\": 350, \"车费\": 120, \"住宿\": 480, \"办公\": 90}\nfor name in data:\n    print(name, data[name])",
        "out": "餐费 350\n车费 120\n住宿 480\n办公 90",
        "watch": "字典的键当标签、值当数值，遍历一遍就是图表的原始数据。画图前先把数据摆整齐。",
        "try": "给 data 加一项 \"通讯\": 200，输出多哪行？"
      },
      {
        "t": "█ 方块就是柱子",
        "say": "字符串乘法让 █ 方块重复出现：乘 5 就得 5 个方块。数值越大柱子越长，像搭积木，钱越多堆得越高。这是最朴素的柱状图，眼睛一下比出谁多谁少。",
        "code": "print(\"餐费\", \"█\" * 3)\nprint(\"车费\", \"█\" * 1)\nprint(\"住宿\", \"█\" * 5)",
        "out": "餐费 ███\n车费 █\n住宿 █████",
        "watch": "方块个数就是数据大小：住宿 5 个最多，车费 1 个最少。不用数数字，看长短就行。",
        "ask": {
          "q": "住宿那一行有几个 █？",
          "options": [
            "3 个",
            "5 个",
            "480 个"
          ],
          "a": 1
        },
        "try": "把住宿的 \"█\" * 5 改成 \"█\" * 8，柱子变多高？"
      },
      {
        "t": "按比例缩放",
        "say": "480 个方块屏幕装不下！先找最大值 max，再把每个数除以一个比例（比如 100），round 取整。柱子按比例缩小，相对大小不变。像画地图：实际距离除以比例尺等于图上距离。",
        "code": "data = {\"餐费\": 350, \"车费\": 120, \"住宿\": 480, \"办公\": 90}\ntop = max(data.values())\nprint(\"最大值:\", top)\nfor name in data:\n    n = round(data[name] / 100)\n    print(name, \"█\" * n)",
        "out": "最大值: 480\n餐费 ████\n车费 █\n住宿 █████\n办公 █",
        "watch": "350 除以 100 约 4 个方块，480 除以 100 约 5 个。round 四舍五入取整，柱子缩到屏幕装得下，比例还在。",
        "ask": {
          "q": "餐费画几个方块？",
          "options": [
            "3 个",
            "4 个",
            "350 个"
          ],
          "a": 1
        },
        "try": "把 / 100 改成 / 50，柱子整体变高还是变矮？"
      },
      {
        "t": "排序后再画",
        "say": "柱状图常按大小排序，像排行榜。sorted 加 key=lambda 取字典的值来排，reverse=True 让最大的排最前。眼睛第一下就抓到重点：哪笔报销最贵。",
        "code": "data = {\"餐费\": 350, \"车费\": 120, \"住宿\": 480, \"办公\": 90}\nitems = sorted(data.items(), key=lambda kv: kv[1], reverse=True)\nfor name, v in items:\n    print(name, \"█\" * round(v / 100), v)",
        "out": "住宿 █████ 480\n餐费 ████ 350\n车费 █ 120\n办公 █ 90",
        "watch": "住宿 480 排第一。sorted 把字典的键值对排成新列表，原字典不动。先排序再画，重点一目了然。",
        "try": "把 reverse=True 改成 False，谁排到最上面？"
      },
      {
        "t": "折线图看趋势",
        "say": "折线图是把各点按顺序连起来看趋势。文本版：每月一行，方块长度是数值，从上往下读就是走势。真 pyecharts 用 Line 加 x 轴 y 轴数据，渲染成可交互的 HTML 折线图，数据常来自 JSON 文件，去本地跑。",
        "code": "months = [\"1月\", \"2月\", \"3月\", \"4月\"]\nsales = [120, 180, 150, 260]\nfor m, v in zip(months, sales):\n    print(m, \"█\" * round(v / 50), v)",
        "out": "1月 ██ 120\n2月 ████ 180\n3月 ███ 150\n4月 █████ 260",
        "watch": "方块 2、4、3、5，先升后降再升，趋势一眼看出。真折线图就是把这些点连成一条线。",
        "ask": {
          "q": "哪个月的柱子最长？",
          "options": [
            "2月",
            "3月",
            "4月"
          ],
          "a": 2
        },
        "try": "给 sales 加一个 300、months 加 \"5月\"，趋势多了哪段？"
      }
    ]
  },
  "ch18": {
    "intro": "把学过的全串起来，搭一个能跑的微型记账本。",
    "steps": [
      {
        "t": "账本的数据结构",
        "say": "项目第一步：想好数据怎么存。一个列表 books 装所有账目，每笔是一个字典：日期、项目、金额。像 Excel 账本，一行一笔。结构定好，项目就成功一半。这就是「列表套字典」当数据表。",
        "code": "books = []\nbooks.append({\"日期\": \"05-01\", \"项目\": \"餐费\", \"金额\": 35})\nbooks.append({\"日期\": \"05-02\", \"项目\": \"车费\", \"金额\": 12})\nbooks.append({\"日期\": \"05-03\", \"项目\": \"餐费\", \"金额\": 28})\nfor r in books:\n    print(r[\"日期\"], r[\"项目\"], r[\"金额\"])",
        "out": "05-01 餐费 35\n05-02 车费 12\n05-03 餐费 28",
        "watch": "append 一笔笔加行，for 一行行打印。数据层搭好了，接下来把操作封装成函数。",
        "try": "再 append 一笔你自己的账，打印多哪行？"
      },
      {
        "t": "加账封装成函数",
        "say": "把「加一笔」封装成函数 add：传进日期、项目、金额，它就 append 一行。函数像菜谱，参数是食材，调用就是下厨。项目结构讲究：数据、函数、主程序各归各位，读起来清清楚楚。",
        "code": "def add(books, date, item, money):\n    books.append({\"日期\": date, \"项目\": item, \"金额\": money})\nbooks = []\nadd(books, \"05-01\", \"餐费\", 35)\nadd(books, \"05-02\", \"车费\", 12)\nprint(\"已记\", len(books), \"笔\")",
        "out": "已记 2 笔",
        "watch": "调用两次 add 就记了两笔。函数把 append 细节藏起来，主程序只剩「加账」这个动作。",
        "ask": {
          "q": "len(books) 等于几？",
          "options": [
            "1",
            "2",
            "3"
          ],
          "a": 1
        },
        "try": "再 add(books, \"05-03\", \"住宿\", 200)，已记几笔？"
      },
      {
        "t": "汇总函数加筛选",
        "say": "汇总函数：循环累加总额（SUM 思想），if 按项目筛选（WHERE 思想）。想知道餐费一共花多少，传 item 为餐费，只累加匹配的行。默认参数 item=None 表示不传就统计全部。",
        "code": "def total(books, item=None):\n    s = 0\n    for r in books:\n        if item is None or r[\"项目\"] == item:\n            s = s + r[\"金额\"]\n    return s\nbooks = [{\"项目\": \"餐费\", \"金额\": 35}, {\"项目\": \"车费\", \"金额\": 12}, {\"项目\": \"餐费\", \"金额\": 28}]\nprint(\"全部:\", total(books))\nprint(\"餐费:\", total(books, \"餐费\"))",
        "out": "全部: 75\n餐费: 63",
        "watch": "35+12+28=75 是全部；只算餐费 35+28=63。同一个函数，参数不同答案不同，这就是默认参数的用处。",
        "try": "把 total(books, \"餐费\") 改成 total(books, \"车费\")，结果变多少？"
      },
      {
        "t": "try/except 防崩溃",
        "say": "用户可能把金额填成 abc，int() 转换会立刻报错。try/except 是安全帽：try 里放危险动作，真报错就被 except 接住，程序不会死。调试技巧：报错先读错误类型和行号，再定位。",
        "code": "def to_money(text):\n    try:\n        return int(text)\n    except ValueError:\n        print(\"金额要填数字，刚才填的是:\", text)\n        return 0\nprint(to_money(\"35\"))\nprint(to_money(\"abc\"))",
        "out": "35\n金额要填数字，刚才填的是: abc\n0",
        "watch": "35 转换成功直接返回；abc 触发 ValueError，被 except 接住，返回 0 兜底，程序继续跑。",
        "ask": {
          "q": "填 abc 时函数返回什么？",
          "options": [
            "报错崩溃",
            "0",
            "abc"
          ],
          "a": 1
        },
        "try": "把 to_money(\"abc\") 改成 to_money(\"12x\")，防崩溃还管用吗？"
      },
      {
        "t": "完整微型记账本",
        "say": "组装！add 函数里用 try/except 把坏金额挡下，列表套字典存账，生成器配 if 筛出餐费再 sum 汇总，f-string 格式化输出。项目结构：数据、函数、主程序三块，调试时一块一块验。这就是能跑的小项目。",
        "code": "def add(books, d, item, money):\n    try:\n        books.append({\"日期\": d, \"项目\": item, \"金额\": int(money)})\n    except ValueError:\n        print(\"跳过坏金额:\", money)\nbooks = []\nadd(books, \"05-01\", \"餐费\", \"35\")\nadd(books, \"05-02\", \"车费\", \"12\")\nadd(books, \"05-03\", \"餐费\", \"bad\")\ns = sum(r[\"金额\"] for r in books if r[\"项目\"] == \"餐费\")\nprint(f\"餐费合计: {s} 元\")\nprint(\"共\", len(books), \"笔\")",
        "out": "跳过坏金额: bad\n餐费合计: 35 元\n共 2 笔",
        "watch": "bad 那笔被 try/except 挡下没入账；餐费只有 35 元一笔。列表套字典、函数、循环、if、f-string、防错全用上了。",
        "ask": {
          "q": "餐费合计打印成多少？",
          "options": [
            "35 元",
            "47 元",
            "63 元"
          ],
          "a": 0
        },
        "try": "把 \"bad\" 改成 \"50\"，餐费合计变多少？还会跳过坏金额吗？"
      }
    ]
  }
};
