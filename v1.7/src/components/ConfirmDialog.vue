<template>
  <div v-if="modelValue" class="confirm-dialog-overlay" @pointerdown.self.prevent="handleOverlayClick">
    <div class="confirm-dialog" @click.stop :style="dialogStyle">
      <!-- 图标（可选） -->
    <div v-if="icon" class="dialog-icon">
      <svg v-if="icon === 'delete'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon-svg">
        <polyline points="3 6 5 6 21 6"></polyline>
        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
        <line x1="10" y1="11" x2="10" y2="17"></line>
        <line x1="14" y1="11" x2="14" y2="17"></line>
      </svg>
      <svg v-else-if="icon === 'warning'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon-svg">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
        <line x1="12" y1="9" x2="12" y2="13"></line>
        <line x1="12" y1="17" x2="12.01" y2="17"></line>
      </svg>
      <svg v-else-if="icon === 'info'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon-svg">
        <circle cx="12" cy="12" r="10"></circle>
        <line x1="12" y1="16" x2="12" y2="12"></line>
        <line x1="12" y1="8" x2="12.01" y2="8"></line>
      </svg>
      <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon-svg">
        <circle cx="12" cy="12" r="10"></circle>
        <line x1="12" y1="8" x2="12" y2="12"></line>
        <line x1="12" y1="16" x2="12.01" y2="16"></line>
      </svg>
    </div>
      
      <!-- 标题 -->
      <div v-if="title" class="dialog-title">{{ title }}</div>
      
      <!-- 内容 -->
      <div class="dialog-content">
        <slot>{{ message }}</slot>
      </div>
      
      <!-- 操作按钮 -->
      <div class="dialog-actions">
        <button 
          v-if="showCancel" 
          @click="handleCancel"
          class="dialog-btn dialog-btn-tonal"
        >
          {{ cancelText }}
        </button>
        <button 
          @click="handleConfirm"
          :class="['dialog-btn', `dialog-btn-${confirmButtonType}`]"
        >
          {{ confirmText }}
        </button>
      </div>
    </div>
  </div>
</template>

<script>
/**
 * 确认对话框组件（符合 Material Design 3 规范）
 * 
 * 使用示例：
 * <ConfirmDialog 
 *   v-model="showDeleteDialog"
 *   title="删除账户"
 *   message="确定要删除这个账户吗？此操作不可恢复。"
 *   icon="delete"
 *   @confirm="handleDelete"
 * />
 */
export default {
  name: 'ConfirmDialog',
  props: {
    modelValue: {
      type: Boolean,
      default: false
    },
    title: {
      type: String,
      default: ''
    },
    message: {
      type: String,
      default: ''
    },
    icon: {
      type: String,
      default: '' // 如 'delete', 'warning', 'info'
    },
    confirmText: {
      type: String,
      default: '确定'
    },
    cancelText: {
      type: String,
      default: '取消'
    },
    showCancel: {
      type: Boolean,
      default: true
    },
    confirmButtonType: {
      type: String,
      default: 'danger', // danger, primary, normal
      validator: (value) => ['danger', 'primary', 'normal'].includes(value)
    },
    closeOnClickOverlay: {
      type: Boolean,
      default: true
    },
    width: {
      type: String,
      default: '320px'
    }
  },
  emits: ['update:modelValue', 'confirm', 'cancel'],
  computed: {
    dialogStyle() {
      return {
        maxWidth: this.width
      };
    }
  },
  methods: {
    handleOverlayClick() {
      if (this.closeOnClickOverlay) {
        this.$emit('update:modelValue', false);
      }
    },
    handleConfirm() {
      this.$emit('confirm');
      this.$emit('update:modelValue', false);
    },
    handleCancel() {
      this.$emit('cancel');
      this.$emit('update:modelValue', false);
    }
  }
};
</script>

<style scoped>
.confirm-dialog-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(10, 16, 28, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  animation: fade-in 0.2s ease-out;
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  padding: 16px 20px calc(16px + var(--nav-bar-height, env(safe-area-inset-bottom, 0px)));
}

.confirm-dialog {
  background-color: var(--bg-secondary);
  border-radius: var(--radius-2xl);
  padding: 26px 22px 20px;
  width: 90%;
  max-width: 320px;
  max-height: calc(90vh - var(--nav-bar-height, env(safe-area-inset-bottom, 0px)));
  overflow-y: auto;
  border: 1px solid var(--border-color);
  box-shadow: var(--shadow-lg);
  animation: dialog-in 0.32s cubic-bezier(0.2, 0, 0, 1);
}

/* 图标放进柔和色底圆形里，避免大红色描边图标过于生硬 */
.dialog-icon {
  position: relative;
  display: flex;
  justify-content: center;
  margin-bottom: 18px;
}

.icon-svg {
  width: 26px;
  height: 26px;
  flex-shrink: 0;
  color: var(--danger-color);
}

.confirm-dialog .dialog-icon::before {
  content: '';
  position: absolute;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: rgba(229, 72, 77, 0.12);
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}

.dialog-icon .icon-svg {
  position: relative;
  width: 26px;
  height: 26px;
}

.dialog-title {
  font-size: 19px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--text-primary);
  text-align: center;
  margin-bottom: 10px;
}

.dialog-content {
  font-size: 14px;
  font-weight: 400;
  color: var(--text-secondary);
  text-align: center;
  margin-bottom: 22px;
  line-height: 1.55;
}

/* 两个按钮等分整行宽度：之前是各自 min-width 88px 居中，对话框一宽就显得按钮又小又飘 */
.dialog-actions {
  display: flex;
  gap: 12px;
  padding-top: 2px;
}

.dialog-btn {
  flex: 1 1 0;
  min-width: 0;
  height: 50px;
  padding: 0 16px;
  font-size: 16px;
  font-weight: 600;
  border-radius: var(--radius-md);
  transition: transform 0.16s cubic-bezier(0.2, 0, 0, 1), background-color 0.16s ease, opacity 0.16s ease;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  cursor: pointer;
}

.dialog-btn:active {
  transform: scale(0.96);
}

/* Tonal 变体 */
.dialog-btn-tonal {
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
}

/* Danger 类型 */
.dialog-btn-danger {
  background-color: var(--danger-color);
  color: var(--on-danger);
}

.dialog-btn-danger:active {
  opacity: 0.9;
}

/* Primary 类型 */
.dialog-btn-primary {
  background-color: var(--primary-color);
  color: var(--on-primary);
}

/* Normal 类型 */
.dialog-btn-normal {
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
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

@keyframes dialog-in {
  from {
    transform: translateY(16px) scale(0.94);
    opacity: 0;
  }
  to {
    transform: translateY(0) scale(1);
    opacity: 1;
  }
}
</style>
