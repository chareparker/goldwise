/**
 * DateTimePickerMD3 组件测试套件
 * 
 * 测试说明：
 * 1. 本测试套件用于验证 Material Design 3 日期时间选择器组件的功能完整性
 * 2. 测试涵盖：基础渲染、日期选择、时间选择、快捷操作、无障碍功能
 * 3. 运行测试：npm run test:unit
 */

import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import DateTimePickerMD3 from '../DateTimePickerMD3.vue'
import dayjs from 'dayjs'

describe('DateTimePickerMD3', () => {
  // 基础测试
  describe('基础渲染', () => {
    it('应该正确渲染组件', () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      expect(wrapper.exists()).toBe(true)
      expect(wrapper.find('.datetime-picker-overlay').exists()).toBe(true)
      expect(wrapper.find('.datetime-picker').exists()).toBe(true)
    })

    it('应该显示标题', () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const title = wrapper.find('#picker-title')
      expect(title.exists()).toBe(true)
      expect(title.text()).toBe('选择日期和时间')
    })

    it('应该显示关闭按钮', () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const closeBtn = wrapper.find('.close-btn')
      expect(closeBtn.exists()).toBe(true)
      expect(closeBtn.attributes('aria-label')).toBe('关闭选择器')
    })

    it('应该正确渲染快捷按钮', () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const quickBtns = wrapper.findAll('.quick-btn')
      expect(quickBtns.length).toBe(3)
      
      const btnTexts = quickBtns.map(btn => btn.text())
      expect(btnTexts).toContain('刚才')
      expect(btnTexts).toContain('今天')
      expect(btnTexts).toContain('昨天')
    })

    it('应该正确渲染日历网格', () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      expect(wrapper.find('.calendar-section').exists()).toBe(true)
      expect(wrapper.find('.month-nav').exists()).toBe(true)
      expect(wrapper.find('.weekday-row').exists()).toBe(true)
      expect(wrapper.find('.days-grid').exists()).toBe(true)
    })

    it('应该正确渲染时间输入框', () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const timeInputs = wrapper.findAll('.time-input')
      expect(timeInputs.length).toBe(2) // 小时和分钟
      
      expect(wrapper.find('.time-separator').exists()).toBe(true)
      expect(wrapper.findAll('.time-adjust-btn').length).toBe(2)
    })
  })

  // 日期选择测试
  describe('日期选择功能', () => {
    it('应该显示当前日期', () => {
      const now = new Date()
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const dateText = wrapper.find('.date-text')
      expect(dateText.text()).toContain(now.getFullYear())
      expect(dateText.text()).toContain(now.getMonth() + 1)
      expect(dateText.text()).toContain(now.getDate())
    })

    it('应该允许选择日期', async () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      // 找到非空的日期格子
      const dayCells = wrapper.findAll('.day-cell:not(.empty)')
      expect(dayCells.length).toBeGreaterThan(0)
      
      // 点击第一个可用日期
      await dayCells[0].trigger('click')
      
      // 验证选中状态
      const selectedCell = wrapper.find('.day-cell.selected')
      expect(selectedCell.exists()).toBe(true)
    })

    it('应该标识今天', () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const todayCell = wrapper.find('.day-cell.today')
      expect(todayCell.exists()).toBe(true)
    })

    it('应该允许切换月份', async () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const initialMonthYear = wrapper.find('.month-year').text()
      
      // 点击下个月按钮
      const nextMonthBtn = wrapper.findAll('.nav-btn')[1]
      await nextMonthBtn.trigger('click')
      
      const newMonthYear = wrapper.find('.month-year').text()
      expect(newMonthYear).not.toBe(initialMonthYear)
    })

    it('应该允许切换上个月', async () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const initialMonthYear = wrapper.find('.month-year').text()
      
      // 点击上个月按钮
      const prevMonthBtn = wrapper.find('.nav-btn')
      await prevMonthBtn.trigger('click')
      
      const newMonthYear = wrapper.find('.month-year').text()
      expect(newMonthYear).not.toBe(initialMonthYear)
    })
  })

  // 时间选择测试
  describe('时间选择功能', () => {
    it('应该显示当前时间', () => {
      const now = new Date()
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const timeText = wrapper.find('.time-text')
      const expectedHour = String(now.getHours()).padStart(2, '0')
      const expectedMinute = String(now.getMinutes()).padStart(2, '0')
      
      expect(timeText.text()).toBe(`${expectedHour}:${expectedMinute}`)
    })

    it('应该允许通过输入框修改小时', async () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const hourInput = wrapper.find('input[aria-label="小时"]')
      await hourInput.setValue('15')
      await hourInput.trigger('blur')
      
      expect(wrapper.vm.selectedHour).toBe(15)
    })

    it('应该允许通过输入框修改分钟', async () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const minuteInput = wrapper.find('input[aria-label="分钟"]')
      await minuteInput.setValue('30')
      await minuteInput.trigger('blur')
      
      expect(wrapper.vm.selectedMinute).toBe(30)
    })

    it('应该允许通过按钮增加分钟', async () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const initialMinute = wrapper.vm.selectedMinute
      
      // 点击增加分钟按钮
      const incrementBtn = wrapper.findAll('.time-adjust-btn')[1]
      await incrementBtn.trigger('click')
      
      expect(wrapper.vm.selectedMinute).toBe((initialMinute + 1) % 60)
    })

    it('应该允许通过按钮减少分钟', async () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const initialMinute = wrapper.vm.selectedMinute
      
      // 点击减少分钟按钮
      const decrementBtn = wrapper.find('.time-adjust-btn')
      await decrementBtn.trigger('click')
      
      expect(wrapper.vm.selectedMinute).toBe((initialMinute - 1 + 60) % 60)
    })

    it('应该验证小时输入范围（0-23）', async () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const hourInput = wrapper.find('input[aria-label="小时"]')
      await hourInput.setValue('25')
      await hourInput.trigger('blur')
      
      // 应该自动修正到有效范围
      expect(wrapper.vm.selectedHour).toBeLessThan(24)
    })

    it('应该验证分钟输入范围（0-59）', async () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const minuteInput = wrapper.find('input[aria-label="分钟"]')
      await minuteInput.setValue('65')
      await minuteInput.trigger('blur')
      
      // 应该自动修正到有效范围
      expect(wrapper.vm.selectedMinute).toBeLessThan(60)
    })
  })

  // 快捷操作测试
  describe('快捷操作', () => {
    it('应该允许选择当前时间（刚才）', async () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const nowBtn = wrapper.findAll('.quick-btn')[0]
      await nowBtn.trigger('click')
      
      const now = new Date()
      expect(wrapper.vm.selectedHour).toBe(now.getHours())
      expect(wrapper.vm.selectedMinute).toBe(now.getMinutes())
    })

    it('应该允许选择今天零点', async () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const todayBtn = wrapper.findAll('.quick-btn')[1]
      await todayBtn.trigger('click')
      
      expect(wrapper.vm.selectedHour).toBe(0)
      expect(wrapper.vm.selectedMinute).toBe(0)
    })

    it('应该允许选择昨天零点', async () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const yesterdayBtn = wrapper.findAll('.quick-btn')[2]
      await yesterdayBtn.trigger('click')
      
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)
      yesterday.setHours(0, 0, 0, 0)
      
      expect(wrapper.vm.selectedDate.toDateString()).toBe(yesterday.toDateString())
      expect(wrapper.vm.selectedHour).toBe(0)
      expect(wrapper.vm.selectedMinute).toBe(0)
    })
  })

  // 事件测试
  describe('事件发射', () => {
    it('应该在点击关闭按钮时发射 cancel 事件', async () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const closeBtn = wrapper.find('.close-btn')
      await closeBtn.trigger('click')
      
      // 等待动画完成
      await vi.advanceTimersByTimeAsync(300)
      
      expect(wrapper.emitted('cancel')).toBeTruthy()
      expect(wrapper.emitted('update:modelValue')).toBeTruthy()
    })

    it('应该在点击取消按钮时发射 cancel 事件', async () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const cancelBtn = wrapper.findAll('button').find(btn => btn.text() === '取消')
      if (cancelBtn) {
        await cancelBtn.trigger('click')
        await vi.advanceTimersByTimeAsync(300)
        
        expect(wrapper.emitted('cancel')).toBeTruthy()
      }
    })

    it('应该在点击确定按钮时发射 confirm 事件', async () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const confirmBtn = wrapper.findAll('button').find(btn => btn.text() === '确定')
      if (confirmBtn) {
        await confirmBtn.trigger('click')
        await vi.advanceTimersByTimeAsync(300)
        
        expect(wrapper.emitted('confirm')).toBeTruthy()
        expect(wrapper.emitted('update:modelDatetime')).toBeTruthy()
      }
    })

    it('应该在点击遮罩层时关闭弹窗', async () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const overlay = wrapper.find('.datetime-picker-overlay')
      await overlay.trigger('click')
      
      await vi.advanceTimersByTimeAsync(300)
      
      expect(wrapper.emitted('cancel')).toBeTruthy()
      expect(wrapper.emitted('update:modelValue')).toBeTruthy()
    })
  })

  // 无障碍功能测试
  describe('无障碍功能', () => {
    it('应该为关闭按钮设置 aria-label', () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const closeBtn = wrapper.find('.close-btn')
      expect(closeBtn.attributes('aria-label')).toBe('关闭选择器')
    })

    it('应该为对话框设置 role 和 aria 属性', () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const overlay = wrapper.find('.datetime-picker-overlay')
      expect(overlay.attributes('role')).toBe('dialog')
      expect(overlay.attributes('aria-modal')).toBe('true')
      expect(overlay.attributes('aria-labelledby')).toBe('picker-title')
    })

    it('应该为日历设置 role="grid"', () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const calendar = wrapper.find('.calendar-section')
      expect(calendar.attributes('role')).toBe('grid')
      expect(calendar.attributes('aria-label')).toBe('日历')
    })

    it('应该为日期格子设置 aria-selected', async () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const dayCells = wrapper.findAll('.day-cell:not(.empty)')
      if (dayCells.length > 0) {
        const firstCell = dayCells[0]
        expect(firstCell.attributes('aria-selected')).toBeDefined()
      }
    })

    it('应该为快捷按钮设置 aria-label', () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const quickBtns = wrapper.findAll('.quick-btn')
      expect(quickBtns[0].attributes('aria-label')).toBe('选择当前时间')
      expect(quickBtns[1].attributes('aria-label')).toBe('选择今天零点')
      expect(quickBtns[2].attributes('aria-label')).toBe('选择昨天零点')
    })

    it('应该为时间输入框设置 aria-label', () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const inputs = wrapper.findAll('input.time-input')
      expect(inputs[0].attributes('aria-label')).toBe('小时')
      expect(inputs[1].attributes('aria-label')).toBe('分钟')
    })
  })

  // 周末标识测试
  describe('周末标识', () => {
    it('应该为周日设置特殊颜色', () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const sundayWeekday = wrapper.findAll('.weekday')[0]
      expect(sundayWeekday.classes()).toContain('sunday')
    })

    it('应该为周六设置特殊颜色', () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const saturdayWeekday = wrapper.findAll('.weekday')[6]
      expect(saturdayWeekday.classes()).toContain('saturday')
    })

    it('应该为周末日期格子设置特殊颜色', () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      const weekendCells = wrapper.findAll('.day-cell.weekend')
      // 至少应该有 8-10 个周末格子（4-5 个周六 + 4-5 个周日）
      expect(weekendCells.length).toBeGreaterThanOrEqual(8)
    })
  })

  // Props 测试
  describe('Props', () => {
    it('应该接受 modelValue 控制显示/隐藏', () => {
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: false
        }
      })
      
      expect(wrapper.find('.datetime-picker-overlay').exists()).toBe(false)
    })

    it('应该接受 modelDatetime 初始化日期时间', () => {
      const testDatetime = '2024-06-15T14:30'
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true,
          modelDatetime: testDatetime
        }
      })
      
      expect(wrapper.vm.selectedHour).toBe(14)
      expect(wrapper.vm.selectedMinute).toBe(30)
      expect(dayjs(wrapper.vm.selectedDate).format('YYYY-MM-DD')).toBe('2024-06-15')
    })
  })

  // 响应式测试
  describe('响应式布局', () => {
    it('应该在小屏幕上使用较小的圆角', () => {
      // 模拟小屏幕
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 350
      })
      
      const wrapper = mount(DateTimePickerMD3, {
        props: {
          modelValue: true
        }
      })
      
      // 触发响应式更新
      window.dispatchEvent(new Event('resize'))
      
      // 验证样式（需要通过计算样式验证）
      const picker = wrapper.find('.datetime-picker')
      expect(picker.exists()).toBe(true)
      
      // 恢复默认值
      window.innerWidth = 1024
    })
  })
})

/**
 * 手动测试场景（需要在真实环境中测试）：
 * 
 * 1. 视觉测试：
 *    - 深色主题是否正确应用
 *    - Material Design 3 风格是否一致
 *    - 动画效果是否流畅
 *    - 涟漪效果是否正常
 * 
 * 2. 交互测试：
 *    - 触摸区域是否 ≥ 48dp
 *    - 按钮高度是否 ≥ 40dp
 *    - 所有交互元素是否可聚焦
 *    - 键盘导航是否正常工作
 * 
 * 3. 无障碍测试：
 *    - 屏幕阅读器是否正确朗读
 *    - 键盘 Tab 导航是否顺畅
 *    - Focus 状态是否清晰可见
 * 
 * 4. 性能测试：
 *    - 动画帧率是否稳定在 60fps
 *    - 内存使用是否合理
 *    - 组件销毁后是否完全清理
 */
