/**
 * 语音解析器单元测试
 * 运行: node tests/voice-parser.test.js
 */
import assert from 'node:assert'
import { parseVoice } from '../src/utils/voiceParser.js'

// 模拟运行时分类树（与 localDatabase 默认数据一致的核心部分）
const categories = [
  { id: 1, name: '工资收入', type: 'income', parent_id: null },
  { id: 2, name: '工资收入', type: 'income', parent_id: 1 },
  { id: 3, name: '奖金收入', type: 'income', parent_id: 1 },
  { id: 10, name: '餐饮美食', type: 'expense', parent_id: null },
  { id: 11, name: '早午晚餐', type: 'expense', parent_id: 10 },
  { id: 12, name: '水果零食', type: 'expense', parent_id: 10 },
  { id: 13, name: '腐败聚餐', type: 'expense', parent_id: 10 },
  { id: 14, name: '公共交通', type: 'expense', parent_id: null },
  { id: 15, name: '公交地铁', type: 'expense', parent_id: 14 },
  { id: 17, name: '打车租车', type: 'expense', parent_id: 14 },
  { id: 18, name: '私家车', type: 'expense', parent_id: null },
  { id: 20, name: '停车费', type: 'expense', parent_id: 18 },
  { id: 21, name: '充电', type: 'expense', parent_id: 18 },
  { id: 22, name: '维修保养', type: 'expense', parent_id: 18 },
  { id: 26, name: '数码电器', type: 'expense', parent_id: null },
  { id: 27, name: '数码装备', type: 'expense', parent_id: 26 },
  { id: 28, name: '日常购物', type: 'expense', parent_id: null },
  { id: 30, name: '书报杂志', type: 'expense', parent_id: 28 },
  { id: 33, name: '水电燃气', type: 'expense', parent_id: null },
  { id: 34, name: '水', type: 'expense', parent_id: 33 },
  { id: 36, name: '通讯网络', type: 'expense', parent_id: null },
  { id: 37, name: '手机费', type: 'expense', parent_id: 36 },
  { id: 38, name: '休闲娱乐', type: 'expense', parent_id: null },
  { id: 43, name: '电影', type: 'expense', parent_id: 38 },
  { id: 45, name: '医疗健康', type: 'expense', parent_id: null },
  { id: 46, name: '药品费', type: 'expense', parent_id: 45 },
  { id: 50, name: '快递邮寄', type: 'expense', parent_id: null },
  { id: 51, name: '邮寄费', type: 'expense', parent_id: 50 }
]

const accounts = [
  { id: 1, name: '现金' },
  { id: 2, name: '银行卡' },
  { id: 3, name: '支付宝' },
  { id: 4, name: '微信' }
]

const ctx = { categories, accounts, currentType: 'expense' }
let pass = 0
let fail = 0

function check(name, cond) {
  if (cond) {
    pass++
    console.log('  ✓', name)
  } else {
    fail++
    console.error('  ✗', name)
  }
}

// ============ 需求示例：早餐吃了包子15元 ============
console.log('\n[用例1] 早餐吃了包子十五元 → 早午晚餐/15/备注包子')
{
  const r = parseVoice('早餐吃了包子十五元', ctx)
  check('金额=15', r.amount === 15)
  check('分类=早午晚餐(二级)', r.category && r.category.name === '早午晚餐' && r.category.parentName === '餐饮美食')
  check('备注=包子', r.note === '包子')
  check('类型=expense', r.type === 'expense')
  check('filled 包含 amount/category/note', ['amount', 'category', 'note'].every((f) => r.filled.includes(f)))
}

console.log('\n[用例2] 用微信付了地铁票四块')
{
  const r = parseVoice('用微信付了地铁票四块', ctx)
  check('金额=4', r.amount === 4)
  check('分类=公交地铁', r.category && r.category.name === '公交地铁')
  check('账户=微信', r.accountName === '微信')
}

console.log('\n[用例3] 打车花了二十五块五')
{
  const r = parseVoice('打车花了二十五块五', ctx)
  check('金额=25.5', r.amount === 25.5)
  check('分类=打车租车', r.category && r.category.name === '打车租车')
}

console.log('\n[用例4] 手机分期24期每期600块每个月24号')
{
  const r = parseVoice('手机分期24期每期600块每个月24号', ctx)
  check('检测到分期', !!r.installment)
  check('期数=24', r.installment.periods === 24)
  check('每期=600', r.installment.amountPerPeriod === 600)
  check('还款日=24', r.installment.dayOfMonth === 24)
  check('分类=数码装备', r.category && r.category.name === '数码装备')
}

console.log('\n[用例5] 9000块分15期')
{
  const r = parseVoice('9000块分15期', ctx)
  check('检测到分期', !!r.installment)
  check('期数=15', r.installment.periods === 15)
}

console.log('\n[用例6] 昨天中午吃外卖花了三十')
{
  const r = parseVoice('昨天中午吃外卖花了三十', ctx)
  check('金额=30', r.amount === 30)
  check('分类=早午晚餐', r.category && r.category.name === '早午晚餐')
  check('时间 昨天', r.time && r.time.dateOffset === -1)
  check('时间 中午', r.time && r.time.timeOfDay === '12:00')
  // 口语里的分类词不再塞进备注（以前会把"外卖"记成备注）
  check('备注不残留分类词', r.note === null)
}

console.log('\n[用例7] 工资发了八千')
{
  const r = parseVoice('工资发了八千', ctx)
  check('类型=income', r.type === 'income')
  check('分类=工资收入', r.category && r.category.name === '工资收入')
}

console.log('\n[用例8] 没说明确内容保持不误判')
{
  const r = parseVoice('今天天气不错', ctx)
  check('不产生金额', r.amount === null)
  check('不产生分类', r.category === null)
}

console.log('\n[用例9] 中文数字大额：一百零八块')
{
  const r = parseVoice('买了本书一百零八块', ctx)
  check('金额=108', r.amount === 108)
  check('分类=书报杂志', r.category && r.category.name === '书报杂志')
}

console.log('\n[用例10] 电动车充电花了五十')
{
  const r = parseVoice('电动车充电花了五十', ctx)
  check('金额=50', r.amount === 50)
  check('分类=充电(私家车)', r.category && r.category.name === '充电')
}

console.log('\n[用例11] 带小数点且不说"元"（不能只取小数点以后）')
{
  const r1 = parseVoice('38.9早午晚餐', ctx)
  check('阿拉伯小数点 金额=38.9', r1.amount === 38.9)
  const r2 = parseVoice('早午晚餐三十八点九', ctx)
  check('中文"点"小数 金额=38.9', r2.amount === 38.9)
  check('不被截成 9', r2.amount !== 9)
  const r3 = parseVoice('38点9早午晚餐', ctx)
  check('阿拉伯数字+"点" 金额=38.9', r3.amount === 38.9)
  const r4 = parseVoice('早午晚餐三十八点九', ctx)
  check('备注不含数字残渣', r4.note === null || !/\d|点/.test(r4.note))
}

console.log('\n[用例12] "点"的时间读法不能被当成金额')
{
  check('八点二十 不产生金额', parseVoice('八点二十早午晚餐', ctx).amount === null)
  check('八点半 不产生金额', parseVoice('八点半吃早餐', ctx).amount === null)
  check('三点五十 不产生金额', parseVoice('三点五十早午晚餐', ctx).amount === null)
  check('36元八点早餐 金额=36', parseVoice('36元八点早餐', ctx).amount === 36)
  check('花了二十 仍取 20', parseVoice('八点半吃饭花了二十', ctx).amount === 20)
}

console.log('\n[用例13] 角分读法：19块8 不能只取 19、8 不能掉进备注')
{
  const r1 = parseVoice('花了19块8日用品', ctx)
  check('阿拉伯角分 金额=19.8', r1.amount === 19.8)
  check('8 不残留在备注', r1.note === '日用品')
  const r2 = parseVoice('花了十九块八日用品', ctx)
  check('中文角分 金额=19.8', r2.amount === 19.8)
  const r3 = parseVoice('25块5毛早餐', ctx)
  check('块+数字+毛 金额=25.5', r3.amount === 25.5)
  check('36元八点 仍是 36（时间不并进角分）', parseVoice('36元八点早餐', ctx).amount === 36)
  check('12块3号 仍是 12（日期不并进角分）', parseVoice('12块3号早餐', ctx).amount === 12)
}

console.log('\n[用例14] 角分连读 + 「幺/妖」读法（实机反馈）')
{
  // 反馈1：90块六毛八水果零食 曾被读成 90.6，剩下的"八"跑进备注
  const r1 = parseVoice('90块六毛八水果零食', ctx)
  check('90块六毛八 金额=90.68', r1.amount === 90.68)
  check('分类=水果零食', r1.category && r1.category.name === '水果零食')
  check('"八"不残留在备注', !/八/.test(r1.note || ''))

  check('九十块六毛八 金额=90.68', parseVoice('九十块六毛八水果零食', ctx).amount === 90.68)
  check('8毛6 金额=0.86', parseVoice('水果8毛6', ctx).amount === 0.86)
  check('12块3毛5 金额=12.35', parseVoice('早餐12块3毛5', ctx).amount === 12.35)
  check('90块六毛八分 金额=90.68', parseVoice('90块六毛八分水果零食', ctx).amount === 90.68)

  // 反馈2：妖零妖元午饭 没识别到 101
  const r2 = parseVoice('妖零妖元午饭', ctx)
  check('妖零妖元 金额=101', r2.amount === 101)
  check('分类=早午晚餐', r2.category && r2.category.name === '早午晚餐')
  check('幺零幺元 金额=101', parseVoice('幺零幺元午饭', ctx).amount === 101)
  check('一零一元 金额=101', parseVoice('一零一元午饭', ctx).amount === 101)
  check('两千零二十六块 仍是 2026', parseVoice('数码装备两千零二十六块', ctx).amount === 2026)
}

console.log('\n[用例15] 日期/钟点/量词不能当金额（阿拉伯写法与中文写法要一致）')
{
  // 只说了日期，没说金额
  check('24号交房租 不产生金额', parseVoice('24号交房租', ctx).amount === null)
  check('二十四号交房租 不产生金额', parseVoice('二十四号交房租', ctx).amount === null)
  check('今天12点吃饭 不产生金额', parseVoice('今天12点吃饭', ctx).amount === null)
  check('今天十二点吃饭 不产生金额', parseVoice('今天十二点吃饭', ctx).amount === null)
  check('2026年1月1日买菜 不产生金额', parseVoice('2026年1月1日买菜', ctx).amount === null)
  // 只说了数量，没说价钱
  check('买了3斤排骨 不产生金额', parseVoice('买了3斤排骨', ctx).amount === null)
  check('买了三斤排骨 不产生金额', parseVoice('买了三斤排骨', ctx).amount === null)
  // 真金额不能被一起排除掉
  check('24号交房租300块 金额=300', parseVoice('24号交房租300块', ctx).amount === 300)
  check('充了50话费 金额=50', parseVoice('充了50话费', ctx).amount === 50)
  check('花了30 金额=30', parseVoice('花了30', ctx).amount === 30)
  check('买了3件衣服一共200块 金额=200', parseVoice('买了3件衣服一共200块', ctx).amount === 200)
  check('今天12点吃饭 时间 12:00', parseVoice('今天12点吃饭', ctx).time.timeOfDay === '12:00')
}

console.log('\n[用例16] 实机反馈：块钱、口头禅、分类词不能落进备注')
{
  const r1 = parseVoice('比如早午晚餐6块钱', ctx)
  check('比如早午晚餐6块钱 金额=6', r1.amount === 6)
  check('分类=早午晚餐', r1.category && r1.category.name === '早午晚餐')
  check('备注不残留"比如/钱"', r1.note === null)
  check('filled 不含 note', !r1.filled.includes('note'))

  const r2 = parseVoice('早饭6块', ctx)
  check('早饭6块 金额=6', r2.amount === 6)
  check('分类=早午晚餐', r2.category && r2.category.name === '早午晚餐')
  check('备注不再记"早饭"', r2.note === null)

  const r3 = parseVoice('早饭包子6块钱', ctx)
  check('早饭包子6块钱 金额=6', r3.amount === 6)
  check('备注只留"包子"', r3.note === '包子')

  const r4 = parseVoice('早饭什么什么', ctx)
  check('分类=早午晚餐', r4.category && r4.category.name === '早午晚餐')
  check('备注不含"早饭"', r4.note === '什么什么')

  const r5 = parseVoice('中午吃饭6块钱', ctx)
  check('中午吃饭6块钱 金额=6', r5.amount === 6)
  check('分类=早午晚餐', r5.category && r5.category.name === '早午晚餐')
  check('备注不残留"饭/钱"', r5.note === null)
}

console.log('\n[用例17] 本地语义模型：自定义分类名也能靠历史备注学出来')
{
  const customCategories = [
    { id: 100, name: '我的餐饮', type: 'expense', parent_id: null },
    { id: 101, name: '干饭开销', type: 'expense', parent_id: 100 },
    { id: 102, name: '零食铺', type: 'expense', parent_id: 100 }
  ]
  const history = [
    { id: 1, category_id: 101, type: 'expense', amount: 12, note: '早饭', datetime: '2026-12-01 08:00:00' },
    { id: 2, category_id: 101, type: 'expense', amount: 18, note: '螺蛳粉', datetime: '2026-12-02 12:00:00' },
    { id: 4, category_id: 102, type: 'expense', amount: 9, note: '可乐', datetime: '2026-12-04 12:00:00' }
  ]
  const customCtx = { categories: customCategories, accounts, transactions: history }

  const r1 = parseVoice('早饭加个鸡蛋八块钱', customCtx)
  check('早饭加个鸡蛋 金额=8', r1.amount === 8)
  check('分类=干饭开销（语义模型）', r1.category && r1.category.name === '干饭开销')
  check('备注=加个鸡蛋（不包含分类词）', r1.note === '加个鸡蛋')

  const r2 = parseVoice('来份螺蛳粉十五块', customCtx)
  check('螺蛳粉 金额=15', r2.amount === 15)
  check('分类=干饭开销', r2.category && r2.category.name === '干饭开销')
  check('备注不残留分类词', r2.note === null)

  const r3 = parseVoice('点了杯可乐五块钱', customCtx)
  check('可乐 金额=5', r3.amount === 5)
  check('分类=零食铺', r3.category && r3.category.name === '零食铺')
  check('备注不残留量词残渣', r3.note === null)

  const r4 = parseVoice('今天天气不错', customCtx)
  check('普通闲聊不会误分类', r4.category === null)
}

console.log('\n[用例18] v2.1 新默认分类名能正常语音匹配（老名字仍兼容）')
{
  const freshCategories = [
    { id: 10, name: '餐饮美食', type: 'expense', parent_id: null },
    { id: 11, name: '早午晚餐', type: 'expense', parent_id: 10 },
    { id: 12, name: '水果', type: 'expense', parent_id: 10 },
    { id: 49, name: '零食', type: 'expense', parent_id: 10 },
    { id: 33, name: '水电燃气', type: 'expense', parent_id: null },
    { id: 34, name: '水费', type: 'expense', parent_id: 33 },
    { id: 35, name: '电费', type: 'expense', parent_id: 33 },
    { id: 36, name: '燃气费', type: 'expense', parent_id: 33 },
    { id: 45, name: '治疗费', type: 'expense', parent_id: null },
    { id: 47, name: '医疗保险', type: 'expense', parent_id: 45 },
    { id: 50, name: '休闲玩乐', type: 'expense', parent_id: null },
    { id: 51, name: '休闲玩乐', type: 'expense', parent_id: 50 }
  ]
  const freshCtx = { categories: freshCategories, accounts, currentType: 'expense' }
  const catOf = (text) => (parseVoice(text, freshCtx).category || {}).name

  check('买水果 → 水果', catOf('买水果花了二十块') === '水果')
  check('苹果 → 水果', catOf('苹果花了十块') === '水果')
  check('买零食 → 零食', catOf('买零食花了十五块') === '零食')
  check('奶茶 → 零食', catOf('奶茶花了十八块') === '零食')
  check('交水费 → 水费', catOf('交水费三十五块') === '水费')
  check('电费 → 电费', catOf('电费一百二十块') === '电费')
  check('天然气 → 燃气费', catOf('天然气五十块') === '燃气费')
  check('供暖费 → 燃气费', catOf('供暖费两千三百块') === '燃气费')
  check('一级分类「休闲玩乐」不参与匹配，落到二级「休闲玩乐」', (() => {
    const r = parseVoice('去网吧花了十块', freshCtx)
    return r.category && r.category.name === '休闲玩乐' && r.category.parentName === '休闲玩乐'
  })())
}

console.log(`\n结果: ${pass} 通过, ${fail} 失败`)
if (fail > 0) process.exit(1)
