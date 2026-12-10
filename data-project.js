/* 实战项目数据（data-project.js）
 *
 * 平台讲思路，学员在本地跑实现。浏览器版解释器装不了 pandas，所以这里只有讲解和代码。
 *
 * 渲染方：project.js 读 PROJECT，按 steps 逐步显示「目标 / 代码 / 为什么 / 踩坑 / 怎么验证 / 预期输出」。
 * datasets[].sample 是 CSV 的真实数据行，平台用它拼出供学员下载的 bank.csv / ledger.csv；
 * 学员下载后跑 steps[].code，打印结果应与 output 逐字一致。
 *
 * 校验方式：pandas 2.3.3 + openpyxl 3.1.5 真跑每一步，output 由真实 stdout 捕获。
 */
const PROJECT = {
  id: "fin-recon",
  title: "财务报表自动核对",
  subtitle: "把银行流水和公司账簿两份表自动对一遍，10 秒揪出所有对不上的记录。",
  scene: "每月结账，财务都要拿银行给的流水和公司自己记的账簿逐笔核对，把对不上的记录挑出来。现在靠人工两张表来回对着看，几十行还行，上千行就眼花了，还特别容易漏——漏记的那条在另一张表里压根不存在，人眼根本扫不到。这份示例数据里故意埋了四种典型问题：金额差一分钱（浮点精度）、账簿多一条（漏记）、银行多一条（未入账）、金额和日期都对但摘要写错了（错记）。",
  outcome: "做完你手里有一个能反复跑的核对脚本：读两份 CSV，自动对齐、找出全部差异、导出成带格式的 Excel，还顺手打印一份汇总。换成下个月的数据照样能跑，不用再手动对表。更重要的是你走完了一遍真实的数据处理流程——读入、清洗、合并、判断、导出，这套路子换任何表格任务都通用。",
  minutes: 90,
  env: ["pandas", "openpyxl"],
  datasets: [
    {
      name: "bank.csv",
      desc: "银行给的流水明细：示例公司 2026 年 3 月的 12 笔进出账，每笔一行。金额是银行实际收付的钱，流水号是银行自己的编号。",
      cols: ["日期", "金额", "摘要", "流水号"],
      rows: 12,
      sample: [
        ["2026-03-02", 1200.00, "办公用品采购", "202603-001"],
        ["2026-03-03", 3800.50, "3月房租", "202603-002"],
        ["2026-03-05", 268.00, "水电费", "202603-003"],
        ["2026-03-06", 5600.00, "货款收入", "202603-004"],
        ["2026-03-09", 430.00, "快递费", "202603-005"],
        ["2026-03-11", 1250.00, "员工报销", "202603-006"],
        ["2026-03-13", 980.00, "软件订阅费", "202603-007"],
        ["2026-03-16", 3200.00, "咨询费收入", "202603-008"],
        ["2026-03-18", 150.00, "银行手续费", "202603-009"],
        ["2026-03-20", 7500.00, "设备采购", "202603-010"],
        ["2026-03-25", 620.00, "差旅费", "202603-011"],
        ["2026-03-27", 899.00, "平台服务费", "202603-012"]
      ]
    },
    {
      name: "ledger.csv",
      desc: "公司自己记的账簿明细：同样是 3 月的 12 笔，按财务人员手工登记的顺序排。凭证号在录入时对照了银行流水号，但登记过程难免出错。",
      cols: ["日期", "金额", "摘要", "凭证号"],
      rows: 12,
      sample: [
        ["2026-03-02", 1200.00, "办公用品采购", "202603-001"],
        ["2026-03-03", 3800.51, "3月房租", "202603-002"],
        ["2026-03-05", 268.00, "水电费", "202603-003"],
        ["2026-03-06", 5600.00, "货款收入", "202603-004"],
        ["2026-03-09", 430.00, "快递费", "202603-005"],
        ["2026-03-11", 1250.00, "员工借款", "202603-006"],
        ["2026-03-13", 980.00, "软件订阅费", "202603-007"],
        ["2026-03-16", 3200.00, "咨询费收入", "202603-008"],
        ["2026-03-18", 150.00, "银行手续费", "202603-009"],
        ["2026-03-20", 7500.00, "设备采购", "202603-010"],
        ["2026-03-25", 620.00, "差旅费", "202603-011"],
        ["2026-03-30", 460.00, "办公用品采购", "202603-013"]
      ]
    }
  ],
  steps: [
    {
      t: "第 1 步：把两个文件读进来",
      goal: "用 pandas 读进两份 CSV，看清行数、列名和前几行长什么样。",
      code: `import pandas as pd

bank = pd.read_csv("bank.csv", encoding="utf-8-sig")
ledger = pd.read_csv("ledger.csv", encoding="utf-8-sig")

print("银行流水", bank.shape)
print(bank.head())
print()
print("公司账簿", ledger.shape)
print(ledger.head())
print()
print("银行列名：", list(bank.columns))
print("账簿列名：", list(ledger.columns))`,
      why: "先别急着比。读进来第一件事是确认列名和行数——两份表能不能对上，全看「流水号」和「凭证号」是不是同一套编号。encoding 写 utf-8-sig，是因为 Excel 另存的 CSV 常带 BOM 头，不写的话第一列列名会带上隐形字符，按列名取数就取不到。",
      pitfall: "CSV 文件要和 .py 放在同一个文件夹里，否则 read_csv 找不到文件，直接报 FileNotFoundError。",
      verify: "看打印出来的 shape 是 (12, 4) 和 (12, 4)，列名正好是四个中文名。",
      output: `银行流水 (12, 4)
           日期      金额      摘要         流水号
0  2026-03-02  1200.0  办公用品采购  202603-001
1  2026-03-03  3800.5    3月房租  202603-002
2  2026-03-05   268.0     水电费  202603-003
3  2026-03-06  5600.0    货款收入  202603-004
4  2026-03-09   430.0     快递费  202603-005

公司账簿 (12, 4)
           日期       金额      摘要         凭证号
0  2026-03-02  1200.00  办公用品采购  202603-001
1  2026-03-03  3800.51    3月房租  202603-002
2  2026-03-05   268.00     水电费  202603-003
3  2026-03-06  5600.00    货款收入  202603-004
4  2026-03-09   430.00     快递费  202603-005

银行列名： ['日期', '金额', '摘要', '流水号']
账簿列名： ['日期', '金额', '摘要', '凭证号']
`
    },
    {
      t: "第 2 步：把金额列统一成数字",
      goal: "把两份表的金额列从「可能是文字」统一成带两位小数的数字。",
      code: `import pandas as pd

bank = pd.read_csv("bank.csv", encoding="utf-8-sig")
ledger = pd.read_csv("ledger.csv", encoding="utf-8-sig")


def to_money(s):
    """金额统一成数字：去空格、去千分位逗号，认不出来的变成 NaN"""
    return pd.to_numeric(
        s.astype(str).str.strip().str.replace(",", "", regex=False),
        errors="coerce",
    ).round(2)


print(to_money(pd.Series(["1200.00", " 3800.50", "1,200.00", "待确认", ""])).tolist())
print()

bank["金额"] = to_money(bank["金额"])
ledger["金额"] = to_money(ledger["金额"])

print("银行金额类型：", bank["金额"].dtype, " 账簿金额类型：", ledger["金额"].dtype)
print("银行金额认不出来的：", int(bank["金额"].isna().sum()), "条")
print("账簿金额认不出来的：", int(ledger["金额"].isna().sum()), "条")
print("银行金额合计：", round(bank["金额"].sum(), 2))
print("账簿金额合计：", round(ledger["金额"].sum(), 2))`,
      why: "真实账表的金额列常混着空格、千分位逗号，甚至「待确认」这种字，直接相减会报错或算错。所以先 strip 去空格、replace 去逗号，再 to_numeric 转换。errors 选 coerce，让认不出来的值变成 NaN 而不是崩掉，就能用 isna 数出几个脏数据。round(2) 把小数压回两位，金额只到分。",
      pitfall: "coerce 不会报错，脏数据会悄悄变成 NaN。所以一定要 print 一下 isna().sum()，别让它蒙混过关。",
      verify: "两个 dtype 都是 float64，认不出来的都是 0 条，合计分别是 25897.5 和 25458.51。",
      output: `[1200.0, 3800.5, 1200.0, nan, nan]

银行金额类型： float64  账簿金额类型： float64
银行金额认不出来的： 0 条
账簿金额认不出来的： 0 条
银行金额合计： 25897.5
账簿金额合计： 25458.51
`
    },
    {
      t: "第 3 步：按「流水号 ↔ 凭证号」做外连接",
      goal: "把两份表按单号对齐，找出只有一边才有的记录。",
      code: `import pandas as pd

bank = pd.read_csv("bank.csv", encoding="utf-8-sig")
ledger = pd.read_csv("ledger.csv", encoding="utf-8-sig")


def to_money(s):
    """金额统一成数字：去空格、去千分位逗号，认不出来的变成 NaN"""
    return pd.to_numeric(
        s.astype(str).str.strip().str.replace(",", "", regex=False),
        errors="coerce",
    ).round(2)


bank["金额"] = to_money(bank["金额"])
ledger["金额"] = to_money(ledger["金额"])

merged = pd.merge(
    bank,
    ledger,
    left_on="流水号",
    right_on="凭证号",
    how="outer",
    indicator="核对情况",
    suffixes=("_银行", "_账簿"),
)

print("合并后行数：", len(merged))
print("两边都有：", int((merged["核对情况"] == "both").sum()))
print("只有银行有：", int((merged["核对情况"] == "left_only").sum()))
print("只有账簿有：", int((merged["核对情况"] == "right_only").sum()))
print()
cols = ["流水号", "凭证号", "日期_银行", "金额_银行", "摘要_银行", "日期_账簿", "金额_账簿", "摘要_账簿", "核对情况"]
print(merged.loc[merged["核对情况"] != "both", cols].to_string(index=False))`,
      why: "为什么用 merge 而不是逐行循环：循环要写两层 for，行数一多慢得离谱，漏记那条还遍历不到——它在另一张表里压根不存在。为什么用 outer 不是 inner：inner 只留两边都有的，「银行有账簿无」和「账簿有银行无」会被悄悄丢掉，核对就白做了。indicator 额外送一列，告诉你每行来自哪边。",
      pitfall: "两张表都有「日期」「金额」「摘要」，不加 suffixes 的话列名会变成 x 和 y，后面就分不清谁是谁。",
      verify: "合并后 13 行（12 + 12 - 11），说明 11 条成功配对，另外两条各自只在一张表里。",
      output: `合并后行数： 13
两边都有： 11
只有银行有： 1
只有账簿有： 1

       流水号        凭证号      日期_银行  金额_银行 摘要_银行      日期_账簿  金额_账簿  摘要_账簿       核对情况
202603-012        NaN 2026-03-27  899.0 平台服务费        NaN    NaN    NaN  left_only
       NaN 202603-013        NaN    NaN   NaN 2026-03-30  460.0 办公用品采购 right_only
`
    },
    {
      t: "第 4 步：只看金额差",
      goal: "在两边都有的记录里，挑出金额对不上的那几条。",
      code: `import pandas as pd

bank = pd.read_csv("bank.csv", encoding="utf-8-sig")
ledger = pd.read_csv("ledger.csv", encoding="utf-8-sig")


def to_money(s):
    """金额统一成数字：去空格、去千分位逗号，认不出来的变成 NaN"""
    return pd.to_numeric(
        s.astype(str).str.strip().str.replace(",", "", regex=False),
        errors="coerce",
    ).round(2)


bank["金额"] = to_money(bank["金额"])
ledger["金额"] = to_money(ledger["金额"])

merged = pd.merge(
    bank,
    ledger,
    left_on="流水号",
    right_on="凭证号",
    how="outer",
    indicator="核对情况",
    suffixes=("_银行", "_账簿"),
)

both = merged[merged["核对情况"] == "both"].copy()
both["差额"] = (both["金额_银行"] - both["金额_账簿"]).round(2)
diff_money = both[both["差额"] != 0]

print("两边都有、金额对不上的：", len(diff_money), "条")
print(diff_money[["流水号", "日期_银行", "金额_银行", "金额_账簿", "差额"]].to_string(index=False))
print()
print("不 round 直接相减：")
print(float(both.loc[both["流水号"] == "202603-002", "金额_银行"].iloc[0]
              - both.loc[both["流水号"] == "202603-002", "金额_账簿"].iloc[0]))`,
      why: "光比金额相等还不够稳妥：小数在计算机里是二进制近似值，两个本来差一分的数直接相减，可能得到 -0.010000000000218279 这种尾巴。所以先 round(2) 再判断不等于 0，才能稳稳抓住「差一分钱」这种最常见的记账错误。差额列特意留着不放进条件里，是因为它还有用——导出报告时要给同事看差多少。",
      pitfall: "别用「银行金额 == 账簿金额」直接判相等。浮点数这样比，会漏掉本该相等的记录。",
      verify: "打印出 1 条差额为 -0.01 的记录；下面那行不 round 的原始结果是 -0.010000000000218279。",
      output: `两边都有、金额对不上的： 1 条
       流水号      日期_银行  金额_银行   金额_账簿    差额
202603-002 2026-03-03 3800.5 3800.51 -0.01

不 round 直接相减：
-0.010000000000218279
`
    },
    {
      t: "第 5 步：抓住摘要写错的那条",
      goal: "金额和单号都对上了，但摘要文字对不上的记录也要挑出来。",
      code: `import pandas as pd

bank = pd.read_csv("bank.csv", encoding="utf-8-sig")
ledger = pd.read_csv("ledger.csv", encoding="utf-8-sig")


def to_money(s):
    """金额统一成数字：去空格、去千分位逗号，认不出来的变成 NaN"""
    return pd.to_numeric(
        s.astype(str).str.strip().str.replace(",", "", regex=False),
        errors="coerce",
    ).round(2)


bank["金额"] = to_money(bank["金额"])
ledger["金额"] = to_money(ledger["金额"])

merged = pd.merge(
    bank,
    ledger,
    left_on="流水号",
    right_on="凭证号",
    how="outer",
    indicator="核对情况",
    suffixes=("_银行", "_账簿"),
)

both = merged[merged["核对情况"] == "both"].copy()
both["差额"] = (both["金额_银行"] - both["金额_账簿"]).round(2)

diff_note = both[both["摘要_银行"] != both["摘要_账簿"]]

print("金额一样但摘要对不上的：", len(diff_note), "条")
print(diff_note[["流水号", "日期_银行", "金额_银行", "摘要_银行", "摘要_账簿"]].to_string(index=False))
print()
print("这笔在银行写的是：", diff_note["摘要_银行"].iloc[0])
print("这笔在账簿写的是：", diff_note["摘要_账簿"].iloc[0])`,
      why: "这是人工核对最容易漏的一类：金额一样、单号一样、日期一样，肉眼扫过去就是「对的」，可账簿上写的是员工借款，银行写的是员工报销——业务性质完全不同，月底报税做账时才发现就晚了。所以比对不能只看钱，还要看文字。这步只在两边都有的记录里查，因为只有一边的行没有对方摘要可比，会直接被过滤掉。",
      pitfall: "如果一份写「3月房租」另一份写「3 月房租」（多一个空格），也会被判成不一致。真实项目里要先统一格式。",
      verify: "打印出 1 条：流水号 202603-006，银行写员工报销，账簿写员工借款。",
      output: `金额一样但摘要对不上的： 1 条
       流水号      日期_银行  金额_银行 摘要_银行 摘要_账簿
202603-006 2026-03-11 1250.0  员工报销  员工借款

这笔在银行写的是： 员工报销
这笔在账簿写的是： 员工借款
`
    },
    {
      t: "第 6 步：分类、汇总，导出 Excel",
      goal: "给每条问题贴上类型标签，汇总统计后导出成 Excel。",
      code: `import pandas as pd

bank = pd.read_csv("bank.csv", encoding="utf-8-sig")
ledger = pd.read_csv("ledger.csv", encoding="utf-8-sig")


def to_money(s):
    """金额统一成数字：去空格、去千分位逗号，认不出来的变成 NaN"""
    return pd.to_numeric(
        s.astype(str).str.strip().str.replace(",", "", regex=False),
        errors="coerce",
    ).round(2)


bank["金额"] = to_money(bank["金额"])
ledger["金额"] = to_money(ledger["金额"])

merged = pd.merge(
    bank,
    ledger,
    left_on="流水号",
    right_on="凭证号",
    how="outer",
    indicator="核对情况",
    suffixes=("_银行", "_账簿"),
)
merged["差额"] = (merged["金额_银行"] - merged["金额_账簿"]).round(2)


def kind(row):
    """一行一行看：这行到底算哪种问题"""
    if row["核对情况"] == "left_only":
        return "未入账（银行有、账簿无）"
    if row["核对情况"] == "right_only":
        return "漏记（账簿有、银行无）"
    if row["差额"] != 0:
        return "金额不一致"
    if row["摘要_银行"] != row["摘要_账簿"]:
        return "摘要不一致"
    return "对上"


merged["差异类型"] = merged.apply(kind, axis=1)

result = merged[merged["差异类型"] != "对上"].copy()
result["日期"] = result["日期_银行"].fillna(result["日期_账簿"])
result["单号"] = result["流水号"].fillna(result["凭证号"])
out = result[["日期", "单号", "差异类型", "金额_银行", "金额_账簿", "差额", "摘要_银行", "摘要_账簿"]]
out = out.sort_values("日期")

print("银行流水：", len(bank), "条")
print("公司账簿：", len(ledger), "条")
print("两边都有：", int((merged["核对情况"] == "both").sum()), "条")
print("完全对上：", int((merged["差异类型"] == "对上").sum()), "条")
print("有差异：", len(out), "条")
for t in ["未入账（银行有、账簿无）", "漏记（账簿有、银行无）", "金额不一致", "摘要不一致"]:
    print("  ", t, int((out["差异类型"] == t).sum()), "条")
print()
print(out.to_string(index=False))

out.to_excel("核对结果.xlsx", index=False)
print()
print("已导出：核对结果.xlsx")`,
      why: "前面几步是「查」，这一步是「交」。apply 逐行判类型，把四种问题翻译成同事看得懂的中文；导出前按日期排序，因为财务看表习惯按时间排查，不排序一条一个时间点，看着像乱码。汇总先打印再导出，打开 Excel 前就知道有几条要处理。to_excel 写 index=False，否则行号会塞进第一列。",
      pitfall: "openpyxl 是 to_excel 的默认引擎，没装会报 No module named 'openpyxl'。装一下：pip install openpyxl。",
      verify: "看到「有差异：4 条」和四种类型各 1 条，同目录下多出 核对结果.xlsx。",
      output: `银行流水： 12 条
公司账簿： 12 条
两边都有： 11 条
完全对上： 9 条
有差异： 4 条
   未入账（银行有、账簿无） 1 条
   漏记（账簿有、银行无） 1 条
   金额不一致 1 条
   摘要不一致 1 条

        日期         单号         差异类型  金额_银行   金额_账簿    差额 摘要_银行  摘要_账簿
2026-03-03 202603-002        金额不一致 3800.5 3800.51 -0.01  3月房租   3月房租
2026-03-11 202603-006        摘要不一致 1250.0 1250.00  0.00  员工报销   员工借款
2026-03-27 202603-012 未入账（银行有、账簿无）  899.0     NaN   NaN 平台服务费    NaN
2026-03-30 202603-013  漏记（账簿有、银行无）    NaN  460.00   NaN   NaN 办公用品采购

已导出：核对结果.xlsx
`
    },
    {
      t: "第 7 步：给 Excel 加格式，再读回来确认",
      goal: "给导出的表加表头底色、列宽和金额格式，并读回来验证内容没丢。",
      code: `import pandas as pd
from openpyxl import load_workbook
from openpyxl.styles import Font, Alignment, PatternFill

bank = pd.read_csv("bank.csv", encoding="utf-8-sig")
ledger = pd.read_csv("ledger.csv", encoding="utf-8-sig")


def to_money(s):
    """金额统一成数字：去空格、去千分位逗号，认不出来的变成 NaN"""
    return pd.to_numeric(
        s.astype(str).str.strip().str.replace(",", "", regex=False),
        errors="coerce",
    ).round(2)


bank["金额"] = to_money(bank["金额"])
ledger["金额"] = to_money(ledger["金额"])

merged = pd.merge(
    bank,
    ledger,
    left_on="流水号",
    right_on="凭证号",
    how="outer",
    indicator="核对情况",
    suffixes=("_银行", "_账簿"),
)
merged["差额"] = (merged["金额_银行"] - merged["金额_账簿"]).round(2)


def kind(row):
    """一行一行看：这行到底算哪种问题"""
    if row["核对情况"] == "left_only":
        return "未入账（银行有、账簿无）"
    if row["核对情况"] == "right_only":
        return "漏记（账簿有、银行无）"
    if row["差额"] != 0:
        return "金额不一致"
    if row["摘要_银行"] != row["摘要_账簿"]:
        return "摘要不一致"
    return "对上"


merged["差异类型"] = merged.apply(kind, axis=1)

result = merged[merged["差异类型"] != "对上"].copy()
result["日期"] = result["日期_银行"].fillna(result["日期_账簿"])
result["单号"] = result["流水号"].fillna(result["凭证号"])
out = result[["日期", "单号", "差异类型", "金额_银行", "金额_账簿", "差额", "摘要_银行", "摘要_账簿"]]
out = out.sort_values("日期")

out.to_excel("核对结果.xlsx", index=False)

wb = load_workbook("核对结果.xlsx")
ws = wb.active
ws.title = "差异明细"

for cell in ws[1]:
    cell.font = Font(bold=True, color="FFFFFF")
    cell.fill = PatternFill("solid", fgColor="44546A")
    cell.alignment = Alignment(horizontal="center")

for letter, width in zip("ABCDEFGH", [12, 14, 22, 12, 12, 10, 16, 16]):
    ws.column_dimensions[letter].width = width

for row in ws.iter_rows(min_row=2, min_col=4, max_col=6):
    for cell in row:
        cell.number_format = "0.00"

ws.freeze_panes = "A2"
wb.save("核对结果.xlsx")

back = pd.read_excel("核对结果.xlsx")
print("读回来的行数：", len(back), " 列数：", len(back.columns))
print("列名：", list(back.columns))
print(back.to_string(index=False))`,
      why: "直接 to_excel 出来的表能用但难用：列宽是默认值，中文被挤成一团，金额一会儿 3800.5 一会儿 1250.00。所以用 openpyxl 再打开补格式：表头加粗涂底色，金额列统一 0.00，冻结首行方便滚动。最后 read_excel 读回来打印——导出成功不等于内容正确，读回来核对行数和列名才算数。",
      pitfall: "openpyxl 改的是文件本身，改完必须 wb.save()，不 save 的话打开 Excel 还是旧样子。",
      verify: "读回 4 行 8 列，列名和明细跟第 6 步打印的完全一致。",
      output: `读回来的行数： 4  列数： 8
列名： ['日期', '单号', '差异类型', '金额_银行', '金额_账簿', '差额', '摘要_银行', '摘要_账簿']
        日期         单号         差异类型  金额_银行   金额_账簿    差额 摘要_银行  摘要_账簿
2026-03-03 202603-002        金额不一致 3800.5 3800.51 -0.01  3月房租   3月房租
2026-03-11 202603-006        摘要不一致 1250.0 1250.00  0.00  员工报销   员工借款
2026-03-27 202603-012 未入账（银行有、账簿无）  899.0     NaN   NaN 平台服务费    NaN
2026-03-30 202603-013  漏记（账簿有、银行无）    NaN  460.00   NaN   NaN 办公用品采购
`
    }
  ],
  deliver: "一个能在本地跑通的 核对.py：读 bank.csv 和 ledger.csv，自动找出 4 种差异，导出带格式的 核对结果.xlsx，并打印一份给同事看的差异汇总。换成下个月的数据照样能跑——这就是能写进简历的「真实项目」。",
  extend: [
    "把结论做成邮件或企业微信消息，每天定时跑完自动推给财务",
    "加一个「容差」参数：差额在 1 元以内只提示不报警，应对银行四舍五入",
    "把 CSV 输入换成 Excel 多工作表，支持一个工作簿里放多个月",
    "再加一层模糊匹配：按「日期 + 金额」对齐，把单号填错的情况也找出来"
  ]
};
