import { ref } from 'vue'

const toasts = ref([])
let id = 0

export function useToast() {
  const showToast = (message, type = 'info', duration = 2000) => {
    // 优先使用全局 Toast 组件（App.vue 挂载的 window.$toast），确保提示真正可见
    if (window.$toast) {
      window.$toast(message, type, duration)
      return
    }
    const toast = {
      id: ++id,
      message,
      type,
      show: true
    }
    
    toasts.value.push(toast)
    
    setTimeout(() => {
      toast.show = false
      setTimeout(() => {
        const index = toasts.value.findIndex(t => t.id === toast.id)
        if (index > -1) {
          toasts.value.splice(index, 1)
        }
      }, 300)
    }, duration)
  }
  
  return {
    toasts,
    showToast
  }
}
