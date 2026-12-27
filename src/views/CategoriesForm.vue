<template>
  <div class="form-page">
    <div class="page-header">
      <button type="button" class="back-btn" aria-label="返回" @pointerdown.prevent.stop="leaveForm">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 18L9 12L15 6"/>
        </svg>
      </button>
      <span class="page-title">{{ isEditing ? '编辑分类' : '添加分类' }}</span>
      <div class="header-spacer"></div>
    </div>

    <div class="form-body">
      <div class="form-group">
        <label>类型</label>
        <div class="form-row" @click="showTypePicker = true">
          <span class="form-value">
            {{ form.type === 'expense' ? '支出' : form.type === 'income' ? '收入' : '请选择' }}
          </span>
          <span class="arrow">›</span>
        </div>
      </div>

      <div class="form-group">
        <label>父分类</label>
        <div class="form-row" @click="showParentPicker = true" :class="{ disabled: filteredParentCategories.length === 0 }">
          <span class="form-value">
            {{ form.parent_id === null || form.parent_id === undefined ? '作为一级分类' : allCategories.find(c => c.id === form.parent_id)?.name || '请选择' }}
          </span>
          <span class="arrow">›</span>
        </div>
      </div>

      <div class="form-group">
        <label>名称</label>
        <input v-model="form.name" type="text" placeholder="输入分类名称" enterkeyhint="done" />
      </div>

      <div class="form-group">
        <label>图标</label>
        <div class="icon-tabs">
          <div class="icon-tab" :class="{ active: iconSource === 'preset' }" @click="iconSource = 'preset'">预设图标</div>
          <div class="icon-tab" :class="{ active: iconSource === 'custom' }" @click="iconSource = 'custom'">上传图标</div>
        </div>

        <div v-if="iconSource === 'preset'" class="preset-icons">
          <div
            v-for="icon in iconList"
            :key="icon.key"
            class="preset-icon"
            :class="{ active: form.icon === icon.key }"
            @click="selectPresetIcon(icon.key)"
            :title="icon.name"
          >
            <div class="icon-preview" v-html="icon.svg"></div>
          </div>
        </div>

        <div v-else class="custom-icon-upload">
          <div v-if="!showCropModal && !form.custom_icon" class="upload-area" @click="triggerFileInput">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="17 8 12 3 7 8"/>
              <line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
            <span>点击上传图标</span>
            <small>支持 PNG, JPG, WebP, GIF 等图片格式（最大 20MB）</small>
          </div>

          <div v-if="!showCropModal && form.custom_icon" class="custom-icon-preview">
            <img :src="form.custom_icon" alt="自定义图标" />
            <div class="preview-actions">
              <button type="button" class="remove-icon" @click="removeCustomIcon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
                移除
              </button>
            </div>
          </div>

          <div v-show="showCropModal" class="crop-modal">
            <div class="crop-container">
              <div class="crop-header">
                <span>裁剪图标</span>
                <button type="button" class="close-crop-btn" @click="closeCropModal">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="18" y1="6" x2="6" y2="18"/>
                    <line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                </button>
              </div>
              <div class="crop-body">
                <div class="crop-image-wrapper">
                  <canvas id="crop-canvas"></canvas>
                </div>
              </div>
              <div class="crop-footer">
                <button type="button" class="btn btn-default" @click="closeCropModal">取消</button>
                <button type="button" class="btn btn-primary" @click="confirmCrop">确定裁剪</button>
              </div>
            </div>
          </div>

          <input ref="fileInput" type="file" style="display: none" @change="handleFileUpload" />
        </div>
      </div>

      <div class="form-actions">
        <button v-if="isEditing" type="button" class="btn btn-danger-text" @click="deleteCategory()">删除分类</button>
        <div class="form-actions-right">
          <button type="button" class="btn btn-tonal" @pointerdown.prevent.stop="leaveForm">取消</button>
          <button type="button" class="btn btn-primary" @pointerdown.prevent.stop="saveCategory">保存</button>
        </div>
      </div>
    </div>

    <transition name="slide-up">
      <div v-if="showTypePicker" class="picker-overlay" @pointerdown.self.prevent="showTypePicker = false">
        <div class="picker-content">
          <div class="picker-header">
            <span>选择类型</span>
            <button type="button" class="close-btn" @click="showTypePicker = false">✕</button>
          </div>
          <div class="option-list">
            <div class="option-item" :class="{ active: form.type === 'expense' }" @click="selectType('expense')">支出</div>
            <div class="option-item" :class="{ active: form.type === 'income' }" @click="selectType('income')">收入</div>
          </div>
        </div>
      </div>
    </transition>

    <transition name="slide-up">
      <div v-if="showParentPicker" class="picker-overlay" @pointerdown.self.prevent="showParentPicker = false">
        <div class="picker-content">
          <div class="picker-header">
            <span>选择父分类</span>
            <button type="button" class="close-btn" @click="showParentPicker = false">✕</button>
          </div>
          <div class="option-list">
            <div
              class="option-item"
              :class="{ active: form.parent_id === null || form.parent_id === undefined }"
              @click="selectParentCategory(null)"
            >
              作为一级分类
            </div>
            <div
              v-for="cat in filteredParentCategories"
              :key="cat.id"
              class="option-item"
              :class="{ active: form.parent_id === cat.id }"
              @click="selectParentCategory(cat.id)"
            >
              {{ cat.name }}
            </div>
          </div>
        </div>
      </div>
    </transition>

    <transition name="fade">
      <div v-if="showDeleteConfirm" class="delete-confirm-overlay" @pointerdown.self.prevent="cancelDeleteCategory">
        <div class="delete-confirm-modal">
          <div class="modal-header">
            <span>确认删除</span>
          </div>
          <div class="modal-body">
            <p>确定要删除这个分类吗？相关的交易记录将不再显示分类名称。</p>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-default" @click="cancelDeleteCategory">取消</button>
            <button type="button" class="btn btn-danger" @click="confirmDeleteCategory">确认</button>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import request from '../utils/request'
import { getIconList } from '../utils/icons'
import { useToast } from '../composables/useToast'
import { useUiStore } from '../stores/ui'
import { CanvasCropper } from '../utils/CanvasCropper'

const router = useRouter()
const { showToast } = useToast()

const isEditing = ref(false)
const editingId = ref(null)
const iconSource = ref('preset')
const fileInput = ref(null)
const showCropModal = ref(false)
const tempImage = ref('')
const showTypePicker = ref(false)
const showParentPicker = ref(false)
const allCategories = ref([])
let cropper = null

const iconList = getIconList()

const form = ref({
  name: '',
  type: 'expense',
  parent_id: null,
  icon: 'other',
  custom_icon: ''
})

const filteredParentCategories = computed(() => {
  return allCategories.value.filter(c =>
    c.type === form.value.type &&
    !c.parent_id &&
    c.id !== editingId.value
  )
})

const fetchCategories = async () => {
  try {
    const res = await request.get('/categories')
    allCategories.value = res
  } catch (error) {
    console.error('获取分类失败:', error)
  }
}

const selectPresetIcon = (key) => {
  form.value.icon = key
  form.value.custom_icon = ''
}

const triggerFileInput = () => {
  if (fileInput.value) {
    fileInput.value.click()
  }
}

const handleFileUpload = (event) => {
  const file = event.target.files[0]
  if (!file) return

  const fileName = (file.name || '').toLowerCase()
  const fileSizeMB = (file.size / 1024 / 1024).toFixed(1)

  const validImageTypes = /^image\//
  const validImageExts = /\.(png|jpe?g|svg|webp|gif|bmp)$/i
  const isValid = validImageTypes.test(file.type) || validImageExts.test(fileName)
  if (!isValid) {
    showToast('格式不支持（请选择 PNG、JPG、WebP 等图片格式）', 'error')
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
    tempImage.value = e.target.result
    openCropModal()
    event.target.value = ''
  }
  reader.onerror = () => {
    showToast('文件读取失败，请重试', 'error')
    event.target.value = ''
  }
  reader.readAsDataURL(file)
}

const openCropModal = () => {
  showCropModal.value = true
  nextTick(() => {
    setTimeout(() => {
      const canvas = document.getElementById('crop-canvas')
      if (canvas && tempImage.value) {
        initCanvasCropper(canvas)
      }
    }, 100)
  })
}

const closeCropModal = () => {
  if (cropper) {
    cropper.destroy()
    cropper = null
  }
  showCropModal.value = false
  tempImage.value = ''
}

const initCanvasCropper = async (canvas) => {
  if (!canvas) return
  if (cropper) {
    cropper.destroy()
    cropper = null
  }
  try {
    cropper = new CanvasCropper(canvas)
    await cropper.loadImage(tempImage.value)
  } catch (err) {
    showToast('裁剪组件初始化失败', 'error')
  }
}

const confirmCrop = async () => {
  if (!cropper) {
    showToast('裁剪组件未初始化，请重试', 'error')
    return
  }
  try {
    const croppedImage = cropper.crop(400)
    if (!croppedImage) {
      showToast('裁剪失败，请重试', 'error')
      return
    }
    form.value.custom_icon = croppedImage
    form.value.icon = ''
    showToast('裁剪成功', 'success')
    closeCropModal()
  } catch (error) {
    showToast('裁剪失败：' + error.message, 'error')
  }
}

const removeCustomIcon = () => {
  form.value.custom_icon = ''
  form.value.icon = 'other'
  iconSource.value = 'preset'
}

const selectType = (type) => {
  form.value.type = type
  form.value.parent_id = null
  showTypePicker.value = false
}

const selectParentCategory = (categoryId) => {
  form.value.parent_id = categoryId
  showParentPicker.value = false
}

const saveCategory = async () => {
  if (!form.value.name.trim()) {
    showToast('请输入分类名称', 'error')
    return
  }

  try {
    const data = {
      name: form.value.name,
      type: form.value.type,
      parent_id: form.value.parent_id,
      icon: form.value.custom_icon ? '' : form.value.icon,
      custom_icon: form.value.custom_icon,
      color: form.value.color,
      sort_order: form.value.sort_order
    }

    if (isEditing.value) {
      await request.put(`/categories/${editingId.value}`, data)
    } else {
      await request.post('/categories', data)
    }

    showToast(isEditing.value ? '修改成功' : '添加成功', 'success')
    leaveForm()
  } catch (error) {
    showToast(error.response?.data?.error || '保存失败', 'error')
  }
}

const showDeleteConfirm = ref(false)

const deleteCategory = () => {
  showDeleteConfirm.value = true
}

const confirmDeleteCategory = async () => {
  if (!editingId.value) return

  try {
    await request.delete(`/categories/${editingId.value}`)
    showToast('删除成功', 'success')
    showDeleteConfirm.value = false
    leaveForm()
  } catch (error) {
    showToast(error.response?.data?.error || '删除失败', 'error')
  }
}

const cancelDeleteCategory = () => {
  showDeleteConfirm.value = false
}

const ui = useUiStore()

// 用户主动离开表单页（保存/取消/返回）时，先解掉列表页点"+"留下的导航锁。
// 不解的话，在 800ms 内提交会被 router 守卫拦下：数据写了、toast 也报了成功，
// 页面却停在表单页。
const leaveForm = () => {
  ui.unlockNavigation()
  router.replace({ path: '/categories', query: { type: form.value.type } })
}

onMounted(() => {
  fetchCategories()

  const params = ui.consumeCategoryFormParams()
  if (params) {
    // 从分类列表页"添加子分类"进来时带上的父级与收支类型
    if (params.parentId !== null && params.parentId !== undefined) {
      form.value.parent_id = params.parentId
      form.value.type = params.type || 'expense'
    }

    const editData = params.editData
    if (editData) {
      isEditing.value = true
      editingId.value = typeof editData.id === 'number' ? editData.id : parseInt(editData.id)
      iconSource.value = editData.custom_icon ? 'custom' : 'preset'
      form.value = {
        name: editData.name,
        type: editData.type,
        parent_id: editData.parent_id,
        icon: editData.icon || 'other',
        custom_icon: editData.custom_icon || '',
        color: editData.color,
        sort_order: editData.sort_order ?? 0
      }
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

.form-row.disabled {
  opacity: 0.5;
  pointer-events: none;
}

.form-value {
  font-size: 14px;
  color: var(--text-primary);
}

.arrow {
  color: var(--text-muted);
  font-size: 20px;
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

.icon-tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.icon-tab {
  flex: 1;
  text-align: center;
  padding: 8px;
  background-color: var(--bg-tertiary);
  border-radius: 8px;
  font-size: 13px;
  color: var(--text-muted);
  cursor: pointer;
}

.icon-tab.active {
  background-color: var(--primary-color);
  color: white;
}

.preset-icons {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px;
}

.preset-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s cubic-bezier(0.4, 0, 0.2, 1);
}

.preset-icon.active {
  background-color: var(--bg-tertiary);
  border: 2px solid var(--primary-color);
}

.icon-preview {
  width: 28px;
  height: 28px;
}

.icon-preview :deep(.si) {
  width: 100%;
  height: 100%;
}

.custom-icon-upload {
  margin-top: 8px;
}

.upload-area {
  border: 2px dashed var(--border-color);
  border-radius: 8px;
  padding: 20px;
  text-align: center;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: var(--text-muted);
}

.upload-area svg {
  width: 32px;
  height: 32px;
}

.upload-area small {
  font-size: 12px;
  color: var(--text-muted);
  max-width: 220px;
  line-height: 1.4;
}

.custom-icon-preview {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background-color: var(--bg-tertiary);
  border-radius: 8px;
}

.custom-icon-preview img {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  object-fit: cover;
}

.preview-actions {
  flex: 1;
}

.remove-icon {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border: 1px solid var(--danger-color);
  border-radius: 6px;
  background: transparent;
  color: var(--danger-color);
  font-size: 13px;
  cursor: pointer;
}

.remove-icon svg {
  width: 16px;
  height: 16px;
}

.crop-modal {
  margin-top: 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  overflow: hidden;
}

.crop-container {
  background-color: var(--bg-tertiary);
}

.crop-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border-color);
}

.crop-header span {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.close-crop-btn {
  background: none;
  border: none;
  cursor: pointer;
  padding: 4px;
  color: var(--text-muted);
}

.close-crop-btn svg {
  width: 20px;
  height: 20px;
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

#crop-canvas {
  width: 100%;
  height: 100%;
}

.crop-footer {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  padding: 12px 16px;
  border-top: 1px solid var(--border-color);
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

.btn-danger {
  background-color: var(--danger-color);
  color: white;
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

.delete-confirm-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1100;
  padding: 16px 16px calc(16px + var(--nav-bar-height, env(safe-area-inset-bottom, 0px)));
}

.delete-confirm-modal {
  background: var(--bg-secondary);
  border-radius: 12px;
  width: 90%;
  max-width: 400px;
  max-height: calc(90vh - var(--nav-bar-height, env(safe-area-inset-bottom, 0px)));
  overflow-y: auto;
}

.modal-header {
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-color);
}

.modal-header span {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.modal-body {
  padding: 16px 20px;
}

.modal-body p {
  margin: 0;
  color: var(--text-primary);
  font-size: 14px;
  line-height: 1.5;
}

.modal-footer {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  padding: 12px 20px;
  border-top: 1px solid var(--border-color);
}

/* 删除确认弹窗：两个按钮等分整行，和弹窗宽度成比例 */
.delete-confirm-modal .modal-footer {
  gap: 12px;
  padding: 16px 20px 20px;
}

.delete-confirm-modal .modal-footer .btn {
  flex: 1 1 0;
  min-height: 48px;
  padding: 0 16px;
  font-size: 16px;
  border-radius: 12px;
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
