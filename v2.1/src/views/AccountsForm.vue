<template>
  <div class="form-page">
    <div class="page-header">
      <button type="button" class="back-btn" aria-label="返回" @pointerdown.prevent.stop="leaveForm">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 18L9 12L15 6"/>
        </svg>
      </button>
      <span class="page-title">{{ isEditing ? '编辑账户' : '添加账户' }}</span>
      <div class="header-spacer"></div>
    </div>

    <div class="form-body">
      <div class="form-group">
        <label>图标</label>
        <div class="icon-selector-with-upload">
          <div class="icon-selector" @click="showIconPicker = true">
            <div class="selected-icon" v-html="getAccountIconDisplay()"></div>
            <span class="icon-name">{{ getIconName(formData.icon) }}</span>
            <span class="arrow">›</span>
          </div>
          <div class="upload-divider">
            <span>或</span>
          </div>
          <label class="upload-btn">
            <input type="file" @change="handleImageUpload" class="file-input" />
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="17 8 12 3 7 8"/>
              <line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
            <span>上传图片</span>
          </label>
        </div>
      </div>

      <div class="form-group">
        <label>名称</label>
        <input v-model="formData.name" type="text" placeholder="输入账户名称" enterkeyhint="done" />
      </div>

      <div class="form-group">
        <label>类型</label>
        <div class="form-row" @click="showTypePicker = true">
          <span class="form-value">
            {{ formData.type === 'cash' ? '现金' : formData.type === 'bank' ? '银行卡' : formData.type === 'credit' ? '信用卡' : formData.type === 'ewallet' ? '电子钱包' : '请选择' }}
           </span>
          <span class="arrow">›</span>
        </div>
      </div>

      <div v-if="formData.type === 'credit'" class="form-group">
        <label>账单日</label>
        <div class="day-selector">
          <button
            v-for="day in 31"
            :key="day"
            type="button"
            class="day-btn"
            :class="{ active: formData.billing_cycle_start === day }"
            @click="formData.billing_cycle_start = day"
          >
            {{ day }}
          </button>
        </div>
      </div>

      <div class="form-actions">
        <button v-if="isEditing" class="btn btn-danger-text" @click="showDeleteConfirmDialog()">删除账户</button>
        <div class="form-actions-right">
          <button class="btn btn-tonal" @pointerdown.prevent.stop="leaveForm">取消</button>
          <button class="btn btn-primary" @pointerdown.prevent.stop="saveAccount">保存</button>
        </div>
      </div>
    </div>

    <transition name="slide-up">
      <div v-if="showIconPicker" class="picker-overlay" @pointerdown.self.prevent="showIconPicker = false">
        <div class="picker-content">
          <div class="picker-header">
            <span>选择图标</span>
            <button type="button" class="close-btn" @click="showIconPicker = false">✕</button>
          </div>
          <div class="icon-list">
            <div
              v-for="icon in accountIcons"
              :key="icon.key"
              class="icon-item"
              :class="{ active: formData.icon === icon.key }"
              @click="selectIcon(icon.key)"
            >
              <div class="icon-svg" v-html="icon.svg"></div>
              <span class="icon-label">{{ icon.name }}</span>
            </div>
          </div>
        </div>
      </div>
    </transition>

    <transition name="fade">
      <div v-if="showCropModal" class="modal-overlay" @pointerdown.self.prevent="cancelCrop">
        <div class="crop-modal">
          <div class="crop-header">
            <span>调整图片</span>
            <button type="button" class="close-btn" @click="cancelCrop">✕</button>
          </div>
          <div class="crop-body">
            <div class="crop-image-wrapper">
              <canvas id="account-crop-canvas"></canvas>
            </div>
          </div>
          <div class="crop-footer">
            <button class="btn btn-default" @click="cancelCrop">取消</button>
            <button class="btn btn-primary" @click="confirmCrop">确认</button>
          </div>
        </div>
      </div>
    </transition>

    <transition name="slide-up">
      <div v-if="showTypePicker" class="picker-overlay" @pointerdown.self.prevent="showTypePicker = false">
        <div class="picker-content">
          <div class="picker-header">
            <span>选择账户类型</span>
            <button type="button" class="close-btn" @click="showTypePicker = false">✕</button>
          </div>
          <div class="option-list">
            <div class="option-item" :class="{ active: formData.type === 'cash' }" @click="selectType('cash')">现金</div>
            <div class="option-item" :class="{ active: formData.type === 'bank' }" @click="selectType('bank')">银行卡</div>
            <div class="option-item" :class="{ active: formData.type === 'credit' }" @click="selectType('credit')">信用卡</div>
            <div class="option-item" :class="{ active: formData.type === 'ewallet' }" @click="selectType('ewallet')">电子钱包</div>
          </div>
        </div>
      </div>
    </transition>

    <ConfirmDialog
      v-model="showDeleteConfirm"
      title="删除账户"
      :message="deleteConfirmMessage"
      icon="delete"
      confirm-text="删除"
      cancel-text="取消"
      confirm-button-type="danger"
      @confirm="confirmDeleteAccount"
    />
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import request from '../utils/request'
import { getIconByKey, defaultIcon } from '../utils/icons'
import { useToast } from '../composables/useToast'
import { useUiStore } from '../stores/ui'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import { CanvasCropper } from '../utils/CanvasCropper'

const router = useRouter()
const { showToast } = useToast()

const isEditing = ref(false)
const editingId = ref(null)
const showIconPicker = ref(false)
const showTypePicker = ref(false)
const showCropModal = ref(false)
const formData = ref({
  name: '',
  type: 'cash',
  balance: 0,
  icon: 'wallet',
  custom_icon: '',
  billing_cycle_start: 1
})

const cropImageUrl = ref('')
let cropper = null

const accountIcons = [
  { key: 'wallet', name: '钱包', svg: getIconByKey('wallet').svg },
  { key: 'bank', name: '银行', svg: getIconByKey('bank').svg },
  { key: 'card', name: '卡片', svg: getIconByKey('card').svg },
  { key: 'phone', name: '手机', svg: getIconByKey('phone').svg },
  { key: 'investment', name: '投资', svg: getIconByKey('investment').svg },
  { key: 'gift', name: '礼金', svg: getIconByKey('gift').svg }
]

const getIconSvg = (key) => {
  const icon = getIconByKey(key) || defaultIcon
  return icon.svg
}

const getIconName = (key) => {
  const icon = accountIcons.find(i => i.key === key)
  return icon?.name || '默认'
}

const getAccountIconDisplay = () => {
  if (formData.value.custom_icon) {
    return `<img src="${formData.value.custom_icon}" class="account-icon-img" style="width:100%;height:100%;object-fit:contain;" />`
  }
  return getIconSvg(formData.value.icon)
}

const handleImageUpload = (event) => {
  const file = event.target.files[0]
  if (!file) return

  const fileName = (file.name || '').toLowerCase()
  const fileSizeMB = (file.size / 1024 / 1024).toFixed(1)

  const validImageTypes = /^image\//
  const validImageExts = /\.(png|jpe?g|svg|webp|gif|bmp)$/i
  const isValid = validImageTypes.test(file.type) || validImageExts.test(fileName)
  if (!isValid) {
    const ext = fileName.split('.').pop() || '未知'
    showToast('格式不支持：.' + ext + '（请选择 PNG、JPG、WebP 等图片格式）', 'error')
    event.target.value = ''
    return
  }

  if (file.size > 20 * 1024 * 1024) {
    showToast('图片 ' + fileSizeMB + 'MB 超过 20MB 限制，请压缩后再试', 'error')
    event.target.value = ''
    return
  }

  const reader = new FileReader()
  reader.onload = (e) => {
    cropImageUrl.value = e.target.result
    showCropModal.value = true

    nextTick(() => {
      setTimeout(() => {
        const canvas = document.getElementById('account-crop-canvas')
        if (canvas && cropImageUrl.value) {
          initAccountCropper(canvas)
        }
      }, 100)
    })
  }
  reader.onerror = () => {
    showToast('文件读取失败，请重试', 'error')
    event.target.value = ''
  }
  reader.readAsDataURL(file)
  event.target.value = ''
}

const initAccountCropper = async (canvas) => {
  if (!canvas) return

  if (cropper) {
    cropper.destroy()
    cropper = null
  }

  try {
    cropper = new CanvasCropper(canvas)
    await cropper.loadImage(cropImageUrl.value)
  } catch (err) {
    showToast('裁剪组件初始化失败', 'error')
    cancelCrop()
  }
}

const cancelCrop = () => {
  if (cropper) {
    cropper.destroy()
    cropper = null
  }
  showCropModal.value = false
  cropImageUrl.value = ''
}

const confirmCrop = () => {
  if (!cropper) {
    showToast('裁剪组件未初始化，请重试', 'error')
    return
  }

  try {
    const croppedImage = cropper.crop(200)

    if (!croppedImage) {
      showToast('裁剪失败，请重试', 'error')
      return
    }

    formData.value.custom_icon = croppedImage
    formData.value.icon = ''

    cancelCrop()
    showToast('裁剪成功', 'success')
  } catch (error) {
    showToast('裁剪失败：' + error.message, 'error')
  }
}

const selectIcon = (key) => {
  formData.value.icon = key
  showIconPicker.value = false
}

const selectType = (type) => {
  formData.value.type = type
  showTypePicker.value = false
}

const saveAccount = async () => {
  if (!formData.value.name.trim()) {
    showToast('请输入账户名称', 'error')
    return
  }

  try {
    const payload = { ...formData.value }

    if (isEditing.value) {
      await request.put(`/accounts/${editingId.value}`, payload)
    } else {
      await request.post('/accounts', payload)
    }
    showToast('保存成功', 'success')
    leaveForm()
  } catch (error) {
    showToast('保存失败', 'error')
  }
}

const showDeleteConfirm = ref(false)
const deleteConfirmMessage = ref('')

const showDeleteConfirmDialog = () => {
  deleteConfirmMessage.value = `确定要删除账户"${formData.value.name}"吗？\n\n⚠️ 删除后将产生以下影响：\n• 该账户的所有交易记录将被删除\n• 历史统计数据将不准确\n• 此操作不可恢复\n\n建议：如有历史交易，请先导出备份或转移账户。`
  showDeleteConfirm.value = true
}

const confirmDeleteAccount = async () => {
  if (!editingId.value) return

  try {
    await request.delete(`/accounts:delete`, editingId.value)
    showToast('删除成功', 'success')
    leaveForm()
  } catch (error) {
    showToast('删除失败', 'error')
  }
}

const ui = useUiStore()

// 用户主动离开表单页（保存/取消/返回）时，先解掉列表页点"+"留下的导航锁。
// 不解的话，在 800ms 内提交会被 router 守卫拦下：数据写了、toast 也报了成功，
// 页面却停在表单页。
const leaveForm = () => {
  ui.unlockNavigation()
  router.replace('/accounts')
}

onMounted(() => {
  const editData = ui.consumeAccountFormParams()
  if (editData) {
    isEditing.value = true
    editingId.value = editData.id
    formData.value = {
      name: editData.name,
      type: editData.type,
      balance: editData.balance || 0,
      icon: editData.icon || 'wallet',
      custom_icon: editData.custom_icon || '',
      billing_cycle_start: editData.billing_cycle_start || 1,
      sort_order: editData.sort_order ?? 0
    }
  }
})

onUnmounted(() => {
  if (cropper) {
    cropper.destroy()
    cropper = null
  }
})
</script>

<style scoped>
.form-page {
  height: 0;
  min-height: 100%;
  overflow-y: auto;
  background-color: var(--bg-primary);
  padding-bottom: 20px;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  padding-top: calc(8px + env(safe-area-inset-top, 33px));
  min-height: 56px;
  box-sizing: border-box;
  border-bottom: 1px solid var(--border-color);
  background-color: var(--bg-secondary);
  position: sticky;
  top: 0;
  z-index: 100;
}

.back-btn {
  width: 40px;
  height: 40px;
  border: none;
  background: transparent;
  color: var(--text-primary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  touch-action: manipulation;
}

.back-btn svg {
  width: 24px;
  height: 24px;
}

.header-spacer {
  width: 40px;
}

.page-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
}

.form-body {
  padding: 16px;
}

.form-group {
  margin-bottom: 20px;
}

.form-group label {
  display: block;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-primary);
  margin-bottom: 8px;
}

.form-group input {
  width: 100%;
  padding: 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
  font-size: 14px;
  box-sizing: border-box;
}

.form-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background-color: var(--bg-tertiary);
  cursor: pointer;
}

.form-value {
  font-size: 14px;
  color: var(--text-primary);
}

.arrow {
  color: var(--text-muted);
  font-size: 20px;
}

.day-selector {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 8px;
}

.day-btn {
  padding: 8px;
  border: 1px solid var(--border-color);
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
}

.day-btn.active {
  background-color: var(--primary-color);
  color: white;
  border-color: var(--primary-color);
}

.form-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 32px;
  padding-top: 16px;
  border-top: 1px solid var(--border-color);
}

.form-actions-right {
  display: flex;
  gap: 8px;
  margin-left: auto;
}

.icon-selector-with-upload {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.icon-selector {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background-color: var(--bg-tertiary);
  cursor: pointer;
}

.selected-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--bg-secondary);
  border-radius: 8px;
  color: var(--primary-color);
}

.selected-icon :deep(img) {
  width: 24px;
  height: 24px;
}

.icon-name {
  flex: 1;
  font-size: 14px;
  color: var(--text-primary);
}

.upload-divider {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--text-muted);
  font-size: 13px;
}

.upload-divider::before,
.upload-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background-color: var(--border-color);
}

.upload-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px;
  border: 1px dashed var(--border-color);
  border-radius: 8px;
  cursor: pointer;
  color: var(--text-muted);
  font-size: 14px;
}

.upload-btn svg {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

.file-input {
  display: none;
}

.btn {
  flex: none;
  padding: 0 22px;
  border: none;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  min-height: 46px;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.btn-danger-text {
  color: var(--danger-color);
  background: transparent;
  border: 1px solid var(--danger-color);
  padding: 6px 12px;
  border-radius: 8px;
  cursor: pointer;
}

.btn-tonal {
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
}

.btn-primary {
  background-color: var(--primary-color);
  color: white;
}

.btn-default {
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
}

.picker-overlay {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  top: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: flex-end;
  z-index: 1000;
}

.picker-content {
  background-color: var(--bg-secondary);
  width: 100%;
  max-width: 500px;
  margin-bottom: var(--nav-bar-height, env(safe-area-inset-bottom, 0px));
  border-radius: 16px 16px 0 0;
  max-height: 70vh;
  overflow-y: auto;
}

.picker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  border-bottom: 1px solid var(--border-color);
}

.picker-header span {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.close-btn {
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 20px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
}

.icon-list {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  padding: 20px;
}

.icon-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px;
  border-radius: 12px;
  cursor: pointer;
}

.icon-item.active {
  background-color: var(--bg-tertiary);
  border: 2px solid var(--primary-color);
}

.icon-svg {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--primary-color);
}

.icon-label {
  font-size: 12px;
  color: var(--text-primary);
}

.option-list {
  padding: 8px 0;
}

.option-item {
  padding: 16px 20px;
  font-size: 15px;
  color: var(--text-primary);
  cursor: pointer;
}

.option-item.active {
  color: var(--primary-color);
  background-color: var(--bg-tertiary);
}

.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.crop-modal {
  background-color: var(--bg-secondary);
  border-radius: 12px;
  width: 90%;
  max-width: 500px;
}

.crop-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  border-bottom: 1px solid var(--border-color);
}

.crop-header span {
  font-size: 16px;
  font-weight: 600;
}

.crop-body {
  display: flex;
  justify-content: center;
  padding: 20px;
}

.crop-image-wrapper {
  width: 100%;
  max-width: 400px;
  aspect-ratio: 1 / 1;
  border-radius: 8px;
  overflow: hidden;
  background: var(--bg-primary);
}

#account-crop-canvas {
  width: 100%;
  height: 100%;
}

.crop-footer {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  padding: 16px 20px;
  border-top: 1px solid var(--border-color);
}

.slide-up-enter-active,
.slide-up-leave-active {
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
