<template>
  <div class="installments-page">
    <div class="page-header">
      <button class="nav-btn" @pointerdown.prevent.stop="$router.back()">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M15 18L9 12L15 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>
      <h1 class="page-title">分期管理</h1>
      <div class="header-right"></div>
    </div>

    <div class="content">
      <div v-if="groups.length === 0" class="empty">
        <p>暂无分期记录</p>
        <p class="empty-sub">在记账页点击「分期」按钮，或语音说出"手机分期24期每期600块"即可创建</p>
      </div>

      <div v-for="g in groups" :key="g.id" class="inst-card">
        <div class="inst-card-head">
          <span class="inst-name">{{ g.name }}</span>
          <button class="inst-del" @pointerdown.prevent.stop="confirmDelete(g)">删除</button>
        </div>
        <div class="inst-meta">
          每月{{ g.dayOfMonth }}号 {{ pad(g.hour ?? 9) }}:{{ pad(g.minute ?? 0) }} · ¥{{ Number(g.amountPerPeriod).toFixed(2) }} × {{ g.periods }}期
          = ¥{{ (Number(g.amountPerPeriod) * Number(g.periods)).toFixed(2) }}
        </div>
        <div class="inst-meta sub">
          开始于 {{ formatDate(g.startDate) }} · 已生成 {{ (g.transactionIds || []).length }}/{{ g.periods }} 条
        </div>
        <div class="progress"><div class="progress-bar" :style="{ width: progressPct(g) }"></div></div>
      </div>
    </div>

    <transition name="fade">
      <div v-if="showDelete" class="confirm-overlay" @pointerdown.self.prevent="showDelete = false">
        <div class="confirm-dialog">
          <div class="confirm-title">删除分期</div>
          <div class="confirm-msg">将删除「{{ deleting?.name }}」及其全部 {{ (deleting?.transactionIds || []).length }} 条记录，且不可恢复。确认删除？</div>
          <div class="confirm-actions">
            <button class="c-btn cancel" @pointerdown.prevent.stop="showDelete = false">取消</button>
            <button class="c-btn danger" @pointerdown.prevent.stop="doDelete">删除</button>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import dayjs from 'dayjs'
import { listInstallments, removeInstallment } from '../services/installmentService'
import { useUiStore } from '../stores/ui'

const ui = useUiStore()

const groups = ref([])
const showDelete = ref(false)
const deleting = ref(null)

const formatDate = (d) => dayjs(d).format('YYYY-MM-DD')
const pad = (n) => String(n).padStart(2, '0')
const progressPct = (g) => {
  const n = (g.transactionIds || []).length
  const total = Number(g.periods) || 1
  return Math.min(100, Math.round((n / total) * 100)) + '%'
}

const confirmDelete = (g) => {
  deleting.value = g
  showDelete.value = true
}
const doDelete = async () => {
  try {
    await removeInstallment(deleting.value.id)
    showDelete.value = false
    ui.showToast('已删除分期及全部记录', 'success')
    load()
  } catch (e) {
    ui.showToast('删除失败: ' + (e.message || ''), 'error')
  }
}
const load = () => {
  groups.value = listInstallments()
}

onMounted(load)
</script>

<style scoped>
.installments-page { min-height: 100dvh; background: var(--bg-secondary); box-sizing: border-box }
.page-header { display: flex; align-items: center; justify-content: space-between; padding: 8px 10px; padding-top: calc(8px + env(safe-area-inset-top, 33px)); background: var(--bg-secondary); border-bottom: 1px solid var(--border-color); min-height: 56px; box-sizing: border-box }
.nav-btn { width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; background: transparent; border: none; border-radius: 20px; color: var(--text-primary) }
.page-title { font-size: 18px; font-weight: 600; color: var(--text-primary); margin: 0 }
.header-right { width: 40px }
.content { padding: 12px 12px calc(24px + env(safe-area-inset-bottom, 0px)) }
.empty { text-align: center; color: var(--text-muted); padding: 80px 24px; font-size: 15px }
.empty-sub { font-size: 13px; margin-top: 8px; opacity: 0.7; line-height: 1.6 }
.inst-card { background: var(--bg-primary); border-radius: 12px; padding: 14px 16px; margin-bottom: 10px }
.inst-card-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px }
.inst-name { font-size: 15px; font-weight: 600; color: var(--text-primary) }
.inst-del { display: inline-flex; align-items: center; justify-content: center; min-height: 40px; border: none; background: rgba(239, 68, 68, 0.14); color: var(--danger-color, #ef4444); font-size: 14px; font-weight: 600; padding: 0 18px; border-radius: 999px; -webkit-tap-highlight-color: transparent }
.inst-meta { font-size: 13px; color: var(--text-secondary); line-height: 1.6 }
.inst-meta.sub { opacity: 0.75; font-size: 12px }
.progress { height: 6px; background: var(--bg-tertiary); border-radius: 3px; margin-top: 10px; overflow: hidden }
.progress-bar { height: 100%; background: var(--primary-color); border-radius: 3px; transition: width 0.3s }
.confirm-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 300; display: flex; align-items: center; justify-content: center; padding: 24px }
.confirm-dialog { width: 100%; max-width: 320px; background: var(--bg-primary); border-radius: 14px; padding: 20px }
.confirm-title { font-size: 16px; font-weight: 600; margin-bottom: 10px }
.confirm-msg { font-size: 14px; color: var(--text-secondary); line-height: 1.7 }
.confirm-actions { display: flex; gap: 12px; margin-top: 20px }
.c-btn { flex: 1 1 0; min-height: 48px; padding: 0 16px; border: none; border-radius: 12px; font-size: 16px; font-weight: 600 }
.c-btn.cancel { background: var(--bg-secondary); color: var(--text-secondary) }
.c-btn.danger { background: #ef4444; color: #fff }
</style>
