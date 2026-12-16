/**
 * 流水列表排序
 *
 * 分期是在创建时一次性生成未来每一期流水的，直接按 datetime DESC 排，会把还没到期的
 * 分期顶到「今天」上面（打开流水先看到下个月 20 号的分期，今天的记录被挤到下面）。
 * 规则改成：
 *   1. 今天（含）之前：按时间倒序，最新在最上 —— 默认首屏就是今天；
 *   2. 今天之后（未到期的分期）：统一挪到列表末尾，按时间正序（最近的在前）。
 */
const pad = (n) => String(n).padStart(2, '0')

export const formatLocalDate = (date) => {
  const d = date instanceof Date ? date : new Date(date)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const getTodayStr = () => formatLocalDate(new Date())

// datetime 是定长的 'YYYY-MM-DD HH:mm:ss'，直接比字符串即可；
// 不依赖 new Date('YYYY-MM-DD HH:mm') —— 个别 WebView 对这种带空格的格式解析不稳定
const dayOf = (t) => String((t && t.datetime) || '').slice(0, 10)

export const isFutureTransaction = (t, today = getTodayStr()) => dayOf(t) > today

export const sortTransactionsForList = (list, today = getTodayStr()) => {
  const normal = []
  const future = []
  for (const t of list || []) {
    if (!t) continue
    if (isFutureTransaction(t, today)) future.push(t)
    else normal.push(t)
  }
  const dt = (t) => String(t.datetime || '')
  normal.sort((a, b) => (dt(a) < dt(b) ? 1 : dt(a) > dt(b) ? -1 : 0))
  future.sort((a, b) => (dt(a) > dt(b) ? 1 : dt(a) < dt(b) ? -1 : 0))
  return normal.concat(future)
}
