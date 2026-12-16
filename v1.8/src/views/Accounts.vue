<template>
  <div class="accounts-page">
    <!-- 头部 -->
    <div class="page-header">
      <button type="button" class="back-btn" aria-label="返回" @pointerdown.prevent.stop="$router.back()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 18L9 12L15 6"/>
        </svg>
      </button>
      <span class="page-title">账户管理</span>
      <button type="button" class="add-btn" aria-label="添加账户" @pointerdown.stop="goAdd">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <line x1="12" y1="5" x2="12" y2="19"/>
          <line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
      </button>
    </div>

    <!-- 总负债 -->
    <div class="total-assets">
      <div class="assets-label">总负债</div>
      <div class="assets-value">¥{{ formatNumber(totalLiabilities) }}</div>
    </div>

    <!-- 账户列表 -->
    <div class="account-list">
      <div
        v-for="(account, index) in sortedAccounts"
        :key="account.id"
        class="account-item"
        @click="editAccount(account)"
        draggable="true"
        @dragstart="handleDragStart($event, account)"
        @dragover="handleDragOver"
        @drop="handleDrop($event, account)"
        @dragend="handleDragEnd"
        :class="{ 'dragging': draggingAccount === account }"
      >
        <div class="account-icon" v-html="getAccountIcon(account)"></div>
        <div class="account-info">
          <div class="account-name">{{ account.name }}</div>
          <div class="account-type">{{ getAccountTypeName(account.type) }}</div>
          <div v-if="account.billing_cycle_start" class="account-billing">
            账单日：每月{{ account.billing_cycle_start }}日
          </div>
        </div>
        <div class="account-balance" :class="{ negative: account.balance < 0 }">
          <template v-if="account.type === 'credit'">
            <span class="balance-label">待还</span>
            <span class="balance-value">¥{{ formatNumber(getCreditCardBalance(account)) }}</span>
          </template>
        </div>
        <!-- 排序按钮 -->
        <div class="account-sort" @click.stop>
          <button class="sort-btn" aria-label="上移" @click.stop="moveAccount(index, -1)" :disabled="index === 0">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>
          </button>
          <button class="sort-btn" aria-label="下移" @click.stop="moveAccount(index, 1)" :disabled="index === sortedAccounts.length - 1">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
        </div>
      </div>
    </div>

    <!-- 空状态 -->
    <div v-if="accounts.length === 0" class="empty-state">
      <div class="empty-icon">💳</div>
      <div class="empty-text">暂无账户</div>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import request from '../utils/request'
import { getIconByKey, defaultIcon } from '../utils/icons'
import { useToast } from '../composables/useToast'
import { useUiStore } from '../stores/ui'

const router = useRouter()
const { showToast } = useToast()
const ui = useUiStore()

const accounts = ref([])

const goAdd = () => {
  ui.lockNavigation()
  router.push('/accounts/add')
}

// 按 sort_order 排序账户
const sortedAccounts = computed(() => {
  return [...accounts.value].sort((a, b) => {
    const aSort = a.sort_order !== undefined ? a.sort_order : 999
    const bSort = b.sort_order !== undefined ? b.sort_order : 999
    return aSort - bSort
  })
})

const totalLiabilities = computed(() => {
  return accounts.value.reduce((sum, account) => {
    // 信用卡和借款账户，余额为负数表示负债
    if ((account.type === 'credit' || account.type === 'loan') && account.balance < 0) {
      return sum + Math.abs(account.balance)
    }
    return sum
  }, 0)
})

const fetchAccounts = async () => {
  try {
    const res = await request.get('/accounts')
    accounts.value = (res || []).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
  } catch (error) {
    console.error('获取账户失败:', error)
  }
}

const formatNumber = (num) => {
  return parseFloat(num || 0).toFixed(2)
}

// 计算信用卡待还金额 (按当前账期计算)
const getCreditCardBalance = (account) => {
  if (!account || account.type !== 'credit') return 0
  
  const today = new Date()
  const currentDay = today.getDate()
  const currentMonth = today.getMonth() + 1
  const currentYear = today.getFullYear()
  
  const billingDay = account.billing_cycle_start || 1
  
  // 计算账期开始日期
  let startDate
  if (currentDay >= billingDay) {
    startDate = new Date(currentYear, currentMonth - 1, billingDay)
  } else {
    startDate = new Date(currentYear, currentMonth - 2, billingDay)
  }
  
  // 计算账期结束日期
  let endDate
  if (currentDay >= billingDay) {
    endDate = new Date(currentYear, currentMonth, billingDay - 1)
  } else {
    endDate = new Date(currentYear, currentMonth - 1, billingDay - 1)
  }
  
  const transactions = window.localDB?.data?.transactions || []
  const totalExpense = transactions
    .filter(t => {
      if (t.account_id !== account.id) return false
      if (t.type !== 'expense') return false
      const tDate = new Date(t.datetime)
      return tDate >= startDate && tDate <= endDate
    })
    .reduce((sum, t) => sum + Math.abs(parseFloat(t.amount) || 0), 0)
  
  return totalExpense
}

const getAccountIcon = (account) => {
  if (account.custom_icon) {
    return `<img src="${account.custom_icon}" class="account-icon-img" />`
  }
  const iconKey = account.icon
  if (iconKey) {
    const icon = getIconByKey(iconKey) || defaultIcon
    return icon.svg
  }
  const typeIcons = {
    cash: 'wallet',
    bank: 'bank',
    credit: 'card',
    ewallet: 'phone'
  }
  const icon = getIconByKey(typeIcons[account.type] || 'wallet') || defaultIcon
  return icon.svg
}

const editAccount = async (account) => {
  ui.setAccountFormParams({
    id: account.id,
    name: account.name,
    type: account.type,
    balance: account.balance || 0,
    icon: account.icon || 'wallet',
    custom_icon: account.custom_icon || '',
    billing_cycle_start: account.billing_cycle_start || 1,
    sort_order: account.sort_order
  })
  router.push('/accounts/edit')
}

// 拖拽排序相关
const draggingAccount = ref(null)
const dragOverAccount = ref(null)

// 拖拽排序处理方法
const handleDragStart = (event, account) => {
  draggingAccount.value = account
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData('text/plain', JSON.stringify(account))
  setTimeout(() => {
    event.target.classList.add('dragging')
  }, 0)
}

const handleDragOver = (event) => {
  event.preventDefault()
  event.dataTransfer.dropEffect = 'move'
  const target = event.target.closest('.account-item')
  if (target && target !== draggingAccount.value) {
    target.classList.add('drag-over')
    dragOverAccount.value = target
  }
}

const handleDrop = async (event, targetAccount) => {
  event.preventDefault()
  event.stopPropagation()
  
  const draggedAccount = draggingAccount.value
  if (!draggedAccount || !targetAccount || draggedAccount === targetAccount) {
    return
  }
  
  // 移除拖拽样式
  const draggingEl = event.target.closest('.account-item')
  if (draggingEl) {
    draggingEl.classList.remove('dragging')
  }
  
  const draggedIndex = sortedAccounts.value.findIndex(a => a.id === draggedAccount.id)
  const targetIndex = sortedAccounts.value.findIndex(a => a.id === targetAccount.id)
  const direction = targetIndex - draggedIndex
  await moveAccount(draggedIndex, direction)
  
  // 清理状态
  draggingAccount.value = null
  dragOverAccount.value = null
}

const handleDragEnd = (event) => {
  const allItems = document.querySelectorAll('.account-item')
  allItems.forEach(item => {
    item.classList.remove('dragging', 'drag-over')
  })
  draggingAccount.value = null
  dragOverAccount.value = null
}

// 移动账户 (排序)
const moveAccount = async (index, direction) => {
  const newIndex = index + direction
  if (newIndex < 0 || newIndex >= sortedAccounts.value.length) return
  
  const clonedAccounts = sortedAccounts.value.map(a => ({ ...a }))
  const account = clonedAccounts[index]
  const targetAccount = clonedAccounts[newIndex]
  
  const tempSort = account.sort_order
  account.sort_order = targetAccount.sort_order
  targetAccount.sort_order = tempSort
  
  accounts.value = clonedAccounts.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
  
  try {
    await request.put(`/accounts/${account.id}`, account)
    await request.put(`/accounts/${targetAccount.id}`, targetAccount)
    await fetchAccounts()
  } catch (error) {
    console.error('排序失败:', error)
    showToast('排序失败', 'error')
  }
}

const getAccountTypeName = (type) => {
  const types = {
    cash: '现金',
    bank: '银行卡',
    credit: '信用卡',
    ewallet: '电子钱包',
    digital: '电子钱包',
    loan: '借贷'
  }
  return types[type] || type
}

onMounted(() => {
  fetchAccounts()
})

onUnmounted(() => {
})
</script>

<style scoped>
.accounts-page {
  height: calc(100% - var(--nav-bar-height, env(safe-area-inset-bottom, 0px)));
  min-height: calc(100% - var(--nav-bar-height, env(safe-area-inset-bottom, 0px)));
  overflow-y: auto;
  background-color: var(--bg-primary);
  padding-bottom: 20px;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  -webkit-user-select: none;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  padding-top: calc(8px + env(safe-area-inset-top, 33px));
  min-height: 56px;
  box-sizing: border-box;
  border-bottom: 1px solid var(--border-color);
  background-color: var(--bg-secondary);
  position: sticky;
  top: 0;
  z-index: 100;
}

.back-btn, .add-btn {
  width: 40px;
  height: 40px;
  border: none;
  background: transparent;
  color: var(--text-primary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  touch-action: manipulation;
  transition: background-color 0.15s cubic-bezier(0.4, 0, 0.2, 1);
}

.back-btn svg, .add-btn svg {
  width: 24px;
  height: 24px;
}

.add-btn { color: var(--primary-color); }

.back-btn:hover, .add-btn:hover {
  background-color: var(--bg-tertiary);
}

.back-btn:active, .add-btn:active {
  background-color: var(--bg-tertiary);
  transform: scale(0.95);
}

.page-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
}

.total-assets {
  padding: 22px 16px;
  background: linear-gradient(135deg, var(--primary-color, #B8770F), var(--primary-dark, #7E510A));
  margin: 0 16px 18px 16px;
  border-radius: var(--radius-xl);
  text-align: center;
  position: sticky;
  top: calc(65px + env(safe-area-inset-top, 33px));
  z-index: 10;
  overflow: hidden;
  box-shadow: var(--shadow-md);
}

.total-assets::before {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at 70% 30%, rgba(255,255,255,0.14) 0%, transparent 60%);
  pointer-events: none;
}

.assets-label {
  font-size: 13px;
  letter-spacing: 0.04em;
  color: var(--on-primary);
  opacity: 0.85;
  margin-bottom: 6px;
  position: relative;
}

.assets-value {
  font-size: 32px;
  font-weight: 700;
  letter-spacing: -0.01em;
  font-variant-numeric: tabular-nums;
  color: var(--on-primary);
  position: relative;
}

.account-list {
  padding: 0 16px;
}

.account-item {
  display: flex;
  align-items: center;
  padding: 16px;
  background-color: var(--bg-secondary);
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-color);
  margin-bottom: 10px;
  cursor: grab;
  position: relative;
  transition: all 0.2s var(--md-easing-standard);
  min-height: 72px;
}

.account-item:active {
  cursor: grabbing;
}

.account-item.dragging {
  opacity: 0.5;
  transform: scale(1.02);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
  border: 2px solid var(--primary-color);
  touch-action: none;
}

.account-item.drag-over {
  border-top: 3px solid var(--primary-color);
  touch-action: none;
}

.account-item:hover {
  background-color: var(--bg-secondary);
}

.account-item:active {
  background-color: var(--bg-tertiary);
}

.account-icon {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--bg-secondary);
  border-radius: 50%;
  margin-right: 12px;
  color: var(--primary-color);
}



.account-icon :deep(img) {
  width: 24px;
  height: 24px;
}

.account-info {
  flex: 1;
  min-width: 0;
}

.account-name {
  font-size: 16px;
  font-weight: 400;
  color: var(--text-primary);
  margin-bottom: 4px;
}

.account-type {
  font-size: 14px;
  color: var(--text-secondary);
}

.account-billing {
  font-size: 12px;
  color: var(--primary-color);
  margin-top: 2px;
}

.account-balance {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  margin-right: 12px;
}

.account-balance.negative {
  color: var(--expense-color);
}

.balance-label {
  font-size: 11px;
  color: var(--text-muted);
  font-weight: 400;
}

.balance-value {
  font-size: 16px;
  font-weight: 600;
  color: var(--expense-color);
}

.account-sort {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.sort-btn {
  width: 36px;
  height: 36px;
  border: none;
  background-color: var(--bg-tertiary);
  color: var(--text-secondary);
  cursor: pointer;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.15s ease, opacity 0.15s ease;
  -webkit-tap-highlight-color: transparent;
}

.sort-btn svg {
  width: 18px;
  height: 18px;
}

.sort-btn:hover:not(:disabled) {
  background-color: var(--bg-tertiary);
}

.sort-btn:active:not(:disabled) {
  background-color: var(--primary-color);
  color: white;
  transform: scale(0.95);
}

.sort-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  backdrop-filter: blur(4px);
  padding: 16px 16px calc(16px + var(--nav-bar-height, env(safe-area-inset-bottom, 0px)));
}

.modal-content {
  background-color: var(--bg-secondary);
  border-radius: var(--radius);
  width: 90%;
  max-width: 400px;
  max-height: calc(90vh - var(--nav-bar-height, env(safe-area-inset-bottom, 0px)));
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  border-bottom: 1px solid var(--border-color);
}

.modal-header span {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.close-btn {
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 20px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
}

.close-btn:hover {
  background-color: var(--bg-tertiary);
}

.modal-body {
  padding: 16px;
}

.form-group {
  margin-bottom: 20px;
}

.form-group label {
  display: block;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-primary);
  margin-bottom: 8px;
}

.form-group input {
  width: 100%;
  padding: 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
  font-size: 14px;
  box-sizing: border-box;
}

.form-group input:focus {
  outline: none;
  border-color: var(--primary-color);
}

.form-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background-color: var(--bg-tertiary);
  cursor: pointer;
}

.form-row.disabled {
  pointer-events: none;
  opacity: 0.5;
}

.form-value {
  font-size: 14px;
  color: var(--text-primary);
}

.form-hint {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 4px;
  display: block;
}

.day-selector {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 8px;
}

.day-btn {
  padding: 8px;
  border: 1px solid var(--border-color);
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
}

.day-btn.active {
  background-color: var(--primary-color);
  color: white;
  border-color: var(--primary-color);
}

.icon-selector-with-upload {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.icon-selector {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background-color: var(--bg-tertiary);
  cursor: pointer;
}

.selected-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--bg-secondary);
  border-radius: 8px;
  color: var(--primary-color);
}



.selected-icon :deep(img) {
  width: 24px;
  height: 24px;
}

.icon-name {
  flex: 1;
  font-size: 14px;
  color: var(--text-primary);
}

.arrow {
  color: var(--text-muted);
  font-size: 20px;
}

.upload-divider {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--text-muted);
  font-size: 13px;
}

.upload-divider::before,
.upload-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background-color: var(--border-color);
}

.upload-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px;
  border: 1px dashed var(--border-color);
  border-radius: 8px;
  cursor: pointer;
  color: var(--text-muted);
  font-size: 14px;
}

.upload-btn:hover {
  border-color: var(--primary-color);
  color: var(--primary-color);
}

.upload-btn svg {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  vertical-align: middle;
}

.file-input {
  display: none;
}

.picker-overlay {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  z-index: 1000;
}

.picker-content {
  background-color: var(--bg-secondary);
  width: 100%;
  max-width: 500px;
  margin-bottom: var(--nav-bar-height, env(safe-area-inset-bottom, 0px));
  border-radius: 16px 16px 0 0;
  max-height: 70vh;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.picker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  border-bottom: 1px solid var(--border-color);
}

.picker-header span {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.icon-list {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  padding: 20px;
}

.icon-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px;
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.icon-item:hover {
  background-color: var(--bg-tertiary);
}

.icon-item.active {
  background-color: var(--bg-tertiary);
  border: 2px solid var(--primary-color);
}

.icon-svg {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--primary-color);
}



.icon-label {
  font-size: 12px;
  color: var(--text-primary);
}

.option-list {
  padding: 8px 0;
}

.option-item {
  padding: 16px 20px;
  font-size: 15px;
  color: var(--text-primary);
  cursor: pointer;
  transition: background-color 0.2s;
}

.option-item:hover {
  background-color: var(--bg-tertiary);
}

.option-item.active {
  color: var(--primary-color);
  background-color: var(--bg-tertiary);
}

.crop-modal {
  background-color: var(--bg-secondary);
  border-radius: var(--radius);
  width: 90%;
  max-width: 500px;
}

.crop-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  border-bottom: 1px solid var(--border-color);
}

.crop-header span {
  font-size: 16px;
  font-weight: 600;
}

.crop-body {
  display: flex;
  justify-content: center;
  padding: 20px;
}

.crop-image-wrapper {
  width: 100%;
  max-width: 400px;
  aspect-ratio: 1 / 1;
  border-radius: 8px;
  overflow: hidden;
  background: var(--bg-primary);
}

#account-crop-canvas {
  width: 100%;
  height: 100%;
}

.preview-box {
  width: 80px;
  height: 80px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  overflow: hidden;
  background-color: var(--bg-tertiary);
}

.preview-img {
  width: 100%;
  height: 100%;
  background-size: cover;
  background-position: center;
}

.preview-label {
  font-size: 12px;
  color: var(--text-muted);
}

.crop-footer {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  padding: 16px 20px;
  border-top: 1px solid var(--border-color);
}

.crop-footer .btn {
  min-width: 100px;
  padding: 12px 20px;
  border-radius: var(--radius);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  border: none;
}

.btn {
  flex: none;
  padding: 0 24px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s cubic-bezier(0.4, 0, 0.2, 1);
  min-height: 40px;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

/* 文字按钮 */
.btn-text {
  background: transparent;
  border: 1px solid var(--border-color);
  color: var(--text-secondary);
  padding: 6px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s cubic-bezier(0.4, 0, 0.2, 1);
}

.btn-text:hover {
  background-color: var(--bg-tertiary);
}

.btn-text:active {
  transform: scale(0.96);
  background-color: var(--bg-tertiary);
}

/* 危险文字按钮 */
.btn-danger-text {
  color: var(--danger-color);
  border-color: var(--danger-color);
}

.btn-danger-text:hover {
  background-color: rgba(239, 68, 68, 0.1);
}

/* Tonal 按钮 */
.btn-tonal {
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
}

.btn-tonal:hover {
  background-color: var(--bg-tertiary);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
}

.btn-tonal:active {
  transform: scale(0.96);
}

/* 默认按钮 */
.btn-default {
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
}

.btn-default:hover {
  background-color: var(--bg-tertiary);
}

.btn-default:active {
  transform: scale(0.96);
}

/* 主要按钮 */
.btn-primary {
  background-color: var(--primary-color);
  color: white;
}

.btn-primary:hover {
  background-color: var(--primary-color);
  box-shadow: 0 2px 6px rgba(245, 158, 11, 0.3);
}

.btn-primary:active {
  transform: scale(0.96);
}

/* 危险按钮（实心，用于删除确认对话框） */
.btn-danger {
  background-color: var(--danger-color);
  color: white;
}

.btn-danger:hover {
  filter: brightness(0.85);
}

.btn-danger:active {
  transform: scale(0.96);
}

.modal-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 24px;
  border-top: 1px solid var(--border-color);
}

.modal-footer > .btn-text {
  margin-right: auto; /* 删除按钮右侧自动边距，确保与右侧按钮组分离 */
}

.modal-footer-actions {
  display: flex;
  gap: 8px;
  margin-left: 0; /* 移除左侧边距，因为父容器已使用 space-between */
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.slide-up-enter-active,
.slide-up-leave-active {
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
}
</style>
