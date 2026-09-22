<template>
  <div v-if="modelValue" class="datetime-picker-overlay" @click="handleOverlayClick">
    <div class="datetime-picker" @click.stop>
      <!-- 标题 -->
      <div class="picker-header">
        <span class="picker-title">选择日期和时间</span>
        <button class="close-btn" @click="handleCancel" aria-label="关闭">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
      
      <!-- 日期选择 -->
      <div class="picker-body">
        <!-- 日期 -->
        <div class="date-section">
          <div class="date-display" @click="showDateSelector = true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="16" y1="2" x2="16" y2="6"></line>
              <line x1="8" y1="2" x2="8" y2="6"></line>
              <line x1="3" y1="10" x2="21" y2="10"></line>
            </svg>
            <span class="date-text">{{ formattedDate }}</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon icon-right">
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          </div>
        </div>
        
        <!-- 时间 -->
        <div class="time-section">
          <div class="time-display" @click="showTimeSelector = true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon">
              <circle cx="12" cy="12" r="10"></circle>
              <polyline points="12 6 12 12 16 14"></polyline>
            </svg>
            <span class="time-text">{{ formattedTime }}</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon icon-right">
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          </div>
        </div>
        
        <!-- 快捷选项 -->
        <div class="quick-actions">
          <button class="quick-btn" @click="setNow">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon">
              <circle cx="12" cy="12" r="10"></circle>
              <polyline points="12 6 12 12 16 14"></polyline>
            </svg>
            <span>现在</span>
          </button>
          <button class="quick-btn" @click="setTodayMidnight">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="16" y1="2" x2="16" y2="6"></line>
              <line x1="8" y1="2" x2="8" y2="6"></line>
              <line x1="3" y1="10" x2="21" y2="10"></line>
            </svg>
            <span>今天</span>
          </button>
          <button class="quick-btn" @click="setYesterday">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="16" y1="2" x2="16" y2="6"></line>
              <line x1="8" y1="2" x2="8" y2="6"></line>
              <line x1="3" y1="10" x2="21" y2="10"></line>
            </svg>
            <span>昨天</span>
          </button>
        </div>
      </div>
      
      <!-- 操作按钮 -->
      <div class="picker-actions">
        <button @click="handleCancel" class="picker-btn picker-btn-tonal">
          取消
        </button>
        <button @click="handleConfirm" class="picker-btn picker-btn-primary">
          确定
        </button>
      </div>
      
      <!-- 日期选择器 -->
      <div v-if="showDateSelector" class="date-selector-overlay" @click="showDateSelector = false">
        <div class="date-selector" @click.stop>
          <div class="selector-header">
            <button class="nav-btn" @click="prevMonth">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon">
                <polyline points="15 18 9 12 15 6"></polyline>
              </svg>
            </button>
            <span class="month-year">{{ currentMonthYear }}</span>
            <button class="nav-btn" @click="nextMonth">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon">
                <polyline points="9 18 15 12 9 6"></polyline>
              </svg>
            </button>
          </div>
          <div class="weekday-row">
            <span v-for="day in weekdays" :key="day" class="weekday">{{ day }}</span>
          </div>
          <div class="days-grid">
            <span
              v-for="day in daysInMonth"
              :key="day.day"
              class="day-cell"
              :class="{
                'empty': day.empty,
                'selected': day.selected,
                'today': day.today
              }"
              @click="!day.empty && selectDate(day)"
            >
              {{ day.day }}
            </span>
          </div>
          <div class="selector-actions">
            <button @click="showDateSelector = false" class="selector-btn selector-btn-tonal">
              取消
            </button>
            <button @click="confirmDate" class="selector-btn selector-btn-primary">
              确定
            </button>
          </div>
        </div>
      </div>
      
      <!-- 时间选择器 -->
      <div v-if="showTimeSelector" class="time-selector-overlay" @click="showTimeSelector = false">
        <div class="time-selector" @click.stop>
          <div class="time-display-large">
            <div class="time-column">
              <button class="time-btn" @click="incrementHour">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon-small">
                  <polyline points="18 15 12 9 6 15"></polyline>
                </svg>
              </button>
              <span class="time-value">{{ String(selectedHour).padStart(2, '0') }}</span>
              <button class="time-btn" @click="decrementHour">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon-small">
                  <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
              </button>
            </div>
            <span class="time-separator">:</span>
            <div class="time-column">
              <button class="time-btn" @click="incrementMinute">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon-small">
                  <polyline points="18 15 12 9 6 15"></polyline>
                </svg>
              </button>
              <span class="time-value">{{ String(selectedMinute).padStart(2, '0') }}</span>
              <button class="time-btn" @click="decrementMinute">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon-small">
                  <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
              </button>
            </div>
          </div>
          <div class="selector-actions">
            <button @click="showTimeSelector = false" class="selector-btn selector-btn-tonal">
              取消
            </button>
            <button @click="confirmTime" class="selector-btn selector-btn-primary">
              确定
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import dayjs from 'dayjs';

export default {
  name: 'DateTimePicker',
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
      showDateSelector: false,
      showTimeSelector: false,
      weekdays: ['日', '一', '二', '三', '四', '五', '六']
    };
  },
  computed: {
    formattedDate() {
      if (!this.selectedDate) return '选择日期';
      return dayjs(this.selectedDate).format('YYYY 年 MM 月 DD 日');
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
          today: currentDay.isSame(today, 'day')
        });
      }
      
      return days;
    }
  },
  mounted() {
    this.initDatetime();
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
    },
    
    handleOverlayClick() {
      this.$emit('update:modelValue', false);
      this.$emit('cancel');
    },
    
    handleCancel() {
      this.$emit('update:modelValue', false);
      this.$emit('cancel');
    },
    
    handleConfirm() {
      const datetime = dayjs(this.selectedDate)
        .hour(this.selectedHour)
        .minute(this.selectedMinute)
        .format('YYYY-MM-DDTHH:mm');
      
      this.$emit('update:modelDatetime', datetime);
      this.$emit('confirm', datetime);
      this.$emit('update:modelValue', false);
    },
    
    setNow() {
      const now = new Date();
      this.selectedDate = now;
      this.selectedHour = now.getHours();
      this.selectedMinute = now.getMinutes();
    },
    
    setTodayMidnight() {
      // 今天：设置为今天的 00:00
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      this.selectedDate = today;
      this.selectedHour = 0;
      this.selectedMinute = 0;
    },
    
    setYesterday() {
      // 昨天：设置为昨天的 00:00
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(0, 0, 0, 0);
      this.selectedDate = yesterday;
      this.selectedHour = 0;
      this.selectedMinute = 0;
    },
    
    prevMonth() {
      this.currentDate = dayjs(this.currentDate).subtract(1, 'month').toDate();
    },
    
    nextMonth() {
      this.currentDate = dayjs(this.currentDate).add(1, 'month').toDate();
    },
    
    selectDate(day) {
      this.selectedDate = dayjs(this.currentDate).date(day.day).toDate();
    },
    
    confirmDate() {
      this.showDateSelector = false;
    },
    
    confirmTime() {
      this.showTimeSelector = false;
    },
    
    incrementHour() {
      this.selectedHour = (this.selectedHour + 1) % 24;
    },
    
    decrementHour() {
      this.selectedHour = (this.selectedHour - 1 + 24) % 24;
    },
    
    incrementMinute() {
      this.selectedMinute = (this.selectedMinute + 1) % 60;
    },
    
    decrementMinute() {
      this.selectedMinute = (this.selectedMinute - 1 + 60) % 60;
    }
  },
  watch: {
    modelValue(val) {
      if (val) {
        this.initDatetime();
      }
    }
  }
};
</script>

<style scoped>
.datetime-picker-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  animation: fade-in 0.2s ease-out;
}

.datetime-picker {
  background-color: var(--md-sys-color-surface-container, #f5f5f5);
  border-radius: 28px;
  width: 90%;
  max-width: 400px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.15);
  animation: slide-up 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  overflow: hidden;
}

.picker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid var(--md-sys-color-outline-variant, #e0e0e0);
}

.picker-title {
  font: var(--md-sys-typescale-headline-small, 400 20px/28px);
  color: var(--md-sys-color-on-surface, #1a1a1a);
}

.close-btn {
  background: none;
  border: none;
  cursor: pointer;
  padding: 8px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--md-sys-color-on-surface-variant, #666);
}

.close-btn:hover {
  background-color: var(--md-sys-color-surface-container-highest, #e0e0e0);
}

.close-btn:focus-visible {
  outline: 2px solid var(--md-sys-color-primary, #1976d2);
  outline-offset: 2px;
}

.icon {
  width: 24px;
  height: 24px;
  flex-shrink: 0;
}

.icon-small {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

.icon-right {
  margin-left: auto;
}

.picker-body {
  padding: 24px;
}

.date-section,
.time-section {
  margin-bottom: 16px;
}

.date-display,
.time-display {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background-color: var(--md-sys-color-surface, #fff);
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.date-display:hover,
.time-display:hover {
  background-color: var(--md-sys-color-surface-container-highest, #e0e0e0);
}

.date-display:focus-visible,
.time-display:focus-visible {
  outline: 2px solid var(--md-sys-color-primary, #1976d2);
  outline-offset: 2px;
}

.date-text,
.time-text {
  flex: 1;
  font: var(--md-sys-typescale-body-large, 400 16px/24px);
  color: var(--md-sys-color-on-surface, #1a1a1a);
}

.quick-actions {
  display: flex;
  gap: 8px;
  margin-top: 20px;
  flex-wrap: wrap;
}

.quick-btn {
  flex: 1;
  min-width: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 12px;
  background-color: var(--md-sys-color-secondary-container, #e3f2fd);
  color: var(--md-sys-color-on-secondary-container, #1565c0);
  border: none;
  border-radius: 12px;
  cursor: pointer;
  font: var(--md-sys-typescale-label-large, 500 13px/18px);
  transition: background-color 0.2s, transform 0.1s;
}

.quick-btn:hover {
  background-color: var(--md-sys-color-secondary-container-dim, #bbdefb);
}

.quick-btn:active {
  transform: scale(0.98);
}

.quick-btn .icon {
  width: 18px;
  height: 18px;
}

.picker-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 16px 24px;
  border-top: 1px solid var(--md-sys-color-outline-variant, #e0e0e0);
}

.picker-btn {
  min-width: 80px;
  border: none;
  cursor: pointer;
}

.picker-btn-tonal {
  background-color: var(--md-sys-color-secondary-container, #e8e8e8);
  color: var(--md-sys-color-on-secondary-container, #1a1a1a);
  border-radius: 100px;
  padding: 10px 24px;
  font: var(--md-sys-typescale-label-large, 500 14px/20px);
  transition: all 0.15s;
}

.picker-btn-tonal:hover {
  background-color: var(--md-sys-color-secondary-container-hover, #d8d8d8);
}

.picker-btn-primary {
  background-color: var(--md-sys-color-primary, #6750a4);
  color: var(--md-sys-color-on-primary, white);
  border-radius: 100px;
  padding: 10px 24px;
  font: var(--md-sys-typescale-label-large, 500 14px/20px);
  transition: all 0.15s;
}

.picker-btn-primary:hover {
  box-shadow: 0 2px 8px rgba(103, 80, 164, 0.3);
}

/* 日期选择器 */
.date-selector-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2001;
}

.date-selector {
  background-color: var(--md-sys-color-surface-container, #f5f5f5);
  border-radius: 28px;
  padding: 24px;
  width: 90%;
  max-width: 320px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.15);
}

.selector-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.month-year {
  font: var(--md-sys-typescale-title-large, 400 22px/28px);
  color: var(--md-sys-color-on-surface, #1a1a1a);
}

.nav-btn {
  background: none;
  border: none;
  cursor: pointer;
  padding: 8px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--md-sys-color-on-surface-variant, #666);
  transition: background-color 0.2s;
}

.nav-btn:hover {
  background-color: var(--md-sys-color-surface-container-highest, #e0e0e0);
}

.nav-btn:active {
  background-color: var(--md-sys-color-primary, #1976d2);
  color: white;
}

.nav-btn .icon {
  width: 20px;
  height: 20px;
}

.weekday-row {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
  margin-bottom: 8px;
}

.weekday {
  text-align: center;
  font: var(--md-sys-typescale-label-small, 500 11px/16px);
  color: var(--md-sys-color-on-surface-variant, #999);
  padding: 8px 0;
}

.days-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
}

.day-cell {
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  cursor: pointer;
  font: var(--md-sys-typescale-body-medium, 400 14px/20px);
  color: var(--md-sys-color-on-surface, #1a1a1a);
  transition: background-color 0.2s;
}

.day-cell:not(.empty):hover {
  background-color: var(--md-sys-color-surface-container-highest, #e0e0e0);
}

.day-cell.selected {
  background-color: var(--md-sys-color-primary, #1976d2);
  color: white;
}

.day-cell.today {
  font-weight: 700;
  border: 2px solid var(--md-sys-color-primary, #1976d2);
}

.day-cell.empty {
  cursor: default;
}

.selector-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 20px;
}

.selector-btn {
  min-width: 70px;
  border: none;
  cursor: pointer;
  border-radius: 100px;
  padding: 10px 24px;
  font: var(--md-sys-typescale-label-large, 500 14px/20px);
  transition: all 0.15s;
}

.selector-btn-tonal {
  background-color: var(--md-sys-color-secondary-container, #e8e8e8);
  color: var(--md-sys-color-on-secondary-container, #1a1a1a);
}

.selector-btn-tonal:hover {
  background-color: var(--md-sys-color-secondary-container-hover, #d8d8d8);
}

.selector-btn-primary {
  background-color: var(--md-sys-color-primary, #6750a4);
  color: var(--md-sys-color-on-primary, white);
}

.selector-btn-primary:hover {
  box-shadow: 0 2px 8px rgba(103, 80, 164, 0.3);
}

/* 时间选择器 */
.time-selector-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2001;
}

.time-selector {
  background-color: var(--md-sys-color-surface-container, #f5f5f5);
  border-radius: 28px;
  padding: 24px;
  width: 90%;
  max-width: 280px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.15);
}

.time-display-large {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 32px 0;
}

.time-column {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.time-btn {
  background: none;
  border: none;
  cursor: pointer;
  padding: 8px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--md-sys-color-on-surface-variant, #666);
  transition: background-color 0.2s;
}

.time-btn:hover {
  background-color: var(--md-sys-color-surface-container-highest, #e0e0e0);
}

.time-btn:active {
  background-color: var(--md-sys-color-primary, #1976d2);
  color: white;
}

.time-value {
  font: var(--md-sys-typescale-display-large, 400 57px/64px);
  color: var(--md-sys-color-on-surface, #1a1a1a);
  min-width: 60px;
  text-align: center;
}

.time-separator {
  font: var(--md-sys-typescale-display-large, 400 57px/64px);
  color: var(--md-sys-color-on-surface, #1a1a1a);
}

/* 动画 */
@keyframes fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes slide-up {
  from {
    transform: translateY(20px);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
}

/* 深色模式 */
@media (prefers-color-scheme: dark) {
  .datetime-picker {
    background-color: var(--md-sys-color-surface-container, #2a2a2a);
  }
  
  .picker-title,
  .date-text,
  .time-text,
  .time-value,
  .time-separator {
    color: var(--md-sys-color-on-surface, #e5e5e5);
  }
  
  .date-display,
  .time-display {
    background-color: var(--md-sys-color-surface, #3a3a3a);
  }
}
</style>
