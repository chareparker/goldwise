import { ref } from 'vue'
import { useUiStore } from '../stores/ui'

const toasts = ref([])

export function useToast() {
  const ui = useUiStore()

  // 统一交给 App.vue 里挂载的全局 Toast 组件渲染，
  // 保证提示一定显示在页面最上层
  const showToast = (message, type = 'info', duration = 2000) => {
    ui.showToast(message, type, duration)
  }

  return {
    toasts,
    showToast
  }
}
