/**
 * 记账周期（账期）工具
 *
 * 账期起始日存在 localStorage 的 cycleStartDay 里（设置页维护）。
 * 起始日为 1 时就是自然月；大于 1 时，一个账期是「本月 N 日 ~ 次月 N-1 日」，
 * 例如起始日 11 → 11/11 ~ 12/10。
 *
 * 这里全部用「本地时间的年月日」做纯算术，不经过 Date 的 setMonth/日期溢出，
 * 所以 31 日这种起始日遇到 2 月会自动收敛到当月最后一天，不会滚到 3 月。
 */

const pad = (n) => String(n).padStart(2, '0')

const parseDate = (value) => {
  const s = String(value || '')
  if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return null
  const year = Number(s.slice(0, 4))
  const month = Number(s.slice(5, 7))
  const day = Number(s.slice(8, 10))
  if (!year || !month || !day) return null
  return { year, month, day }
}

export const formatDateValue = (year, month, day) => `${year}-${pad(month)}-${pad(day)}`

// 起始日超过当月天数时收敛到当月最后一天（31 日 → 2 月 28/29 日）
export const clampCycleDay = (year, month, startDay) => {
  const daysInMonth = new Date(year, month, 0).getDate()
  return Math.min(Math.max(1, startDay || 1), daysInMonth)
}

// 相对 (year, month) 前后移动 monthDelta 个月，返回 { year, month }
const shiftMonth = (year, month, monthDelta) => {
  const index = year * 12 + (month - 1) + monthDelta
  return { year: Math.floor(index / 12), month: (index % 12) + 1 }
}

export const shiftCycleMonth = shiftMonth

/**
 * 某个日期属于哪个账期
 * @returns {{ key: string, start: string, end: string, startYear: number, startMonth: number }}
 *   key 用账期起始月份表示，例如起始日 11 的 2026-11 账期是 2026-11-11 ~ 2026-12-10
 */
export const getCycleRange = (value, startDay = 1) => {
  const parsed = parseDate(value)
  const date = parsed || (() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() }
  })()
  const cycleDay = Math.max(1, startDay || 1)

  const thisMonthDay = clampCycleDay(date.year, date.month, cycleDay)
  const start = date.day >= thisMonthDay
    ? { year: date.year, month: date.month }
    : shiftMonth(date.year, date.month, -1)

  const startDate = clampCycleDay(start.year, start.month, cycleDay)
  const next = shiftMonth(start.year, start.month, 1)
  const nextStartDate = clampCycleDay(next.year, next.month, cycleDay)
  // 结束日 = 下一个账期起始日的前一天；起始日为 1 时即当月最后一天
  const end = new Date(next.year, next.month - 1, nextStartDate - 1)

  return {
    key: `${start.year}-${pad(start.month)}`,
    start: formatDateValue(start.year, start.month, startDate),
    end: formatDateValue(end.getFullYear(), end.getMonth() + 1, end.getDate()),
    startYear: start.year,
    startMonth: start.month
  }
}

// 只取账期 key（趋势图分桶用，避免每笔流水都造 Date 对象）
export const getCycleKey = (value, startDay = 1) => {
  const parsed = parseDate(value)
  if (!parsed) return null
  const cycleDay = Math.max(1, startDay || 1)
  if (parsed.day >= clampCycleDay(parsed.year, parsed.month, cycleDay)) {
    return `${parsed.year}-${pad(parsed.month)}`
  }
  const prev = shiftMonth(parsed.year, parsed.month, -1)
  return `${prev.year}-${pad(prev.month)}`
}

// 账期起始月份 → 该月第 N 个账期的完整区间
export const getCycleRangeByMonth = (year, month, startDay = 1) => {
  const startDate = clampCycleDay(year, month, startDay)
  const next = shiftMonth(year, month, 1)
  const nextStartDate = clampCycleDay(next.year, next.month, startDay)
  const end = new Date(next.year, next.month - 1, nextStartDate - 1)
  return {
    key: `${year}-${pad(month)}`,
    start: formatDateValue(year, month, startDate),
    end: formatDateValue(end.getFullYear(), end.getMonth() + 1, end.getDate()),
    startYear: year,
    startMonth: month
  }
}

// 起始日 > 1 时横轴用「月/日」更直观（11/11），自然月沿用原来的「月」
export const formatCycleLabel = (year, month, startDay = 1) => {
  if (startDay === 1) return pad(month)
  return `${month}/${clampCycleDay(year, month, startDay)}`
}
