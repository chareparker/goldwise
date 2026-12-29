/**
 * 分类改名的兼容查找（v2.1 默认分类调整）
 *
 * v2.1 起全新安装的默认分类换了一批名字（水果零食→水果/零食、数码电器→家用电器、
 * 医疗健康→治疗费、休闲娱乐→休闲玩乐、水电煤气→水费/电费/燃气费），但**已有用户**
 * 的分类名保持原样不做自动迁移；CSV 里也可能带来旧分类名。这里维护一份
 * 「规范名 → 历史旧名」对照表，供 CSV 导入按名字查库时两边都能命中。
 */

export const legacyCategoryNames = {
  '家用电器': ['数码电器'],
  '治疗费': ['医疗健康'],
  '休闲玩乐': ['休闲娱乐'],
  '零食': ['水果零食'],
  '水费': ['水'],
  '电费': ['电'],
  '燃气费': ['煤气']
}

const norm = (s) => String(s ?? '').trim()

/** 把规范名补全为「自身 + 历史旧名 + 对应规范名」的候选列表（双向兼容） */
export function expandCategoryNames(name) {
  const n = norm(name)
  if (!n) return []
  const out = [n]
  for (const old of legacyCategoryNames[n] || []) {
    if (!out.includes(old)) out.push(old)
  }
  for (const [modern, olds] of Object.entries(legacyCategoryNames)) {
    if (olds.includes(n) && !out.includes(modern)) out.push(modern)
  }
  return out
}

export function isTopLevelCategory(c) {
  return !!c && (c.parent_id === null || c.parent_id === undefined || c.parent_id === 0)
}

function findCategory(categories, name, type, wantTop, parentId) {
  const n = norm(name)
  if (!n || !Array.isArray(categories)) return null
  const match = (c) => {
    if (!c || (type != null && c.type !== type)) return false
    if (wantTop) return isTopLevelCategory(c)
    if (isTopLevelCategory(c)) return false
    if (parentId != null && Number(c.parent_id) !== Number(parentId)) return false
    return true
  }
  // 规范名精确命中优先，找不到再按改名对照表找旧名/新名
  const exact = categories.find((c) => match(c) && norm(c.name) === n)
  if (exact) return exact
  const variants = expandCategoryNames(n).filter((v) => v !== n)
  if (variants.length === 0) return null
  return categories.find((c) => match(c) && variants.includes(norm(c.name))) || null
}

/** 查找二级分类（name 可为规范名或历史旧名）；parentId 传入时限定在某个一级分类下 */
export function findLeafCategory(categories, name, type, parentId = null) {
  return findCategory(categories, name, type, false, parentId)
}

/** 查找一级分类（name 可为规范名或历史旧名） */
export function findTopCategory(categories, name, type) {
  return findCategory(categories, name, type, true, null)
}
