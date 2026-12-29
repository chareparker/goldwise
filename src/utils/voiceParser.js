/**
 * 语音记账 - 文本解析器（纯 JS，可单测）
 *
 * 输入：识别文本 + 运行时上下文（分类树、账户列表）
 * 输出：可应用的字段变更，未识别到的字段保持 null（由调用方决定不动）
 *
 * 解析顺序（避免冲突）：
 *   1. 分期意图（优先消费"每期X元 / N期 / 每月X号"）
 *   2. 金额提取
 *   3. 时间词
 *   4. 收支类型判定
 *   5. 分类模糊匹配
 *   6. 账户匹配（账户名 / 别名 / 机构词根 模糊匹配，命中片段从备注中剔除）
 *   7. 备注生成（剔除已消费片段）
 */

import {
  categoryAliases,
  accountAliases,
  dateWords,
  timeOfDayWords,
  noteStopWords,
  incomeKeywords
} from '../config/voiceAliases.js'
import { classifyCategory } from './categoryClassifier.js'

// ---------------------------------------------------------------
// 归一化
// ---------------------------------------------------------------
const fullToHalf = (s) => s
  .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
  .replace(/[，。！？；：、（）《》【】"'`～·]/g, '')
  .replace(/\s+/g, '')

// ---------------------------------------------------------------
// 中文数字 → 数字
// ---------------------------------------------------------------
const CN_DIGITS = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 幺: 1, 妖: 1 }
// 数字连读时「1」常被读成「幺/妖」（妖零妖 = 101），所以这两个字也要算数字
const CN_NUM_RE = '[零一二两三四五六七八九十百千万点幺妖]'
// 数字后面跟着这些字时表示"不是金额"（八点、二十四号、三杯、两斤…）
const NON_MONEY_UNIT_CHARS = '点号个杯碗份期月日时秒岁斤克米天年周折人次张条只件套双台部瓶罐包袋盒箱位名头'
// 整十分钟形式：十/二十/四十五…，用于区分"八点二十（时间）"和"三十八点九（金额）"
const MINUTE_LIKE_RE = /^[一二三四五]?十[一二三四五六七八九]?$/
// "块/元"后面那一位数字（角分）的排除字：只有跟这些字连读才是时间/日期读法
// 例如"36元八点"的八是 8 点整而不是 8 角；而"19块8日常用品"的 8 就是 8 角
const ANGLE_EXCLUDE_CHARS = '点时分秒半钟号'
// 角分位上的数字，中英文都要认：19块8 = 十九块八 = 19.8
const ANGLE_DIGIT_CLASS = '\\d零一二三四五六七八九幺妖'

function cnToNumber(str) {
  if (!str) return NaN
  if (/^\d+(\.\d+)?$/.test(str)) return parseFloat(str)
  // 逐位读法：整串都是数字、没有"十百千万亿"这类位权字时按位拼接
  // 「一零一」「妖零妖」都是 101，而不是只取最后一位的 1
  if (str.length > 1 && !/[十百千万亿点]/.test(str)) {
    let digits = ''
    let allDigits = true
    for (const ch of str) {
      if (CN_DIGITS[ch] === undefined) { allDigits = false; break }
      digits += String(CN_DIGITS[ch])
    }
    if (allDigits) return parseInt(digits, 10)
  }
  const parts = str.split('点')
  let integer = 0
  let section = 0
  let number = 0
  for (const ch of parts[0]) {
    if (CN_DIGITS[ch] !== undefined) {
      number = CN_DIGITS[ch]
    } else if (ch === '十') {
      section += (number || 1) * 10
      number = 0
    } else if (ch === '百') {
      section += number * 100
      number = 0
    } else if (ch === '千') {
      section += number * 1000
      number = 0
    } else if (ch === '万') {
      integer += (section + number) * 10000
      section = 0
      number = 0
    } else if (ch === '亿') {
      integer = (integer + section + number) * 100000000
      section = 0
      number = 0
    }
  }
  integer += section + number
  if (parts.length > 1) {
    let decimal = 0
    let base = 0.1
    for (const ch of parts[1]) {
      if (CN_DIGITS[ch] !== undefined) {
        decimal += CN_DIGITS[ch] * base
        base /= 10
      }
    }
    return integer + decimal
  }
  return integer
}

// ---------------------------------------------------------------
// 金额提取
// ---------------------------------------------------------------
/** 角分位上的单个数字（中文或阿拉伯）取值：五 → 5、8 → 8 */
function angleDigit(ch) {
  return CN_DIGITS[ch] !== undefined ? CN_DIGITS[ch] : parseInt(ch, 10)
}

// "十二块五" → 12.5；"3块5" → 3.5；"十五元" → 15
function extractAmount(text) {
  const candidates = []

  // 模式1：中文数字 + 块/元，带角分：十二块五 / 二十五块五毛 / 九十块六毛八
  // 末尾的"角分"数字需排除后接时间/日期读法的情况，否则"36元八点"会被读成 36.8
  // 角后又跟一位就是"分"（六毛八 = 0.68），所以毛/角之后再挂一个可选数字
  const cnRe = new RegExp(`(${CN_NUM_RE}+)\\s*(块|元)(?:([${ANGLE_DIGIT_CLASS}])(?![${ANGLE_EXCLUDE_CHARS}])\\s*(毛|角)?(?:([${ANGLE_DIGIT_CLASS}])\\s*分?)?)?\\s*钱?`, 'g')
  let m
  while ((m = cnRe.exec(text)) !== null) {
    let v = cnToNumber(m[1])
    if (m[3]) v += angleDigit(m[3]) / 10 // 十二块五 = 12.5
    if (m[5]) v += angleDigit(m[5]) / 100 // 九十块六毛八 = 90.68
    candidates.push({ value: v, unit: true, priority: 2, index: m.index, length: m[0].length })
  }

  // 模式2：阿拉伯数字 + 单位：12.5元 / 15块 / 3块5 / 600块 / 90块六毛八
  const numRe = new RegExp(`(\\d+(?:\\.\\d{1,2})?)\\s*(元|块|毛|角)(?:([${ANGLE_DIGIT_CLASS}])(?![${ANGLE_EXCLUDE_CHARS}])\\s*(毛|角)?(?:([${ANGLE_DIGIT_CLASS}])\\s*分?)?)?\\s*钱?`, 'g')
  while ((m = numRe.exec(text)) !== null) {
    // 主单位本身就是"毛/角"时，后面跟的那位是"分"：8毛6 = 0.86
    const jiaoAsUnit = m[2] === '毛' || m[2] === '角'
    let v = parseFloat(m[1])
    if (jiaoAsUnit) v /= 10
    if (m[3]) v += angleDigit(m[3]) / (jiaoAsUnit ? 100 : 10)
    if (m[5]) v += angleDigit(m[5]) / 100
    candidates.push({ value: v, unit: true, priority: 2, index: m.index, length: m[0].length })
  }

  // 模式3：中文口语小数点（常说"三十八点九"而不带"元"）：三十八点九 / 十点五
  // "点"同时也是时钟量词（八点半 / 八点二十 / 十二点），所以整数部分 ≤ 23 且点后是
  // "分/半/钟/时"或整十分钟形式（十/二十/四十五）时判为时间，不当作金额
  const cnPointRe = /([零一二两三四五六七八九十百千万幺妖]+)点([零一二三四五六七八九十幺妖]{1,3})/g
  while ((m = cnPointRe.exec(text)) !== null) {
    const intPart = cnToNumber(m[1])
    const nextChar = text[m.index + m[0].length] || ''
    if (intPart <= 23 && (/[分半点钟秒时]/.test(nextChar) || MINUTE_LIKE_RE.test(m[2]))) continue
    const v = cnToNumber(`${m[1]}点${m[2]}`)
    if (v > 0 && v < 10000000) {
      candidates.push({ value: v, unit: true, priority: 1, index: m.index, length: m[0].length })
    }
  }

  // 模式4：阿拉伯数字 + "点"读法：38点9 / 8点5（8点20 这类整十分钟按时间处理）
  const arPointRe = /(\d{1,7})\s*点\s*(\d{1,2})/g
  while ((m = arPointRe.exec(text)) !== null) {
    const intPart = parseFloat(m[1])
    const nextChar = text[m.index + m[0].length] || ''
    if (intPart <= 23 && (/[分半点钟秒时]/.test(nextChar) || m[2].length === 2)) continue
    const v = parseFloat(`${m[1]}.${m[2]}`)
    if (v > 0 && v < 10000000) {
      candidates.push({ value: v, unit: true, priority: 1, index: m.index, length: m[0].length })
    }
  }

  // 模式5：中文数字紧跟金钱动词（无单位）：花了三十 / 发了八千 / 充了五十
  // 后接量词/时间单位时只有数量没有价钱："买了三斤排骨"不该记 3 元
  const verbRe = /(?:花了|用了|付了|买了|充了|交了|缴了|发了|消费|花费|付款|共|是|就)\s*([零一二两三四五六七八九十百千]+)/g
  while ((m = verbRe.exec(text)) !== null) {
    const next = text[m.index + m[0].length]
    if (next && NON_MONEY_UNIT_CHARS.includes(next)) continue
    const v = cnToNumber(m[1])
    if (v > 0 && v < 10000000) {
      candidates.push({ value: v, unit: true, priority: 1, index: m.index + m[0].lastIndexOf(m[1]), length: m[1].length })
    }
  }

  // 模式6：独立阿拉伯数字（兜底，排除"24号""12点""2026年"等时间/量词场景）
  const bareRe = /(\d+(?:\.\d{1,2})?)/g
  while ((m = bareRe.exec(text)) !== null) {
    if (text[m.index - 1] === '点') continue // "点"后面是小数位/分钟，不能单独当金额
    const next = text[m.index + m[0].length]
    if (next && NON_MONEY_UNIT_CHARS.includes(next)) continue // 与模式7同一套排除字，否则阿拉伯写法会被误判
    candidates.push({ value: parseFloat(m[1]), unit: false, priority: 0, index: m.index, length: m[0].length })
  }

  // 模式7：句中/句末的独立中文数字（"早餐民生二十六" / "民生二十六早餐" 都能取到 26）
  // 优先级最低，只在前几种都没命中时兜底；单个字只认句末，避免"统一""一起"被误判
  const cnBareRe = /([零一二两三四五六七八九十百千万幺妖]+)/g
  while ((m = cnBareRe.exec(text)) !== null) {
    const endIdx = m.index + m[1].length
    const next = text[endIdx]
    if (next && NON_MONEY_UNIT_CHARS.includes(next)) continue
    if (text[m.index - 1] === '点') continue // "点"后面的是小数位/分钟片段，不能单独当金额
    if (m[1].length < 2 && endIdx !== text.length) continue
    const v = cnToNumber(m[1])
    if (v > 0 && v < 10000000) {
      candidates.push({ value: v, unit: false, priority: -1, index: m.index, length: m[1].length })
    }
  }

  if (candidates.length === 0) return null

  // 优先级：显式单位(2) > 动词推断(1) > 裸数字(0)；显式组取最后一个，推断组取最大值
  const valid = candidates.filter((c) => c.value > 0 && c.value < 10000000)
  const bestPriority = Math.max(...valid.map((c) => c.priority))
  const group = valid.filter((c) => c.priority === bestPriority)
  const chosen = bestPriority === 2
    ? group[group.length - 1]
    : group.reduce((a, b) => (b.value > a.value ? b : a))
  if (!chosen) return null

  // 四舍五入到分
  const value = Math.round(chosen.value * 100) / 100
  return { value, index: chosen.index, length: chosen.length }
}

// ---------------------------------------------------------------
// 时间解析
// ---------------------------------------------------------------
// 时钟："八点" / "八点半" / "8点20分" / "十二点"
function extractClock(text) {
  const m = /(\d{1,2}|[零一二两三四五六七八九十]{1,3})\s*点(半|(\d{1,2})\s*分)?/.exec(text)
  if (!m) return null
  const h = /^\d+$/.test(m[1]) ? parseInt(m[1], 10) : cnToNumber(m[1])
  if (!(h >= 0 && h <= 23)) return null
  let min = 0
  if (m[2] === '半') min = 30
  else if (m[3]) min = parseInt(m[3], 10)
  if (!(min >= 0 && min <= 59)) min = 0
  return {
    hhmm: `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
    matchedText: m[0]
  }
}

function extractTime(text) {
  let dateOffset = null
  let timeOfDay = null
  const matchedWords = []
  for (const [word, offset] of Object.entries(dateWords)) {
    if (!text.includes(word)) continue
    if (dateOffset === null) dateOffset = offset
    matchedWords.push(word)
  }
  for (const [word, time] of Object.entries(timeOfDayWords)) {
    if (!text.includes(word)) continue
    if (timeOfDay === null) timeOfDay = time
    matchedWords.push(word)
  }
  if (timeOfDay === null) {
    const clock = extractClock(text)
    if (clock) {
      timeOfDay = clock.hhmm
      matchedWords.push(clock.matchedText)
    }
  }
  if (dateOffset === null && timeOfDay === null) return null
  return { dateOffset: dateOffset === null ? 0 : dateOffset, timeOfDay, matchedWords }
}

// ---------------------------------------------------------------
// 分类匹配
// ---------------------------------------------------------------
// 允许参与匹配的单字别名（过长别名如"水果""充电"分数更高，自动压过它们）
const SINGLE_CHAR_ALIASES = {
  '书': '书报杂志',
  '药': '药品费',
  // 「水/电」是老默认分类名，「水费/电费」是 v2.1 新默认分类名，两代都兼容
  '水': ['水', '水费'],
  '电': ['电', '电费'],
  '鞋': '鞋帽包包',
  '帽': '鞋帽包包'
}

function extractCategory(text, categories) {
  // 收集所有候选别名（静态表 + 用户自定义分类）
  const aliasMap = new Map() // alias -> { category, parentName, static, len, single }

  const addAlias = (category, parentName, alias, isStatic, isSingle = false) => {
    if (!alias) return
    if (alias.length < 2 && !isSingle) return
    aliasMap.set(alias, {
      category,
      parentName,
      static: isStatic,
      len: alias.length,
      single: isSingle
    })
  }

  // 遍历用户分类树，二级分类挂静态别名；自定义分类挂名称 + 尾词
  for (const cat of categories) {
    // 一级分类只做分组，流水必须落到二级分类上，所以一级分类名不参与匹配。
    // 否则「其他支出 100」会被记到一级分类，统计页看得到、按分类筛选却查不到
    if (!cat.parent_id) continue
    const parent = categories.find((c) => c.id === cat.parent_id) || null
    const parentName = parent ? parent.name : null

    // 该分类名在静态表中有别名则挂载
    if (categoryAliases[cat.name]) {
      for (const a of categoryAliases[cat.name]) {
        addAlias(cat, parentName, a, true)
      }
    }
    // 自定义分类：名称本身 + 尾词（>2字）
    addAlias(cat, parentName, cat.name, true)
    if (cat.name.length > 2) {
      addAlias(cat, parentName, cat.name.slice(-2), false)
    }
    // 单字白名单（同名分类可能有新旧两个名字，如「水」和「水费」）
    for (const [ch, catNames] of Object.entries(SINGLE_CHAR_ALIASES)) {
      const names = Array.isArray(catNames) ? catNames : [catNames]
      if (names.includes(cat.name)) addAlias(cat, parentName, ch, true, true)
    }
  }

  let best = null
  let bestScore = 0
  aliasMap.forEach((info, alias) => {
    const idx = text.indexOf(alias)
    if (idx === -1) return
    // 评分：别名长度 * 2 + 位置加分（越靠前越高）+ 静态别名加分
    let score = info.len * 2
    if (idx === 0) score += 4
    else if (idx <= 3) score += 2
    if (info.static) score += 1
    if (score > bestScore) {
      bestScore = score
      best = { ...info, matchedIndex: idx, matchedLen: info.len }
    }
  })

  // 阈值：双字别名 >= 4 分，单字别名 >= 3 分
  const threshold = best && best.single ? 3 : 4
  if (!best || bestScore < threshold) return null

  return {
    category: best.category,
    parentName: best.parentName,
    matchedText: text.substr(best.matchedIndex, best.matchedLen)
  }
}

// ---------------------------------------------------------------
// 账户匹配（支持模糊：词根匹配 + 卡片后缀归一）
// ---------------------------------------------------------------
// 卡片/机构后缀：用于从账户名中剥出"机构词根"（民生借记卡 → 民生）
const CARD_SUFFIX_RE = /(借记卡|储蓄卡|信用卡|银行卡|银行)$/
// 备注中需要剔除的通用卡片词
const CARD_WORD_LIST = ['借记卡', '储蓄卡', '信用卡', '银行卡', '银行']
// 卡片相关字符：用于把"民生 + 储蓄卡"这类完整口语短语整体消费掉
const CARD_CHARS = new Set(['借', '记', '储', '蓄', '信', '用', '银', '行', '卡'])

/** 逐层剥离卡片后缀，得到账户名的所有词根（招商银行储蓄卡 → ['招商银行', '招商']） */
function accountRoots(name) {
  const roots = []
  let cur = name
  for (let i = 0; i < 3; i++) {
    const next = cur.replace(CARD_SUFFIX_RE, '')
    if (next === cur) break
    cur = next
    if (cur.length >= 2) roots.push(cur)
  }
  return roots
}

/** 从 idx 起向右吞掉连续的卡片字符，返回用户实际说出的完整账户短语 */
function expandCardPhrase(text, idx, len) {
  let end = idx + len
  while (end < text.length && CARD_CHARS.has(text[end])) end++
  return text.slice(idx, end)
}

function extractAccount(text, accounts) {
  let best = null // { account, score, matched: [{ idx, key }] }

  for (const acc of accounts) {
    const aliasKeys = (accountAliases[acc.name] || []).filter((a) => a.length >= 2)
    const roots = accountRoots(acc.name)

    const keys = []
    if (acc.name.length >= 2) keys.push({ key: acc.name, kind: 'name' })
    for (const a of aliasKeys) {
      if (a !== acc.name) keys.push({ key: a, kind: 'alias' })
    }
    for (const r of roots) {
      if (r !== acc.name && !aliasKeys.includes(r)) keys.push({ key: r, kind: 'root' })
    }

    let score = 0
    const matched = []
    for (const { key, kind } of keys) {
      const idx = text.indexOf(key)
      if (idx === -1) continue
      const phrase = expandCardPhrase(text, idx, key.length)
      matched.push({ idx, key })
      // 分值：词根长度*2 + 命中账户全名加分 + 后面紧跟"卡/银行"等后缀再加分
      // （只说"民生"也能命中，同分时任取其一，不对用户再手动调整即可）
      score += key.length * 2 + (kind === 'name' ? 2 : 0) + (phrase.length > key.length ? 2 : 0)
    }

    if (score > 0 && (!best || score > best.score)) {
      best = { account: acc, score, matched }
    }
  }

  if (!best) return null

  // 备注需要剔除的账户相关文本：口语短语 + 账户名 + 词根 + 卡片词
  const texts = new Set()
  for (const m of best.matched) {
    texts.add(expandCardPhrase(text, m.idx, m.key.length))
  }
  texts.add(best.account.name)
  for (const r of accountRoots(best.account.name)) texts.add(r)
  for (const w of CARD_WORD_LIST) {
    if (text.includes(w)) texts.add(w)
  }
  return { account: best.account, matchedTexts: [...texts].filter(Boolean) }
}

// ---------------------------------------------------------------
// 收支类型
// ---------------------------------------------------------------
function extractType(text, categoryResult) {
  if (categoryResult && categoryResult.category) {
    return categoryResult.category.type === 'income' ? 'income' : 'expense'
  }
  for (const kw of incomeKeywords) {
    if (text.includes(kw)) return 'income'
  }
  return null // 保持当前
}

// ---------------------------------------------------------------
// 分期解析
// ---------------------------------------------------------------
function extractInstallment(text) {
  const hasSignal =
    /分期/.test(text) || /每期/.test(text) || /(?:分|还)\d+期/.test(text) || /期还/.test(text)
  if (!hasSignal) return null

  // 期数
  const periodRe = /(\d+|[零一二两三四五六七八九十百]+)\s*期/g
  let periods = null
  let m
  while ((m = periodRe.exec(text)) !== null) {
    if (/每期|首期/.test(m[0])) continue
    const v = cnToNumber(m[1])
    if (v > 1 && v <= 120) periods = v
  }

  // 每期金额
  let amountPerPeriod = null
  const perRe = /每期\s*((?:\d+(?:\.\d{1,2})?)|[零一二两三四五六七八九十百]+)\s*(块|元)/g
  while ((m = perRe.exec(text)) !== null) {
    amountPerPeriod = cnToNumber(m[1])
  }

  // 还款日
  let dayOfMonth = null
  const dayRe = /每?个?月\s*(\d{1,2})\s*号/g
  while ((m = dayRe.exec(text)) !== null) {
    const d = parseInt(m[1], 10)
    if (d >= 1 && d <= 31) dayOfMonth = d
  }
  if (dayOfMonth === null) {
    const simple = /(\d{1,2})\s*号/.exec(text)
    if (simple) {
      const d = parseInt(simple[1], 10)
      if (d >= 1 && d <= 31 && !/^\d+\s*期/.test(simple[0])) dayOfMonth = d
    }
  }

  if (!periods && !amountPerPeriod) return null

  return {
    periods: periods || null,
    amountPerPeriod: amountPerPeriod || null,
    dayOfMonth,
    recognized: true
  }
}

// ---------------------------------------------------------------
// 备注生成（剔除已消费片段）
// ---------------------------------------------------------------
function buildNote(text, consumed, categoryMatched) {
  let t = text
  // 先剔除已消费片段（金额含「块钱」、账户、时间等），长的先删避免留下残字
  const pieces = [...new Set(consumed.filter(Boolean))].sort((a, b) => b.length - a.length)
  for (const piece of pieces) {
    t = t.split(piece).join('')
  }
  // 分类命中词（口语里说出的分类词）不是备注：先把它删掉。
  // 不同别名各自保留：例如「早餐吃了包子」删掉「早餐」后「包子」仍是备注
  if (categoryMatched) {
    t = t.split(categoryMatched).join('')
  }
  // 剔除停用词/口头禅（从长到短）
  const sorted = [...noteStopWords].sort((a, b) => b.length - a.length)
  for (const w of sorted) {
    if (w === '了' || w === '的') continue // 避免误删正常内容
    t = t.split(w).join('')
  }
  // 去掉首尾语气词与标点
  t = t.replace(/^[\s嗯呃啊哦噢，。,.!?！？]+/, '').replace(/[\s嗯呃啊哦噢，。,.!?！？]+$/, '')
  // 剔除开头动词/残留符号
  t = t.replace(/^(花了|用了|用|买了|吃了|喝了|付了|付|买|吃|喝|给|交|充|缴|点了|叫了|来份|来杯|来碗|来个|来|打车|充值|订了|订|发了|赚了|收到|记了|记)/, '').trim()
  t = t.replace(/^[\s\d.,，。、]+/, '').trim()
  // 只剩量词/虚词残渣时不记备注（"点了杯可乐" → 可乐被分类消费后剩"杯"）
  if (/^[\s个杯碗份瓶袋盒张支根只件套双台部罐包斤克米升本条目位块元]+$/.test(t)) t = ''
  // 删完之后什么都不剩就不要再把分类词塞回备注（以前 "早饭6块" 会把"早饭"记成备注）
  return t || null
}

// ---------------------------------------------------------------
// 主入口
// ---------------------------------------------------------------
export function parseVoice(rawText, context = {}) {
  const text = fullToHalf(rawText)
  const { categories = [], accounts = [] } = context

  // 1. 分期
  const installment = extractInstallment(text)

  // 2. 金额（分期时"每期X元"已被消费为分期信息，不当作单笔金额）
  let amountResult = null
  if (!installment) {
    amountResult = extractAmount(text)
  }

  // 3. 时间
  const time = extractTime(text)

  // 4. 分类：先走内置口语别名规则；没命中时再用端侧语义模型
  //    （学习用户历史备注 + 分类名/别名向量，能接住自定义分类名和口语说法）
  let categoryResult = extractCategory(text, categories)
  if (!categoryResult) {
    categoryResult = classifyCategory(text, categories, { transactions: context.transactions || [] })
  }

  // 5. 类型
  const type = extractType(text, categoryResult) || (installment ? 'expense' : null)

  // 6. 账户（返回账户 + 需要从备注中剔除的口语短语）
  const accountResult = extractAccount(text, accounts)
  const account = accountResult ? accountResult.account : null

  // 7. 备注（收集消费片段；分类命中词单独处理以支持"移除后为空则保留"）
  const consumed = []
  if (amountResult && !installment) consumed.push(text.substr(amountResult.index, amountResult.length))
  if (accountResult) consumed.push(...accountResult.matchedTexts)
  if (installment) {
    const matches = text.match(/\d+\s*期|每期\s*[\d零一二两三四五六七八九十百]+\s*(?:块|元)|每?个?月\s*\d+\s*号/g) || []
    consumed.push(...matches)
  }
  if (time) consumed.push(...time.matchedWords)
  const note = installment
    ? null
    : buildNote(text, consumed, categoryResult ? categoryResult.matchedText : null)

  const filled = []
  if (amountResult) filled.push('amount')
  if (categoryResult) filled.push('category')
  if (account) filled.push('account')
  if (time) filled.push('time')
  if (note) filled.push('note')
  if (installment) filled.push('installment')

  return {
    rawText,
    text,
    type,
    amount: amountResult ? amountResult.value : null,
    category: categoryResult
      ? { id: categoryResult.category.id, name: categoryResult.category.name, parentName: categoryResult.parentName }
      : null,
    accountId: account ? account.id : null,
    accountName: account ? account.name : null,
    note,
    time,
    installment,
    filled
  }
}
