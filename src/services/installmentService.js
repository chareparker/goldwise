/**
 * 分期服务 - 分期组 CRUD 与排期
 *
 * 存储：
 *   - 分期组元数据 → localStorage['goldwise_installments']（随备份导出/还原）
 *   - 每期交易 → 普通 transaction，带 installment_id 字段 + 备注"名称·第N期/共M期"
 */
import dayjs from 'dayjs'
import { request } from '../utils/request'

const STORAGE_KEY = 'goldwise_installments'

function loadGroups() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  } catch (e) {
    return []
  }
}

function saveGroups(groups) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(groups))
}

/** 计算每期日期列表 */
export function buildSchedule(startDate, periods, dayOfMonth) {
  const dates = []
  const day = Math.min(dayOfMonth || new Date().getDate(), 28) // 避免 2 月溢出
  for (let i = 0; i < periods; i++) {
    const d = dayjs(startDate).add(i, 'month')
    let target
    if (i === 0) {
      target = d.date(day)
      if (target.isBefore(dayjs(startDate).startOf('day'))) {
        target = target.add(1, 'month')
      }
    } else {
      target = d.date(Math.min(day, d.daysInMonth()))
    }
    dates.push(target.format('YYYY-MM-DD'))
  }
  return dates
}

/**
 * 创建分期：批量生成每期交易
 * @param {Object} input { name, categoryId, accountId, amountPerPeriod, periods, dayOfMonth, startDate, type }
 */
export async function createInstallment(input) {
  const groups = loadGroups()
  const id = Date.now()
  const hour = input.hour != null ? Number(input.hour) : 9
  const minute = input.minute != null ? Number(input.minute) : 0
  const pad = (n) => String(n).padStart(2, '0')
  const timeStr = `${pad(hour)}:${pad(minute)}:00`
  const group = {
    id,
    name: input.name || '分期',
    categoryId: input.categoryId || null,
    accountId: input.accountId || null,
    amountPerPeriod: input.amountPerPeriod,
    periods: input.periods,
    dayOfMonth: input.dayOfMonth || new Date().getDate(),
    hour,
    minute,
    startDate: input.startDate || dayjs().format('YYYY-MM-DD'),
    type: input.type || 'expense',
    createdAt: new Date().toISOString(),
    transactionIds: []
  }

  const dates = buildSchedule(group.startDate, group.periods, group.dayOfMonth)
  const txIds = []

  await request.beginBatch()
  try {
    for (let i = 0; i < dates.length; i++) {
      const res = await request.post('/transactions', {
        type: group.type,
        amount: group.amountPerPeriod,
        category_id: group.categoryId,
        account_id: group.accountId,
        datetime: dayjs(dates[i]).format('YYYY-MM-DD') + ' ' + timeStr,
        note: `${group.name}·第${i + 1}期/共${group.periods}期`,
        installment_id: id
      })
      txIds.push(res.id)
    }
  } catch (e) {
    await request.endBatch().catch(() => {})
    throw e
  }
  await request.endBatch()

  group.transactionIds = txIds
  groups.push(group)
  saveGroups(groups)
  return group
}

export function listInstallments() {
  return loadGroups()
}

/** 删除整组分期（含其所有交易） */
export async function removeInstallment(groupId) {
  const groups = loadGroups()
  const group = groups.find((g) => g.id === groupId)
  if (!group) return false

  await request.beginBatch()
  try {
    for (const txId of group.transactionIds || []) {
      try {
        await request.delete(`/transactions/${txId}`)
      } catch (e) { /* 单条删除失败不阻断 */ }
    }
  } finally {
    await request.endBatch().catch(() => {})
  }

  saveGroups(groups.filter((g) => g.id !== groupId))
  return true
}

export function getInstallmentById(groupId) {
  return loadGroups().find((g) => g.id === groupId) || null
}
