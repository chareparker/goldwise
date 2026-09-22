<template>
  <Teleport to="body">
    <Transition name="md3-fade">
      <div 
        v-if="modelValue" 
        class="datetime-picker-overlay" 
        @click="handleOverlayClick"
        role="dialog"
        aria-modal="true"
        aria-labelledby="picker-title"
      >
        <Transition name="md3-slide-up">
          <div 
            v-show="isVisible" 
            class="datetime-picker" 
            @click.stop
            :style="pickerStyle"
          >
            <!-- 标题栏 -->
            <header class="picker-header">
              <h2 id="picker-title" class="picker-title">选择日期和时间</h2>
              <button 
                class="icon-btn close-btn" 
                @click="handleCancel"
                aria-label="关闭选择器"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </header>

            <!-- 主体内容 -->
            <div class="picker-body">
              <!-- 当前选中的日期时间显示 -->
              <div class="datetime-display" @click="focusTimeInput">
                <div class="display-date">
                  <span class="date-text">{{ formattedDate }}</span>
                </div>
                <div class="display-time">
                  <span class="time-text">{{ formattedTime }}</span>
                  <svg class="time-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"></circle>
                    <polyline points="12 6 12 12 16 14"></polyline>
                  </svg>
                </div>
              </div>

              <!-- 快捷操作按钮 -->
              <div class="quick-actions" role="group" aria-label="快捷时间选择">
                <button 
                  class="quick-btn" 
                  @click="setNow"
                  aria-label="选择当前时间"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"></circle>
                    <polyline points="12 6 12 12 16 14"></polyline>
                  </svg>
                  <span>刚才</span>
                </button>
                <button 
                  class="quick-btn" 
                  @click="setTodayMidnight"
                  aria-label="选择今天零点"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="16" y1="2" x2="16" y2="6"></line>
                    <line x1="8" y1="2" x2="8" y2="6"></line>
                    <line x1="3" y1="10" x2="21" y2="10"></line>
                  </svg>
                  <span>今天</span>
                </button>
                <button 
                  class="quick-btn" 
                  @click="setYesterday"
                  aria-label="选择昨天零点"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="16" y1="2" x2="16" y2="6"></line>
                    <line x1="8" y1="2" x2="8" y2="6"></line>
                    <line x1="3" y1="10" x2="21" y2="10"></line>
                  </svg>
                  <span>昨天</span>
                </button>
              </div>

              <!-- 日历视图 -->
              <div class="calendar-section" role="grid" aria-label="日历">
                <!-- 月份导航 -->
                <div class="month-nav">
                  <button 
                    class="icon-btn nav-btn" 
                    @click="prevMonth"
                    aria-label="上个月"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <polyline points="15 18 9 12 15 6"></polyline>
                    </svg>
                  </button>
                  <span class="month-year" aria-live="polite">{{ currentMonthYear }}</span>
                  <button 
                    class="icon-btn nav-btn" 
                    @click="nextMonth"
                    aria-label="下个月"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <polyline points="9 18 15 12 9 6"></polyline>
                    </svg>
                  </button>
                </div>

                <!-- 星期标题 -->
                <div class="weekday-row" role="row">
                  <span 
                    v-for="(day, index) in weekdays" 
                    :key="day"
                    class="weekday"
                    :class="getWeekdayClass(index)"
                    role="columnheader"
                  >
                    {{ day }}
                  </span>
                </div>

                <!-- 日期网格 -->
                <div class="days-grid">
                  <button
                    v-for="(dayObj, dayIndex) in daysInMonth"
                    :key="dayObj.day || dayIndex"
                    class="day-cell"
                    :class="getDayCellClass(dayObj)"
                    :disabled="dayObj.empty"
                    :aria-label="getDayAriaLabel(dayObj)"
                    :aria-selected="dayObj.selected"
                    @click="!dayObj.empty && selectDate(dayObj)"
                    @keydown.enter="!dayObj.empty && selectDate(dayObj)"
                    @keydown.space="!dayObj.empty && selectDate(dayObj)"
                  >
                    <span class="day-number">{{ dayObj.day }}</span>
                    <span v-if="dayObj.today" class="today-indicator"></span>
                  </button>
                </div>
              </div>

              <!-- 时间选择区域 -->
              <div class="time-section" role="group" aria-label="时间选择">
                <label class="time-label">选择时间</label>
                <div class="time-inputs">
                  <div class="time-input-group">
                    <input
                      ref="hourInput"
                      type="text"
                      inputmode="numeric"
                      pattern="[0-9]*"
                      v-model="hourDisplay"
                      class="time-input"
                      aria-label="小时"
                      enterkeyhint="done"
                      @focus="selectHour"
                      @blur="validateHour"
                      @input="handleHourInput"
                    />
                    <span class="time-separator">:</span>
                    <input
                      ref="minuteInput"
                      type="text"
                      inputmode="numeric"
                      pattern="[0-9]*"
                      v-model="minuteDisplay"
                      class="time-input"
                      aria-label="分钟"
                      enterkeyhint="done"
                      @focus="selectMinute"
                      @blur="validateMinute"
                      @input="handleMinuteInput"
                    />
                  </div>
                  <button 
                    class="icon-btn time-adjust-btn"
                    @click="adjustMinute(-1)"
                    aria-label="减少 1 分钟"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <polyline points="18 15 12 9 6 15"></polyline>
                    </svg>
                  </button>
                  <button 
                    class="icon-btn time-adjust-btn"
                    @click="adjustMinute(1)"
                    aria-label="增加 1 分钟"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <polyline points="6 9 12 15 18 9"></polyline>
                    </svg>
                  </button>
                </div>
              </div>
            </div>

            <!-- 底部操作按钮 -->
            <footer class="picker-actions">
              <button 
                class="text-btn cancel-btn" 
                @click="handleCancel"
              >
                取消
              </button>
              <button 
                class="filled-btn confirm-btn" 
                @click="handleConfirm"
              >
                确定
              </button>
            </footer>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>

<script>
import dayjs from 'dayjs';

export default {
  name: 'DateTimePickerMD3',
  props: {
    modelValue: {
      type: Boolean,
      default: false
    },
    modelDatetime: {
      type: String,
      default: ''
    }
  },
  emits: ['update:modelValue', 'confirm', 'cancel', 'update:modelDatetime'],
  data() {
    return {
      selectedDate: null,
      selectedHour: 0,
      selectedMinute: 0,
      currentDate: new Date(),
      isVisible: false,
      weekdays: ['日', '一', '二', '三', '四', '五', '六'],
      hourDisplay: '00',
      minuteDisplay: '00',
      isEditingHour: false,
      isEditingMinute: false
    };
  },
  computed: {
    formattedDate() {
      if (!this.selectedDate) return '未选择日期';
      const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
      const date = dayjs(this.selectedDate);
      return date.format('YYYY 年 MM 月 DD 日') + ' ' + weekdays[date.day()];
    },
    formattedTime() {
      return `${String(this.selectedHour).padStart(2, '0')}:${String(this.selectedMinute).padStart(2, '0')}`;
    },
    currentMonthYear() {
      return dayjs(this.currentDate).format('YYYY 年 MM 月');
    },
    daysInMonth() {
      const startOfMonth = dayjs(this.currentDate).startOf('month');
      const endOfMonth = dayjs(this.currentDate).endOf('month');
      const days = [];
      
      // 添加空白格子
      for (let i = 0; i < startOfMonth.day(); i++) {
        days.push({ empty: true });
      }
      
      // 添加日期
      const today = dayjs();
      const selectedDate = this.selectedDate ? dayjs(this.selectedDate) : null;
      
      for (let day = 1; day <= endOfMonth.date(); day++) {
        const currentDay = startOfMonth.date(day);
        days.push({
          day,
          selected: selectedDate && currentDay.isSame(selectedDate, 'day'),
          today: currentDay.isSame(today, 'day'),
          isWeekend: currentDay.day() === 0 || currentDay.day() === 6,
          isSunday: currentDay.day() === 0,
          isSaturday: currentDay.day() === 6
        });
      }
      
      return days;
    },
    pickerStyle() {
      const isDark = typeof document !== 'undefined' && document.body.classList.contains('dark');
      if (isDark) {
        return {
          '--md-sys-color-surface': '#141218',
          '--md-sys-color-surface-container': '#212121',
          '--md-sys-color-surface-container-high': '#2B2B2B',
          '--md-sys-color-surface-container-highest': '#36343B',
          '--md-sys-color-on-surface': '#E6E1E5',
          '--md-sys-color-on-surface-variant': '#CAC4D0',
          '--md-sys-color-outline': '#938F99',
          '--md-sys-color-outline-variant': '#49454F',
          '--md-sys-color-primary': '#D0BCFF',
          '--md-sys-color-on-primary': '#381E72',
          '--md-sys-color-primary-container': '#4A4458',
          '--md-sys-color-on-primary-container': '#E8DEF8',
          '--md-sys-color-secondary': '#CCC2DC',
          '--md-sys-color-secondary-container': '#4A4458',
          '--md-sys-color-on-secondary-container': '#E8DEF8',
          '--md-sys-color-error': '#F2B8B5',
          '--md-sys-color-on-error': '#601410',
          '--md-sys-color-sunday': '#F2B8B5',
          '--md-sys-color-saturday': '#A8C7FA'
        };
      }
      return {
        '--md-sys-color-surface': '#F8F9FA',
        '--md-sys-color-surface-container': '#FFFFFF',
        '--md-sys-color-surface-container-high': '#F3F4F6',
        '--md-sys-color-surface-container-highest': '#E5E7EB',
        '--md-sys-color-on-surface': '#1F2937',
        '--md-sys-color-on-surface-variant': '#4B5563',
        '--md-sys-color-outline': '#9CA3AF',
        '--md-sys-color-outline-variant': '#D1D5DB',
        '--md-sys-color-primary': '#F59E0B',
        '--md-sys-color-on-primary': '#FFFFFF',
        '--md-sys-color-primary-container': 'rgba(245, 158, 11, 0.1)',
        '--md-sys-color-on-primary-container': '#B45309',
        '--md-sys-color-secondary': '#4B5563',
        '--md-sys-color-secondary-container': '#F3F4F6',
        '--md-sys-color-on-secondary-container': '#1F2937',
        '--md-sys-color-error': '#EF4444',
        '--md-sys-color-on-error': '#FFFFFF',
        '--md-sys-color-sunday': '#EF4444',
        '--md-sys-color-saturday': '#3B82F6'
      };
    }
  },
  mounted() {
    if (this.modelValue) {
      this.isVisible = true;
    }
  },
  methods: {
    initDatetime() {
      const now = new Date();
      if (this.modelDatetime) {
        const dt = dayjs(this.modelDatetime);
        this.selectedDate = dt.toDate();
        this.selectedHour = dt.hour();
        this.selectedMinute = dt.minute();
      } else {
        this.selectedDate = now;
        this.selectedHour = now.getHours();
        this.selectedMinute = now.getMinutes();
      }
      this.currentDate = new Date();
      this.updateHourDisplay();
      this.updateMinuteDisplay();
    },
    
    updateHourDisplay() {
      this.hourDisplay = String(this.selectedHour).padStart(2, '0');
    },
    
    updateMinuteDisplay() {
      this.minuteDisplay = String(this.selectedMinute).padStart(2, '0');
    },
    
    handleOverlayClick() {
      this.isVisible = false;
      setTimeout(() => {
        this.$emit('update:modelValue', false);
        this.$emit('cancel');
      }, 200);
    },
    
    handleCancel() {
      this.isVisible = false;
      setTimeout(() => {
        this.$emit('update:modelValue', false);
        this.$emit('cancel');
      }, 200);
    },
    
    handleConfirm() {
      const datetime = dayjs(this.selectedDate)
        .hour(this.selectedHour)
        .minute(this.selectedMinute)
        .format('YYYY-MM-DDTHH:mm');
      
      this.$emit('update:modelDatetime', datetime);
      this.$emit('confirm', datetime);
      this.isVisible = false;
      setTimeout(() => {
        this.$emit('update:modelValue', false);
      }, 200);
    },
    
    setNow() {
      const now = new Date();
      this.selectedDate = now;
      this.selectedHour = now.getHours();
      this.selectedMinute = now.getMinutes();
      this.updateHourDisplay();
      this.updateMinuteDisplay();
    },
    
    setTodayMidnight() {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      this.selectedDate = today;
      this.selectedHour = 0;
      this.selectedMinute = 0;
      this.updateHourDisplay();
      this.updateMinuteDisplay();
    },
    
    setYesterday() {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(0, 0, 0, 0);
      this.selectedDate = yesterday;
      this.selectedHour = 0;
      this.selectedMinute = 0;
      this.updateHourDisplay();
      this.updateMinuteDisplay();
    },
    
    prevMonth() {
      this.currentDate = dayjs(this.currentDate).subtract(1, 'month').toDate();
    },
    
    nextMonth() {
      this.currentDate = dayjs(this.currentDate).add(1, 'month').toDate();
    },
    
    selectDate(dayObj) {
      this.selectedDate = dayjs(this.currentDate).date(dayObj.day).toDate();
    },
    
    getDayCellClass(dayObj) {
      return {
        'day-cell': true,
        'empty': dayObj.empty,
        'selected': dayObj.selected,
        'today': dayObj.today,
        'weekend': dayObj.isWeekend,
        'sunday': dayObj.isSunday,
        'saturday': dayObj.isSaturday
      };
    },
    
    getWeekdayClass(index) {
      return {
        'weekday': true,
        'weekend': index === 0 || index === 6,
        'sunday': index === 0,
        'saturday': index === 6
      };
    },
    
    getDayAriaLabel(dayObj) {
      if (dayObj.empty) return '';
      const date = dayjs(this.currentDate).date(dayObj.day);
      let label = date.format('YYYY 年 MM 月 DD 日');
      if (dayObj.today) label += '，今天';
      if (dayObj.selected) label += '，已选择';
      return label;
    },
    
    focusTimeInput() {
      this.$refs.hourInput?.focus();
    },
    
    selectHour() {
      this.isEditingHour = true;
      this.$refs.hourInput?.select();
    },
    
    selectMinute() {
      this.isEditingMinute = true;
      this.$refs.minuteInput?.select();
    },
    
    handleHourInput(event) {
      let value = event.target.value.replace(/\D/g, '');
      if (value.length > 2) value = value.slice(0, 2);
      this.hourDisplay = value;
      
      const hour = parseInt(value, 10);
      if (!isNaN(hour) && hour >= 0 && hour <= 23) {
        this.selectedHour = hour;
      }
    },
    
    validateHour() {
      this.isEditingHour = false;
      let hour = parseInt(this.hourDisplay, 10);
      if (isNaN(hour) || hour < 0 || hour > 23) {
        hour = this.selectedHour;
        this.hourDisplay = String(hour).padStart(2, '0');
      }
    },
    
    handleMinuteInput(event) {
      let value = event.target.value.replace(/\D/g, '');
      if (value.length > 2) value = value.slice(0, 2);
      this.minuteDisplay = value;
      
      const minute = parseInt(value, 10);
      if (!isNaN(minute) && minute >= 0 && minute <= 59) {
        this.selectedMinute = minute;
      }
    },
    
    validateMinute() {
      this.isEditingMinute = false;
      let minute = parseInt(this.minuteDisplay, 10);
      if (isNaN(minute) || minute < 0 || minute > 59) {
        minute = this.selectedMinute;
        this.minuteDisplay = String(minute).padStart(2, '0');
      }
    },
    
    adjustMinute(delta) {
      this.selectedMinute = (this.selectedMinute + delta + 60) % 60;
      this.updateMinuteDisplay();
    }
  },
  watch: {
    modelValue(val) {
      if (val) {
        this.initDatetime();
        this.isVisible = true;
      } else {
        this.isVisible = false;
      }
    }
  }
};
</script>

<style scoped>
/* ==================== Material Design 3 Design Tokens ==================== */
.datetime-picker-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  padding: 16px;
}

.datetime-picker {
  background-color: var(--md-sys-color-surface-container, #212121);
  border-radius: 28px;
  width: 100%;
  max-width: 400px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.3);
  border: 1px solid var(--md-sys-color-outline-variant, #49454F);
}

/* ==================== Header ==================== */
.picker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px 16px;
}

.picker-title {
  font: 400 20px/28px 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--md-sys-color-on-surface, #E6E1E5);
  margin: 0;
  letter-spacing: 0;
}

.close-btn {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: transparent;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--md-sys-color-on-surface-variant, #CAC4D0);
  transition: background-color 0.2s, transform 0.1s;
}

.close-btn:hover {
  background-color: var(--md-sys-color-surface-container-highest, #36343B);
}

.close-btn:active {
  transform: scale(0.95);
}

.close-btn svg {
  width: 24px;
  height: 24px;
}

/* ==================== Body ==================== */
.picker-body {
  padding: 0 24px 16px;
}

/* 日期时间显示 */
.datetime-display {
  background-color: var(--md-sys-color-surface-container-high, #2B2B2B);
  border-radius: 16px;
  padding: 20px 16px;
  margin-bottom: 16px;
  cursor: pointer;
  transition: background-color 0.2s;
  border: 1px solid transparent;
}

.datetime-display:hover {
  background-color: var(--md-sys-color-surface-container-highest, #36343B);
  border-color: var(--md-sys-color-outline, #938F99);
}

.datetime-display:focus-visible {
  outline: 2px solid var(--md-sys-color-primary, #D0BCFF);
  outline-offset: 2px;
}

.display-date {
  margin-bottom: 8px;
}

.date-text {
  font: 400 22px/28px 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--md-sys-color-on-surface, #E6E1E5);
  letter-spacing: 0;
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.display-time {
  display: flex;
  align-items: center;
  gap: 8px;
}

.time-text {
  font: 400 28px/36px 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--md-sys-color-primary, #D0BCFF);
  letter-spacing: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.time-icon {
  width: 24px;
  height: 24px;
  color: var(--md-sys-color-on-surface-variant, #CAC4D0);
  flex-shrink: 0;
}

/* 快捷按钮 */
.quick-actions {
  display: flex;
  gap: 8px;
  margin-bottom: 20px;
}

.quick-btn {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 12px 16px;
  background-color: var(--md-sys-color-primary-container, #4A4458);
  color: var(--md-sys-color-on-primary-container, #E8DEF8);
  border: none;
  border-radius: 12px;
  cursor: pointer;
  font: 500 14px/20px 'Roboto', 'Noto Sans SC', sans-serif;
  transition: background-color 0.2s, transform 0.1s, box-shadow 0.2s;
  letter-spacing: 0.1px;
}

.quick-btn:hover {
  background-color: var(--md-sys-color-secondary-container, #4A4458);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
}

.quick-btn:active {
  transform: scale(0.98);
  background-color: var(--md-sys-color-surface-container-highest, #36343B);
}

.quick-btn:focus-visible {
  outline: 2px solid var(--md-sys-color-primary, #D0BCFF);
  outline-offset: 2px;
}

.quick-btn svg {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

/* 日历区域 */
.calendar-section {
  margin-bottom: 20px;
}

.month-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  padding: 4px 0;
}

.month-year {
  font: 400 18px/24px 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--md-sys-color-on-surface, #E6E1E5);
  letter-spacing: 0;
}

.nav-btn {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: transparent;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--md-sys-color-on-surface-variant, #CAC4D0);
  transition: background-color 0.2s, transform 0.1s;
}

.nav-btn:hover {
  background-color: var(--md-sys-color-surface-container-highest, #36343B);
}

.nav-btn:active {
  background-color: var(--md-sys-color-primary-container, #4A4458);
  color: var(--md-sys-color-on-primary-container, #E8DEF8);
  transform: scale(0.95);
}

.nav-btn:focus-visible {
  outline: 2px solid var(--md-sys-color-primary, #D0BCFF);
  outline-offset: 2px;
}

.nav-btn svg {
  width: 20px;
  height: 20px;
}

/* 星期标题 */
.weekday-row {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
  margin-bottom: 8px;
  padding: 8px 4px;
}

.weekday {
  text-align: center;
  font: 500 12px/16px 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--md-sys-color-on-surface-variant, #CAC4D0);
  padding: 8px 0;
  letter-spacing: 0.5px;
}

.weekday.sunday {
  color: var(--md-sys-color-sunday, #F2B8B5);
}

.weekday.saturday {
  color: var(--md-sys-color-saturday, #A8C7FA);
}

/* 日期网格 */
.days-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 2px;
}

.day-cell {
  aspect-ratio: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: transparent;
  border: none;
  cursor: pointer;
  position: relative;
  transition: background-color 0.2s, transform 0.1s;
  padding: 0;
  min-height: 40px;
  overflow: hidden;
}

.day-cell:not(.empty):hover {
  background-color: var(--md-sys-color-surface-container-highest, #36343B);
}

.day-cell:not(.empty):active {
  transform: scale(0.95);
}

.day-cell:focus-visible {
  outline: 2px solid var(--md-sys-color-primary, #D0BCFF);
  outline-offset: 2px;
}

.day-cell.empty {
  cursor: default;
  opacity: 0;
}

.day-cell.selected {
  background-color: var(--md-sys-color-primary, #D0BCFF);
}

.day-cell.selected .day-number {
  color: var(--md-sys-color-on-primary, #381E72);
  font-weight: 700;
}

.day-cell.today {
  border: 2px solid var(--md-sys-color-primary, #D0BCFF);
}

.day-cell.today .day-number {
  font-weight: 700;
  color: var(--md-sys-color-primary, #D0BCFF);
}

.day-cell.selected.today .day-number {
  color: var(--md-sys-color-on-primary, #381E72);
}

.day-cell.weekend:not(.selected):not(.today) .day-number {
  color: var(--md-sys-color-on-surface-variant, #CAC4D0);
}

.day-cell.sunday:not(.selected):not(.today) .day-number {
  color: var(--md-sys-color-sunday, #F2B8B5);
}

.day-cell.saturday:not(.selected):not(.today) .day-number {
  color: var(--md-sys-color-saturday, #A8C7FA);
}

.day-number {
  font: 400 max(13px, 1.4vw) / 1.2 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--md-sys-color-on-surface, #E6E1E5);
  letter-spacing: 0;
  white-space: nowrap;
}

.today-indicator {
  position: absolute;
  bottom: 6px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background-color: var(--md-sys-color-primary, #D0BCFF);
}

.day-cell.selected .today-indicator {
  background-color: var(--md-sys-color-on-primary, #381E72);
}

/* 时间选择区域 */
.time-section {
  background-color: var(--md-sys-color-surface-container-high, #2B2B2B);
  border-radius: 16px;
  padding: 16px;
}

.time-label {
  display: block;
  font: 500 12px/16px 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--md-sys-color-on-surface-variant, #CAC4D0);
  margin-bottom: 12px;
  letter-spacing: 0.5px;
  text-transform: uppercase;
}

.time-inputs {
  display: flex;
  align-items: center;
  gap: 12px;
}

.time-input-group {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
}

.time-input {
  flex: 1;
  max-width: 72px;
  height: 52px;
  background-color: var(--md-sys-color-surface-container-highest, #36343B);
  border: 1px solid var(--md-sys-color-outline-variant, #49454F);
  border-radius: 12px;
  text-align: center;
  font: 400 28px/36px 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--md-sys-color-on-surface, #E6E1E5);
  transition: border-color 0.2s, background-color 0.2s;
  letter-spacing: 0;
  overflow: hidden;
}

.time-input:focus {
  outline: none;
  border-color: var(--md-sys-color-primary, #D0BCFF);
  background-color: var(--md-sys-color-surface, #141218);
}

.time-input::selection {
  background-color: var(--md-sys-color-primary, #D0BCFF);
  color: var(--md-sys-color-on-primary, #381E72);
}

.time-separator {
  font: 400 28px/36px 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--md-sys-color-on-surface-variant, #CAC4D0);
  margin: 0 2px;
  flex-shrink: 0;
}

.time-adjust-btn {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: transparent;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--md-sys-color-on-surface-variant, #CAC4D0);
  transition: background-color 0.2s, transform 0.1s;
}

.time-adjust-btn:hover {
  background-color: var(--md-sys-color-surface-container-highest, #36343B);
}

.time-adjust-btn:active {
  transform: scale(0.95);
  background-color: var(--md-sys-color-primary-container, #4A4458);
  color: var(--md-sys-color-on-primary-container, #E8DEF8);
}

.time-adjust-btn:focus-visible {
  outline: 2px solid var(--md-sys-color-primary, #D0BCFF);
  outline-offset: 2px;
}

.time-adjust-btn svg {
  width: 20px;
  height: 20px;
}

/* ==================== Footer Actions ==================== */
.picker-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 16px 24px 20px;
  border-top: 1px solid var(--md-sys-color-outline-variant, #49454F);
}

.text-btn {
  height: 40px;
  padding: 0 24px;
  border-radius: 20px;
  background: transparent;
  border: none;
  cursor: pointer;
  font: 500 14px/20px 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--md-sys-color-primary, #D0BCFF);
  transition: background-color 0.2s, transform 0.1s;
  letter-spacing: 0.1px;
}

.text-btn:hover {
  background-color: var(--md-sys-color-primary-container, #4A4458);
}

.text-btn:active {
  transform: scale(0.98);
  background-color: var(--md-sys-color-surface-container-highest, #36343B);
}

.text-btn:focus-visible {
  outline: 2px solid var(--md-sys-color-primary, #D0BCFF);
  outline-offset: 2px;
}

.filled-btn {
  height: 40px;
  padding: 0 24px;
  border-radius: 20px;
  background-color: var(--md-sys-color-primary, #D0BCFF);
  border: none;
  cursor: pointer;
  font: 500 14px/20px 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--md-sys-color-on-primary, #381E72);
  transition: box-shadow 0.2s, transform 0.1s;
  letter-spacing: 0.1px;
}

.filled-btn:hover {
  box-shadow: 0 2px 8px rgba(208, 188, 255, 0.3);
}

.filled-btn:active {
  transform: scale(0.98);
  box-shadow: 0 1px 4px rgba(208, 188, 255, 0.2);
}

.filled-btn:focus-visible {
  outline: 2px solid var(--md-sys-color-on-surface, #E6E1E5);
  outline-offset: 2px;
}

/* ==================== Animations ==================== */
.md3-fade-enter-active,
.md3-fade-leave-active {
  transition: opacity 0.2s ease;
}

.md3-fade-enter-from,
.md3-fade-leave-to {
  opacity: 0;
}

.md3-slide-up-enter-active {
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.md3-slide-up-enter-from {
  transform: translateY(20px);
  opacity: 0;
}

.md3-slide-up-leave-active {
  transition: transform 0.2s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.2s ease;
}

.md3-slide-up-leave-to {
  transform: translateY(20px);
  opacity: 0;
}

/* ==================== Scrollbar Styling ==================== */
.datetime-picker::-webkit-scrollbar {
  width: 8px;
}

.datetime-picker::-webkit-scrollbar-track {
  background: var(--md-sys-color-surface, #141218);
  border-radius: 4px;
}

.datetime-picker::-webkit-scrollbar-thumb {
  background: var(--md-sys-color-outline, #938F99);
  border-radius: 4px;
}

.datetime-picker::-webkit-scrollbar-thumb:hover {
  background: var(--md-sys-color-on-surface-variant, #CAC4D0);
}

/* ==================== Responsive ==================== */
@media (max-width: 360px) {
  .datetime-picker {
    border-radius: 20px;
  }
  
  .picker-header {
    padding: 16px 20px;
  }
  
  .picker-body {
    padding: 0 20px 12px;
  }
  
  .picker-actions {
    padding: 12px 20px 16px;
  }
  
  .date-text {
    font-size: 20px;
  }
  
  .time-text {
    font-size: 28px;
  }
  
  .quick-btn {
    padding: 10px 12px;
    font-size: 13px;
  }
}

@media (min-width: 480px) {
  .datetime-picker {
    max-width: 440px;
  }
}
</style>
