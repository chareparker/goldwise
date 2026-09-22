import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [vue({
    template: {
      compilerOptions: {
        // 告诉 Vue 这些是自定义元素，不是 Vue 组件
        isCustomElement: (tag) => {
          return [
            'cropper-canvas',
            'cropper-image',
            'cropper-selection',
            'cropper-handle',
            'cropper-shade',
            'cropper-grid',
            'cropper-crosshair',
            'cropper-viewer'
          ].includes(tag)
        }
      }
    }
  })],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 15173,
    host: '0.0.0.0',
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:13000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    target: 'esnext',
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
      }
    },
  },
  // 强制 Vite 不缓存，每次重新编译
  optimizeDeps: {
    force: true,
  },
  // 清除控制台并显示修改时间
  clearScreen: true,
})
