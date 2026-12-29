/**
 * 取最近使用过的分类 id（按最近一次记账的时间倒序）
 * 页面会再用当前收支类型过滤后取前 6 个展示在分类选择最上方
 */
const parseTime = (value) => {
  if (!value) return NaN
  const t = Date.parse(String(value).replace(' ', 'T'))
  return Number.isFinite(t) ? t : NaN
}

export function getRecentCategoryIds(transactions = []) {
  if (!Array.isArray(transactions)) return []
  const latestByCat = new Map()
  for (const tx of transactions) {
    if (!tx || tx.category_id == null) continue
    const catId = Number(tx.category_id)
    if (!Number.isFinite(catId)) continue
    // created_at 是"什么时候记的这笔"：补记昨天的账、未来分期都不影响近期使用的判断
    const created = parseTime(tx.created_at)
    const occurred = parseTime(tx.datetime)
    const time = Number.isFinite(created) ? created : (Number.isFinite(occurred) ? occurred : 0)
    const prev = latestByCat.get(catId)
    if (prev === undefined || time > prev) latestByCat.set(catId, time)
  }
  return [...latestByCat.entries()]
    .sort((a, b) => (b[1] - a[1]) || (a[0] - b[0]))
    .map(([id]) => id)
}
