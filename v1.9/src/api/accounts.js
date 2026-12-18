import { databaseService } from './db.js'

// GET /accounts
export const listAccounts = async (params) => {
  const result = await databaseService.query('SELECT * FROM accounts ORDER BY sort_order, id')
  return result.values || []
}

// POST /accounts
export const createAccount = async (data) => {
  const allAccounts = databaseService.data.accounts || []
  const maxSort = allAccounts.reduce((max, a) => Math.max(max, a.sort_order || 0), 0)
  const nextSort = maxSort + 1
  const result = await databaseService.execute(
    `INSERT INTO accounts (name, type, balance, icon, custom_icon, billing_cycle_start, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      data.name,
      data.type,
      data.balance || 0,
      data.icon || 'cash',
      data.custom_icon || '',
      data.billing_cycle_start || 1,
      nextSort
    ]
  )
  return { id: result.insertId, ...data }
}

// PUT /accounts/:id
export const updateAccount = async (id, data) => {
  await databaseService.execute(
    `UPDATE accounts SET name = ?, type = ?, balance = ?, icon = ?, custom_icon = ?, billing_cycle_start = ?, sort_order = ?, updated_at = ? WHERE id = ?`,
    [
      data.name,
      data.type,
      data.balance,
      data.icon,
      data.custom_icon || '',
      data.billing_cycle_start,
      data.sort_order,
      new Date().toISOString(),
      id
    ]
  )
  
  return { id, ...data }
}

// DELETE /accounts/:id
export const deleteAccount = async (id) => {
  
  await databaseService.execute('DELETE FROM accounts WHERE id = ?', [id])
  
  
  return { success: true }
}
