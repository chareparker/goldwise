// 测试配置文件
import { config } from '@vue/test-utils'

// 全局 Mock 数据
config.global.mocks = {
  $t: (key) => key, // i18n mock
}

// 全局组件
config.global.components = {}

// 全局提供
config.global.provide = {
  user: {
    name: '测试用户'
  }
}

// 重置 mocks 在每个测试后
afterEach(() => {
  config.global.mocks = {}
  config.global.provide = {}
})
