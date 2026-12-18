/**
 * 语音记账 - 本地分类语义模型（完全离线，不上传任何文本）
 *
 * 每个二级分类会被编码成一组「语义原型」：
 *   1. 分类名、内置口语别名（voiceAliases.js）
 *   2. 用户自己历史流水里记在该分类下的备注（端侧个性化学习）
 *
 * 模型用字符 1/2-gram 特征 + IDF 把原型编码成向量；识别时对语句滑动取词，
 * 与原型向量算余弦相似度，取置信度最高且至少共享一个二字片段的分类。
 * 只有规则别名完全没命中时才会走到这里，返回的 matchedText 会从备注里剔除，
 * 避免把用户口中的分类词当成备注记下来。
 */
import { categoryAliases } from '../config/voiceAliases.js'

const UNIGRAM_WEIGHT = 0.35
const MAX_WINDOW_LEN = 6
const MIN_TERM_LEN = 2
const MAX_TERM_LEN = 10
const MAX_HISTORY_TERMS_PER_CATEGORY = 120
// 余弦相似度阈值：太低容易把普通句子误分类，太高会漏掉口语说法
const MATCH_THRESHOLD = 0.56

const normalize = (s) => String(s || '').toLowerCase().replace(/[^\u4e00-\u9fffa-z]/g, '')
const isCjkOrLetter = (ch) => /[\u4e00-\u9fffa-zA-Z]/.test(ch)

/** 把一段文字拆成 unigram / bigram 特征权重 */
function tokenFeatures(str) {
  const chars = [...normalize(str)]
  const feats = new Map()
  const add = (key, w) => feats.set(key, (feats.get(key) || 0) + w)
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i]
    if (!isCjkOrLetter(c)) continue
    add('u:' + c, UNIGRAM_WEIGHT)
    if (i + 1 < chars.length) {
      const c2 = chars[i + 1]
      if (isCjkOrLetter(c2)) add('b:' + c + c2, 1)
    }
  }
  return feats
}

/**
 * 构建分类语义模型（按 categories / transactions 轻量缓存）
 * @param {Array} categories 分类树
 * @param {Array} transactions 历史流水，用于学习备注→分类
 */
export function buildCategoryModel(categories = [], transactions = []) {
  const list = Array.isArray(categories) ? categories : []
  const protoByCat = new Map()

  for (const cat of list) {
    if (!cat || cat.id == null) continue
    // 和规则匹配一致：只落到有父分类的二级/子分类上
    if (!cat.parent_id) continue
    const parent = list.find((c) => Number(c.id) === Number(cat.parent_id)) || null
    const entries = []
    const seen = new Set()
    const addEntry = (text, kind) => {
      const clean = normalize(text)
      if (clean.length < MIN_TERM_LEN || clean.length > MAX_TERM_LEN) return
      const dedupeKey = clean
      if (seen.has(dedupeKey)) return
      seen.add(dedupeKey)
      entries.push({ text: clean, kind })
    }

    // 分类名本身（权重最高的语义原型）
    addEntry(cat.name, 'name')
    // 静态口语别名
    const aliases = categoryAliases[cat.name] || []
    for (const alias of aliases) addEntry(alias, 'alias')
    // 长分类名的尾词（例如"数码装备"→"装备"），与原有规则保持一致
    if (cat.name && cat.name.length > 2) addEntry(cat.name.slice(-2), 'alias')

    protoByCat.set(Number(cat.id), {
      category: cat,
      parentName: parent ? parent.name : null,
      entries
    })
  }

  // 学习历史备注：把用户记过的备注挂到对应分类上（同一备注重复次数越多越可信）
  const historyCounts = new Map() // catId -> Map<cleanNote, count>
  if (Array.isArray(transactions)) {
    for (const tx of transactions) {
      if (!tx || tx.category_id == null) continue
      const catId = Number(tx.category_id)
      if (!protoByCat.has(catId)) continue
      const note = normalize(tx.note)
      if (note.length < MIN_TERM_LEN || note.length > MAX_TERM_LEN) continue
      if (/^\d+$/.test(note)) continue
      let bucket = historyCounts.get(catId)
      if (!bucket) { bucket = new Map(); historyCounts.set(catId, bucket) }
      bucket.set(note, (bucket.get(note) || 0) + 1)
    }
  }
  for (const [catId, bucket] of historyCounts) {
    const proto = protoByCat.get(catId)
    const seen = new Set(proto.entries.map((e) => e.text))
    const newest = [...bucket.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, MAX_HISTORY_TERMS_PER_CATEGORY)
    for (const [note, count] of newest) {
      if (seen.has(note)) continue
      seen.add(note)
      proto.entries.push({ text: note, kind: count >= 2 ? 'history-strong' : 'history' })
    }
  }

  const terms = []
  const df = new Map() // feature -> Set<catId>

  for (const [catId, proto] of protoByCat) {
    for (const entry of proto.entries) {
      const raw = tokenFeatures(entry.text)
      if (raw.size === 0) continue
      const term = {
        catId,
        text: entry.text,
        kind: entry.kind,
        raw,
        features: new Map(),
        norm: 0
      }
      terms.push(term)
      for (const feature of raw.keys()) {
        let set = df.get(feature)
        if (!set) { set = new Set(); df.set(feature, set) }
        set.add(catId)
      }
    }
  }

  const categoryCount = Math.max(1, protoByCat.size)
  const idf = new Map()
  for (const [feature, set] of df) {
    idf.set(feature, Math.log((categoryCount + 1) / (set.size + 0.5)) + 0.25)
  }
  // 没见过的特征也参与查询向量的模长：窗口里多带的无关注释/语气词
  // 会稀释相似度，避免"来份螺蛳粉十"这种大窗口和"螺蛳粉"同分
  const UNKNOWN_IDF = Math.log(categoryCount + 1) + 0.25

  const index = new Map() // feature -> [{ tid, w }]
  terms.forEach((term, tid) => {
    let normSq = 0
    for (const [feature, w] of term.raw) {
      const v = w * (idf.get(feature) || 0)
      if (v <= 0) continue
      term.features.set(feature, v)
      normSq += v * v
    }
    term.norm = Math.sqrt(normSq) || 1
    for (const [feature, v] of term.features) {
      const w = v / term.norm
      let bucket = index.get(feature)
      if (!bucket) { bucket = []; index.set(feature, bucket) }
      bucket.push({ tid, w })
    }
  })

  return { protoByCat, terms, index, idf, unknownIdf: UNKNOWN_IDF }
}

let cachedModel = null
function getCategoryModel(categories, transactions) {
  const txLen = Array.isArray(transactions) ? transactions.length : 0
  if (
    cachedModel &&
    cachedModel.categories === categories &&
    cachedModel.transactions === transactions &&
    cachedModel.txLen === txLen
  ) {
    return cachedModel.model
  }
  const model = buildCategoryModel(categories, transactions)
  cachedModel = { categories, transactions, txLen, model }
  return model
}

/**
 * 用本地语义模型判断一句话里的分类
 * @returns {{category, parentName, matchedText, score, source} | null}
 */
export function classifyCategory(text, categories = [], options = {}) {
  const model = getCategoryModel(categories, options.transactions || [])
  if (model.index.size === 0) return null

  const clean = normalize(text)
  if (clean.length < MIN_TERM_LEN) return null

  let best = null

  const scoreWindow = (windowText, removeText) => {
    const raw = tokenFeatures(windowText)
    if (raw.size === 0) return
    const qFeatures = []
    let qNormSq = 0
    for (const [feature, w] of raw) {
      const v = w * (model.idf.get(feature) || model.unknownIdf)
      qNormSq += v * v
      if (!model.index.has(feature)) continue
      qFeatures.push([feature, v])
    }
    if (qNormSq === 0 || qFeatures.length === 0) return
    const qNorm = Math.sqrt(qNormSq)

    const dots = new Map()
    const bigramHit = new Set()
    for (const [feature, v] of qFeatures) {
      const isBigram = feature.startsWith('b:')
      for (const { tid, w } of model.index.get(feature)) {
        dots.set(tid, (dots.get(tid) || 0) + v * w)
        if (isBigram) bigramHit.add(tid)
      }
    }
    for (const [tid, dot] of dots) {
      // 至少共享一个二字片段，避免只靠零散单字误匹配（"天气" 命中"天然气"）
      if (!bigramHit.has(tid)) continue
      const score = dot / qNorm
      if (score < MATCH_THRESHOLD) continue
      if (!best || score > best.score + 1e-6) {
        best = { tid, score, matchedText: removeText }
      }
    }
  }

  // 滑动窗口：窗口长度 2..6，尝试覆盖常见分类词/口语短语
  const maxLen = Math.min(MAX_WINDOW_LEN, clean.length)
  for (let len = maxLen; len >= MIN_TERM_LEN; len--) {
    for (let start = 0; start + len <= clean.length; start++) {
      const windowText = clean.slice(start, start + len)
      scoreWindow(windowText, windowText)
    }
  }
  // 整句也作为候选（短句本身就是分类词时更稳）
  if (clean.length > maxLen) scoreWindow(clean, clean)

  if (!best) return null
  const proto = model.protoByCat.get(model.terms[best.tid].catId)
  if (!proto) return null
  return {
    category: proto.category,
    parentName: proto.parentName,
    matchedText: best.matchedText,
    score: best.score,
    source: 'local-model'
  }
}
