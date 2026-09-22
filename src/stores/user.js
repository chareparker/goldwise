import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

// 安卓版本不需要登录功能
// 使用安卓系统应用锁保护应用安全

export const useUserStore = defineStore('user', () => {
  // State - 简化为始终登录状态
  const token = ref('android-native-auth')
  const userInfo = ref({
    username: 'Android User',
    created_at: new Date().toISOString()
  })
  const isLoggedIn = computed(() => true) // 始终为 true

  // Actions - 简化
  const logout = () => {
    // 安卓版本不支持登出
    console.log('安卓版本使用系统应用锁，不支持登出功能')
  }

  return {
    token,
    userInfo,
    isLoggedIn,
    logout
  }
})
