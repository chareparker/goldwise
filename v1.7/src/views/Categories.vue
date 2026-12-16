<template>
  <div class="categories-page">
    <!-- 头部 -->
    <div class="page-header">
      <button type="button" class="back-btn" @pointerdown.prevent.stop="$router.back()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M19 12H5M12 19l-7-7 7-7"/>
        </svg>
      </button>
      <span class="page-title">分类管理</span>
      <button type="button" class="add-btn" @pointerdown.stop="goAdd">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="12" y1="5" x2="12" y2="19"/>
          <line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
      </button>
    </div>

    <!-- 类型切换 + 搜索（一起吸顶） -->
    <div class="cat-sticky">
      <div class="type-tabs">
        <div
          class="type-tab"
          :class="{ active: currentType === 'expense' }"
          @pointerdown.prevent.stop="currentType = 'expense'"
        >
          支出
        </div>
        <div
          class="type-tab"
          :class="{ active: currentType === 'income' }"
          @pointerdown.prevent.stop="currentType = 'income'"
        >
          收入
        </div>
      </div>

      <!-- 分类搜索：按名称找，一级分类命中整组保留，二级分类命中只留命中的那几项 -->
      <div class="cat-search">
        <svg class="cat-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="7"/>
          <path d="M20 20l-3.5-3.5" stroke-linecap="round"/>
        </svg>
        <input
          ref="searchInputRef"
          v-model="searchKeyword"
          type="text"
          class="cat-search-input"
          placeholder="搜索分类名称"
          enterkeyhint="search"
          autocomplete="off"
        />
        <button
          v-if="searchKeyword"
          type="button"
          class="cat-search-clear"
          aria-label="清空搜索"
          @pointerdown.prevent.stop="clearSearch"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M6 6l12 12M18 6L6 18" stroke-linecap="round"/>
          </svg>
        </button>
      </div>
    </div>

    <!-- 分类列表 -->
    <div class="category-list">
      <div
        v-for="category in filteredCategories"
        :key="category.id"
        class="category-group"
        :draggable="!isSearching"
        @dragstart="handleDragStart($event, category)"
        @dragover="handleDragOver"
        @drop="handleDrop($event, category)"
        @dragend="handleDragEnd"
        :class="{ 'dragging': draggingCategory === category, 'searching': isSearching }"
      >
        <div class="category-parent" @click="openEditModal(category)">
          <div class="parent-info">
            <div class="parent-icon" v-html="getCategoryIcon(category)"></div>
            <span class="parent-name">{{ category.name }}</span>
          </div>
          <div class="parent-actions">
            <button v-if="!isSearching" class="sort-btn" @click.stop="moveCategory(category, -1)" :disabled="isFirstCategory(category)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="18 15 12 9 6 15"/>
              </svg>
            </button>
            <button v-if="!isSearching" class="sort-btn" @click.stop="moveCategory(category, 1)" :disabled="isLastCategory(category)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </button>
            <button class="edit-btn" @click.stop="openEditModal(category)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
            <button class="delete-btn" @click.stop="deleteCategory(category.id)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              </svg>
            </button>
          </div>
        </div>
        <!-- 子分类区域：始终显示（即使没有子分类） -->
        <div class="category-children">
          <template v-if="category.children && category.children.length > 0">
          <div
            v-for="(child, childIndex) in category.children"
            :key="child.id"
            class="child-item"
            @click="openEditModal(child)"
          >
            <div class="child-icon" v-html="getCategoryIcon(child)"></div>
            <span class="child-name">{{ child.name }}</span>
            <button v-if="!isSearching" class="sort-btn-small" @click.stop="moveChildCategory(category, child, -1)" :disabled="childIndex === 0">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="18 15 12 9 6 15"/>
              </svg>
            </button>
            <button v-if="!isSearching" class="sort-btn-small" @click.stop="moveChildCategory(category, child, 1)" :disabled="childIndex === category.children.length - 1">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </button>
            <button class="edit-btn-small" @click.stop="openEditModal(child)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
            <button class="delete-btn-small" @click.stop="deleteCategory(child.id)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              </svg>
            </button>
          </div>
          </template>
          <!-- 添加子分类按钮：始终显示 -->
          <button class="add-child-btn" @click="goAddChild(category.id)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="12" y1="5" x2="12" y2="19"/>
              <line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            添加子分类
          </button>
        </div>
      </div>
    </div>

    <!-- 空状态：搜索无结果时提示关键字，并给出「另一个类型里有 N 个匹配」的快捷切换 -->
    <div v-if="filteredCategories.length === 0" class="empty-state">
      <div class="empty-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"/>
        </svg>
      </div>
      <template v-if="isSearching">
        <div class="empty-text">「{{ searchKeyword.trim() }}」在{{ currentType === 'expense' ? '支出' : '收入' }}分类中没有找到</div>
        <button v-if="otherTypeMatch" type="button" class="empty-switch-btn" @click="switchToOtherType">
          到{{ otherTypeMatch.type === 'income' ? '收入' : '支出' }}分类看看（{{ otherTypeMatch.count }} 个匹配）
        </button>
      </template>
      <div v-else class="empty-text">暂无分类，点击右上角添加</div>
    </div>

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
import { useRoute, useRouter } from 'vue-router'
import request from '../utils/request'
import { getIconByKey, defaultIcon } from '../utils/icons'
import { useToast } from '../composables/useToast'
import { useUiStore } from '../stores/ui'

const route = useRoute()
const router = useRouter()
const { showToast } = useToast()
const ui = useUiStore()

const categories = ref([])
const currentType = ref('expense')

const goAdd = () => {
  ui.setCategoryFormParams({ parentId: null, type: currentType.value })
  ui.lockNavigation()
  router.push('/categories/add')
}

const goAddChild = (parentId) => {
  ui.setCategoryFormParams({ parentId, type: currentType.value })
  ui.lockNavigation()
  router.push('/categories/add')
}

const searchKeyword = ref('')
const searchInputRef = ref(null)
const isSearching = computed(() => searchKeyword.value.trim().length > 0)

const clearSearch = () => {
  searchKeyword.value = ''
  searchInputRef.value?.blur()
}

const nameMatches = (name, kw) => String(name || '').toLowerCase().includes(kw)

// 指定类型下的完整分类树（一级 + children），未搜索时直接展示它
const buildGroups = (type) => {
  const parents = categories.value
    .filter(c =>
      c.type === type && (c.parent_id === null || c.parent_id === undefined || c.parent_id === 0)
    )
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))

  return parents.map(parent => ({
    ...parent,
    children: categories.value
      .filter(c =>
        c.type === type && (Number(c.parent_id) === Number(parent.id))
      )
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
  }))
}

const filteredCategories = computed(() => {
  const groups = buildGroups(currentType.value)
  const kw = searchKeyword.value.trim().toLowerCase()
  if (!kw) return groups

  const result = []
  for (const group of groups) {
    if (nameMatches(group.name, kw)) {
      // 一级分类命中：整组保留（包含它的全部子分类），否则只搜「餐饮」看不到下面任何一项
      result.push(group)
      continue
    }
    const matchedChildren = group.children.filter(child => nameMatches(child.name, kw))
    if (matchedChildren.length > 0) {
      result.push({ ...group, children: matchedChildren })
    }
  }
  return result
})

// 当前类型没有命中时，另一个类型里是否有关键字相关的分类（给一个一键切换的入口）
const otherTypeMatch = computed(() => {
  if (!isSearching.value) return null
  const otherType = currentType.value === 'expense' ? 'income' : 'expense'
  const kw = searchKeyword.value.trim().toLowerCase()
  let count = 0
  for (const group of buildGroups(otherType)) {
    if (nameMatches(group.name, kw)) {
      count += 1 + group.children.length
    } else {
      count += group.children.filter(child => nameMatches(child.name, kw)).length
    }
  }
  return count > 0 ? { type: otherType, count } : null
})

const switchToOtherType = () => {
  if (!otherTypeMatch.value) return
  currentType.value = otherTypeMatch.value.type
}

const fetchCategories = async () => {
  try {
    const res = await request.get('/categories')
    categories.value = res
  } catch (error) {
    console.error('获取分类失败:', error)
  }
}

const getCategoryIcon = (category) => {
  if (category.custom_icon) {
    return `<img src="${category.custom_icon}" class="category-icon-img" />`
  }
  const iconKey = category.icon
  if (iconKey) {
    const icon = getIconByKey(iconKey)
    return icon.svg
  }
  return defaultIcon.svg
}

const openEditModal = (category) => {
  if (typeof category.id !== 'number' && !/^\d+$/.test(String(category.id))) {
    console.error('无效的分类 ID:', category.id)
    showToast('分类数据异常，无法编辑', 'error')
    return
  }

  const editData = {
    id: typeof category.id === 'number' ? category.id : parseInt(category.id),
    name: category.name,
    type: category.type,
    parent_id: category.parent_id,
    icon: category.icon || 'other',
    custom_icon: category.custom_icon || '',
    color: category.color,
    sort_order: category.sort_order
  }
  ui.setCategoryFormParams({ editData })
  router.push('/categories/edit')
}

const showDeleteConfirm = ref(false)
const deletingCategoryId = ref(null)

// 拖拽排序相关
const draggingCategory = ref(null)
const dragOverCategory = ref(null)

const deleteCategory = (id) => {
  deletingCategoryId.value = id
  showDeleteConfirm.value = true
}

const confirmDeleteCategory = async () => {
  if (!deletingCategoryId.value) return
  
  try {
    await request.delete(`/categories/${deletingCategoryId.value}`)
    fetchCategories()
    showToast('删除成功', 'success')
    showDeleteConfirm.value = false
    deletingCategoryId.value = null
  } catch (error) {
    console.error('删除失败:', error)
    showToast(error.response?.data?.error || '删除失败', 'error')
  }
}

const cancelDeleteCategory = () => {
  showDeleteConfirm.value = false
  deletingCategoryId.value = null
}

// 排序锁定标志 - 防止并发请求
let isSorting = false

// 检查是否是一级分类中的第一个
const isFirstCategory = (category) => {
  const parents = filteredCategories.value
  return parents.length > 0 && parents[0].id === category.id
}

// 检查是否是一级分类中的最后一个
const isLastCategory = (category) => {
  const parents = filteredCategories.value
  return parents.length > 0 && parents[parents.length - 1].id === category.id
}

// 移动一级分类
// 拖拽排序处理方法
const handleDragStart = (event, category) => {
  // 搜索结果是筛选后的子集，此时拖动排序会把真实的 sort_order 改乱，直接禁用
  if (isSearching.value) {
    event.preventDefault()
    return
  }
  draggingCategory.value = category
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData('text/plain', JSON.stringify(category))
  // 设置拖拽半透明效果
  setTimeout(() => {
    event.target.classList.add('dragging')
  }, 0)
}

const handleDragOver = (event) => {
  event.preventDefault()
  event.dataTransfer.dropEffect = 'move'
  const target = event.target.closest('.category-group')
  if (target && target !== draggingCategory.value) {
    target.classList.add('drag-over')
    dragOverCategory.value = target
  }
}

const handleDrop = async (event, targetCategory) => {
  event.preventDefault()
  event.stopPropagation()
  
  const draggedCategory = draggingCategory.value
  if (!draggedCategory || !targetCategory || draggedCategory === targetCategory) {
    return
  }
  
  // 移除拖拽样式
  const draggingEl = event.target.closest('.category-group')
  if (draggingEl) {
    draggingEl.classList.remove('dragging')
  }
  
  const currentIndex = filteredCategories.value.findIndex(c => c.id === draggedCategory.id)
  const targetIndex = filteredCategories.value.findIndex(c => c.id === targetCategory.id)
  const direction = targetIndex - currentIndex
  if (direction !== 0) {
    await moveCategory(draggedCategory, direction)
  }
  
  // 清理状态
  draggingCategory.value = null
  dragOverCategory.value = null
}

const handleDragEnd = (event) => {
  // 清理所有拖拽样式
  const allGroups = document.querySelectorAll('.category-group')
  allGroups.forEach(group => {
    group.classList.remove('dragging', 'drag-over')
  })
  draggingCategory.value = null
  dragOverCategory.value = null
}

const moveCategory = async (category, direction) => {
  // 边界条件 1: 防止并发点击
  if (isSorting) {
    return
  }
  
  isSorting = true
  
  try {
    const parents = filteredCategories.value
    const currentIndex = parents.findIndex(c => c.id === category.id)
    if (currentIndex === -1) {
      console.error('找不到分类:', category.id)
      return
    }
    
    const newIndex = currentIndex + direction
    if (newIndex < 0 || newIndex >= parents.length) {
      return
    }
    
    // 获取目标分类
    const targetCategory = parents[newIndex]
    
    // 边界条件 2: 验证分类数据有效性
    if (!targetCategory || !targetCategory.id) {
      console.error('目标分类无效:', targetCategory)
      showToast('目标分类不存在', 'error')
      return
    }
    
    // 获取当前排序值（默认为索引值*10）
    const currentSortOrder = category.sort_order !== undefined && category.sort_order !== null ? category.sort_order : currentIndex * 10
    const targetSortOrder = targetCategory.sort_order !== undefined && targetCategory.sort_order !== null ? targetCategory.sort_order : newIndex * 10
    
    // 边界条件 3: 如果两个值相同，重新计算
    if (currentSortOrder === targetSortOrder) {
      // 重新分配所有分类的排序值
      await reorderAllCategories(parents, currentType.value)
      return
    }
    
    try {
      // 使用中间值交换排序，避免冲突
      const tempSortOrder = -1
      
      // 先将当前分类设为临时值
      await request.put(`/categories/${category.id}`, {
        name: category.name,
        type: category.type,
        parent_id: category.parent_id,
        icon: category.icon,
        custom_icon: category.custom_icon,
        color: category.color,
        sort_order: tempSortOrder
      })
      
      // 将目标分类设为当前分类的原排序值
      await request.put(`/categories/${targetCategory.id}`, {
        name: targetCategory.name,
        type: targetCategory.type,
        parent_id: targetCategory.parent_id,
        icon: targetCategory.icon,
        custom_icon: targetCategory.custom_icon,
        color: targetCategory.color,
        sort_order: currentSortOrder
      })
      
      // 将当前分类设为目标分类的原排序值
      await request.put(`/categories/${category.id}`, {
        name: category.name,
        type: category.type,
        parent_id: category.parent_id,
        icon: category.icon,
        custom_icon: category.custom_icon,
        color: category.color,
        sort_order: targetSortOrder
      })
      
      await fetchCategories()
      showToast('排序已更新', 'success')
    } catch (error) {
      console.error('排序更新失败:', error)
      showToast('排序更新失败：' + (error.message || '未知错误'), 'error')
      // 边界条件 4: 失败后重新获取最新数据
      await fetchCategories()
    }
  } finally {
    isSorting = false
  }
}

// 重新分配所有分类的排序值
const reorderAllCategories = async (categories, type) => {
  try {
    for (let i = 0; i < categories.length; i++) {
      const cat = categories[i]
      await request.put(`/categories/${cat.id}`, {
        name: cat.name,
        type: cat.type,
        parent_id: cat.parent_id,
        icon: cat.icon,
        custom_icon: cat.custom_icon,
        color: cat.color,
        sort_order: i * 10
      })
    }
    await fetchCategories()
    showToast('排序已重新校准', 'success')
  } catch (error) {
    console.error('重新分配排序值失败:', error)
    showToast('排序校准失败', 'error')
  }
}

// 移动二级分类
const moveChildCategory = async (parentCategory, childCategory, direction) => {
  // 边界条件 1: 防止并发点击
  if (isSorting) {
    return
  }
  
  isSorting = true
  
  try {
    const children = parentCategory.children
    const currentIndex = children.findIndex(c => c.id === childCategory.id)
    if (currentIndex === -1) {
      console.error('找不到子分类:', childCategory.id)
      return
    }
    
    const newIndex = currentIndex + direction
    if (newIndex < 0 || newIndex >= children.length) {
      return
    }
    
    // 获取目标子分类
    const targetChild = children[newIndex]
    
    // 边界条件 2: 验证目标子分类有效性
    if (!targetChild || !targetChild.id) {
      console.error('目标子分类无效:', targetChild)
      showToast('目标子分类不存在', 'error')
      return
    }
    
    // 获取当前排序值（默认为索引值*10）
    const currentSortOrder = childCategory.sort_order !== undefined && childCategory.sort_order !== null ? childCategory.sort_order : currentIndex * 10
    const targetSortOrder = targetChild.sort_order !== undefined && targetChild.sort_order !== null ? targetChild.sort_order : newIndex * 10
    
    // 边界条件 3: 如果两个值相同，重新计算
    if (currentSortOrder === targetSortOrder) {
      await reorderAllChildCategories(children, parentCategory.id)
      return
    }
    
    try {
      // 使用中间值交换排序，避免冲突
      const tempSortOrder = -1
      
      // 先将当前子分类设为临时值
      await request.put(`/categories/${childCategory.id}`, {
        name: childCategory.name,
        type: childCategory.type,
        parent_id: childCategory.parent_id,
        icon: childCategory.icon,
        custom_icon: childCategory.custom_icon,
        color: childCategory.color,
        sort_order: tempSortOrder
      })
      
      // 将目标子分类设为当前子分类的原排序值
      await request.put(`/categories/${targetChild.id}`, {
        name: targetChild.name,
        type: targetChild.type,
        parent_id: targetChild.parent_id,
        icon: targetChild.icon,
        custom_icon: targetChild.custom_icon,
        color: targetChild.color,
        sort_order: currentSortOrder
      })
      
      // 将当前子分类设为目标子分类的原排序值
      await request.put(`/categories/${childCategory.id}`, {
        name: childCategory.name,
        type: childCategory.type,
        parent_id: childCategory.parent_id,
        icon: childCategory.icon,
        custom_icon: childCategory.custom_icon,
        color: childCategory.color,
        sort_order: targetSortOrder
      })
      
      await fetchCategories()
      showToast('排序已更新', 'success')
    } catch (error) {
      console.error('子分类排序更新失败:', error)
      showToast('排序更新失败：' + (error.message || '未知错误'), 'error')
      // 边界条件 4: 失败后重新获取最新数据
      await fetchCategories()
    }
  } finally {
    isSorting = false
  }
}

// 重新分配所有子分类的排序值
const reorderAllChildCategories = async (children, parentId) => {
  try {
    for (let i = 0; i < children.length; i++) {
      const child = children[i]
      await request.put(`/categories/${child.id}`, {
        name: child.name,
        type: child.type,
        parent_id: child.parent_id,
        icon: child.icon,
        custom_icon: child.custom_icon,
        color: child.color,
        sort_order: i * 10
      })
    }
    await fetchCategories()
    showToast('排序已重新校准', 'success')
  } catch (error) {
    console.error('重新分配子分类排序值失败:', error)
    showToast('排序校准失败', 'error')
  }
}

onMounted(() => {
  const typeParam = route.query.type
  if (typeParam === 'income' || typeParam === 'expense') {
    currentType.value = typeParam
  }
  fetchCategories()
  nextTick(() => {
    window.scrollTo(0, 0)
  })
})

onUnmounted(() => {
})
</script>

<style scoped>
.categories-page {
  height: calc(100% - var(--nav-bar-height, env(safe-area-inset-bottom, 0px)));
  min-height: calc(100% - var(--nav-bar-height, env(safe-area-inset-bottom, 0px)));
  overflow-y: auto;
  background-color: var(--bg-primary);
  padding-bottom: 20px;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 48px 12px 16px;
  padding-top: calc(12px + env(safe-area-inset-top, 33px));
  background-color: var(--bg-secondary);
  border-bottom: 1px solid var(--border-color);
  position: sticky;
  top: 0;
  z-index: 20;
}

.back-btn, .add-btn {
  background: none;
  border: none;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-primary);
  cursor: pointer;
  border-radius: 8px;
  touch-action: manipulation;
  transition: background-color 0.2s;
}

.back-btn:hover, .add-btn:hover {
  background-color: var(--bg-tertiary);
}

.back-btn svg, .add-btn svg {
  width: 24px;
  height: 24px;
}

.add-btn {
  color: var(--primary-color);
}

.page-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
}

/* 类型标签 + 搜索框一起吸顶：滚动长列表时搜索入口始终可见 */
.cat-sticky {
  position: sticky;
  top: calc(65px + env(safe-area-inset-top, 33px));
  z-index: 19;
  background-color: var(--bg-secondary);
}

.type-tabs {
  display: flex;
  background-color: var(--bg-secondary);
  padding: 12px 16px;
  gap: 12px;
  border-bottom: 1px solid var(--border-color);
}

.cat-search {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  background-color: var(--bg-secondary);
  border-bottom: 1px solid var(--border-color);
}

.cat-search-icon {
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  color: var(--text-muted);
}

.cat-search-input {
  flex: 1 1 auto;
  min-width: 0;
  height: 40px;
  padding: 0 14px;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
  font-size: 15px;
  outline: none;
  -webkit-appearance: none;
  appearance: none;
  transition: border-color 0.2s ease, background-color 0.2s ease;
}

.cat-search-input::placeholder { color: var(--text-muted); }

.cat-search-input:focus {
  border-color: var(--primary-color);
  background-color: var(--bg-primary);
}

.cat-search-clear {
  flex: 0 0 32px;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  background-color: var(--bg-tertiary);
  color: var(--text-muted);
  cursor: pointer;
}

.cat-search-clear svg { width: 14px; height: 14px; }

.empty-switch-btn {
  margin-top: 14px;
  padding: 10px 18px;
  border: 1px solid var(--primary-color);
  border-radius: 999px;
  background: transparent;
  color: var(--primary-color);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}

.category-group.searching { cursor: default; }

.type-tab {
  flex: 1;
  padding: 12px;
  text-align: center;
  background-color: var(--bg-tertiary);
  border-radius: var(--radius);
  font-size: 14px;
  font-weight: 500;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.2s;
}

.type-tab.active {
  background-color: var(--primary-color);
  color: white;
}

.category-list {
  padding: 12px;
}

.category-group {
  background-color: var(--bg-secondary);
  border-radius: var(--radius-lg);
  margin-bottom: 12px;
  overflow: hidden;
  border: 1px solid var(--border-color);
  transition: all 0.2s var(--md-easing-standard);
  cursor: grab;
}

.category-group:active {
  cursor: grabbing;
}

.category-group.dragging {
  opacity: 0.5;
  transform: scale(1.02);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
  border-color: var(--primary-color);
  touch-action: none;
}

.category-group.drag-over {
  border-top: 3px solid var(--primary-color);
  touch-action: none;
}

.category-parent {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  background-color: var(--bg-tertiary);
  cursor: pointer;
  transition: background-color 0.2s var(--md-easing-standard);
  pointer-events: auto;
}

.category-parent:hover {
  background-color: var(--border-color);
}

.parent-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.parent-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--bg-secondary);
  border-radius: 10px;
  color: var(--primary-color);
}



.parent-icon :deep(img) {
  width: 24px;
  height: 24px;
  object-fit: contain;
}

.parent-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.parent-actions {
  display: flex;
  gap: 4px;
}

.sort-btn, .edit-btn, .delete-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  opacity: 1; /* 始终可见 */
  border: 1px solid transparent; /* 确保边框可见 */
}

.sort-btn {
  color: var(--text-muted);
  background: linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.02) 100%);
  border: 1px solid rgba(255,255,255,0.08);
}

.sort-btn:hover:not(:disabled) {
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(245, 158, 11, 0.08) 100%);
  border-color: rgba(245, 158, 11, 0.3);
  color: var(--primary-color);
  transform: translateY(-1px);
  box-shadow: 0 4px 8px rgba(245, 158, 11, 0.2);
}

.sort-btn:disabled {
  opacity: 0.25;
  cursor: not-allowed;
  background: rgba(255,255,255,0.02);
}

.sort-btn svg {
  width: 18px;
  height: 18px;
  stroke-width: 2.5;
  filter: drop-shadow(0 1px 2px rgba(0,0,0,0.2));
}

.edit-btn {
  color: #60a5fa;
  background: linear-gradient(135deg, rgba(96, 165, 250, 0.1) 0%, rgba(96, 165, 250, 0.05) 100%);
  border: 1px solid rgba(96, 165, 250, 0.2);
}

.edit-btn:hover {
  background: linear-gradient(135deg, rgba(96, 165, 250, 0.2) 0%, rgba(96, 165, 250, 0.1) 100%);
  border-color: rgba(96, 165, 250, 0.4);
  color: #93c5fd;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(96, 165, 250, 0.3);
}

.delete-btn {
  color: #f87171;
  background: linear-gradient(135deg, rgba(248, 113, 113, 0.1) 0%, rgba(248, 113, 113, 0.05) 100%);
  border: 1px solid rgba(248, 113, 113, 0.2);
}

.delete-btn:hover {
  background: linear-gradient(135deg, rgba(248, 113, 113, 0.2) 0%, rgba(248, 113, 113, 0.1) 100%);
  border-color: rgba(248, 113, 113, 0.4);
  color: #fca5a5;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(248, 113, 113, 0.3);
}

.edit-btn svg, .delete-btn svg {
  width: 18px;
  height: 18px;
  stroke-width: 2.5;
  filter: drop-shadow(0 1px 2px rgba(0,0,0,0.2));
}

.category-children {
  padding: 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  min-height: 50px; /* 确保即使没有子分类也有高度 */
}

.child-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  background-color: var(--bg-tertiary);
  border-radius: 20px;
  font-size: 13px;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid transparent;
}

.child-item:hover {
  border-color: var(--border-accent);
  background-color: var(--bg-secondary);
}

.child-icon {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--primary-color);
}



.child-icon :deep(img) {
  width: 20px;
  height: 20px;
  object-fit: contain;
}

.child-name {
  color: var(--text-primary);
}

.sort-btn-small, .edit-btn-small, .delete-btn-small {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  cursor: pointer;
  opacity: 1; /* 始终可见 */
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  border: 1px solid transparent;
}

.sort-btn-small {
  color: var(--text-muted);
  background: linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.02) 100%);
  border: 1px solid rgba(255,255,255,0.08);
}

.sort-btn-small:hover:not(:disabled) {
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(245, 158, 11, 0.08) 100%);
  border-color: rgba(245, 158, 11, 0.3);
  color: var(--primary-color);
  transform: translateY(-1px);
  box-shadow: 0 3px 6px rgba(245, 158, 11, 0.2);
}

.sort-btn-small:disabled {
  opacity: 0.25;
  cursor: not-allowed;
  background: rgba(255,255,255,0.02);
}

.sort-btn-small svg {
  width: 14px;
  height: 14px;
  stroke-width: 2.5;
  filter: drop-shadow(0 1px 2px rgba(0,0,0,0.2));
}

.edit-btn-small {
  color: #60a5fa;
  background: linear-gradient(135deg, rgba(96, 165, 250, 0.1) 0%, rgba(96, 165, 250, 0.05) 100%);
  border: 1px solid rgba(96, 165, 250, 0.2);
}

.edit-btn-small:hover {
  background: linear-gradient(135deg, rgba(96, 165, 250, 0.2) 0%, rgba(96, 165, 250, 0.1) 100%);
  border-color: rgba(96, 165, 250, 0.4);
  color: #93c5fd;
  transform: translateY(-1px);
  box-shadow: 0 3px 6px rgba(96, 165, 250, 0.3);
}

.delete-btn-small {
  color: #f87171;
  background: linear-gradient(135deg, rgba(248, 113, 113, 0.1) 0%, rgba(248, 113, 113, 0.05) 100%);
  border: 1px solid rgba(248, 113, 113, 0.2);
}

.delete-btn-small:hover {
  background: linear-gradient(135deg, rgba(248, 113, 113, 0.2) 0%, rgba(248, 113, 113, 0.1) 100%);
  border-color: rgba(248, 113, 113, 0.4);
  color: #fca5a5;
  transform: translateY(-1px);
  box-shadow: 0 3px 6px rgba(248, 113, 113, 0.3);
}

.edit-btn-small svg, .delete-btn-small svg {
  width: 14px;
  height: 14px;
  stroke-width: 2.5;
  filter: drop-shadow(0 1px 2px rgba(0,0,0,0.2));
}

.add-child-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 12px;
  background-color: transparent;
  border: 1px dashed var(--border-color);
  border-radius: 20px;
  font-size: 13px;
  color: var(--text-muted);
  cursor: pointer;
  transition: all 0.2s;
}

.add-child-btn:hover {
  border-color: var(--primary-color);
  color: var(--primary-color);
  background-color: rgba(245, 158, 11, 0.05);
}

.add-child-btn svg {
  width: 14px;
  height: 14px;
}

.empty-icon {
  width: 64px;
  height: 64px;
  margin-bottom: 16px;
  color: var(--border-accent);
}

.empty-icon svg {
  width: 100%;
  height: 100%;
}

/* 弹窗样式 */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 300;
  padding: 20px 20px calc(20px + var(--nav-bar-height, env(safe-area-inset-bottom, 0px)));
}

.modal-content {
  width: 100%;
  max-width: 400px;
  max-height: calc(85vh - var(--nav-bar-height, env(safe-area-inset-bottom, 0px)));
  background-color: var(--bg-secondary);
  border-radius: var(--radius-lg);
  overflow: hidden;
  border: 1px solid var(--border-color);
  box-shadow: var(--shadow-lg);
  display: flex;
  flex-direction: column;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-color);
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
  flex-shrink: 0;
}

.modal-body {
  padding: 20px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-y;
  flex: 1;
  min-height: 0;
}

.modal-footer {
  flex-shrink: 0;
  border-radius: 0 0 var(--radius-lg) var(--radius-lg);
}

.close-btn {
  background: none;
  border: none;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
  cursor: pointer;
  border-radius: 8px;
  transition: all 0.2s;
}

.close-btn:hover {
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
}

.close-btn svg {
  width: 20px;
  height: 20px;
}



.form-group {
  margin-bottom: 20px;
}

.form-group label {
  display: block;
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-secondary);
}

.form-group input {
  width: 100%;
  padding: 12px 16px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius);
  background-color: var(--bg-primary);
  color: var(--text-primary);
  font-size: 15px;
  transition: all 0.2s;
}

.form-group input:focus {
  outline: none;
  border-color: var(--primary-color);
  box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.1);
}

.form-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius);
  background-color: var(--bg-primary);
  color: var(--text-primary);
  font-size: 15px;
  cursor: pointer;
  transition: all 0.2s;
}

.form-row:hover {
  border-color: var(--primary-color);
}

.form-row.disabled {
  opacity: 0.5;
  pointer-events: none;
}

.form-row .form-value {
  flex: 1;
}

.form-row .form-value.placeholder {
  color: var(--text-muted);
}

.form-row .arrow {
  color: var(--text-muted);
  font-size: 20px;
  transform: rotate(90deg);
}

.form-hint {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  color: var(--text-muted);
  font-style: italic;
}

/* 图标选择标签 */
.icon-tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.icon-tab {
  flex: 1;
  padding: 10px;
  text-align: center;
  background-color: var(--bg-tertiary);
  border-radius: var(--radius);
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid transparent;
}

.icon-tab.active {
  background-color: rgba(245, 158, 11, 0.1);
  border-color: var(--primary-color);
  color: var(--primary-color);
}

/* 预设图标网格 */
.preset-icons {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 8px;
  max-height: 200px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 4px;
}

.preset-icon {
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.03) 100%);
  border-radius: var(--radius);
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  border: 2px solid transparent;
  color: #fbbf24;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}

.preset-icon:hover {
  background: linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.06) 100%);
  border-color: rgba(251, 191, 36, 0.3);
  color: #fcd34d;
  transform: translateY(-2px);
  box-shadow: 0 4px 8px rgba(251, 191, 36, 0.2);
}

.preset-icon.active {
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.2) 0%, rgba(245, 158, 11, 0.1) 100%);
  border-color: var(--primary-color);
  color: #fde68a;
  box-shadow: 0 4px 12px rgba(245, 158, 11, 0.3);
}

.icon-preview {
  width: 28px;
  height: 28px;
}



/* 自定义图标上传 */
.custom-icon-upload {
  border: 2px dashed var(--border-color);
  border-radius: var(--radius);
  padding: 20px;
  text-align: center;
}

.upload-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  color: var(--text-muted);
  transition: color 0.2s;
}

.upload-area:hover {
  color: var(--primary-color);
}

.upload-area svg {
  width: 40px;
  height: 40px;
}

.upload-area span {
  font-size: 14px;
  font-weight: 500;
}

.upload-area small {
  font-size: 12px;
}

.custom-icon-preview {
  position: relative;
  display: inline-block;
}

.custom-icon-preview img {
  width: 64px;
  height: 64px;
  object-fit: contain;
  border-radius: var(--radius);
  background-color: var(--bg-tertiary);
  padding: 8px;
}

.remove-icon {
  position: absolute;
  top: -8px;
  right: -8px;
  width: 24px;
  height: 24px;
  background-color: var(--expense-color);
  border: none;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  cursor: pointer;
  transition: transform 0.2s;
}

.remove-icon:hover {
  transform: scale(1.1);
}

.remove-icon svg {
  width: 14px;
  height: 14px;
}

.modal-footer {
  display: flex;
  gap: 12px;
  padding: 16px 20px;
  border-top: 1px solid var(--border-color);
}

.modal-footer .btn {
  flex: 1;
  padding: 12px;
  border-radius: var(--radius);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  border: none;
}

.btn-default {
  background-color: var(--bg-tertiary);
  color: var(--text-secondary);
}

.btn-default:hover {
  background-color: var(--border-color);
}

.btn-primary {
  background: linear-gradient(135deg, var(--primary-color), var(--primary-hover));
  color: white;
}

.btn-primary:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(245, 158, 11, 0.3);
}

/* 动画 */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.slide-up-enter-active,
.slide-up-leave-active {
  transition: transform 0.3s ease, opacity 0.3s ease;
}

.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
  opacity: 0;
}

/* 自定义图标图片样式 */
:deep(.category-icon-img) {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

/* 预览区域操作按钮 */
.preview-actions {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  opacity: 0;
  transition: opacity 0.2s;
  border-radius: var(--radius);
}

.custom-icon-preview:hover .preview-actions {
  opacity: 1;
}

.re-crop-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  background-color: rgba(255, 255, 255, 0.9);
  border: none;
  border-radius: 16px;
  font-size: 12px;
  color: var(--text-primary);
  cursor: pointer;
  transition: all 0.2s;
}

.re-crop-btn:hover {
  background-color: white;
  color: var(--primary-color);
}

/* 预览区域的移除按钮 - 长方形 */
.preview-actions .remove-icon {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  background-color: rgba(239, 68, 68, 0.9);
  color: white;
  border: none;
  border-radius: 16px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
  position: static;
  width: auto;
  height: auto;
  white-space: nowrap;
}

.preview-actions .remove-icon:hover {
  background-color: var(--expense-color);
}

.preview-actions .remove-icon svg {
  width: 14px;
  height: 14px;
}

.re-crop-btn svg {
  width: 14px;
  height: 14px;
}

/* Cropperjs 样式 - 完整版 */
.cropper-container {
  direction: ltr;
  font-size: 0;
  line-height: 0;
  position: relative;
  touch-action: none;
  -webkit-touch-callout: none;
  user-select: none;
  -webkit-user-select: none;
  -moz-user-select: none;
  -ms-user-select: none;
}

.cropper-container > img {
  display: block;
  max-width: 100%;
  image-orientation: 0deg;
}

.cropper-wrap-box,
.cropper-canvas,
.cropper-dragger,
.cropper-modal,
.cropper-crop-box {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
}

.cropper-wrap-box {
  overflow: hidden;
}

.cropper-modal {
  background-color: rgba(0, 0, 0, 0.5);
}

.cropper-crop-box {
  border: 1px solid #fff;
  box-shadow: 0 0 0 1px #39f;
}

.cropper-view-box {
  display: block;
  width: 100%;
  height: 100%;
  overflow: hidden;
  outline: 1px solid #39f;
  outline-color: rgba(51, 153, 255, 0.75);
}

.cropper-dragger {
  border: 1px dashed rgba(255, 255, 255, 0.5);
}

.cropper-face,
.cropper-line,
.cropper-point {
  position: absolute;
  display: block;
  width: 100%;
  height: 100%;
  opacity: 0.1;
}

.cropper-face {
  background-color: #fff;
}

.cropper-line {
  background-color: #39f;
}

.cropper-line.line-e {
  top: 0;
  right: -3px;
  width: 5px;
  cursor: e-resize;
}

.cropper-line.line-n {
  top: -3px;
  left: 0;
  height: 5px;
  cursor: n-resize;
}

.cropper-line.line-w {
  top: 0;
  left: -3px;
  width: 5px;
  cursor: w-resize;
}

.cropper-line.line-s {
  bottom: -3px;
  left: 0;
  height: 5px;
  cursor: s-resize;
}

.cropper-point {
  width: 5px;
  height: 5px;
  background-color: #39f;
  border-radius: 50%;
  opacity: 0.75;
}

.cropper-point.point-e {
  top: 50%;
  right: -3px;
  margin-top: -3px;
  cursor: e-resize;
}

.cropper-point.point-n {
  top: -3px;
  left: 50%;
  margin-left: -3px;
  cursor: n-resize;
}

.cropper-point.point-w {
  top: 50%;
  left: -3px;
  margin-top: -3px;
  cursor: w-resize;
}

.cropper-point.point-s {
  bottom: -3px;
  left: 50%;
  margin-left: -3px;
  cursor: s-resize;
}

.cropper-point.point-ne {
  top: -3px;
  right: -3px;
  cursor: ne-resize;
}

.cropper-point.point-nw {
  top: -3px;
  left: -3px;
  cursor: nw-resize;
}

.cropper-point.point-sw {
  bottom: -3px;
  left: -3px;
  cursor: sw-resize;
}

.cropper-point.point-se {
  right: -3px;
  bottom: -3px;
  width: 20px;
  height: 20px;
  cursor: se-resize;
  opacity: 1;
}

@media (min-width: 768px) {
  .cropper-point.point-se {
    width: 15px;
    height: 15px;
  }
}

@media (min-width: 992px) {
  .cropper-point.point-se {
    width: 10px;
    height: 10px;
  }
}

@media (min-width: 1200px) {
  .cropper-point.point-se {
    width: 5px;
    height: 5px;
    opacity: 0.75;
  }
}

.cropper-point.point-se::before {
  content: " ";
  position: absolute;
  right: -50%;
  bottom: -50%;
  display: block;
  width: 200%;
  height: 200%;
  background-color: #39f;
  opacity: 0;
}

.cropper-invisible {
  opacity: 0;
}

.cropper-bg {
  background-image: url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQAQMAAAAlPW0iAAAAA3NCSVQICAjb4U/gAAAABlBMVEXMzMz////TjRV2AAAACXBIWXMAAArrAAAK6wGCiw1aAAAAHHRFWHRTb2Z0d2FyZQBBZG9iZSBGaXJld29ya3MgQ1M26LyyjAAAABFJREFUCJlj+M/AgBVhF/0PAH6/D/HkDxOGAAAAAElFTkSuQmCC");
}

.cropper-hide {
  display: block;
  width: 0;
  height: 0;
  position: absolute;
  clip: rect(0, 0, 0, 0);
}

.cropper-hidden {
  display: none !important;
}

.cropper-move {
  cursor: move;
}

.cropper-crop {
  cursor: crosshair;
}

.cropper-disabled .cropper-dragger,
.cropper-disabled .cropper-face,
.cropper-disabled .cropper-line,
.cropper-disabled .cropper-point {
  cursor: not-allowed;
}

/* 裁剪弹窗 */
.crop-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.8);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 400;
  padding: 20px;
}

.crop-container {
  width: 100%;
  max-width: 500px;
  max-height: 90vh;
  background-color: var(--bg-secondary);
  border-radius: var(--radius-lg);
  overflow: hidden;
  border: 1px solid var(--border-color);
  box-shadow: var(--shadow-lg);
  display: flex;
  flex-direction: column;
}

.crop-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-color);
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.close-crop-btn {
  background: none;
  border: none;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
  cursor: pointer;
  border-radius: 8px;
  transition: all 0.2s;
}

.close-crop-btn:hover {
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
}

.close-crop-btn svg {
  width: 20px;
  height: 20px;
}

.crop-body {
  padding: 20px;
  overflow: visible; /* 允许内容溢出 */
}

.crop-image-wrapper {
  width: 400px !important;
  height: 400px !important;
  min-width: 400px !important;
  min-height: 400px !important;
  max-width: 400px !important;
  max-height: 400px !important;
  margin: 0 auto;
  background-color: var(--bg-card);
  border-radius: var(--radius);
  position: relative;
  overflow: hidden;
}

.crop-image-wrapper img#crop-image {
  max-width: 100%;
  display: block;
  /* 确保图片在容器内居中 */
  margin: 0 auto;
}

@media (max-width: 500px) {
  .crop-image-wrapper {
    width: 100% !important;
    aspect-ratio: 1 / 1;
    height: auto !important;
    min-width: auto !important;
    min-height: auto !important;
    max-width: none !important;
    max-height: none !important;
    flex: auto !important;
  }
}

[data-theme="dark"] .crop-image-wrapper {
  background-color: #ffffff;
}

.crop-footer {
  display: flex;
  gap: 12px;
  padding: 16px 20px;
  border-top: 1px solid var(--border-color);
}

.crop-footer .btn {
  flex: 1;
  padding: 12px;
  border-radius: var(--radius);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  border: none;
}

@media (max-width: 600px) {
  .crop-body {
    flex-direction: column;
  }
  
  .crop-image-wrapper {
    max-height: 300px;
  }
  
  .crop-preview {
    width: 100%;
    flex-direction: row;
    align-items: flex-start;
  }
  
  .crop-preview {
    width: auto;
  }
}

.delete-confirm-modal .btn {
  flex: 1;
  min-height: 52px;
  padding: 14px 28px;
  border-radius: 14px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  border: none;
}

.btn-danger {
  background-color: var(--expense-color);
  color: white;
}

.btn-danger:hover {
  filter: brightness(0.85);
}

.delete-confirm-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1100;
  padding: 20px 20px calc(20px + var(--nav-bar-height, env(safe-area-inset-bottom, 0px)));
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

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>

<style scoped>
/* Cropperjs v2.x 样式 */
.cropper-container {
  direction: ltr;
  font-size: 0;
  line-height: 0;
  position: relative;
  -ms-touch-action: none;
  touch-action: none;
  -webkit-user-select: none;
  -moz-user-select: none;
  user-select: none;
}

.cropper-container img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.cropper-wrap-box,
.cropper-canvas,
.cropper-drag-box,
.cropper-crop-box,
.cropper-modal {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
}

.cropper-wrap-box {
  overflow: hidden;
}

.cropper-drag-box {
  background-color: #fff;
  opacity: 0;
}

.cropper-modal {
  background-color: rgba(0, 0, 0, 0.5);
}

.cropper-view-box {
  display: block;
  width: 100%;
  height: 100%;
  overflow: hidden;
  outline: 1px solid var(--primary-color);
  outline-color: rgba(245, 158, 11, 0.75);
}

.cropper-dashed {
  position: absolute;
  border: 0 dashed #fff;
  opacity: 0.5;
}

.cropper-crop-box {
  cursor: move;
}

.cropper-resizable {
  position: absolute;
  width: 10px;
  height: 10px;
  background-color: var(--primary-color);
  border-radius: 50%;
}

.cropper-resizable-tl { top: -5px; left: -5px; cursor: nw-resize; }
.cropper-resizable-tr { top: -5px; right: -5px; cursor: ne-resize; }
.cropper-resizable-bl { bottom: -5px; left: -5px; cursor: sw-resize; }
.cropper-resizable-br { bottom: -5px; right: -5px; cursor: se-resize; }

/* 选择器弹窗 */
.picker-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  z-index: 1000;
  display: flex;
  align-items: flex-end;
}

.picker-content {
  width: 100%;
  max-width: 600px;
  margin: 0 auto var(--nav-bar-height, env(safe-area-inset-bottom, 0px));
  background-color: var(--bg-primary);
  border-radius: 16px 16px 0 0;
  max-height: 70vh;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.picker-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid var(--border-color, #2a2a3e);
  font-size: 16px;
  font-weight: 500;
}

.close-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: none;
  border: none;
  border-radius: 8px;
  color: var(--text-secondary, #4B5563);
  font-size: 20px;
  cursor: pointer;
}

.option-list {
  padding: 8px;
}

.option-item {
  padding: 16px;
  border-radius: 8px;
  font-size: 16px;
  cursor: pointer;
  transition: background 0.2s;
}

.option-item:hover {
  background-color: var(--bg-secondary, #2a2a3e);
}

.option-item.active {
  background-color: var(--primary-color, #f59e0b);
  color: white;
}
</style>
