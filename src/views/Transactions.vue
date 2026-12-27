<template>
  <div ref="pageRef" class="transactions-page" @scroll="handleScroll" @touchstart.passive="onListTouchStart" @touchmove="onListTouchMove" @touchend="onListTouchEnd" @touchcancel="onListTouchEnd" @wheel.passive="onAnchorUserInteract">
    <!-- 头部 -->
    <div class="tx-header">
      <div class="tx-header-row">
        <div class="tx-balance-area">
          <span class="tx-balance-label">结余</span>
          <span class="tx-balance-value" :class="(stats.balance || 0) >= 0 ? 'amount-income' : 'amount-expense'">¥{{ formatNumber(stats.balance || 0) }}</span>
        </div>
        <div class="tx-header-actions">
          <button class="tx-action-btn" aria-label="搜索" @pointerdown.prevent.stop="toggleSearchBar" :class="{ active: showSearchBar }">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="8" stroke="currentColor" stroke-width="2"/><path d="M17 17l4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
          </button>
        </div>
      </div>
      <button class="tx-period-chip" :class="{ 'has-filter': hasActiveFilter }" @pointerdown.prevent.stop="openFilterSheet">
        <span class="period-text">{{ periodLabel }}</span>
        <span class="period-arrow">›</span>
      </button>
      <div class="tx-header-row tx-sub-row">
        <span class="tx-inline-stat">收入 <span class="amount-income">+¥{{ formatNumber(stats.total_income || 0) }}</span></span>
        <span class="tx-inline-divider">·</span>
        <span class="tx-inline-stat">支出 <span class="amount-expense">-¥{{ formatNumber(stats.total_expense || 0) }}</span></span>
      </div>
      <div v-if="creditCardAccounts.length > 0" class="tx-credit-section" :class="{ expanded: expandedCreditCards }">
        <div class="tx-credit-toggle" @click="expandedCreditCards = !expandedCreditCards">
          <span class="tx-credit-label">信用卡 {{ expandedCreditCards ? '▲' : '▼' }}</span>
          <div class="tx-credit-pills">
            <span v-for="account in creditCardAccounts" :key="account.id" class="tx-credit-pill">
              {{ account.name }} <span class="amount-expense">¥{{ formatNumber(creditCardBalances[account.id] || 0) }}</span>
            </span>
          </div>
        </div>
      </div>
      <transition name="search-slide">
        <div v-if="showSearchBar" class="tx-search-bar">
          <input ref="searchInputRef" v-model="keyword" type="text" placeholder="搜索分类、账户、金额、备注..." enterkeyhint="search" @input="debounceSearch" />
          <button v-if="keyword" class="tx-search-clear" aria-label="清空搜索" @pointerdown.prevent.stop="clearKeyword">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
          </button>
        </div>
      </transition>
    </div>

    <!-- 交易列表 - 使用 trackBy 优化 -->
    <div class="transaction-list">
      <div class="transaction-list-inner" :key="listRenderKey" :class="switchClass">
        <template v-for="item in groupedTransactions" :key="item._type === 'date' ? item._id : (item._id || item.id)">
          <div v-if="item._type === 'date'" class="date-separator" :data-date="item._date">
            <span class="date-label">{{ formatDateLabel(item._date) }}</span>
            <span class="date-rule" aria-hidden="true"></span>
            <span v-if="item._income > 0 || item._expense > 0" class="date-day-sum">
              <span v-if="item._expense > 0" class="day-sum-item day-sum-expense">
                <span class="day-sum-tag">支</span>{{ formatDayAmount(item._expense) }}
              </span>
              <span v-if="item._income > 0" class="day-sum-item day-sum-income">
                <span class="day-sum-tag">收</span>{{ formatDayAmount(item._income) }}
              </span>
            </span>
          </div>
          <div v-else
            class="tx-swipe"
            :class="{ dragging: swipe.active && swipe.id === item.id }"
            @touchstart.passive="onSwipeStart($event, item)"
            @touchmove="onSwipeMove($event, item)"
            @touchend="onSwipeEnd($event, item)"
            @touchcancel="onSwipeEnd($event, item)"
          >
            <button class="tx-swipe-del" :class="{ shown: itemOffset(item) !== 0 }" @click.stop="askDelete(item)">删除</button>
            <div
              class="transaction-item"
              :class="{ 'is-revealed': itemOffset(item) !== 0 }"
              :style="{ transform: `translateX(${itemOffset(item)}px)` }"
              @click="onItemClick(item)"
            >
              <div class="transaction-icon" v-html="getCategoryIcon(item)"></div>
              <div class="transaction-info">
                <div class="transaction-title">
                  <span class="category-name" :class="{ 'income': item.type === 'income', 'expense': item.type === 'expense' }">
                    {{ item.category_name || (item.type === 'expense' ? '支出' : '收入') }}
                  </span>
                </div>
                <div class="transaction-meta">
                  <span class="transaction-time">{{ formatTime(item.datetime) }}</span>
                  <span v-if="item.note" class="transaction-note">{{ item.note }}</span>
                </div>
              </div>
              <div class="transaction-right">
                <div class="transaction-amount" :class="getAmountClass(item.type)">
                  {{ getAmountPrefix(item.type) }}¥{{ formatNumber(item.amount) }}
                </div>
                <span class="transaction-account">{{ item.account_name }}</span>
              </div>
            </div>
          </div>
        </template>

        <!-- 加载指示器 -->
        <div v-if="isLoading" class="loading-indicator">
          <span>{{ transactions.length === 0 ? '加载中...' : '加载更多...' }}</span>
        </div>
        <div v-else-if="transactions.length > 0 && !hasMore" class="no-more">
          <span>{{ noMoreText }}</span>
        </div>
      </div>

      <!-- 拉动切换月份指示器 -->
      <transition name="pull-fade">
        <div v-if="pullState !== 'none'" class="month-pull-indicator" :class="[pullDirection > 0 ? 'is-top' : 'is-bottom', { ready: pullState === 'ready' }]" :style="pullIndicatorStyle">
          <span class="pull-icon">›</span>
          <span>{{ pullText }}</span>
        </div>
      </transition>
    </div>

    <!-- 空状态 -->
    <div v-if="transactions.length === 0 && !isLoading" class="empty-state">
      <div class="empty-icon">📭</div>
      <div class="empty-text">暂无记录</div>
    </div>


    <!-- 时间范围选择 -->
    <DateRangeSheet
      v-model="showRangeSheet"
      :start="filterDraft.start"
      :end="filterDraft.end"
      :default-start="defaultRange.start"
      :default-end="defaultRange.end"
      @confirm="onRangeConfirm"
    />

    <!-- 三列筛选转轮 -->
    <div v-if="showTripleWheel" class="ymw-overlay" @pointerdown.self.prevent="showTripleWheel = false">
      <div class="ymw-panel">
        <div class="ymw-header">
          <button class="ymw-btn ymw-btn-cancel" @click="showTripleWheel = false">取消</button>
          <span class="ymw-title">筛选</span>
          <button class="ymw-btn ymw-btn-confirm" @click="showTripleWheel = false">确定</button>
        </div>
        <div class="ymw-labels">
          <div class="ymw-label">类型</div>
          <div class="ymw-label">一级分类</div>
          <div class="ymw-label">二级分类</div>
        </div>
        <div class="ymw-body">
          <div class="ymw-columns">
            <WheelPicker ref="tripleTypeRef" :key="'type'" :items="tripleTypeItems" v-model="tripleDraft.type" />
            <WheelPicker ref="tripleParentRef" :key="'pcat-' + tripleDraft.type" :items="tripleParentItems" v-model="tripleDraft.parentCategory" />
            <WheelPicker ref="tripleChildRef" :key="'ccat-' + tripleDraft.parentCategory" :items="tripleChildItems" v-model="tripleDraft.childCategory" />
          </div>
          <div class="ymw-indicator"></div>
        </div>
      </div>
    </div>

    <!-- 统一筛选面板 -->
    <transition name="slide-up">
      <div v-if="showFilterSheet" class="picker-overlay" @pointerdown.self.prevent="showFilterSheet = false">
        <div class="picker-content filter-sheet">
          <div class="picker-header">
            <span>筛选条件</span>
            <button class="close-btn" @click="cancelFilter">✕</button>
          </div>
          <div class="filter-sheet-body">
            <div class="filter-sheet-group">
              <div class="filter-sheet-label">时间范围</div>
              <div class="filter-sheet-options">
                <button class="fs-option" :class="{ active: true }" @click="openRangeSheetFromFilter">{{ draftRangeLabel }}</button>
              </div>
            </div>
            <div class="filter-sheet-group">
              <div class="filter-sheet-label">类型与分类</div>
              <div class="filter-sheet-options">
                <button class="fs-option" @click="openTripleFilterWheel">{{ tripleFilterLabel }}</button>
              </div>
            </div>
          </div>
          <div class="filter-sheet-footer">
            <button class="fs-reset-btn" @click="resetFilterDraft">重置</button>
            <button class="fs-confirm-btn" @click="applyFilter">确定</button>
          </div>
        </div>
      </div>
    </transition>

    <ConfirmDialog
      v-model="showDeleteConfirm"
      title="删除记录"
      message="确定要删除这条记录吗？此操作不可撤销。"
      icon="delete"
      confirm-text="删除"
      confirm-button-type="danger"
      @confirm="confirmDeleteTransaction"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import request from '../utils/request'
import dayjs from 'dayjs'
import { Keyboard } from '@capacitor/keyboard'
import { getIconByKey, defaultIcon } from '../utils/icons'
import { useToast } from '../composables/useToast'
import { useAppStore } from '../stores/app'
import { useUiStore } from '../stores/ui'
import DateRangeSheet from '../components/DateRangeSheet.vue'
import WheelPicker from '../components/WheelPicker.vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import { getCycleRange } from '../utils/billingCycle'

const router = useRouter()
const appStore = useAppStore()
const ui = useUiStore()

const { showToast } = useToast()

const transactions = ref([])
// 每日收支合计，由接口按「整段筛选条件」一次性算好，和分页无关
const dailyStats = ref({})
const groupedTransactions = computed(() => {
  const result = []
  let lastDate = null
  // 列表是纯时间倒序：未到期的分期自然排在今天上方，日期分隔线照常按天显示，
  // 「打开先看到今天」靠初始滚动定位（scrollToTodayAnchor）实现，不改动记录顺序
  for (const t of transactions.value) {
    const date = dayjs(t.datetime).format('YYYY-MM-DD')
    if (date !== lastDate) {
      const dayStat = dailyStats.value[date]
      result.push({
        _type: 'date',
        _date: date,
        _id: `date-${date}`,
        _income: dayStat?.income || 0,
        _expense: dayStat?.expense || 0
      })
      lastDate = date
    }
    result.push(t)
  }
  return result
})
const stats = ref({ total_income: 0, total_expense: 0, balance: 0 })

const cycleStartDay = ref(1)

const getCycleStartDay = () => {
  const saved = localStorage.getItem('cycleStartDay')
  const parsed = parseInt(saved)
  return (!isNaN(parsed) && parsed >= 1 && parsed <= 31) ? parsed : 1
}

const formatDate = (d) => dayjs(d).format('YYYY-MM-DD')

// 默认查询范围：设置了账期起始日就按当前账期，否则按当前自然月
const getDefaultRange = () => {
  cycleStartDay.value = getCycleStartDay()
  const range = getCycleRange(formatDate(dayjs()), cycleStartDay.value)
  return { start: range.start, end: range.end }
}

const defaultRange = getDefaultRange()

// 从 store 还原上次的筛选条件：进编辑页再返回时保持原来的时间范围/分类/搜索词
const savedFilter = appStore.txFilter

const rangeStart = ref(savedFilter?.start ?? defaultRange.start)
const rangeEnd = ref(savedFilter?.end ?? defaultRange.end)
const selectedType = ref(savedFilter?.type ?? 'all')
const keyword = ref(savedFilter?.keyword ?? '')
const categories = ref([])
const showFilterSheet = ref(false)
const showSearchBar = ref(savedFilter?.showSearch ?? false)
const showRangeSheet = ref(false)
const showTripleWheel = ref(false)
const expandedCreditCards = ref(false)
const searchInputRef = ref(null)

// 清空搜索内容：取消尚未触发的防抖请求，让列表恢复未筛选状态
const clearKeyword = () => {
  clearTimeout(searchTimeout)
  searchTimeout = null
  if (keyword.value === '') return
  keyword.value = ''
  fetchTransactions(true)
}

// 收起搜索：一并清空已输入的内容（搜索按钮、返回键共用同一套收尾逻辑）
const closeSearchBar = () => {
  showSearchBar.value = false
  searchInputRef.value?.blur()
  Keyboard.hide().catch(() => {})
  clearKeyword()
}

// 搜索按钮：展开时自动聚焦并唤起软键盘，收起时关闭键盘并清空内容
const toggleSearchBar = async () => {
  if (showSearchBar.value) {
    closeSearchBar()
    return
  }
  showSearchBar.value = true
  await nextTick()
  searchInputRef.value?.focus()
  Keyboard.show().catch(() => {})
}

// 返回键优先处理：搜索框展开时先收起搜索并清空内容，
// 返回 true 表示这次返回已被消费，再按一次才会离开流水页
const handleBackPressed = () => {
  if (!showSearchBar.value) return false
  closeSearchBar()
  return true
}

// 时间范围显示：同年时结束日期省略年份
const rangeLabel = (start, end) => {
  const s = dayjs(start)
  const e = dayjs(end)
  return `${s.format('YYYY/MM/DD')} ~ ${e.year() === s.year() ? e.format('MM/DD') : e.format('YYYY/MM/DD')}`
}

const periodLabel = computed(() => {
  let label = rangeLabel(rangeStart.value, rangeEnd.value)
  if (selectedType.value !== 'all') {
    label += ' · ' + (selectedType.value === 'income' ? '收入' : '支出')
  }
  if (selectedParentCategory.value !== 'all') {
    if (selectedParentCategory.value === 'uncategorized') {
      label += ' · 未分类'
    } else {
      const cat = categories.value.find(c => c.id == selectedParentCategory.value)
      if (cat) label += ' · ' + cat.name
    }
  }
  if (selectedChildCategory.value !== 'all') {
    const cat = categories.value.find(c => c.id == selectedChildCategory.value)
    if (cat) label += ' · ' + cat.name
  }
  if (keyword.value) {
    label += ' · "' + keyword.value + '"'
  }
  return label
})

const draftRangeLabel = computed(() => rangeLabel(filterDraft.value.start, filterDraft.value.end))

const tripleDraft = ref({ type: 'all', parentCategory: 'all', childCategory: 'all' })
const tripleTypeRef = ref(null)
const tripleParentRef = ref(null)
const tripleChildRef = ref(null)

// 是否还停留在默认范围（当前账期/当前月）
const isDefaultRange = computed(() => (
  rangeStart.value === defaultRange.start && rangeEnd.value === defaultRange.end
))

// 是否有激活的筛选条件（高亮筛选按钮）
const hasActiveFilter = computed(() => {
  return selectedType.value !== 'all'
      || selectedParentCategory.value !== 'all'
      || selectedChildCategory.value !== 'all'
      || !isDefaultRange.value
      || keyword.value !== ''
})

// 筛选草稿（弹窗内临时选择）
const filterDraft = ref({
  type: 'all',
  parentCategory: 'all',
  childCategory: 'all',
  start: defaultRange.start,
  end: defaultRange.end
})

const openFilterSheet = () => {
  filterDraft.value = {
    type: selectedType.value,
    parentCategory: selectedParentCategory.value,
    childCategory: selectedChildCategory.value,
    start: rangeStart.value,
    end: rangeEnd.value
  }
  showFilterSheet.value = true
}

// 三列筛选：类型选项
const tripleTypeItems = computed(() => [
  { label: '全部', value: 'all' },
  { label: '支出', value: 'expense' },
  { label: '收入', value: 'income' }
])

// 三列筛选：一级分类（按草案类型过滤）
const tripleParentItems = computed(() => {
  const type = tripleDraft.value.type === 'all' ? null : tripleDraft.value.type
  const items = [{ label: '全部', value: 'all' }]
  categories.value.filter(c => 
    (c.parent_id === null || c.parent_id === undefined || c.parent_id === 0) &&
    (!type || c.type === type)
  ).forEach(c => items.push({ label: c.name, value: c.id }))
  // 早期导入没匹配上分类的流水在统计里显示为「未分类」，这里要能单独筛出来查看
  items.push({ label: '未分类', value: 'uncategorized' })
  return items
})

// 三列筛选：二级分类（按草案一级分类过滤）
const tripleChildItems = computed(() => {
  const items = [{ label: '全部', value: 'all' }]
  if (!tripleDraft.value.parentCategory || tripleDraft.value.parentCategory === 'all') return items
  const parentId = String(tripleDraft.value.parentCategory)
  categories.value.filter(c => {
    const cp = c.parent_id !== null && c.parent_id !== undefined ? String(c.parent_id) : null
    return cp === parentId
  }).forEach(c => items.push({ label: c.name, value: c.id }))
  return items
})

// 三列筛选：当前标签
const tripleFilterLabel = computed(() => {
  const parts = []
  if (filterDraft.value.type !== 'all') {
    parts.push(filterDraft.value.type === 'income' ? '收入' : '支出')
  }
  if (filterDraft.value.parentCategory !== 'all') {
    if (filterDraft.value.parentCategory === 'uncategorized') {
      parts.push('未分类')
    } else {
      const cat = categories.value.find(c => c.id == filterDraft.value.parentCategory)
      if (cat) parts.push(cat.name)
    }
  }
  if (filterDraft.value.childCategory !== 'all') {
    const cat = categories.value.find(c => c.id == filterDraft.value.childCategory)
    if (cat) parts.push(cat.name)
  }
  return parts.length ? parts.join(' · ') : '全部'
})

const openTripleFilterWheel = async () => {
  tripleDraft.value = { ...filterDraft.value }
  showTripleWheel.value = true
  await nextTick()
  await nextTick()
  tripleTypeRef.value?.snapTo(tripleDraft.value.type)
  tripleParentRef.value?.snapTo(tripleDraft.value.parentCategory)
  tripleChildRef.value?.snapTo(tripleDraft.value.childCategory)
}

// 三列筛选草稿实时同步到 filterDraft
watch(() => tripleDraft.value.type, (val) => {
  if (showTripleWheel.value) {
    // 类型换了，之前选的父/子分类可能属于另一个类型（「支出·公共交通」切到收入）。
    // 只清 filterDraft 不够：轮子自己的选中项也得一起清，否则二级列仍按旧的父分类
    // 过滤，能凑出「收入 + 支出分类」这种自相矛盾的组合，确定后必然查不到数据
    tripleDraft.value.parentCategory = 'all'
    tripleDraft.value.childCategory = 'all'
    filterDraft.value.type = val
    filterDraft.value.parentCategory = 'all'
    filterDraft.value.childCategory = 'all'
  }
})
watch(() => tripleDraft.value.parentCategory, (val) => {
  if (showTripleWheel.value) {
    filterDraft.value.parentCategory = val
    filterDraft.value.childCategory = 'all'
  }
})
watch(() => tripleDraft.value.childCategory, (val) => {
  if (showTripleWheel.value) {
    filterDraft.value.childCategory = val
  }
})
// 打开时间范围面板：先收起筛选面板，避免两层弹层叠在一起
const openRangeSheetFromFilter = async () => {
  showFilterSheet.value = false
  await nextTick()
  showRangeSheet.value = true
}

// 时间范围只是写进草稿，回到筛选面板后由「确定」统一应用
const onRangeConfirm = async ({ start, end }) => {
  filterDraft.value.start = start
  filterDraft.value.end = end
  showRangeSheet.value = false
  // 等范围面板的退场动画结束再打开筛选面板，避免两层遮罩叠在一起闪一下
  await nextTick()
  setTimeout(() => { showFilterSheet.value = true }, 260)
}

const applyFilter = () => {
  selectedType.value = filterDraft.value.type
  selectedParentCategory.value = filterDraft.value.parentCategory
  selectedChildCategory.value = filterDraft.value.childCategory
  rangeStart.value = filterDraft.value.start
  rangeEnd.value = filterDraft.value.end
  showFilterSheet.value = false
  fetchTransactions(true)
}

const cancelFilter = () => {
  showFilterSheet.value = false
}

// 重置回到当前账期/当前月，并且分类全部
const resetFilterDraft = () => {
  filterDraft.value = {
    type: 'all',
    parentCategory: 'all',
    childCategory: 'all',
    start: defaultRange.start,
    end: defaultRange.end
  }
}

// 类别筛选相关
const selectedParentCategory = ref(savedFilter?.parentCategory ?? 'all')
const selectedChildCategory = ref(savedFilter?.childCategory ?? 'all')
// 分页相关
const currentPage = ref(1)
const isLoading = ref(false)
const hasMore = ref(true)
// 列表最多只渲染 500 条，到了上限 hasMore 也是 false，但这不是「真的到底了」，
// 底部文案要区分开，否则用户会以为筛选出来的记录就这么几条
const atRenderLimit = ref(false)
const limit = 100 // 增加到 100 条，减少请求次数
const MAX_RENDER_COUNT = 500 // 最多渲染 500 条，避免 DOM 过多导致卡顿

let searchTimeout = null

const debounceSearch = () => {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    fetchTransactions(true)
  }, 300)
}

// 筛选条件写回 store，供下次进入本页（例如从编辑页返回）还原
watch(
  [rangeStart, rangeEnd, selectedType, selectedParentCategory, selectedChildCategory, keyword, showSearchBar],
  () => {
    appStore.txFilter = {
      start: rangeStart.value,
      end: rangeEnd.value,
      type: selectedType.value,
      parentCategory: selectedParentCategory.value,
      childCategory: selectedChildCategory.value,
      keyword: keyword.value,
      showSearch: showSearchBar.value
    }
  }
)

// ===== 左滑删除 =====
const SWIPE_WIDTH = 76 // 删除按钮宽度，同时是滑开后的位移量
const swipe = ref({ id: null, startX: 0, startY: 0, dx: 0, lock: null, active: false })
const openSwipeId = ref(null)
const showDeleteConfirm = ref(false)
const deletingTransaction = ref(null)

const itemOffset = (item) => {
  if (swipe.value.active && swipe.value.id === item.id) return swipe.value.dx
  return openSwipeId.value === item.id ? -SWIPE_WIDTH : 0
}

const onSwipeStart = (e, item) => {
  const t = e.touches[0]
  // 起手落在删除按钮上时完全不接管手势：一旦把这次触摸当成滑动，
  // 后续的 preventDefault 会让浏览器不再合成 click，@click.stop="askDelete" 就永远不触发
  if (e.target?.closest?.('.tx-swipe-del')) {
    swipe.value = { id: null, startX: 0, startY: 0, dx: 0, lock: null, active: false }
    return
  }
  // 同一时刻只允许一行处于滑开状态
  if (openSwipeId.value !== null && openSwipeId.value !== item.id) openSwipeId.value = null
  swipe.value = { id: item.id, startX: t.clientX, startY: t.clientY, dx: 0, lock: null, active: true }
}

const onSwipeMove = (e, item) => {
  if (!swipe.value.active || swipe.value.id !== item.id) return
  const t = e.touches[0]
  const dx = t.clientX - swipe.value.startX
  const dy = t.clientY - swipe.value.startY
  // 先判定主方向：横向才是左滑删除，纵向交还给列表滚动
  if (!swipe.value.lock) {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
    swipe.value.lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
  }
  if (swipe.value.lock !== 'x') return
  const base = openSwipeId.value === item.id ? -SWIPE_WIDTH : 0
  const nextDx = Math.max(-SWIPE_WIDTH - 20, Math.min(0, base + dx))
  // 只有真正产生位移才拦截默认行为。轻触（位移为 0）时放行，
  // 否则点击卡片收起删除按钮、点击删除按钮都会被吃掉
  if (nextDx !== base) e.preventDefault()
  swipe.value.dx = nextDx
}

const onSwipeEnd = (e, item) => {
  if (!swipe.value.active || swipe.value.id !== item.id) return
  const locked = swipe.value.lock
  const dx = swipe.value.dx
  swipe.value = { id: null, startX: 0, startY: 0, dx: 0, lock: null, active: false }
  if (locked !== 'x') return
  openSwipeId.value = dx < -SWIPE_WIDTH / 2 ? item.id : null
}

const onItemClick = (item) => {
  // 有滑开的行时，第一次点击先把它收起来，避免误进编辑页
  if (openSwipeId.value !== null) {
    openSwipeId.value = null
    return
  }
  editTransaction(item)
}

const askDelete = (item) => {
  deletingTransaction.value = item
  showDeleteConfirm.value = true
}

const confirmDeleteTransaction = async () => {
  const tx = deletingTransaction.value
  if (!tx) return
  try {
    await request.delete(`/transactions/${tx.id}`)
    applyDeleteToStats(tx)
    transactions.value = transactions.value.filter((t) => t.id !== tx.id)
    showToast('已删除', 'success')
  } catch (e) {
    console.error('删除记录失败:', e)
    showToast('删除失败: ' + (e.message || ''), 'error')
  } finally {
    showDeleteConfirm.value = false
    deletingTransaction.value = null
    openSwipeId.value = null
  }
}

const handleScroll = (event) => {
  // 一开始滚动就把滑开的删除按钮收回去
  if (openSwipeId.value !== null) openSwipeId.value = null
  const { scrollTop, scrollHeight, clientHeight } = event.target
  // 当滚动到距离底部 50px 时加载更多内容
  if (scrollHeight - scrollTop - clientHeight < 50 && !isLoading.value && hasMore.value) {
    fetchTransactions(false)
  }
}

// 触顶/触底滑动切换月份：顶部下拉切下个月，底部上拉切上个月
const PULL_THRESHOLD = 80
const listTouchStartY = ref(0)
const listAtTop = ref(false)
const listAtBottom = ref(false)
const pullState = ref('none') // 'none' | 'pulling' | 'ready'
const pullDirection = ref(1)  // 1=顶部下拉(下个月) -1=底部上拉(上个月)
const indicatorTop = ref(110)
const indicatorBottom = ref(96)
const switchClass = ref('')
const listRenderKey = ref(0)
let lastMonthSwitchAt = 0
let pullArmed = false

const pullText = computed(() => {
  const next = pullDirection.value > 0
  return pullState.value === 'ready'
    ? (next ? '松开切换到更晚' : '松开切换到更早')
    : (next ? '下拉查看更晚的记录' : '上拉查看更早的记录')
})

const noMoreText = computed(() => atRenderLimit.value
  ? `已显示最近 ${MAX_RENDER_COUNT} 条，可能有更早的记录没显示，缩小时间范围或加筛选条件可看全`
  : '已显示全部记录')

const pullIndicatorStyle = computed(() => {
  if (pullDirection.value > 0) {
    return { top: indicatorTop.value + 'px', bottom: 'auto' }
  }
  return { bottom: indicatorBottom.value + 'px', top: 'auto' }
})

// 列表实际滚动容器是 .transactions-page
const getListScroller = (el) => {
  return el.closest?.('.transactions-page') || el
}

const onListTouchStart = (e) => {
  anchorUserMoved = true
  pullArmed = false
  pullState.value = 'none'
  // 弹层/转轮打开或触摸落在头部区域时不响应拉动切换
  if (showFilterSheet.value || showTripleWheel.value || showRangeSheet.value) return
  if (e.target.closest?.('.tx-header')) return
  pullArmed = true
  const scroller = getListScroller(e.currentTarget)
  listTouchStartY.value = e.touches[0].clientY
  listAtTop.value = scroller.scrollTop <= 5
  listAtBottom.value = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <= 5
  // 计算指示器显示位置（头部下方 / 底部导航栏上方）
  const header = document.querySelector('.tx-header')
  const tabBar = document.querySelector('.tab-bar')
  indicatorTop.value = (header ? header.getBoundingClientRect().bottom : 110) + 12
  indicatorBottom.value = (tabBar ? tabBar.getBoundingClientRect().height : 96) + 16
}

const onListTouchMove = (e) => {
  if (!pullArmed) return
  // 这一根手指正在左滑删除，不要再触发「拉动切换月份」
  if (swipe.value.active && swipe.value.lock === 'x') return
  const dy = e.touches[0].clientY - listTouchStartY.value
  const now = Date.now()
  if (now - lastMonthSwitchAt < 1000 || isLoading.value) return

  if (listAtTop.value && dy > 0) {
    // 顶部下拉 → 切换下个月
    pullDirection.value = 1
    pullState.value = dy >= PULL_THRESHOLD ? 'ready' : 'pulling'
    e.preventDefault()
    return
  }
  if (listAtBottom.value && dy < 0 && !hasMore.value) {
    // 底部上拉 → 切换上个月
    pullDirection.value = -1
    pullState.value = -dy >= PULL_THRESHOLD ? 'ready' : 'pulling'
    e.preventDefault()
    return
  }
  if (pullState.value !== 'none') {
    pullState.value = 'none'
  }
}

const onListTouchEnd = () => {
  pullArmed = false
  if (pullState.value === 'ready' && !isLoading.value) {
    lastMonthSwitchAt = Date.now()
    switchMonth(pullDirection.value)
  }
  pullState.value = 'none'
}

const switchMonth = async (delta) => {
  if (isLoading.value) return
  const prevStart = rangeStart.value
  const prevEnd = rangeEnd.value
  // 范围正好覆盖整数个月时按覆盖的月数整体平移（整年就是按年翻页），否则两端各平移一个月
  const s = dayjs(rangeStart.value)
  const e = dayjs(rangeEnd.value)
  const wholeMonths = s.date() === 1 && e.date() === e.daysInMonth()
  const step = wholeMonths ? Math.max(1, e.diff(s, 'month') + 1) : 1
  const nextStart = s.add(delta * step, 'month')
  rangeStart.value = formatDate(nextStart)
  rangeEnd.value = formatDate(wholeMonths ? nextStart.add(step, 'month').subtract(1, 'day') : e.add(delta, 'month'))
  switchClass.value = delta > 0 ? 'month-switch-next' : 'month-switch-prev'
  listRenderKey.value++
  await fetchTransactions(true)
  if (transactions.value.length === 0) {
    // 该方向没有数据：回退到原范围并提示
    rangeStart.value = prevStart
    rangeEnd.value = prevEnd
    switchClass.value = delta > 0 ? 'month-switch-prev' : 'month-switch-next'
    listRenderKey.value++
    await fetchTransactions(true)
    showToast(delta > 0 ? '没有更新的流水了' : '没有更早的流水了')
  }
}

const fetchTransactions = async (reset = false) => {
  if (isLoading.value) return
  
  if (reset) {
    currentPage.value = 1
    transactions.value = []
    hasMore.value = true
    atRenderLimit.value = false
    // 清空缓存
    iconCache.clear()
    transactionIconCache.clear()
  }
  
  // 检查是否已经达到最大渲染数量
  if (!reset && transactions.value.length >= MAX_RENDER_COUNT) {
    hasMore.value = false
    atRenderLimit.value = true
    return
  }
  
  isLoading.value = true
  
  try {
    const params = {
      start_date: rangeStart.value,
      end_date: rangeEnd.value,
      type: selectedType.value,
      page: currentPage.value,
      limit: limit
    }
    
    if (keyword.value) {
      params.keyword = keyword.value
    }
    // 添加类别筛选参数
    if (selectedParentCategory.value === 'uncategorized') {
      params.category_id = 'uncategorized'
    } else if (selectedParentCategory.value && selectedParentCategory.value !== 'all') {
      params.parent_category_id = selectedParentCategory.value
    }
    if (selectedChildCategory.value && selectedChildCategory.value !== 'all') {
      params.category_id = selectedChildCategory.value
    }
    
    const res = await request.get('/transactions', { params })
    
    const newTransactions = res.transactions || res.data || []
    
    if (reset) {
      transactions.value = newTransactions
    } else {
      // 确保不超过最大渲染数量
      const remainingSlots = MAX_RENDER_COUNT - transactions.value.length
      const toAdd = newTransactions.slice(0, remainingSlots)
      transactions.value = [...transactions.value, ...toAdd]
    }
    
    stats.value = res.stats || { total_income: 0, total_expense: 0, balance: 0 }
    // 每日合计只跟筛选条件有关，第一页取一次就够；翻页时不再重复整表扫描
    if (currentPage.value === 1) {
      dailyStats.value = res.dailyStats || {}
    }
    hasMore.value = newTransactions.length === limit && transactions.value.length < MAX_RENDER_COUNT
    // 这一页取满了说明后面还有记录；此时又不能再加，就是撞到渲染上限了
    atRenderLimit.value = !hasMore.value && newTransactions.length === limit
    currentPage.value++
    
  } catch (error) {
    console.error('获取交易列表失败:', error)
  } finally {
    isLoading.value = false
  }

  // 每次重新加载（进入页面 / 换筛选 / 切月份）后都把视口定位到今天，而不是停在最上面那几条未来分期
  if (reset) await scrollToTodayAnchor()
}

// ===== 初始定位到今天 =====
// 列表本身是纯时间倒序（未到期的分期排在今天上方），打开时滚动到今天所在的日期分隔条，
// 想看今天之后的流水，从今天往上滑即可，不会丢记录
const pageRef = ref(null)
let anchorScrollToken = 0
// 用户已经动手滑动过，就不再自动把视口拉回今天
let anchorUserMoved = false
const onAnchorUserInteract = () => { anchorUserMoved = true }

// 找到第一条「日期 <= 今天」的日期分隔条：今天有记录时就是今天，今天没记录时是最新的过去日期
const findTodayAnchorEl = () => {
  const page = pageRef.value
  if (!page) return null
  const today = dayjs().format('YYYY-MM-DD')
  for (const el of page.querySelectorAll('.date-separator')) {
    if ((el.dataset.date || '') <= today) return el
  }
  return null
}

// 让锚点行的顶边正好贴在吸顶头部的下沿。用两者当前可视位置的差值来修正，
// 不拿 offsetHeight 自己算：头部里的信用卡区等是异步渲染/展开的，高度可能晚一拍才定下来，
// 直接算偏移量在手机上会被挤进头部下面
const alignTodayAnchor = () => {
  const page = pageRef.value
  if (!page) return
  const anchor = findTodayAnchorEl()
  if (!anchor) {
    // 整个列表都是未来记录（比如切到了下个月）：没有「今天」可对齐，直接停在顶部
    page.scrollTop = 0
    return
  }
  const header = page.querySelector('.tx-header')
  const headerBottom = header
    ? header.getBoundingClientRect().bottom
    : page.getBoundingClientRect().top
  const delta = anchor.getBoundingClientRect().top - headerBottom
  if (Math.abs(delta) > 0.5) {
    page.scrollTop = Math.max(0, page.scrollTop + delta)
  }
}

const scrollToTodayAnchor = async () => {
  const token = ++anchorScrollToken
  anchorUserMoved = false
  await nextTick()
  // 上方未来分期太多时，今天可能还没进入已加载的页，继续往后取直到锚点出现或真的到底
  while (pageRef.value && !findTodayAnchorEl() && hasMore.value && !isLoading.value) {
    await fetchTransactions(false)
    if (token !== anchorScrollToken) return
    await nextTick()
  }
  if (token !== anchorScrollToken) return
  await nextTick()
  if (!pageRef.value) return
  alignTodayAnchor()
  // 异步内容（分类图标、信用卡区、字体）晚一点撑开布局时再校一次；
  // 期间用户自己滑动了就不要再抢视口
  const settle = async (ms) => {
    await new Promise((r) => setTimeout(r, ms))
    if (token !== anchorScrollToken || anchorUserMoved) return false
    alignTodayAnchor()
    return true
  }
  requestAnimationFrame(() => {
    if (token === anchorScrollToken && !anchorUserMoved) alignTodayAnchor()
  })
  if (await settle(90)) await settle(280)
}

const formatNumber = (num) => {
  // 使用 Math.round 避免浮点数精度问题，保留两位小数
  const value = Math.round((parseFloat(num || 0) + Number.EPSILON) * 100) / 100
  return value.toFixed(2)
}

// 日期分隔线上的当日合计：过万自动换成「万」，避免大额时把一行撑变形。
// 1 万以下仍保留两位小数，用户看到的就是原始金额
const formatDayAmount = (num) => {
  const value = Math.abs(parseFloat(num) || 0)
  if (value >= 10000) {
    const wan = Math.round((value / 10000) * 100) / 100
    return `¥${wan.toFixed(2).replace(/\.?0+$/, '')}万`
  }
  return `¥${(Math.round((value + Number.EPSILON) * 100) / 100).toFixed(2)}`
}

// 删除一笔流水后同步当日合计和顶部汇总，不用整页重新拉数据，
// 否则列表会跳回顶部、用户刚翻到的位置就丢了
const applyDeleteToStats = (tx) => {
  const amount = Math.abs(parseFloat(tx.amount) || 0)
  const day = dayjs(tx.datetime).format('YYYY-MM-DD')
  const bucket = dailyStats.value[day]
  if (bucket) {
    const key = tx.type === 'income' ? 'income' : 'expense'
    bucket[key] = Math.max(0, Math.round(((bucket[key] || 0) - amount + Number.EPSILON) * 100) / 100)
  }

  const totalIncome = tx.type === 'income'
    ? Math.max(0, (stats.value.total_income || 0) - amount)
    : (stats.value.total_income || 0)
  const totalExpense = tx.type === 'expense'
    ? Math.max(0, (stats.value.total_expense || 0) - amount)
    : (stats.value.total_expense || 0)
  stats.value = {
    total_income: Math.round((totalIncome + Number.EPSILON) * 100) / 100,
    total_expense: Math.round((totalExpense + Number.EPSILON) * 100) / 100,
    balance: Math.round((totalIncome - totalExpense + Number.EPSILON) * 100) / 100
  }
}

const formatTime = (datetime) => {
  return dayjs(datetime).format('HH:mm')
}

const formatDateLabel = (dateStr) => {
  const d = dayjs(dateStr)
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  const today = dayjs().format('YYYY-MM-DD')
  const yesterday = dayjs().subtract(1, 'day').format('YYYY-MM-DD')
  if (dateStr === today) return '今天 ' + d.format('MM月DD日')
  if (dateStr === yesterday) return '昨天 ' + d.format('MM月DD日')
  return d.format('MM月DD日') + ' ' + weekdays[d.day()]
}

// 分类图标缓存 Map<category_id, svg_string>
const iconCache = new Map()

const getCategoryIconSvg = (category) => {
  if (!category) return defaultIcon.svg
  
  // 使用缓存避免重复计算
  const cacheKey = `cat_${category.id}`
  if (iconCache.has(cacheKey)) {
    return iconCache.get(cacheKey)
  }
  
  let svg
  if (category.custom_icon) {
    svg = `<img src="${category.custom_icon}" class="category-icon-img" />`
  } else if (category.icon) {
    const icon = getIconByKey(category.icon)
    svg = icon.svg
  } else {
    svg = defaultIcon.svg
  }
  
  iconCache.set(cacheKey, svg)
  return svg
}

// 交易图标缓存 Map<transaction_id, svg_string>
const transactionIconCache = new Map()

const getCategoryIcon = (transaction) => {
  if (!transaction) return defaultIcon.svg
  
  // 使用缓存避免重复计算
  const cacheKey = `txn_${transaction.id}`
  if (transactionIconCache.has(cacheKey)) {
    return transactionIconCache.get(cacheKey)
  }
  
  let svg
  // 优先使用二级分类的图标
  if (transaction.category_id && categories.value.length > 0) {
    const category = categories.value.find(c => c.id === transaction.category_id)
    if (category) {
      svg = getCategoryIconSvg(category)
      transactionIconCache.set(cacheKey, svg)
      return svg
    }
  }
  // 回退到一级分类图标
  if (transaction.parent_category_name) {
    const parentCategory = categories.value.find(c => c.name === transaction.parent_category_name && c.parent_id === null)
    if (parentCategory) {
      svg = getCategoryIconSvg(parentCategory)
      transactionIconCache.set(cacheKey, svg)
      return svg
    }
  }
  // 默认图标
  svg = defaultIcon.svg
  transactionIconCache.set(cacheKey, svg)
  return svg
}

const getAmountClass = (type) => {
  return {
    'amount-expense': type === 'expense',
    'amount-income': type === 'income'
  }
}

const getAmountPrefix = (type) => {
  if (type === 'expense') return '-'
  if (type === 'income') return '+'
  return ''
}

// 信用卡账户列表 (直接从数据库加载)
const creditCardAccounts = ref([])

// 信用卡待还金额缓存。原来在模板里直接调用 getCreditCardBalance，
// 每次重渲染（左滑的每一帧、加载更多）都要把全部流水按账户扫一遍，
// 数据量一大就会卡死，所以改成一次性算好
const creditCardBalances = ref({})

// 计算信用卡待还金额 (按当前账期计算)
const computeCreditCardBalances = () => {
  const allTransactions = window.localDB?.data?.transactions || []
  const today = new Date()
  const currentDay = today.getDate()
  const currentMonth = today.getMonth() + 1
  const currentYear = today.getFullYear()
  const map = {}

  for (const account of creditCardAccounts.value) {
    if (!account || account.type !== 'credit') continue
    const billingDay = account.billing_cycle_start || 1

    // 计算当前账期：从上个账单日到下个账单日前一天
    // 例如：账单日 10 日，今天 21 日，则账期为 4 月 10 日 - 5 月 9 日
    let startDate, endDate
    if (currentDay >= billingDay) {
      startDate = new Date(currentYear, currentMonth - 1, billingDay)
      endDate = new Date(currentYear, currentMonth, billingDay)
      endDate.setDate(endDate.getDate() - 1)
    } else {
      startDate = new Date(currentYear, currentMonth - 2, billingDay)
      endDate = new Date(currentYear, currentMonth - 1, billingDay)
      endDate.setDate(endDate.getDate() - 1)
    }

    let total = 0
    for (const t of allTransactions) {
      if (t.account_id !== account.id) continue
      if (t.type !== 'expense') continue
      const tDate = new Date(t.datetime)
      if (tDate >= startDate && tDate <= endDate) {
        total += Math.abs(parseFloat(t.amount) || 0)
      }
    }
    map[account.id] = total
  }
  creditCardBalances.value = map
}

// 加载信用卡账户
const fetchCreditCardAccounts = async () => {
  try {
    const res = await request.get('/accounts')
    creditCardAccounts.value = res.filter(a => a.type === 'credit')
    computeCreditCardBalances()
  } catch (error) {
    console.error('加载信用卡账户失败:', error)
  }
}

const editTransaction = (transaction) => {
  // 跳转到编辑页面
  router.push(`/edit-record/${transaction.id}`)
}

const fetchCategories = async () => {
  try {
    const res = await request.get('/categories')
    categories.value = res
    // 清空图标缓存，确保使用最新的分类数据
    iconCache.clear()
    transactionIconCache.clear()
  } catch (error) {
    console.error('获取分类失败:', error)
  }
}

const handleDataImported = (event) => {
  fetchTransactions(true)
}

onMounted(async () => {
  await fetchCategories()
  // 信用卡区属于吸顶头部的一部分：先把它渲染完再定位，否则头部长高后会把「今天」那一行挤到头部下面
  await fetchCreditCardAccounts()
  // 走 reset 分支，加载完成后会自动滚动定位到今天（未来分期留在今天上方，可上滑查看）
  await fetchTransactions(true)

  // 注册返回键优先处理（由 main.js 的 backButton / 右滑返回处理器调用）
  ui.registerBackHandler(handleBackPressed)
  window.addEventListener('data-imported', handleDataImported)
})

onUnmounted(() => {
  clearTimeout(searchTimeout)
  ui.unregisterBackHandler(handleBackPressed)
  window.removeEventListener('data-imported', handleDataImported)
})
</script>

<style scoped>
.transactions-page {
  height: 0;
  min-height: 100%;
  overflow-y: auto;
  /* 关掉浏览器的滚动锚定：头部异步撑高时浏览器会自作主张补偿 scrollTop，
     把原本对齐在头部下方的「今天」那一行顶进吸顶头部里 */
  overflow-anchor: none;
  background-color: var(--bg-secondary);
}

/* ===== 头部 ===== */
.tx-header {
  background: var(--bg-primary);
  padding: 8px 16px 10px 16px;
  padding-top: calc(8px + env(safe-area-inset-top, 33px));
  border-bottom: 1px solid var(--border-color);
  position: sticky;
  top: 0;
  z-index: 20;
}

.tx-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.tx-sub-row {
  margin-top: 2px;
  padding-left: 0;
}

.tx-balance-area {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.tx-balance-label {
  font-size: 13px;
  color: var(--text-secondary);
  font-weight: 400;
}

.tx-balance-value {
  font-size: 26px;
  font-weight: 700;
  font-family: 'SF Mono', 'JetBrains Mono', 'DIN', 'Menlo', monospace;
  letter-spacing: -0.5px;
  line-height: 1.2;
}

.tx-period-chip {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 6px;
  padding: 4px 10px;
  border: 1px solid var(--border-color);
  border-radius: 14px;
  background: var(--bg-secondary);
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 1.35;
  cursor: pointer;
  max-width: 100%;
  width: fit-content;
}

/* 筛选条件多的时候折成两行显示，超过两行才省略号。
   原来靠 overflow:hidden 直接裁掉，末尾的箭头和文字会被切一半 */
.period-text {
  flex: 1;
  min-width: 0;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  word-break: break-word;
  text-align: left;
}

.tx-period-chip:active { background: var(--bg-tertiary) }

.tx-period-chip.has-filter {
  border-color: var(--primary-color);
  color: var(--primary-color);
}

.period-arrow { font-size: 13px; opacity: 0.5 }

.tx-header-actions {
  display: flex;
  gap: 4px;
}

.tx-action-btn {
  width: 38px;
  height: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 50%;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.15s;
  touch-action: manipulation;
  -webkit-touch-callout: none;
}
.tx-action-btn:active { transform: scale(0.92) }

.tx-action-btn.active {
  background: var(--primary-color);
  border-color: var(--primary-color);
  color: #fff;
}

.tx-inline-stat {
  font-size: 13px;
  color: var(--text-secondary);
}

.tx-inline-stat .amount-income { font-size: 13px; font-weight: 600; }
.tx-inline-stat .amount-expense { font-size: 13px; font-weight: 600; }

.tx-inline-divider {
  margin: 0 8px;
  color: var(--border-color);
  font-size: 12px;
}

/* 信用卡可折叠区域 */
.tx-credit-section {
  margin-top: 6px;
  border-top: 1px solid var(--border-color);
  padding-top: 6px;
}

.tx-credit-toggle {
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 10px;
  user-select: none;
}

.tx-credit-label {
  font-size: 12px;
  color: var(--text-secondary);
  flex-shrink: 0;
}

.tx-credit-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  overflow: hidden;
  max-height: 26px;
  opacity: 0.7;
  transition: max-height 0.25s ease, opacity 0.2s ease, margin-top 0.25s ease;
  margin-top: 0;
}

.tx-credit-section.expanded .tx-credit-pills {
  max-height: 120px;
  opacity: 1;
  margin-top: 6px;
}

.tx-credit-pill {
  font-size: 12px;
  color: var(--text-secondary);
  background: var(--bg-secondary);
  padding: 2px 8px;
  border-radius: 10px;
  white-space: nowrap;
}

.tx-credit-pill .amount-expense { font-size: 12px; font-weight: 600; }

/* 搜索栏 */
.tx-search-bar {
  margin-top: 8px;
  position: relative;
}

.tx-search-bar input {
  width: 100%;
  padding: 8px 34px 8px 12px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius);
  background: var(--bg-secondary);
  color: var(--text-primary);
  font-size: 14px;
  outline: none;
  box-sizing: border-box;
}

.tx-search-bar input:focus { border-color: var(--primary-color); }

.tx-search-bar input::placeholder { color: var(--text-disabled); font-size: 12px }

/* 清空按钮：只在输入框有内容时显示 */
.tx-search-clear {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: var(--bg-tertiary);
  color: var(--text-secondary);
  cursor: pointer;
}

.tx-search-clear:active { opacity: 0.6; }

/* 搜索栏动画 */
.search-slide-enter-active,
.search-slide-leave-active {
  transition: all 0.2s ease;
  overflow: hidden;
}

.search-slide-enter-from,
.search-slide-leave-to {
  opacity: 0;
  max-height: 0;
  margin-top: 0;
}

.search-slide-enter-to,
.search-slide-leave-from {
  opacity: 1;
  max-height: 50px;
  margin-top: 8px;
}

/* ===== 统一筛选面板 ===== */
.filter-sheet-body {
  padding: 4px 16px 24px;
}

.filter-sheet-group {
  margin-top: 12px;
}

.filter-sheet-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
  margin-bottom: 6px;
}

.filter-sheet-options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.fs-option {
  padding: 6px 14px;
  border: 1px solid var(--border-color);
  border-radius: 20px;
  background: var(--bg-secondary);
  color: var(--text-primary);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
}

.fs-option:active { transform: scale(0.95) }

.fs-option.active {
  background: var(--primary-color);
  border-color: var(--primary-color);
  color: #fff;
}

.filter-sheet-footer {
  display: flex;
  gap: 10px;
  padding: 12px 16px 20px;
  border-top: 1px solid var(--border-color);
}

.fs-reset-btn {
  flex: 1;
  padding: 10px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius);
  background: var(--bg-secondary);
  color: var(--text-primary);
  font-size: 14px;
  cursor: pointer;
}

.fs-reset-btn:active { background: var(--bg-tertiary) }

.fs-confirm-btn {
  flex: 2;
  padding: 10px;
  border: none;
  border-radius: var(--radius);
  background: var(--primary-color);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.fs-confirm-btn:active { opacity: 0.85 }

/* 转轮面板通用样式（与 DateTimeWheel 统一） */
.ymw-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 2000;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.ymw-panel {
  width: 100%;
  max-width: 480px;
  background: var(--bg-primary);
  border-radius: 20px 20px 0 0;
  overflow: hidden;
  padding-bottom: var(--nav-bar-height, env(safe-area-inset-bottom, 16px));
}

.ymw-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border-color);
}

.ymw-title {
  font: 500 16px/24px 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--text-primary);
}

.ymw-btn {
  font: 500 15px/24px 'Roboto', 'Noto Sans SC', sans-serif;
  background: none;
  border: none;
  padding: 4px 8px;
  cursor: pointer;
  min-width: 48px;
}

.ymw-btn-cancel { color: var(--text-muted) }
.ymw-btn-confirm { color: var(--primary-color) }

.ymw-labels {
  display: flex;
  padding: 4px 0;
  border-bottom: 1px solid var(--border-color);
}

.ymw-label {
  flex: 1;
  text-align: center;
  font: 400 12px/20px 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--text-muted);
}

.ymw-body {
  position: relative;
  height: 220px;
  overflow: hidden;
  background: var(--bg-primary);
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%);
  mask-image: linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%);
}

.ymw-columns {
  display: flex;
  height: 100%;
}

.ymw-indicator {
  position: absolute;
  top: 50%;
  left: 8px;
  right: 8px;
  height: 44px;
  transform: translateY(-50%);
  border-top: 1px solid var(--border-color);
  border-bottom: 1px solid var(--border-color);
  pointer-events: none;
}

.transaction-list {
  padding: 0 12px;
}

/* 月份切换动画 */
.transaction-list-inner.month-switch-next { animation: month-next-in 0.32s cubic-bezier(0.22, 0.61, 0.36, 1); }
.transaction-list-inner.month-switch-prev { animation: month-prev-in 0.32s cubic-bezier(0.22, 0.61, 0.36, 1); }
@keyframes month-next-in { from { opacity: 0; transform: translateY(-36px); } to { opacity: 1; transform: translateY(0); } }
@keyframes month-prev-in { from { opacity: 0; transform: translateY(36px); } to { opacity: 1; transform: translateY(0); } }

/* 拉动切换月份指示器 */
.month-pull-indicator {
  position: fixed;
  left: 50%;
  transform: translateX(-50%);
  z-index: 50;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 20px;
  background-color: var(--bg-primary);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  pointer-events: none;
  white-space: nowrap;
}
.month-pull-indicator .pull-icon {
  display: inline-block;
  font-size: 18px;
  line-height: 1;
  transition: transform 0.2s ease;
}
.month-pull-indicator.is-top .pull-icon { transform: rotate(90deg); }
.month-pull-indicator.is-bottom .pull-icon { transform: rotate(-90deg); }
.month-pull-indicator.ready { color: var(--primary-color); }
.month-pull-indicator.ready.is-top .pull-icon { transform: rotate(-90deg); }
.month-pull-indicator.ready.is-bottom .pull-icon { transform: rotate(90deg); }
.pull-fade-enter-active, .pull-fade-leave-active { transition: opacity 0.18s ease, transform 0.18s ease; }
.pull-fade-enter-from, .pull-fade-leave-to { opacity: 0; transform: translateX(-50%) translateY(6px); }

/* 日期分隔线：左边日期、中间一条细线、右边当日「支/收」合计。
   左侧日期可以有省略号（极端窄屏），右侧金额靠右固定不换行——
   之前把日期放在两条 ::before/::after 细线中间，再加金额一挤就会断行/错位 */
.date-separator {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 4px 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-muted);
  min-width: 0;
}

.date-label {
  flex: 0 1 auto;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.date-rule {
  flex: 1 1 auto;
  min-width: 4px;
  height: 1px;
  background: var(--border-color);
}

.date-day-sum {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  max-width: 64%;
  overflow: hidden;
}

.day-sum-item {
  display: inline-flex;
  align-items: baseline;
  gap: 1px;
  flex: 0 0 auto;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  /* 数字等宽：金额变化时列宽不跳动 */
  font-variant-numeric: tabular-nums;
  font-family: 'SF Mono', 'JetBrains Mono', 'DIN', 'Menlo', monospace;
  letter-spacing: -0.2px;
}

.day-sum-tag {
  font-size: 10px;
  font-weight: 500;
  opacity: 0.85;
  margin-right: 1px;
}

.day-sum-expense { color: var(--expense-color, #2e7d32); }
.day-sum-income { color: var(--income-color, #c62828); }

/* 左滑删除：删除按钮垫在底层，内容层左滑后露出 */
.tx-swipe {
  position: relative;
  margin-bottom: 8px;
  border-radius: var(--radius-md, 12px);
  overflow: hidden;
  /* 纵向仍交给列表滚动，横向手势由组件自己处理 */
  touch-action: pan-y;
}

.tx-swipe-del {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 76px;
  padding: 0;
  border: none;
  border-radius: 0 var(--radius-md, 12px) var(--radius-md, 12px) 0;
  background: var(--danger-color, #ef4444);
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  /* 没滑开时彻底藏起来：卡片圆角和独立合成层的边缘会有 1px 抗锯齿缝隙，
     安卓 WebView 上会从右边透出一条红边，像删除按钮漏出来了一样。
     收起动画（0.22s）结束后再隐藏，过程里由滑回的卡片盖住 */
  visibility: hidden;
  transition: visibility 0s linear 0.22s;
}

.tx-swipe-del.shown {
  visibility: visible;
  transition-delay: 0s;
}

.tx-swipe-del:active { filter: brightness(0.94) }

/* 拖动过程中不要过渡，否则手指跟不住 */
.tx-swipe.dragging .transaction-item { transition: none }

.transaction-item {
  display: flex;
  align-items: center;
  padding: 14px 12px;
  background-color: var(--bg-primary);
  border-radius: var(--radius-md, 12px);
  cursor: pointer;
  transition: transform 0.22s cubic-bezier(0.22, 0.61, 0.36, 1), background-color 0.15s ease, border-radius 0.22s cubic-bezier(0.22, 0.61, 0.36, 1);
  position: relative;
  overflow: hidden;
  min-height: 72px;
  will-change: transform;
}

/* 滑开后收起卡片右侧圆角：否则卡片的圆角弧线与删除按钮的直角之间
   会露出两块红色三角缺口，看起来像被切开了一样 */
.transaction-item.is-revealed {
  border-radius: var(--radius-md, 12px) 0 0 var(--radius-md, 12px);
}

/* 按下的反馈色不能直接覆盖 background-color：--bg-hover 是半透明的
   （rgba(…,0.06)），一覆盖卡片就透了，垫在底层的红色「删除」按钮会显出来，
   点卡片进编辑时就会闪一下删除按钮。用一层渐变叠在不透明底色上达到同样效果 */
.transaction-item:active {
  background-image: linear-gradient(var(--bg-hover), var(--bg-hover));
}

.transaction-icon {
  width: 42px;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 12px;
  flex-shrink: 0;
  color: var(--primary-color);
}



.transaction-icon :deep(img) {
  width: 38px;
  height: 38px;
  object-fit: contain;
}

.transaction-info {
  flex: 1;
  min-width: 0;
}

.transaction-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.category-name {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-primary);
}

.category-name.income { color: var(--income-color); }
.category-name.expense { color: var(--expense-color); }

.transaction-account {
  font-size: 11px;
  color: var(--text-muted);
  background-color: var(--bg-secondary);
  padding: 1px 5px;
  border-radius: 4px;
  white-space: nowrap;
}

.transaction-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  flex-shrink: 0;
  margin-left: 8px;
  gap: 2px;
}

.transaction-meta {
  display: flex;
  gap: 8px;
  font-size: 12px;
  color: var(--text-muted);
  overflow: hidden;
  min-width: 0;
}

.transaction-time {
  flex-shrink: 0;
}

/* 备注占满剩余宽度，只有真的放不下时才省略号，避免明明有空位也被截断 */
.transaction-note {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.transaction-amount {
  font-size: 17px;
  font-weight: 600;
  flex-shrink: 0;
  font-family: 'SF Mono', 'JetBrains Mono', 'DIN', 'Menlo', monospace;
}

.loading-indicator,
.no-more {
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 16px;
  padding-bottom: 80px;
  font-size: 14px;
  color: var(--text-muted);
}

.loading-indicator {
  color: var(--primary-color);
}

.load-more-container {
  display: flex;
  justify-content: center;
  padding: 16px;
}

.load-more-btn {
  padding: 10px 24px;
  background-color: var(--bg-primary);
  border: 1px solid var(--border-color);
  border-radius: var(--radius);
  color: var(--text-primary);
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.load-more-btn:hover:not(:disabled) {
  background-color: var(--primary-color);
  border-color: var(--primary-color);
  color: white;
}

.load-more-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.close-btn {
  background: none;
  border: none;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
  cursor: pointer;
  border-radius: var(--radius);
  transition: all 0.2s ease;
  font-size: 18px;
}

.close-btn:hover {
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
}

/* 选择器遮罩 */
.picker-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  z-index: 400;
  display: flex;
  align-items: flex-end;
}

.picker-content {
  width: 100%;
  max-width: 768px;
  margin: 0 auto var(--nav-bar-height, env(safe-area-inset-bottom, 0px));
  background-color: var(--bg-primary);
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
  max-height: 70vh;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.picker-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid var(--border-color);
  font-size: 16px;
  font-weight: 500;
}

/* 分类列表 */
.category-list {
  padding: 8px;
}

.category-group {
  margin-bottom: 16px;
}

.category-parent {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-secondary);
  padding: 8px 16px;
}

.parent-icon {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--primary-color);
}



.parent-icon :deep(img) {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.category-children {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  padding: 0 16px;
}

.category-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 8px;
  text-align: center;
  background-color: var(--bg-secondary);
  border-radius: var(--radius);
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.category-item:hover {
  background-color: var(--bg-tertiary);
}

.category-item.active {
  background-color: var(--primary-color);
  color: white;
}

.child-icon {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
}

.category-item.active .child-icon {
  color: white;
}



.child-icon :deep(img) {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

:deep(.category-icon-img) {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

/* 账户列表 */
.account-list {
  padding: 8px;
}

.account-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid var(--border-color);
  cursor: pointer;
}

.account-item.active {
  background-color: var(--bg-secondary);
}

.account-name {
  font-size: 14px;
}

.account-balance {
  font-size: 14px;
  color: var(--text-muted);
}

.slide-up-enter-active,
.slide-up-leave-active {
  transition: transform 0.3s ease;
}

.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
}
</style>
