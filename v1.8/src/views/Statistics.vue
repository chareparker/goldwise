<template>
  <div class="statistics-page">
    <!-- 概览卡片 -->
    <div class="overview-card">
      <div class="overview-header">
        <span class="overview-title">财务概览</span>
        <button type="button" class="overview-period" @pointerdown.prevent.stop="showRangeSheet = true">
          {{ currentTimeLabel }}
          <span class="period-arrow">›</span>
        </button>
      </div>
      <!-- 有数据时显示 -->
      <div v-if="hasData" class="overview-grid">
        <div class="overview-item">
          <span class="overview-label">总收入</span>
          <span class="overview-value amount-income">¥{{ formatNumber(statistics.overview?.total_income) }}</span>
        </div>
        <div class="overview-item">
          <span class="overview-label">总支出</span>
          <span class="overview-value amount-expense">¥{{ formatNumber(statistics.overview?.total_expense) }}</span>
        </div>
        <div class="overview-item">
          <span class="overview-label">结余</span>
          <span class="overview-value" :class="(statistics.overview?.balance || 0) >= 0 ? 'amount-income' : 'amount-expense'">
            ¥{{ formatNumber(statistics.overview?.balance) }}
          </span>
        </div>
        <div class="overview-item">
          <span class="overview-label">总负债</span>
          <span class="overview-value">¥{{ formatNumber(statistics.overview?.total_liabilities) }}</span>
        </div>
      </div>
      <!-- 无数据时显示 -->
      <div v-else class="empty-state">
        <div class="empty-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <rect x="3" y="3" width="18" height="18" rx="2"/>
            <path d="M3 9h18"/>
            <path d="M9 21V9"/>
          </svg>
        </div>
        <div class="empty-text">暂无统计数据</div>
        <div class="empty-hint">该时间段内还没有记账记录</div>
        <button class="empty-action-btn" @click="goToRecord">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="btn-icon">
            <path d="M12 5v14M5 12h14"/>
          </svg>
          开始记一笔
        </button>
      </div>
    </div>

    <!-- 分类统计 -->
    <div class="chart-card">
      <div class="chart-header">
        <span class="chart-title">分类统计</span>
        <div class="chart-controls">
          <div class="chart-toggle">
            <span
              :class="{ active: categoryType === 'expense' }"
              @click="changeCategoryType('expense')"
            >支出</span>
            <span
              :class="{ active: categoryType === 'income' }"
              @click="changeCategoryType('income')"
            >收入</span>
          </div>
        </div>
      </div>

      <!-- 一级分类饼图 -->
      <div class="chart-section">
        <!-- 有数据时显示饼图 -->
        <template v-if="hasCategoryData">
          <div class="pie-charts-container">
            <div class="chart-wrapper">
              <div class="chart-title-overlay">一级分类</div>
              <div ref="pieChartLevel1" class="chart" role="img" aria-label="一级分类占比饼图"></div>
            </div>
            <div class="chart-wrapper" v-show="selectedParent">
              <div class="chart-title-overlay">二级分类</div>
              <div ref="pieChartLevel2" class="chart" role="img" aria-label="二级分类占比饼图"></div>
            </div>
          </div>
          <!-- 一级分类列表 - 双列布局（保持左右结构） -->
          <div class="category-accordion" v-if="level1Categories.length > 0">
            <div
              v-for="(item, index) in level1Categories"
              :key="item.id"
              class="accordion-item"
              :class="{ expanded: selectedParent?.id === item.id }"
            >
              <div
                class="category-stat-item-compact accordion-header"
                :class="{ active: selectedParent?.id === item.id }"
                @click="selectParent(item)"
              >
                <div class="category-info-compact">
                  <span class="category-dot" :style="{ backgroundColor: getColor(index) }"></span>
                  <span class="category-name-compact">{{ item.name }}</span>
                </div>
                <div class="category-values-compact">
                  <span class="category-amount-compact">¥{{ formatNumber(item.total) }}</span>
                  <span class="category-percent-compact">{{ getPercent(item.total, level1Categories) }}%</span>
                  <span class="expand-arrow" :class="{ expanded: selectedParent?.id === item.id }">›</span>
                </div>
              </div>
              <div
                v-show="selectedParent?.id === item.id"
                class="accordion-content"
              >
                <div class="sub-category-list">
                  <div
                    v-for="(subItem, subIndex) in getSubCategories(item.id)"
                    :key="subItem.id"
                    class="category-stat-item-compact sub-category-item is-clickable"
                    @click.stop="goToTransactions(item.id, subItem.id)"
                  >
                    <div class="category-info-compact">
                      <span class="sub-branch-line"></span>
                      <span class="category-dot" :style="{ backgroundColor: getColor(subIndex) }"></span>
                      <span class="category-name-compact">{{ subItem.name }}</span>
                    </div>
                    <div class="category-values-compact">
                      <span class="category-amount-compact">¥{{ formatNumber(subItem.total) }}</span>
                      <span class="category-percent-compact">{{ getPercent(subItem.total, getSubCategories(item.id)) }}%</span>
                      <span class="expand-arrow">›</span>
                    </div>
                  </div>
                  <!-- 每个一级分类展开后最后都有一行「查看全部流水」：跳到流水页看这个
                       一级分类的完整明细（含它自身直接挂着的 + 各二级分类的）。之前只在
                       「一级分类自身有流水」时才显示，看上去像是单独给「其他支出」开了
                       后门，其实只是数据差异（其他支出有 647 笔直接挂在它下面）。统一成
                       每个分类都有，入口更好找 -->
                  <div
                    class="category-stat-item-compact sub-category-item is-clickable show-all-row"
                    @click.stop="goToTransactions(item.id, null)"
                  >
                    <div class="category-info-compact">
                      <span class="sub-branch-line"></span>
                      <span class="category-name-compact">查看「{{ item.name }}」全部流水</span>
                    </div>
                    <div class="category-values-compact">
                      <span class="expand-arrow">›</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </template>
        <!-- 无数据时显示 -->
        <div v-else class="empty-state-chart">
          <div class="empty-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <circle cx="12" cy="12" r="10"/>
              <path d="M8 12h8"/>
            </svg>
          </div>
          <div class="empty-text">暂无分类数据</div>
          <div class="empty-hint">该时间段内没有支出或收入记录</div>
        </div>
      </div>
    </div>

    <!-- 月度趋势 -->
    <div class="chart-card">
      <div class="chart-header">
        <span class="chart-title">月度趋势</span>
        <span v-if="cycleHint" class="chart-hint">{{ cycleHint }}</span>
      </div>
      <!-- 有数据时显示 -->
      <div v-if="hasTrendData" class="chart-wrapper trend-chart">
        <div ref="lineChart" class="chart" role="img" aria-label="收支趋势折线图"></div>
      </div>
      <!-- 无数据时显示 -->
      <div v-else class="empty-state-chart">
        <div class="empty-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
          </svg>
        </div>
        <div class="empty-text">暂无趋势数据</div>
        <div class="empty-hint">需要多个月份的数据才能显示趋势</div>
      </div>
    </div>



    <!-- 时间范围选择 -->
    <DateRangeSheet
      v-model="showRangeSheet"
      :start="rangeStart"
      :end="rangeEnd"
      :default-start="defaultRange.start"
      :default-end="defaultRange.end"
      @confirm="onRangeConfirm"
    />

  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useRouter } from 'vue-router'
// 按需引入 ECharts：只注册统计页真正用到的图表与组件，避免打进整包
import * as echarts from 'echarts/core'
import { PieChart, LineChart } from 'echarts/charts'
import {
  TooltipComponent,
  LegendComponent,
  GridComponent,
  DataZoomComponent,
  MarkLineComponent,
  AxisPointerComponent
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import request from '../utils/request'
import dayjs from 'dayjs'
import { useAppStore } from '../stores/app'
import { getCycleRange } from '../utils/billingCycle'
import DateRangeSheet from '../components/DateRangeSheet.vue'

// 注册统计页用到的图表与组件（饼图 / 折线图 + 提示框、图例、坐标轴、缩放、标线）
echarts.use([
  PieChart,
  LineChart,
  TooltipComponent,
  LegendComponent,
  GridComponent,
  DataZoomComponent,
  MarkLineComponent,
  AxisPointerComponent,
  CanvasRenderer
])

const appStore = useAppStore()

const getCycleStartDay = () => {
  const saved = localStorage.getItem('cycleStartDay')
  const parsed = parseInt(saved)
  return (!isNaN(parsed) && parsed >= 1 && parsed <= 31) ? parsed : 1
}

const formatDate = (d) => dayjs(d).format('YYYY-MM-DD')

// 默认查询范围：设置了账期起始日就按当前账期，否则按当前自然月
const getDefaultRange = () => {
  const cycleStartDay = getCycleStartDay()
  const range = getCycleRange(formatDate(dayjs()), cycleStartDay)
  return { start: range.start, end: range.end }
}

const defaultRange = getDefaultRange()
// 时间范围与流水页联动：两边共用 store 里这一份，谁改了另一页进来就跟上
const savedRange = appStore.txFilter
const rangeStart = ref(savedRange?.start ?? defaultRange.start)
const rangeEnd = ref(savedRange?.end ?? defaultRange.end)

const fetching = ref(false)
const showRangeSheet = ref(false)

const currentTimeLabel = computed(() => {
  const s = dayjs(rangeStart.value)
  const e = dayjs(rangeEnd.value)
  return `${s.format('YYYY/MM/DD')} ~ ${e.year() === s.year() ? e.format('MM/DD') : e.format('YYYY/MM/DD')}`
})

const onRangeConfirm = async ({ start, end }) => {
  rangeStart.value = start
  rangeEnd.value = end
  // 写回 store：切到流水页时用的是同一个时间范围
  appStore.txFilter = { ...(appStore.txFilter || {}), start, end }
  showRangeSheet.value = false
  await nextTick()
  fetchStatistics()
}
const categoryType = ref('expense')
const statistics = ref({ overview: {}, monthlyTrend: [] })
const selectedParent = ref(null)

// 单独获取分类列表用于显示一级分类名称
const allCategories = ref([])

const pieChartLevel1 = ref(null)
const pieChartLevel2 = ref(null)
const lineChart = ref(null)
let pieChartLevel1Instance = null
let pieChartLevel2Instance = null
let lineChartInstance = null

const colors = ['#f44336', '#ff9800', '#ffc107', '#4caf50', '#2196f3', '#9c27b0', '#795548', '#607d8b', '#e91e63', '#00bcd4']

// 是否有数据
const hasData = computed(() => {
  const totalIncome = statistics.value?.overview?.total_income || 0
  const totalExpense = statistics.value?.overview?.total_expense || 0
  return totalIncome > 0 || totalExpense > 0
})

// 是否有分类数据
const hasCategoryData = computed(() => {
  return level1Categories.value.length > 0
})

// 是否有趋势数据：账期补齐后横轴一定有 12 个点，全是 0 时仍然按「暂无数据」处理
const hasTrendData = computed(() => {
  const monthlyTrend = statistics.value?.monthlyTrend || []
  return monthlyTrend.length > 1 &&
    monthlyTrend.some(item => (parseFloat(item.income) || 0) !== 0 || (parseFloat(item.expense) || 0) !== 0)
})

// 趋势图标题旁的账期提示，避免用户误以为横轴还是自然月
const cycleHint = computed(() => {
  const day = getCycleStartDay()
  if (day === 1) return ''
  return `按账期 ${day}日 ~ 次月${day - 1}日`
})

// 一级分类数据 - 从二级分类的 parent_id 推断一级分类
const level1Categories = computed(() => {
  if (!statistics.value.categories || statistics.value.categories.length === 0) {
    return []
  }
  
  // 获取一级分类名称映射 - 从统计数据中直接获取一级分类
  const parentNameMap = {}
  
  // 方法 1: 从 allCategories 获取一级分类名称
  if (allCategories.value && allCategories.value.length > 0) {
    allCategories.value.forEach(c => {
      if (c.type === categoryType.value && (c.parent_id === null || c.parent_id === undefined || c.parent_id === 0)) {
        parentNameMap[c.id] = c.name
      }
    })
  }
  
  // 方法 2: 从统计数据中推断一级分类名称（当 allCategories 为空时使用）
  statistics.value.categories.forEach(c => {
    if (c.type !== categoryType.value) return
    // 如果是一级分类（没有 parent_id 或 parent_id 为 0）
    if (c.parent_id === null || c.parent_id === undefined || c.parent_id === 0) {
      parentNameMap[c.id] = c.name
    }
  })
  
  
  // 按一级分类汇总金额
  const parentMap = new Map()
  statistics.value.categories.forEach(c => {
    if (c.type !== categoryType.value) return
    
    const parentId = c.parent_id !== null && c.parent_id !== undefined && c.parent_id !== 0 ? Number(c.parent_id) : c.id
    const parentName = parentNameMap[parentId] || c.name
    
    if (!parentMap.has(parentId)) {
      parentMap.set(parentId, {
        id: parentId,
        name: parentName,
        total: 0
      })
    }
    parentMap.get(parentId).total += parseFloat(c.total || 0)
  })
  
  const result = Array.from(parentMap.values())
  return result
})

// 二级分类数据（根据选中的一级分类过滤）
const level2Categories = computed(() => {
  if (!statistics.value.categories || statistics.value.categories.length === 0 || !selectedParent.value) {
    return []
  }
  return getSubCategories(selectedParent.value.id)
})

const getSubCategories = (parentId) => {
  if (!statistics.value.categories || statistics.value.categories.length === 0) {
    return []
  }
  const result = statistics.value.categories.filter(c => 
    c.type === categoryType.value && 
    (c.parent_id === parentId || Number(c.parent_id) === Number(parentId))
  )
  return result
}

const getColor = (index) => colors[index % colors.length]

const router = useRouter()

// 跳转到流水页看明细：带上当前时间范围 + 选中的分类（childId 为 null 表示看该一级分类全部）
const goToTransactions = (parentId, childId) => {
  // 「未分类」不是真实分类：它是统计查询为 category_id 为空的历史流水合成的节点，
  // id 形如 uncategorized_expense。流水页只认 'uncategorized' 这个字面量，
  // 透传合成 id 会被 parseInt 成 NaN，跳过去永远查不到任何记录
  const pid = typeof parentId === 'string' && parentId.startsWith('uncategorized')
    ? 'uncategorized'
    : parentId
  appStore.txFilter = {
    start: rangeStart.value,
    end: rangeEnd.value,
    type: categoryType.value,
    parentCategory: pid,
    childCategory: childId ?? 'all',
    keyword: '',
    showSearch: false
  }
  router.push('/transactions')
}

// 跳转到记一笔页面
const goToRecord = () => {
  router.push('/record')
}

const getPercent = (total, list) => {
  const sum = list.reduce((acc, item) => acc + item.total, 0)
  return sum > 0 ? Math.round((total / sum) * 100) : 0
}

const formatNumber = (num) => {
  // 使用 Math.round 避免浮点数精度问题，保留两位小数
  const value = Math.round((parseFloat(num || 0) + Number.EPSILON) * 100) / 100
  return value.toFixed(2)
}

// 切换分类类型
const changeCategoryType = (type) => {
  categoryType.value = type
  selectedParent.value = null
  nextTick(() => {
    initCharts()
  })
}

// 选择一级分类
const selectParent = (item) => {
  if (selectedParent.value?.id === item.id) {
    selectedParent.value = null
  } else {
    selectedParent.value = item
  }
  nextTick(() => {
    initPieChartLevel2()
  })
}

const fetchStatistics = async () => {
  if (fetching.value) return
  fetching.value = true
  try {
    const params = {
      start_date: rangeStart.value,
      end_date: rangeEnd.value,
      // 趋势图要按同一个账期分桶，不传这个参数就退回自然月（旧行为）
      cycle_start_day: getCycleStartDay()
    }
    
    
    const res = await request.get('/statistics', { params })
    statistics.value = res
    
    // 获取所有分类用于显示一级分类名称
    const categoriesRes = await request.get('/categories', { params: { type: categoryType.value } })
    allCategories.value = categoriesRes
    
    // 默认选中第一个一级分类
    if (level1Categories.value.length > 0) {
      selectedParent.value = level1Categories.value[0]
    } else {
      selectedParent.value = null
    }
    
    nextTick(() => {
      initCharts()
    })
  } catch (error) {
    console.error('获取统计数据失败:', error)
  } finally {
    fetching.value = false
  }
}

const initCharts = () => {
  
  // 延时确保 DOM 已经渲染
  setTimeout(() => {
    initPieChartLevel1()
    initPieChartLevel2()
    initLineChart()
  }, 100)
}

const initPieChartLevel1 = () => {
  if (!pieChartLevel1.value) return
  
  if (pieChartLevel1Instance) {
    pieChartLevel1Instance.dispose()
  }
  
  pieChartLevel1Instance = echarts.init(pieChartLevel1.value)
  
  
  const data = level1Categories.value.map((item) => ({
    name: item.name,
    value: item.total,
    itemStyle: { color: item.color || getColor(level1Categories.value.indexOf(item)) }
  }))
  
  
  // 如果没有数据，显示空占位
  if (data.length === 0) {
    pieChartLevel1Instance.clear()
    return
  }
  
  const option = {
    grid: {
      top: 0,
      left: 0,
      right: 0,
      bottom: 0
    },
    series: [{
      type: 'pie',
      radius: ['35%', '65%'],
      center: ['50%', '50%'],
      avoidLabelOverlap: false,
      label: {
        show: false
      },
      emphasis: {
        label: {
          show: false
        },
        itemStyle: {
          shadowBlur: 10,
          shadowOffsetX: 0,
          shadowColor: 'rgba(0, 0, 0, 0.2)'
        }
      },
      data: data
    }]
  }
  
  pieChartLevel1Instance.setOption(option)
  
  // 添加点击事件
  pieChartLevel1Instance.on('click', (params) => {
    const category = level1Categories.value.find(c => c.name === params.name)
    if (category) {
      selectedParent.value = category
      nextTick(() => {
        initPieChartLevel2()
      })
    }
  })
}

const initPieChartLevel2 = () => {
  if (!pieChartLevel2.value) return
  
  if (pieChartLevel2Instance) {
    pieChartLevel2Instance.dispose()
  }
  
  pieChartLevel2Instance = echarts.init(pieChartLevel2.value)
  
  const data = level2Categories.value.map((item) => ({
    name: item.name,
    value: item.total,
    itemStyle: { color: item.color || getColor(level2Categories.value.indexOf(item)) }
  }))
  
  // 如果没有数据，显示空占位
  if (data.length === 0) {
    pieChartLevel2Instance.clear()
    return
  }
  
  const option = {
    grid: {
      top: 0,
      left: 0,
      right: 0,
      bottom: 0
    },
    series: [{
      type: 'pie',
      radius: ['35%', '65%'],
      center: ['50%', '50%'],
      avoidLabelOverlap: false,
      label: {
        show: false
      },
      emphasis: {
        label: {
          show: false
        },
        itemStyle: {
          shadowBlur: 10,
          shadowOffsetX: 0,
          shadowColor: 'rgba(0, 0, 0, 0.2)'
        }
      },
      data: data
    }]
  }
  
  pieChartLevel2Instance.setOption(option)
}

// —— 趋势图单指横向平移 ——
// 触屏上 ECharts 的 inside 缩放只能靠两指捏合，手指很难捏准；这里补一个
// 「单指左右拖动折线图平移时间窗」的手势。只有判定为横向滑动后才接管手势，
// 纵向滑动不拦截，照常交给页面上下滚动
const TREND_PAN_LOCK_PX = 8        // 超过这个位移才判定滑动方向
const TREND_PAN_LOCK_RATIO = 1.2   // 横向位移要明显大于纵向，才算平移
let trendZoomEnabled = false       // 当前是否可以缩放（月份超过 12 个）
let trendZoomRange = null          // 初始时间窗（百分比），作为兜底值
let trendPanTouch = null

// 读取当前时间窗。用户拖过滑块后以图表里的实际范围为准
const getTrendZoomRange = () => {
  const dz = lineChartInstance?.getOption()?.dataZoom
  const first = Array.isArray(dz) ? dz[0] : dz
  if (first && typeof first.start === 'number' && typeof first.end === 'number') {
    return { start: first.start, end: first.end }
  }
  return trendZoomRange || { start: 0, end: 100 }
}

const onTrendTouchStart = (e) => {
  trendPanTouch = null
  if (!trendZoomEnabled || e.touches.length !== 1) return
  const t = e.touches[0]
  trendPanTouch = { startX: t.clientX, startY: t.clientY, engaged: false, range: null }
}

const onTrendTouchMove = (e) => {
  if (!trendPanTouch || !trendZoomEnabled || e.touches.length !== 1) return
  const t = e.touches[0]
  const dx = t.clientX - trendPanTouch.startX
  const dy = t.clientY - trendPanTouch.startY

  if (!trendPanTouch.engaged) {
    if (Math.abs(dx) < TREND_PAN_LOCK_PX && Math.abs(dy) < TREND_PAN_LOCK_PX) return
    // 纵向为主：不接管，让页面正常滚动
    if (Math.abs(dx) < Math.abs(dy) * TREND_PAN_LOCK_RATIO) {
      trendPanTouch = null
      return
    }
    trendPanTouch.engaged = true
    trendPanTouch.range = getTrendZoomRange()
  }

  // 接管后要挡掉浏览器默认的横向滚动，否则页面会跟着一起动
  e.preventDefault()

  const width = lineChart.value?.clientWidth || 1
  const span = trendPanTouch.range.end - trendPanTouch.range.start
  if (span <= 0 || span >= 100) return
  // 手指右移 = 想看更早的月份 = 时间窗左移
  const shift = -(dx / width) * span
  const start = Math.min(Math.max(trendPanTouch.range.start + shift, 0), 100 - span)
  lineChartInstance?.dispatchAction({ type: 'dataZoom', start, end: start + span })
}

const onTrendTouchEnd = () => {
  trendPanTouch = null
}

const bindTrendPan = () => {
  const el = lineChart.value
  if (!el) return
  el.removeEventListener('touchstart', onTrendTouchStart)
  el.removeEventListener('touchmove', onTrendTouchMove)
  el.removeEventListener('touchend', onTrendTouchEnd)
  el.removeEventListener('touchcancel', onTrendTouchEnd)
  el.addEventListener('touchstart', onTrendTouchStart, { passive: true })
  // 需要 preventDefault 阻止页面横向滚动，所以不能是 passive
  el.addEventListener('touchmove', onTrendTouchMove, { passive: false })
  el.addEventListener('touchend', onTrendTouchEnd)
  el.addEventListener('touchcancel', onTrendTouchEnd)
}

const initLineChart = () => {
  if (!lineChart.value) return
  
  if (lineChartInstance) {
    lineChartInstance.dispose()
  }
  
  lineChartInstance = echarts.init(lineChart.value)
  
  const trend = statistics.value.monthlyTrend || []
  
  if (trend.length === 0) {
    lineChartInstance.clear()
    return
  }
  
  const months = trend.map(item => item.month)
  // 账期模式下横轴用「月/日」（11/11）避免和自然月混淆，自然月仍显示「月」
  const axisLabels = trend.map(item => item.label || item.month.slice(5))
  const income = trend.map(item => Math.round((parseFloat(item.income) || 0) * 100) / 100)
  const expense = trend.map(item => Math.round((parseFloat(item.expense) || 0) * 100) / 100)
  const balance = trend.map(item => Math.round((parseFloat(item.balance) || 0) * 100) / 100)
  
  
  // 在趋势图上标出「本期」：找出包含今天的那一个账期。
  // 旧逻辑拿 dayjs().format('YYYY-MM') 去横向匹配自然月，账期跨两个自然月，
  // 这个条件永远不成立，黄线所以一直不显示
  const todayValue = dayjs().format('YYYY-MM-DD')
  const currentIndex = trend.findIndex(item => item.start && item.end && todayValue >= item.start && todayValue <= item.end)
  const isCycleMode = statistics.value?.cycleStartDay > 1
  
  const formatTooltipAmount = (value) => {
    const num = Math.abs(parseFloat(value) || 0)
    return num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }
  
  // 获取当前主题颜色
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark'
  const textColor = isDark ? '#E5E7EB' : '#1F2937'
  const axisColor = isDark ? 'rgba(255, 255, 255, 0.2)' : '#E5E7EB'
  // 滑块把手要比坐标轴颜色显眼，不然在图表里看不出来哪里可以拖
  const sliderHandleColor = isDark ? 'rgba(255, 255, 255, 0.55)' : 'rgba(0, 0, 0, 0.4)'
  
  // 跨度超过一年时启用缩放：默认只看最近 12 个月，可拖动滑块窗口或单指左右滑动折线图查看更早的月份
  const showTrendZoom = months.length > 12
  const zoomStart = Math.max(0, months.length - 12)
  
  const option = {
    tooltip: {
      trigger: 'axis',
      confine: true,
      // 横轴只有一个「11/11」，光看标签分不清这个点统计的是哪一段，
      // 提示框里补上完整账期区间
      formatter: (items) => {
        if (!Array.isArray(items) || items.length === 0) return ''
        const item = trend[items[0].dataIndex]
        if (!item) return ''
        const title = item.start && item.end
          ? `${item.start.slice(5).replace('-', '/')} ~ ${item.end.slice(5).replace('-', '/')}`
          : item.month
        const rows = items.map(entry =>
          `${entry.marker}${entry.seriesName} ¥${formatTooltipAmount(entry.value)}`
        ).join('<br/>')
        return `${title}<br/>${rows}`
      },
      backgroundColor: isDark ? 'rgba(30, 41, 59, 0.9)' : 'rgba(255, 255, 255, 0.95)',
      borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : '#E5E7EB',
      textStyle: {
        color: textColor
      }
    },
    legend: {
      show: true,
      data: ['收入', '支出', '结余'],
      bottom: '0%',
      padding: [10, 10, 10, 10],
      itemWidth: 16,
      itemHeight: 8,
      textStyle: {
        color: textColor,
        fontSize: 12,
        fontWeight: 'normal'
      },
      icon: 'rect',
      backgroundColor: 'transparent',
      selected: {
        '收入': true,
        '支出': true,
        '结余': true
      }
    },
    grid: {
      left: '40px',
      right: '20px',
      bottom: showTrendZoom ? '86px' : '60px',
      top: '20px'
    },
    dataZoom: showTrendZoom ? [
      {
        type: 'inside',
        xAxisIndex: 0,
        startValue: zoomStart,
        endValue: months.length - 1,
        minValueSpan: 3,
        // ECharts 内建的「单指拖动平移」要关掉：触屏上它把 touch 合成为 mouse 事件后
        // 会自己平移一遍（还会 stopPropagation 掉外层的 touchmove），跟下面的单指手势
        // 抢同一根手指。关掉之后单指平移由我们自己接管，双指捏合（pinch）不受影响
        moveOnMouseMove: false
      },
      {
        type: 'slider',
        xAxisIndex: 0,
        startValue: zoomStart,
        endValue: months.length - 1,
        minValueSpan: 3,
        // 原来高度只有 18px 且 moveHandleSize 为 0（中间的拖动条被去掉），
        // 手机上只剩两端十几像素的小把手能按，基本拖不动。
        // 这里加高并对齐图例上沿，同时恢复中间拖动条，整段窗口都能按住拖
        height: 30,
        bottom: 30,
        moveHandleSize: 20,
        // 月份多的时候窗口只有几十像素宽，两端把手会把窗口占满，
        // 一拖就变成缩放而不是平移。锁住窗口宽度，拖动滑块就只平移、不改变跨度，
        // 手指按在窗口任意位置都能拖（想改跨度还有双指捏合）
        zoomLock: true,
        borderColor: 'transparent',
        backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.04)',
        fillerColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.10)',
        handleStyle: { color: sliderHandleColor, borderColor: sliderHandleColor },
        moveHandleStyle: { color: sliderHandleColor, opacity: 0.9 },
        showDetail: false,
        brushSelect: false
      }
    ] : [],
    xAxis: {
      type: 'category',
      data: axisLabels,
      axisLabel: {
        fontSize: 11,
        color: textColor,
        interval: showTrendZoom ? 'auto' : 0,
        rotate: months.length > 6 ? 45 : 0,
        formatter: (value) => value
      },
      axisLine: {
        show: true,
        lineStyle: {
          color: axisColor
        }
      },
      axisTick: {
        show: true,
        alignWithLabel: true
      }
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        fontSize: 11,
        color: textColor,
        formatter: (value) => {
          const absValue = Math.abs(value)
          if (absValue >= 10000) {
            // 纵轴用中文单位「万」，之前 10000 被显示成 1w 与 8k 混排
            const wan = value / 10000
            return (Number.isInteger(wan) ? wan.toFixed(0) : wan.toFixed(1)) + '万'
          } else if (absValue >= 1000) {
            return (value / 1000).toFixed(0) + 'k'
          } else {
            return value.toFixed(0)
          }
        }
      },
      axisLine: {
        show: false
      },
      splitLine: {
        lineStyle: {
          color: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)'
        }
      }
    },
    series: [
      {
        name: '收入',
        type: 'line',
        data: income,
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        itemStyle: { color: '#c62828' },
        lineStyle: { width: 3, color: '#c62828' },
        areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(198, 40, 40, 0.25)' }, { offset: 1, color: 'rgba(198, 40, 40, 0.02)' }] } },
        emphasis: { symbol: 'circle', symbolSize: 10, itemStyle: { color: '#c62828', borderColor: '#fff', borderWidth: 2 } }
      },
      {
        name: '支出',
        type: 'line',
        data: expense,
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        itemStyle: { color: '#2e7d32' },
        lineStyle: { width: 3, color: '#2e7d32' },
        areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(46, 125, 50, 0.25)' }, { offset: 1, color: 'rgba(46, 125, 50, 0.02)' }] } },
        emphasis: { symbol: 'circle', symbolSize: 10, itemStyle: { color: '#2e7d32', borderColor: '#fff', borderWidth: 2 } }
      },
      {
        name: '结余',
        type: 'line',
        data: balance,
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        itemStyle: { color: '#1565c0' },
        lineStyle: { width: 3, color: '#1565c0' },
        areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(21, 101, 192, 0.25)' }, { offset: 1, color: 'rgba(21, 101, 192, 0.02)' }] } },
        emphasis: { symbol: 'circle', symbolSize: 10, itemStyle: { color: '#1565c0', borderColor: '#fff', borderWidth: 2 } }
      }
    ]
  }
  
  // 今天落在横轴范围内时，在对应账期上画一条竖直虚线并在顶端标注「本期」
  const markerText = isCycleMode ? '本期' : '本月'

  if (currentIndex >= 0) {
    // 用一条独立的空数据系列承载 markLine：图例只列了收入/支出/结余，
    // 挂在它们身上会在用户关掉某条线时把标记一起关掉
    const isLastMonth = currentIndex === months.length - 1
    // 亮黄在浅色底上几乎看不见，浅色主题换成深琥珀
    const markerColor = isDark ? '#FCD34D' : '#B45309'
    option.series.push({
      name: markerText,
      type: 'line',
      data: [],
      markLine: {
        silent: true, // 不响应点击/长按
        symbol: 'none',
        animation: false,
        lineStyle: {
          color: markerColor,
          width: 1.5,
          type: 'dashed',
          opacity: 0.9
        },
        label: {
          show: true,
          formatter: markerText,
          position: 'end', // 竖线的顶端
          // 本期正好是横轴最后一格时，标签往左让开，否则右半边会被图表边界切掉
          offset: isLastMonth ? [-13, 0] : [0, 0],
          distance: 6,
          color: markerColor,
          fontSize: 10,
          padding: [2, 5],
          borderRadius: 4,
          backgroundColor: isDark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(255, 255, 255, 0.85)'
        },
        data: [{ xAxis: currentIndex }]
      }
    })
  }
  
  lineChartInstance.setOption(option, true)
  // 单指平移的手势要跟着这次渲染的状态更新（可缩放时才接管）
  trendZoomEnabled = showTrendZoom
  trendZoomRange = {
    start: months.length > 1 ? (zoomStart / (months.length - 1)) * 100 : 0,
    end: 100
  }
  bindTrendPan()
}

const handleDataImported = (event) => {
  fetchStatistics()
}

const handleResize = () => {
  pieChartLevel1Instance?.resize()
  pieChartLevel2Instance?.resize()
  lineChartInstance?.resize()
}

onMounted(() => {
  fetchStatistics()
  window.addEventListener('resize', handleResize)
  window.addEventListener('data-imported', handleDataImported)
})

watch(() => appStore.currentTheme, () => {
  nextTick(() => {
    initPieChartLevel1()
    initPieChartLevel2()
    initLineChart()
  })
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('data-imported', handleDataImported)
  pieChartLevel1Instance?.dispose()
  pieChartLevel2Instance?.dispose()
  lineChartInstance?.dispose()
})
</script>

<style scoped>
.statistics-page {
  height: 0;
  min-height: 100%;
  overflow-y: auto;
  background-color: var(--bg-secondary);
}

.time-filter { display: none }

/* 筛选弹窗样式（与 Transactions 统一） */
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

.fs-confirm-btn {
  flex: 1;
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

.custom-range {
  display: none;
}

.filter-display-btn { display: none }

/* 选项列表样式（与 Transactions.vue 保持一致） */
.option-list {
  padding: 8px;
}

.option-item {
  display: flex;
  align-items: center;
  padding: 14px 16px;
  margin-bottom: 4px;
  background-color: var(--bg-secondary);
  border-radius: var(--radius);
  font-size: 15px;
  cursor: pointer;
  transition: all 0.2s;
}

.option-item:hover {
  background-color: var(--bg-tertiary);
}

.option-item.active {
  background-color: var(--primary-color);
  color: white;
}

.option-item.current-month {
  background-color: var(--primary-soft);
  color: var(--primary-color);
  font-weight: 600;
}

.option-item.current-month:hover {
  background-color: var(--primary-soft);
}

.option-item.current-month.active {
  background-color: var(--primary-color);
  color: white;
}

/* 选择器遮罩样式（与 Transactions.vue 保持一致） */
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
  max-width: 600px;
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

/* slide-up 动画 */
.slide-up-enter-active,
.slide-up-leave-active {
  transition: all 0.3s ease;
}

.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
  opacity: 0;
}

.overview-card {
  position: relative;
  overflow: hidden;
  background: var(--bg-tertiary);
  border: 1px solid var(--border-color);
  margin: 12px;
  margin-top: calc(12px + env(safe-area-inset-top, 33px));
  padding: 20px;
  border-radius: var(--radius-xl);
  color: var(--text-primary);
  box-shadow: var(--shadow);
}

/* 右上角金色柔光，作为品牌点缀而非整块高饱和底色 */
.overview-card::before {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(120% 90% at 100% 0%, var(--primary-soft) 0%, transparent 60%);
  pointer-events: none;
}

.overview-header {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.overview-title {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--text-secondary);
}

.overview-period {
  font-size: 12px;
  color: var(--text-secondary);
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  padding: 5px 12px;
  border-radius: var(--radius-full);
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 3px;
  transition: background 0.15s;
  touch-action: manipulation;
  -webkit-touch-callout: none;
}
.overview-period:active { background: var(--bg-hover); }

.period-arrow { font-size: 14px; opacity: 0.5 }

.overview-grid {
  position: relative;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.overview-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.overview-label {
  font-size: 11px;
  letter-spacing: 0.04em;
  color: var(--text-muted);
}

.overview-value {
  font-size: 17px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--text-primary);
}

/* MD3 空状态样式优化 */
.empty-state,
.empty-state-chart {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 16px;
  text-align: center;
  animation: fade-in 0.3s var(--md-easing-standard);
}

.empty-state {
  color: var(--text-secondary);
  min-height: 400px;
}

.empty-state-chart {
  color: var(--text-muted);
  min-height: 200px;
}

.empty-icon {
  width: 96px;
  height: 96px;
  margin-bottom: 24px;
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-full, 9999px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.empty-icon svg {
  width: 100%;
  height: 100%;
  stroke: var(--text-secondary);
}

.empty-text {
  font-size: 18px;
  font-weight: 500;
  margin-bottom: 8px;
  color: var(--text-primary);
}

.empty-hint {
  font-size: 14px;
  line-height: 20px;
  color: var(--text-secondary);
  margin-bottom: 24px;
  max-width: 280px;
}

/* 空状态行动按钮 */
.empty-action-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 24px;
  background-color: var(--primary-color);
  color: var(--on-primary);
  border: none;
  border-radius: var(--radius-md, 12px);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s var(--md-easing-standard);
  min-height: 48px;
  min-width: 160px;
  justify-content: center;
}

.empty-action-btn:hover {
  background-color: var(--primary-dark);
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(245, 158, 11, 0.3);
}

.empty-action-btn:active {
  transform: translateY(0);
  box-shadow: 0 2px 8px rgba(245, 158, 11, 0.2);
}

.empty-action-btn .btn-icon {
  width: 20px;
  height: 20px;
  stroke-width: 2.5;
}

/* 淡入动画 */
@keyframes fade-in {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.chart-card {
  background-color: var(--bg-primary);
  margin: 12px;
  padding: 16px;
  border-radius: var(--radius);
}

.chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.chart-title {
  font-size: 16px;
  font-weight: 500;
}

/* 趋势图标题旁的账期说明：字号压小、不抢标题，窄屏时可折行 */
.chart-hint {
  flex: 1;
  min-width: 0;
  margin-left: 8px;
  font-size: 11px;
  font-weight: 400;
  color: var(--text-muted);
  text-align: right;
  line-height: 1.35;
  word-break: break-word;
}

.chart-controls {
  display: flex;
  gap: 8px;
}

.chart-toggle {
  display: flex;
  gap: 4px;
}

.chart-toggle span {
  padding: 4px 12px;
  background-color: var(--bg-secondary);
  border-radius: var(--radius);
  font-size: 12px;
  cursor: pointer;
}

.chart-toggle span.active {
  background-color: var(--primary-color);
  color: white;
}

.chart-section {
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border-color);
}

.chart-section:last-child {
  margin-bottom: 0;
  padding-bottom: 0;
  border-bottom: none;
}

.pie-charts-container {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  margin-bottom: 16px;
}

.chart-title-overlay {
  text-align: center;
  font-size: 11px;
  font-weight: 500;
  color: var(--text-primary);
  margin-bottom: 4px;
  background-color: rgba(255, 255, 255, 0.5);
  padding: 2px 8px;
  border-radius: 8px;
  width: fit-content;
  margin-left: auto;
  margin-right: auto;
}

[data-theme="dark"] .chart-title-overlay {
  background-color: rgba(30, 41, 59, 0.5);
}

@media (max-width: 768px) {
  .pie-charts-container {
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  
  .chart-wrapper {
    height: 150px !important;
  }

  /* 趋势图要同时放下图例、倾斜的月份标签和缩放滑块，150px 根本不够：
     折线区会被压成一条缝，滑块也只有十几像素高，手指按不准 */
  .chart-wrapper.trend-chart {
    height: 210px !important;
  }
  
  .category-list-compact {
    grid-template-columns: 1fr;
  }
  
  .overview-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 10px;
  }
  
  .chart-title-overlay {
    font-size: 10px;
    padding: 1px 6px;
    margin-bottom: 3px;
  }
}

.chart-subtitle {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-secondary);
  margin-bottom: 12px;
  padding-left: 8px;
  border-left: 3px solid var(--primary-color);
}

.chart-wrapper {
  height: 250px;
  background-color: var(--bg-secondary);
  border-radius: var(--radius);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.chart {
  flex: 1;
  width: 100%;
  min-height: 0;
}

.no-data-simple {
  text-align: center;
  padding: 40px 20px;
  color: var(--text-muted);
  font-size: 14px;
}

.chart-header-row {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  margin-bottom: 8px;
}

.category-select {
  padding: 6px 12px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius);
  background-color: var(--bg-primary);
  color: var(--text-primary);
  font-size: 13px;
  max-width: 200px;
}

.category-list-horizontal {
  margin-top: 16px;
}

.category-list-compact {
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 8px;
}

.category-columns-compact {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-top: 12px;
}

.category-accordion {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.accordion-item {
  background-color: var(--bg-secondary);
  border-radius: var(--radius);
  overflow: hidden;
  border: 1px solid transparent;
  transition: all 0.2s ease;
}

.accordion-item.expanded {
  background-color: var(--bg-primary);
  border-color: var(--primary-color);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
}

.accordion-header {
  cursor: pointer;
  transition: all 0.2s;
  border: none;
  background: transparent;
}

.accordion-header:hover {
  background-color: var(--bg-primary);
}

.accordion-header.active {
  background-color: var(--bg-primary);
  border-color: var(--primary-color);
}

.accordion-item.expanded .category-stat-item-compact.accordion-header.active {
  border-color: transparent;
  border-bottom: 1px dashed var(--border-color);
  border-bottom-left-radius: 0;
  border-bottom-right-radius: 0;
}

.accordion-content {
  overflow: hidden;
  animation: slideDown 0.3s ease;
}

@keyframes slideDown {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.sub-category-list {
  padding: 6px;
}

.expand-arrow {
  font-size: 16px;
  color: var(--text-muted);
  transition: transform 0.3s ease;
  margin-left: 4px;
  flex-shrink: 0;
}

.expand-arrow.expanded {
  transform: rotate(90deg);
}

.category-column-compact {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 300px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 4px;
  background-color: var(--bg-secondary);
  border-radius: var(--radius);
}

.category-sub-column {
  background-color: var(--bg-secondary);
  border-left: 2px solid var(--border-color);
  padding-left: 6px;
}

.category-sub-header {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px 4px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary);
}

.sub-header-line {
  width: 10px;
  height: 2px;
  background: var(--border-color);
  border-radius: 1px;
  flex-shrink: 0;
}

.sub-header-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sub-category-item {
  padding-left: 18px;
}

/* 二级分类行可点击：点进去看该分类在流水页的明细 */
.sub-category-item.is-clickable {
  cursor: pointer;
}

.sub-category-item.is-clickable:active {
  background: var(--bg-tertiary);
}

.show-all-row .category-name-compact {
  color: var(--primary-color);
}

.sub-branch-line {
  width: 10px;
  height: 10px;
  flex-shrink: 0;
  position: relative;
  margin-left: -10px;
  margin-right: 2px;
}

.sub-branch-line::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 0;
  bottom: 50%;
  width: 2px;
  background: var(--border-color);
  border-radius: 1px;
}

.sub-branch-line::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  right: 0;
  height: 2px;
  background: var(--border-color);
  border-radius: 1px;
}

.category-column-compact::-webkit-scrollbar {
  width: 4px;
}

.category-column-compact::-webkit-scrollbar-thumb {
  background-color: var(--border-color);
  border-radius: 2px;
}

@media (max-width: 768px) {
  .category-columns-compact {
    grid-template-columns: 1fr;
  }
}

.category-stat-item-compact {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 12px;
  background-color: var(--bg-secondary);
  border-radius: var(--radius);
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid transparent;
}

.category-stat-item-compact:hover {
  background-color: var(--bg-primary);
}

.category-stat-item-compact.active {
  background-color: var(--bg-primary);
}

.category-info-compact {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.category-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.category-name-compact {
  font-size: 13px;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.category-values-compact {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-shrink: 0;
}

.category-amount-compact {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.category-percent-compact {
  font-size: 12px;
  color: var(--text-muted);
  min-width: 35px;
  text-align: right;
}



</style>
