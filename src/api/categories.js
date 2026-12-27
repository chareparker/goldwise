import { databaseService } from './db.js'

// GET /categories
export const listCategories = async (params) => {
  const result = await databaseService.query('SELECT * FROM categories ORDER BY sort_order, id')
  return result.values || []
}

// POST /categories - 添加新分类
export const createCategory = async (data) => {
  const allCategories = databaseService.data.categories || []
  const maxSort = allCategories.reduce((max, c) => Math.max(max, c.sort_order || 0), 0)
  const nextSort = maxSort + 1
  const result = await databaseService.execute(
    `INSERT INTO categories (name, type, parent_id, icon, custom_icon, color, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.name,
      data.type,
      data.parent_id,
      data.icon || '',
      data.custom_icon || '',
      data.color || '#666666',
      data.sort_order || nextSort,
      new Date().toISOString(),
      new Date().toISOString()
    ]
  )
  return { id: result.insertId, ...data }
}

// PUT /categories/:id - 更新分类
export const updateCategory = async (id, data) => {
  // 确保 id 是有效数字（处理字符串 ID 和无效值）
  let numericId;
  if (typeof id === 'number' && !isNaN(id)) {
    numericId = id;
  } else if (typeof id === 'string' && /^\d+$/.test(id)) {
    numericId = parseInt(id);
  } else {
    console.error('无效的分类 ID:', id);
    throw new Error(`无效的分类 ID: ${id}`);
  }
  
  await databaseService.execute(
    `UPDATE categories SET name = ?, type = ?, parent_id = ?, icon = ?, custom_icon = ?, color = ?, sort_order = ?, updated_at = ? WHERE id = ?`,
    [
      data.name,
      data.type,
      data.parent_id,
      data.icon || '',
      data.custom_icon || '',
      data.color,
      data.sort_order,
      new Date().toISOString(),
      numericId
    ]
  )
  return { id: numericId, ...data }
}

// DELETE /categories/:id - 删除分类
export const deleteCategory = async (id) => {
  await databaseService.execute('DELETE FROM categories WHERE id = ?', [id])
  return { success: true }
}

// POST /categories/reset - 重置分类数据
export const resetCategories = async () => {
  // 重置为默认分类
  await databaseService.initDefaultData()
  return { success: true, message: '分类数据已重置' }
}

// POST /categories/:id/move - 移动分类（排序）
export const moveCategory = async (data) => {
  const { id, direction } = data
  const type = data.type
  
  // 获取同类型的所有父分类（只筛选 parent_id IS NULL）
  const result = await databaseService.query(
    'SELECT * FROM categories WHERE type = ? AND parent_id IS NULL ORDER BY sort_order ASC',
    [type]
  )
  const categories = result.values || []
  
  if (categories.length <= 1) {
    return { message: '无需移动' }
  }
  
  const index = categories.findIndex(c => c.id === parseInt(id))
  
  if (index === -1) {
    throw new Error('分类未找到')
  }
  
  let newIndex
  
  switch (direction) {
    case 'up':
      newIndex = Math.max(0, index - 1)
      break
    case 'down':
      newIndex = Math.min(categories.length - 1, index + 1)
      break
    case 'top':
      newIndex = 0
      break
    case 'bottom':
      newIndex = categories.length - 1
      break
    default:
      throw new Error('无效的移动方向')
  }
  
  if (newIndex === index) {
    return { message: '无需移动' }
  }
  
  // 保存要更新的值（在修改数组之前）
  const sortOrderForIndex = categories[newIndex].sort_order
  const sortOrderForNewIndex = categories[index].sort_order
  const idForIndex = categories[index].id
  const idForNewIndex = categories[newIndex].id
  
  // 交换排序值（仅用于内存中的数组排序，不实际更新数据库）
  const temp = categories[index].sort_order
  categories[index].sort_order = categories[newIndex].sort_order
  categories[newIndex].sort_order = temp
  
  // 更新数据库：使用保存的值
  await databaseService.execute(
    'UPDATE categories SET sort_order = ? WHERE id = ?',
    [sortOrderForIndex, idForIndex]
  )
  
  await databaseService.execute(
    'UPDATE categories SET sort_order = ? WHERE id = ?',
    [sortOrderForNewIndex, idForNewIndex]
  )
  
  return { message: '排序更新成功' }
}

// POST /categories/child/:id/move - 移动子分类（排序）
export const moveChildCategory = async (data) => {
  const { id, direction, parent_id } = data
  
  
  // 获取同父级的所有子分类
  const result = await databaseService.query(
    'SELECT * FROM categories WHERE parent_id = ? ORDER BY sort_order ASC',
    [parent_id]
  )
  const categories = result.values || []
  
  
  if (categories.length <= 1) {
    return { message: '无需移动' }
  }
  
  const index = categories.findIndex(c => c.id === parseInt(id))
  
  if (index === -1) {
    throw new Error('分类未找到')
  }
  
  let newIndex
  
  switch (direction) {
    case 'up':
      newIndex = Math.max(0, index - 1)
      break
    case 'down':
      newIndex = Math.min(categories.length - 1, index + 1)
      break
    case 'top':
      newIndex = 0
      break
    case 'bottom':
      newIndex = categories.length - 1
      break
    default:
      throw new Error('无效的移动方向')
  }
  
  if (newIndex === index) {
    return { message: '无需移动' }
  }
  
  
  // 保存要更新的值（在修改数组之前）
  const sortOrderForIndex = categories[newIndex].sort_order
  const sortOrderForNewIndex = categories[index].sort_order
  const idForIndex = categories[index].id
  const idForNewIndex = categories[newIndex].id
  
  // 交换排序值（仅用于内存中的数组排序，不实际更新数据库）
  const temp = categories[index].sort_order
  categories[index].sort_order = categories[newIndex].sort_order
  categories[newIndex].sort_order = temp
  
  
  // 更新数据库：使用保存的值
  await databaseService.execute(
    'UPDATE categories SET sort_order = ? WHERE id = ?',
    [sortOrderForIndex, idForIndex]
  )
  
  await databaseService.execute(
    'UPDATE categories SET sort_order = ? WHERE id = ?',
    [sortOrderForNewIndex, idForNewIndex]
  )
  
  return { message: '排序更新成功' }
}
