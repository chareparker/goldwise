/**
 * 流水列表排序
 *
 * 统一按 datetime 倒序（最新的在最上），不做任何「未来记录挪到底部」的特殊处理：
 * 未到期的分期也是真实流水，直接按时间排在今天上方，往上滑就能看到，
 * 不能因为默认首屏定位到今天就把它们藏到列表末尾（那样翻到底也未必找得到）。
 * 「打开先看到今天」由页面负责：渲染完列表后滚动到今天所在的日期分隔条（见 Transactions.vue）。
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

export const sortTransactionsForList = (list) => {
  const dt = (t) => String(t.datetime || '')
  return (list || [])
    .filter(Boolean)
    .sort((a, b) => (dt(a) < dt(b) ? 1 : dt(a) > dt(b) ? -1 : 0))
}
