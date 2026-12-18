<template>
  <div class="page-container">
    <div class="page-header">
      <h1 class="page-title">设置</h1>
    </div>
    
    <div class="settings-content">
      <!-- 数据管理 -->
      <section class="settings-section">
        <h2 class="section-title">数据管理</h2>
        
        <div class="setting-item" @click="showImportModal = true">
          <div class="setting-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="17 8 12 3 7 8"/>
              <line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
          </div>
          <div class="setting-info">
            <div class="setting-label">导入数据</div>
            <div class="setting-desc">从 CSV 文件导入</div>
          </div>
          <div class="setting-arrow">›</div>
        </div>
        
        <div class="setting-item" @click="exportData">
          <div class="setting-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
          </div>
          <div class="setting-info">
            <div class="setting-label">导出数据</div>
            <div class="setting-desc">导出为 CSV 文件</div>
          </div>
          <div class="setting-arrow">›</div>
        </div>
        
        <div class="setting-item" @click="manualBackup">
          <div class="setting-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
              <polyline points="17 21 17 13 7 13 7 21"/>
              <polyline points="7 3 7 8 15 8"/>
            </svg>
          </div>
          <div class="setting-info">
            <div class="setting-label">备份数据</div>
            <div class="setting-desc">手动备份数据库</div>
          </div>
          <div class="setting-arrow">›</div>
        </div>
        
        <div class="setting-item" @click="restoreData">
          <div class="setting-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="16" y1="13" x2="8" y2="13"/>
              <line x1="16" y1="17" x2="8" y2="17"/>
              <polyline points="10 9 9 9 8 9"/>
            </svg>
          </div>
          <div class="setting-info">
            <div class="setting-label">恢复数据</div>
            <div class="setting-desc">从备份文件恢复</div>
          </div>
          <div class="setting-arrow">›</div>
        </div>

        <div class="setting-item" @click="restoreLatestBackup">
          <div class="setting-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="1 4 1 10 7 10"/>
              <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>
            </svg>
          </div>
          <div class="setting-info">
            <div class="setting-label">从最近备份恢复</div>
            <div class="setting-desc">{{ latestBackupLabel() }}</div>
          </div>
          <div class="setting-arrow">›</div>
        </div>

        <div class="setting-item" :class="{ danger: storageUsageNearLimit }" @click="loadStorageUsage">
          <div class="setting-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <ellipse cx="12" cy="5" rx="9" ry="3"/>
              <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/>
              <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>
            </svg>
          </div>
          <div class="setting-info">
            <div class="setting-label">存储占用</div>
            <div class="setting-desc">{{ storageUsageLabel() }}</div>
          </div>
        </div>

        <!-- 「所有文件访问」权限状态。只有原生端才显示（Web 端问不到，返回 null） -->
        <div
          v-if="fileAccessGranted !== null"
          class="setting-item"
          :class="{ danger: fileAccessGranted === false }"
          @click="openFileAccessSettings"
        >
          <div class="setting-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
            </svg>
          </div>
          <div class="setting-info">
            <div class="setting-label">文件访问权限</div>
            <div class="setting-desc">{{ fileAccessLabel() }}</div>
          </div>
        </div>

        <!-- 只在启动时真的从原生镜像捞回过数据才出现。
             数据曾经出过事，用户得知道，才好去导一份备份。 -->
        <div v-if="mirrorRestoredAt" class="setting-item danger" @click="dismissMirrorNotice">
          <div class="setting-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
              <line x1="12" y1="9" x2="12" y2="13"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          </div>
          <div class="setting-info">
            <div class="setting-label">上次启动从本地镜像恢复了数据</div>
            <div class="setting-desc">{{ mirrorRestoredLabel() }} · 点此关闭提示</div>
          </div>
        </div>

        <div class="setting-item danger" @click="showClearConfirmModal = true">
          <div class="setting-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              <line x1="10" y1="11" x2="10" y2="17"/>
              <line x1="14" y1="11" x2="14" y2="17"/>
            </svg>
          </div>
          <div class="setting-info">
            <div class="setting-label danger">清空数据</div>
            <div class="setting-desc">清空所有数据（不可恢复）</div>
          </div>
          <div class="setting-arrow">›</div>
        </div>
      </section>
      
      <!-- 分类管理 -->
      <section class="settings-section">
        <h2 class="section-title">分类管理</h2>
        
        <div class="setting-item" @click="$router.push('/categories?type=income')">
          <div class="setting-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="12" y1="1" x2="12" y2="23"/>
              <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
            </svg>
          </div>
          <div class="setting-info">
            <div class="setting-label">收入分类</div>
            <div class="setting-desc">管理收入类别</div>
          </div>
          <div class="setting-arrow">›</div>
        </div>
        
        <div class="setting-item" @click="$router.push('/categories?type=expense')">
          <div class="setting-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="12" y1="1" x2="12" y2="23"/>
              <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
            </svg>
          </div>
          <div class="setting-info">
            <div class="setting-label">支出分类</div>
            <div class="setting-desc">管理支出类别</div>
          </div>
          <div class="setting-arrow">›</div>
        </div>
      </section>
      
      <!-- 账户管理 -->
      <section class="settings-section">
        <h2 class="section-title">账户管理</h2>
        
        <div class="setting-item" @click="$router.push('/accounts')">
          <div class="setting-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="2" y="7" width="20" height="14" rx="2" ry="2"/>
              <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
            </svg>
          </div>
          <div class="setting-info">
            <div class="setting-label">账户列表</div>
            <div class="setting-desc">管理现金、银行卡等账户</div>
          </div>
          <div class="setting-arrow">›</div>
        </div>
      </section>

      <!-- 分期管理 -->
      <section class="settings-section">
        <h2 class="section-title">分期管理</h2>

        <div class="setting-item" @click="$router.push('/installments')">
          <div class="setting-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="4" width="18" height="17" rx="2"/>
              <path d="M8 2v4M16 2v4M3 10h18"/>
              <path d="M12 14v4M10 16h4"/>
            </svg>
          </div>
          <div class="setting-info">
            <div class="setting-label">分期记录</div>
            <div class="setting-desc">查看并管理手机/按揭等分期</div>
          </div>
          <div class="setting-arrow">›</div>
        </div>
      </section>
      
      <!-- 记账周期 -->
      <section class="settings-section">
        <h2 class="section-title">记账周期</h2>
        
        <div class="setting-item" @click="openCycleManage">
          <div class="setting-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
              <line x1="16" y1="2" x2="16" y2="6"/>
              <line x1="8" y1="2" x2="8" y2="6"/>
              <line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
          </div>
          <div class="setting-info">
            <div class="setting-label">月度起始日</div>
            <div class="setting-desc">设置每月记账周期起始日</div>
          </div>
          <div class="setting-arrow">›</div>
        </div>
      </section>
    </div>
    
    <!-- 导入数据模态框 -->
    <Transition name="bottom-sheet">
    <div v-if="showImportModal" class="modal-overlay" @pointerdown.self.prevent="showImportModal = false">
      <div class="bottom-sheet" @click.stop>
        <div class="bottom-sheet-header">
          <h2 class="bottom-sheet-title">导入数据</h2>
          <button class="bottom-sheet-close" @click="showImportModal = false">×</button>
        </div>
        
        <div class="bottom-sheet-content">
          <!-- 步骤 1: 选择文件 -->
          <div v-if="importStep === 1" class="import-step">
            <div class="file-selector" @click="triggerFileInput">
              <input 
                type="file" 
                ref="fileInput" 
                accept=".csv,text/csv,text/comma-separated-values,text/plain" 
                @change="handleFileSelect"
                style="display: none"
              />
              <div class="file-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                </svg>
              </div>
              <div class="file-text">
                <div class="file-title">点击选择 CSV 文件</div>
                <div class="file-hint">支持 UTF-8 编码的 CSV 文件</div>
              </div>
            </div>
          </div>
          
          <!-- 步骤 2: 预览数据 -->
          <div v-else-if="importStep === 2" class="import-step">
            <div class="preview-info">
              <span>共 {{ importData.length }} 条数据</span>
              <button class="btn-text" @click="resetImport">重新选择</button>
            </div>
            
            <div class="preview-table-wrapper">
              <table class="preview-table">
                <thead>
                  <tr>
                    <th>日期</th>
                    <th>类型</th>
                    <th>分类</th>
                    <th>金额</th>
                    <th>备注</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(item, index) in importPreview" :key="index">
                    <td>{{ item.date }}</td>
                    <td :class="item.normalizedType === 'income' ? 'text-income' : 'text-expense'">
                      {{ item.normalizedType === 'income' ? '收入' : '支出' }}
                    </td>
                    <td>{{ item.category || '-' }}</td>
                    <td :class="item.normalizedType === 'income' ? 'text-income' : 'text-expense'">
                      {{ formatNumber(item.amount) }}
                    </td>
                    <td>{{ item.remark || '-' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            
            <div v-if="importData.length > 10" class="preview-more">
              还有 {{ importData.length - 10 }} 条数据...
            </div>
          </div>
          
          <!-- 步骤 3: 导入进度 -->
          <div v-else-if="importStep === 3" class="import-step">
            <div class="import-progress">
              <div class="progress-bar">
                <div class="progress-fill" :style="{ width: importProgress + '%' }"></div>
              </div>
              <div class="progress-text">
                {{ importProgress }}% - 已导入 {{ importedCount }}/{{ importData.length }}
              </div>
            </div>
          </div>
          
          <!-- 操作按钮 -->
          <div class="bottom-sheet-actions">
            <button 
              v-if="importStep === 2" 
              class="btn-secondary btn-block" 
              @click="importStep = 1"
            >
              返回
            </button>
            <button 
              v-if="importStep === 2" 
              class="btn-primary btn-block" 
              @click="startImport"
              :disabled="isImporting"
            >
              {{ isImporting ? '导入中...' : '开始导入' }}
            </button>
            <button 
              v-if="importStep === 1 && importFileName" 
              class="btn-primary btn-block" 
              @click="parseCSV"
            >
              下一步
            </button>
          </div>
        </div>
      </div>
    </div>
    </Transition>
    
    <!-- 导入结果模态框 -->
    <Transition name="bottom-sheet">
    <div v-if="showImportResult" class="modal-overlay" @pointerdown.self.prevent="showImportResult = false">
      <div class="bottom-sheet" @click.stop>
        <div class="bottom-sheet-header">
          <h2 class="bottom-sheet-title">导入结果</h2>
          <button class="bottom-sheet-close" @click="showImportResult = false">×</button>
        </div>
        <div class="bottom-sheet-content">
          <div class="result-summary">
            <div class="result-item success">
              <span class="result-icon">✓</span>
              <span>成功：{{ importResult.success }} 条</span>
            </div>
            <div class="result-item error">
              <span class="result-icon">✗</span>
              <span>失败：{{ importResult.error }} 条</span>
            </div>
            <div class="result-item warning">
              <span class="result-icon">!</span>
              <span>重复：{{ importResult.duplicate }} 条</span>
            </div>
          </div>
          <div v-if="importResult.autoCreated?.length" class="import-match-report">
            按分类映射新建了 {{ importResult.autoCreated.length }} 个分类：{{ importResult.autoCreated.join('、') }}
          </div>
          <div v-if="importResult.unmatched?.length" class="import-match-report warn">
            这些分类名没匹配上，已记为「未分类」：{{ importResult.unmatched.join('、') }}
          </div>
          <button class="btn-primary btn-block" @click="showImportResult = false">完成</button>
        </div>
      </div>
    </div>
    </Transition>
    
    <!-- 清空数据确认模态框 -->
    <Transition name="bottom-sheet">
    <div v-if="showClearConfirmModal" class="modal-overlay" @pointerdown.self.prevent="showClearConfirmModal = false">
      <div class="bottom-sheet" @click.stop>
        <div class="bottom-sheet-header">
          <h2 class="bottom-sheet-title danger">清空数据</h2>
          <button class="bottom-sheet-close" @click="showClearConfirmModal = false">×</button>
        </div>
        <div class="bottom-sheet-content">
          <div class="clear-warning">
            <div class="warning-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                <line x1="12" y1="9" x2="12" y2="13"/>
                <line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
            </div>
            <div class="warning-text">
              <div class="warning-title">警告：此操作不可恢复</div>
              <div class="warning-desc">清空后将删除所有记账数据，包括：</div>
              <ul class="warning-list">
                <li>所有交易记录</li>
                <li>所有预算设置</li>
                <li>所有账户余额</li>
              </ul>
              <div class="warning-desc">请确认已备份重要数据！</div>
            </div>
          </div>
          <div class="clear-actions">
            <div v-if="showClearDoubleConfirm" class="double-confirm-hint">⚠️ 此操作不可撤销，请再次确认</div>
            <button class="btn-secondary btn-block" @click="showClearConfirmModal = false; showClearDoubleConfirm = false">取消</button>
            <button v-if="!showClearDoubleConfirm" class="btn-danger btn-block" @click="showClearDoubleConfirm = true">确认清空</button>
            <button v-else class="btn-danger btn-block" @click="clearAllData">我确定，清空所有数据</button>
          </div>
        </div>
      </div>
    </div>
    </Transition>
    
    
    
    <!-- 记账周期模态框 -->
    <Transition name="bottom-sheet">
    <div v-if="showCycleManage" class="modal-overlay" @pointerdown.self.prevent="showCycleManage = false">
      <div class="bottom-sheet" @click.stop>
        <div class="bottom-sheet-header">
          <h2 class="bottom-sheet-title">记账周期设置</h2>
          <button class="bottom-sheet-close" @click="showCycleManage = false">×</button>
        </div>
        <div class="bottom-sheet-content">
          <div class="cycle-setting">
            <div class="cycle-label">每月起始日</div>
            <div class="cycle-desc">设置每月的记账周期从哪一天开始</div>
            <div class="cycle-days">
              <button 
                v-for="day in 31" 
                :key="day"
                class="cycle-day-btn"
                :class="{ active: cycleStartDay === day }"
                @click="selectCycleDay(day)"
              >
                {{ day }}
              </button>
            </div>
            <div class="cycle-current">
              当前设置：每月{{ cycleStartDay }}日开始为新月份
            </div>
          </div>
        </div>
      </div>
    </div>
    </Transition>

  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import request from '../utils/request'
import { backupService } from '../utils/backup'
import { localDatabaseService } from '../utils/localDatabase'
import { getUsage } from '../utils/dbStorage.js'
import { checkAllFilesAccess, requestAllFilesAccess } from '../utils/allFilesAccess.js'
import { App as CapacitorApp } from '@capacitor/app'
import { Filesystem, Directory } from '@capacitor/filesystem'
import { categoryMapping } from '../config/categoryMapping'
import { useUiStore } from '../stores/ui'

// 全局 toast
const ui = useUiStore()
const showToast = (message, type = 'info') => {
  ui.showToast(message, type)
}

// 模态框状态
const showImportModal = ref(false)
const showImportResult = ref(false)
const showClearConfirmModal = ref(false)
const showClearDoubleConfirm = ref(false)
const showCycleManage = ref(false)

// 导入状态
const importStep = ref(1)
const importFileName = ref('')
const importData = ref([])
const importPreview = ref([])
const importResult = ref(null)
const isImporting = ref(false)
const importProgress = ref(0)
const importedCount = ref(0)

const cycleStartDay = ref(1)

const fileInput = ref(null)

const triggerFileInput = () => {
  fileInput.value?.click()
}

const handleFileSelect = async (event) => {
  const file = event.target.files[0]
  if (!file) return
  
  importFileName.value = file.name
  await parseCSV(file)
}

// CSV 分类映射表 - 根据完整分类结构 - 最终版.md 配置
const parseCSV = async (file) => {
  const fileInputEl = document.querySelector('input[type="file"]')
  const fileToParse = file || fileInputEl?.files[0]
  if (!fileToParse) {
    showToast('请选择文件', 'error')
    return
  }
  
  const reader = new FileReader()
  reader.onload = async (e) => {
    const text = e.target.result
    const lines = text.split('\n').filter(line => line.trim())
    
    if (lines.length < 2) {
      showToast('CSV 文件格式错误', 'error')
      return
    }
    
    const parseCSVLine = (line) => {
      const result = []
      let current = ''
      let inQuotes = false
      for (let i = 0; i < line.length; i++) {
        const ch = line[i]
        if (inQuotes) {
          if (ch === '"') {
            if (i + 1 < line.length && line[i + 1] === '"') {
              current += '"'
              i++
            } else {
              inQuotes = false
            }
          } else {
            current += ch
          }
        } else {
          if (ch === '"') {
            inQuotes = true
          } else if (ch === ',') {
            result.push(current.trim())
            current = ''
          } else {
            current += ch
          }
        }
      }
      result.push(current.trim())
      return result
    }
    
    const headers = parseCSVLine(lines[0].replace(/^\uFEFF/, ''))
    const data = []
    
    for (let i = 1; i < lines.length; i++) {
      const values = parseCSVLine(lines[i])
      if (values.length < headers.length) continue
      
      const item = {}
      headers.forEach((header, idx) => {
        item[header] = values[idx]
      })
      
      // 适配不同的 CSV 格式（支持中英文表头）
      item.date = item.Time || item.date || item['日期'] || ''
      item.category = item.Category || item.category || item['分类'] || ''
      item.amount = item.Amount || item.amount || item['金额'] || ''
      item.remark = item.Remark || item.Note || item.note || item['备注'] || ''
      item.account = item.Account || item.account || item['账户'] || ''
      
      // 规范化类型（支持中英文）
      const type = (item.Type || item.type || item['类型'] || '').toLowerCase()
      if (type.includes('收') || type.includes('income') || type === '+') {
        item.normalizedType = 'income'
      } else if (type.includes('支') || type.includes('expense') || type === '-' || type === '(支)') {
        item.normalizedType = 'expense'
      } else {
        item.normalizedType = 'expense'
      }
      
      // 分类映射
      const mapping = categoryMapping[item.category]
      if (mapping) {
        item.mappedCategory = mapping
      }
      
      data.push(item)
    }
    
    importData.value = data
    importPreview.value = data.slice(0, 10)
    importStep.value = 2
    showToast('已加载 ' + data.length + ' 条数据', 'success')
  }
  reader.onerror = () => {
    showToast('文件读取失败，请检查文件是否损坏', 'error')
  }
  reader.onabort = () => {
    showToast('文件读取已取消', 'info')
  }
  reader.readAsText(fileToParse, 'UTF-8')
}

const resetImport = () => {
  importStep.value = 1
  importData.value = []
  importPreview.value = []
  importFileName.value = ''
}

const startImport = async () => {
  if (importData.value.length === 0) return

  isImporting.value = true
  importStep.value = 3
  importProgress.value = 0
  importedCount.value = 0
  
  let successCount = 0
  let errorCount = 0
  let duplicateCount = 0

  try {
    // 先获取分类和账户列表（去重需要分类名映射）
    let categoriesRes = await request.get('/categories')
    let categories = (categoriesRes && categoriesRes.categories) || (categoriesRes && categoriesRes.data) || categoriesRes || []
    
    if (categories.length === 0) {
      await new Promise(resolve => setTimeout(resolve, 500))
      categoriesRes = await request.get('/categories')
      categories = (categoriesRes && categoriesRes.categories) || (categoriesRes && categoriesRes.data) || categoriesRes || []
    }

    const categoryIdToName = new Map()
    categories.forEach(c => {
      categoryIdToName.set(c.id, c.name)
    })

    const accountsRes = await request.get('/accounts')
    const accounts = (accountsRes && accountsRes.accounts) || (accountsRes && accountsRes.data) || accountsRes || []
    
    let defaultAccountId = 1
    if (accounts.length === 0) {
      try {
        const newAccount = await request.post('/accounts', {
          name: '现金',
          type: 'cash',
          balance: 0,
          icon: 'wallet'
        })
        defaultAccountId = newAccount.id
        accounts.push(newAccount)
      } catch (e) {
        console.error('创建默认账户失败:', e)
      }
    } else {
      defaultAccountId = accounts[0].id
    }

    // 构建账户名称映射（用于账户列解析）
    const accountNameToId = new Map()
    accounts.forEach(a => {
      accountNameToId.set(a.name, a.id)
    })

    // 获取现有交易用于去重 - 使用分类名（与CSV一致）
    const existingMap = new Map()
    let page = 1
    const limit = 1000
    let hasMore = true
    
    while (hasMore) {
      const existingTransactionsRes = await request.get('/transactions', { 
        params: { 
          limit: limit,
          offset: (page - 1) * limit
        } 
      })
      const existingTransactions = existingTransactionsRes.transactions || existingTransactionsRes.data || []
      
      existingTransactions.forEach(t => {
        let datePart = (t.datetime || '').split(' ')[0] || ''
        datePart = datePart.replace(/\//g, '-')
        const categoryName = categoryIdToName.get(t.category_id) || ''
        const key = `${datePart}|${t.type}|${Math.abs(parseFloat(t.amount) || 0)}|${t.note || ''}|${categoryName}`
        existingMap.set(key, true)
      })
      
      hasMore = existingTransactions.length === limit
      page++
    }
    

    // CSV 内部去重
    const csvDedupMap = new Map()
    const uniqueImportData = []
    let csvDuplicateCount = 0
    
    const normalizeDate = (dateStr) => {
      if (!dateStr) return new Date().toISOString().split('T')[0]
      let part = dateStr.split(' ')[0]
      if (part.includes('-')) {
        const segs = part.split('-')
        if (segs.length === 3 && segs[0].length === 4) return part
      }
      if (part.includes('/')) {
        const slashParts = part.split('/')
        if (slashParts.length === 3) {
          if (slashParts[2].length === 4) {
            return `${slashParts[2]}-${slashParts[0].padStart(2, '0')}-${slashParts[1].padStart(2, '0')}`
          }
          return `${slashParts[0]}-${slashParts[1].padStart(2, '0')}-${slashParts[2].padStart(2, '0')}`
        }
        return part.replace(/\//g, '-')
      }
      return part
    }
    
    importData.value.forEach(item => {
      const datePart = normalizeDate(item.date)
      const amount = Math.abs(parseFloat(item.amount) || 0)
      const key = `${datePart}|${item.normalizedType}|${amount}|${item.remark || ''}|${item.category || ''}`
      
      if (csvDedupMap.has(key)) {
        csvDuplicateCount++
      } else {
        csvDedupMap.set(key, true)
        uniqueImportData.push(item)
      }
    })
    
    importData.value = uniqueImportData
    const totalItems = importData.value.length

    // 分类匹配：CSV 分类名 → 库里的真实分类。
    // 原先只做三级回退（子分类 → 一级分类 → CSV 原名），映射表
    // （config/categoryMapping.js）里写的一级分类如果库里还没有，
    // 三级会全部落空，交易被写成 category_id: null，统计里就出现「未分类」。
    // 现在补最后一步：按映射把缺失的一级/二级分类建出来，保证不再留空。
    const norm = (s) => String(s ?? '').trim()
    const isParentCat = (c) => c.parent_id === null || c.parent_id === undefined || c.parent_id === 0
    const autoCreatedCategories = []
    const unmatchedCategoryNames = new Set()

    const matchCategory = async (item) => {
      const type = item.normalizedType
      const csvName = norm(item.category)
      const mapping = item.mappedCategory

      if (mapping) {
        const child = norm(mapping.child)
        const parent = norm(mapping.parent)
        const childHit = categories.find(c => !isParentCat(c) && norm(c.name) === child && c.type === type)
        if (childHit) return childHit
        // 映射表里「其他支出 / 其他收入 / 工资收入」这类 parent 与 child 同名的条目，
        // 库里通常只有一级分类，以前就直接返回了一级分类，流水被挂在一级分类下。
        // 现在统一改挂到它的同名二级分类（没有就补建）
        const parentHit = categories.find(c => isParentCat(c) && norm(c.name) === parent && c.type === type)
        if (parentHit) return await ensureChildCategory(parentHit)
      }
      if (csvName) {
        // 注意：这里必须连同收支类型一起比对。若只按名字硬挂到类型不一致的分类上，
        // 这笔流水会从「分类统计」里消失（统计按分类类型过滤），但总支出仍包含它，
        // 反而对不上账；宁可让下面按映射建一个类型正确的新分类
        const hit = categories.find(c => norm(c.name) === csvName && c.type === type)
        if (hit) return isParentCat(hit) ? await ensureChildCategory(hit) : hit
      }
      return null
    }

    // 新建分类的图标：映射表里每个 CSV 分类名都自带 icon（罚款→penalty、培训进修→education…），
    // 按分类名反查，优先精确到子分类，再退到它所属的一级分类，查不到才用「其他」
    const iconForCategoryName = (name) => {
      const key = norm(name)
      const entries = Object.values(categoryMapping)
      const own = entries.find(v => norm(v.child) === key)
      if (own) return own.icon
      const asParent = entries.find(v => norm(v.parent) === key)
      return asParent ? asParent.icon : 'other'
    }

    // 配色沿用默认数据的规律（子分类与父分类同色），新建一级分类按图标取色
    const PARENT_ICON_COLORS = { other: '#607d8b', education: '#7e57c2' }
    const colorForIcon = (icon) => PARENT_ICON_COLORS[icon] || '#666666'

    const createCategory = async (name, type, parentId, icon, color) => {
      const res = await request.post('/categories', {
        name, type, parent_id: parentId, icon, color
      })
      const created = { id: res.id, name, type, parent_id: parentId, icon, color }
      categories.push(created)
      autoCreatedCategories.push(name)
      return created
    }

    // 一级分类只做分组，流水必须落在二级分类上：命中一级分类时改用它的同名二级分类，
    // 没有就补建一个。否则流水挂在一级分类下，统计页看得到金额、
    // 按分类筛选（记账页只能选二级分类）却查不到明细
    const ensureChildCategory = async (parent) => {
      const existing = categories.find(c => !isParentCat(c) &&
        Number(c.parent_id) === Number(parent.id) && norm(c.name) === norm(parent.name))
      if (existing) return existing
      const icon = parent.icon || 'other'
      return await createCategory(parent.name, parent.type, parent.id, icon, parent.color || colorForIcon(icon))
    }

    const resolveCategory = async (item) => {
      const hit = await matchCategory(item)
      if (hit) return hit

      const mapping = item.mappedCategory
      if (!mapping) {
        if (item.category) unmatchedCategoryNames.add(norm(item.category))
        return null
      }

      const type = item.normalizedType
      const parentName = norm(mapping.parent)
      let parent = categories.find(c => isParentCat(c) && norm(c.name) === parentName && c.type === type)
      if (!parent) {
        const parentIcon = iconForCategoryName(parentName)
        parent = await createCategory(parentName, type, null, parentIcon, colorForIcon(parentIcon))
      }

      const childName = norm(mapping.child)
      if (childName === parentName) return await ensureChildCategory(parent)
      const child = categories.find(c => !isParentCat(c) && norm(c.name) === childName &&
        c.type === type && Number(c.parent_id) === Number(parent.id))
      if (child) return child
      const childIcon = iconForCategoryName(childName)
      return await createCategory(childName, type, parent.id, childIcon, parent.color || colorForIcon(childIcon))
    }

    await request.beginBatch()
    
    for (let i = 0; i < totalItems; i++) {
      const item = importData.value[i]
      
      try {
        const datePart = normalizeDate(item.date)
        
        const checkKey = `${datePart}|${item.normalizedType}|${Math.abs(parseFloat(item.amount) || 0)}|${item.remark || ''}|${item.category || ''}`
        
        // 检查是否重复（数据库去重）
        if (existingMap.has(checkKey)) {
          duplicateCount++
          // 记录前 50 条重复的详细信息
          continue
        }
        
        const category = await resolveCategory(item)

        // 解析账户
        let accountId = defaultAccountId
        if (item.account) {
          const foundAccountId = accountNameToId.get(item.account)
          if (foundAccountId) {
            accountId = foundAccountId
          }
        }

        // 创建交易记录（datePart 已由 normalizeDate 统一格式化）
        const transactionData = {
          type: item.normalizedType,
          amount: item.amount,
          category_id: category?.id || null,
          account_id: accountId,
          datetime: datePart + ' 12:00:00',
          note: item.remark
        }

        await request.post('/transactions', transactionData)
        existingMap.set(checkKey, true)
        successCount++
        
      } catch (error) {
        console.error('导入单条记录失败:', error)
        errorCount++
      }

      // 降低 Vue 更新频率（每 20 条更新一次进度）
      if (i % 20 === 0 || i === totalItems - 1) {
        importedCount.value = i + 1
        importProgress.value = Math.round(((i + 1) / totalItems) * 100)
      }

      // 每 200 条 flush 到 localStorage，防止崩溃丢数据
      if (i % 200 === 0 && i > 0) {
        await request.flushBatch()
      }
      
      // 每 50 条让出主线程
      if (i % 50 === 0 && i > 0) {
        await new Promise(resolve => setTimeout(resolve, 50))
      }
    }

    await request.endBatch()

    importResult.value = {
      success: successCount,
      error: errorCount,
      duplicate: duplicateCount + csvDuplicateCount,
      // 报告新增的分类和没匹配上的分类名，方便回头核对，不再静默留成「未分类」
      autoCreated: [...new Set(autoCreatedCategories)],
      unmatched: [...unmatchedCategoryNames]
    }
    showImportResult.value = true
    showImportModal.value = false
    
    // 重置导入状态
    importData.value = []
    importPreview.value = []
    importFileName.value = ''
    importStep.value = 1
    
    // 触发数据刷新事件
    window.dispatchEvent(new CustomEvent('data-imported', {
      detail: { count: successCount, timestamp: Date.now() }
    }))
    
    showToast('导入完成', 'success')
    
  } catch (error) {
    console.error('导入失败:', error)
    await request.endBatch().catch(() => {})
    showToast('导入失败：' + error.message, 'error')
  } finally {
    isImporting.value = false
  }
}

const exportData = async () => {
  try {
    const res = await request.get('/transactions', { params: { limit: 99999 } })
    const data = res.transactions || res.data || []
    
    const headers = ['日期', '类型', '分类', '账户', '金额', '备注']
    const csvEscape = (val) => {
      const str = String(val ?? '')
      if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
        return '"' + str.replace(/"/g, '""') + '"'
      }
      return str
    }
    const rows = data.map(t => [
      csvEscape(t.datetime),
      csvEscape(t.type === 'income' ? '收入' : '支出'),
      csvEscape(t.category_name),
      csvEscape(t.account_name),
      csvEscape(t.amount),
      csvEscape(t.note || '')
    ])
    
    const csv = [headers, ...rows].map(row => row.join(',')).join('\n')
    const now = new Date()
    const dateStr = now.toISOString().split('T')[0]
    const timeStr = now.toTimeString().slice(0, 8).replace(/:/g, '-')
    const fileName = `GoldWise/记账数据_${dateStr}_${timeStr}.csv`

    const isNative = typeof window !== 'undefined' &&
      typeof window.Capacitor !== 'undefined' &&
      window.Capacitor.isNativePlatform()

    if (isNative) {
      const content = '\ufeff' + csv
      const bytes = new TextEncoder().encode(content)
      let binary = ''
      bytes.forEach(byte => binary += String.fromCharCode(byte))
      const base64Data = btoa(binary)
      await Filesystem.mkdir({
        path: 'GoldWise',
        directory: Directory.Documents,
        recursive: true
      }).catch(() => {})
      await Filesystem.writeFile({
        path: fileName,
        data: base64Data,
        directory: Directory.Documents
      })
      showToast('已保存到 Documents/GoldWise/', 'success')
    } else {
      const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      a.click()
      URL.revokeObjectURL(url)
      showToast('导出成功', 'success')
    }
  } catch (error) {
    console.error('导出失败:', error)
    showToast('导出失败', 'error')
  }
}

const manualBackup = async () => {
  try {
    const result = await backupService.exportDatabase()
    if (result.success) {
      showToast(result.message || '备份成功', 'success')
      if (result.needsAllFilesAccess) {
        await offerAllFilesAccess()
      }
    } else {
      showToast('备份失败：' + result.message, 'error')
    }
  } catch (error) {
    console.error('备份失败:', error)
    showToast('备份失败', 'error')
  }
}

// 备份只落进了应用私有目录时引导用户开权限。
// 这是「导出拿不出来」的唯一原因，不解决的话 NAS 同步等于是没做。
const offerAllFilesAccess = async () => {
  const go = await showConfirmDialog(
    '备份只写进了应用私有目录，文件管理器和 NAS 都扫不到。\n\n' +
    '原因：Android 11 起，应用写公共目录需要「所有文件访问」权限。\n\n' +
    '现在去开启吗？'
  )
  if (!go) return
  await requestAllFilesAccess()
  showToast('开启后请回来重新备份一次', 'success')
}

let isRestoring = false

const restoreData = async () => {
  if (isRestoring) return
  isRestoring = true
  try {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json'
    input.style.display = 'none'
    document.body.appendChild(input)
    input.onchange = async (e) => {
      const file = e.target.files[0]
      cleanupInput()
      if (!file) return

      if (!await showConfirmDialog(`确定要恢复备份文件吗？\n\n文件：${file.name}\n\n警告：当前数据将被覆盖！`)) {
        return
      }

      try {
        const result = await backupService.restoreDatabase(file)
        if (result.success) {
          showToast(result.message || '恢复成功', 'success')
          window.dispatchEvent(new CustomEvent('data-imported', {
            detail: { count: result.count || 0, timestamp: Date.now() }
          }))
          setTimeout(async () => {
            const reloadResult = await localDatabaseService.reload()
            if (reloadResult.success) {
              window.location.reload()
            } else {
              console.warn('[Settings] reload 失败，强制刷新:', reloadResult.message)
              window.location.reload()
            }
          }, 1500)
        } else {
          showToast('恢复失败：' + result.message, 'error')
        }
      } catch (error) {
        showToast('恢复失败：' + error.message, 'error')
      }
    }
    const cleanupInput = () => {
      if (input.parentNode) {
        input.parentNode.removeChild(input)
      }
      window.removeEventListener('focus', onWindowFocus)
    }
    const onWindowFocus = () => {
      setTimeout(() => {
        if (!input.files || input.files.length === 0) {
          cleanupInput()
        }
      }, 300)
    }
    window.addEventListener('focus', onWindowFocus)
    input.click()
  } catch (error) {
    console.error('恢复失败:', error)
    showToast('恢复失败', 'error')
  } finally {
    isRestoring = false
  }
}

// 确认对话框 - 安卓移动端优化
const showConfirmDialog = (message) => {
  return new Promise((resolve) => {
    // 创建一个临时的确认模态框
    const confirmModal = document.createElement('div')
    confirmModal.className = 'confirm-dialog-overlay'
    confirmModal.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background-color: rgba(0, 0, 0, 0.6);
      backdrop-filter: blur(4px);
      display: flex;
      align-items: flex-end; /* 底部弹出 */
      justify-content: center;
      z-index: 9999;
    `
    confirmModal.innerHTML = `
      <div class="bottom-sheet-confirm" style="
        width: 100%;
        max-width: 600px;
        background: var(--bg-card, #FFFFFF);
        border-radius: 16px 16px 0 0;
        padding: 24px 16px calc(16px + var(--nav-bar-height, env(safe-area-inset-bottom, 0px)));
        margin: 0;
        animation: slideUp 0.3s ease;
      ">
        <div style="width: 40px; height: 4px; background: var(--border-color, #E5E7EB); border-radius: 2px; margin: 0 auto 16px;"></div>
        <h3 style="font-size: 20px; font-weight: 600; color: var(--text-primary, #1F2937); margin: 0 0 16px; text-align: center;">确认</h3>
        <div style="padding: 0 0 24px; font-size: 16px; color: var(--text-secondary, #4B5563); line-height: 1.5; text-align: center; white-space: pre-line;">${message}</div>
        <div style="display: flex; gap: 12px;">
          <button class="btn-secondary btn-block" id="confirm-cancel" style="flex: 1; min-height: 48px; padding: 12px 14px; border-radius: 12px; border: none; background: var(--bg-tertiary, #F3F4F6); color: var(--text-primary, #1F2937); font-size: 15px; font-weight: 500;">取消</button>
          <button class="btn-primary btn-block" id="confirm-ok" style="flex: 1; min-height: 48px; padding: 12px 14px; border-radius: 12px; border: none; background: var(--primary-color, #F59E0B); color: white; font-size: 15px; font-weight: 500;">确认</button>
        </div>
      </div>
    `
    document.body.appendChild(confirmModal)
    
    const cancelBtn = confirmModal.querySelector('#confirm-cancel')
    const okBtn = confirmModal.querySelector('#confirm-ok')
    
    const cleanup = () => {
      confirmModal.remove()
    }
    
    confirmModal.addEventListener('pointerdown', (e) => {
      if (e.target === confirmModal) {
        e.preventDefault()
        resolve(false)
        cleanup()
      }
    })
    
    cancelBtn.addEventListener('click', (e) => {
      e.stopPropagation()
      resolve(false)
      cleanup()
    })
    
    okBtn.addEventListener('click', (e) => {
      e.stopPropagation()
      resolve(true)
      cleanup()
    })
  })
}

// 「从最近备份恢复」那一行的副标题。读的是自动备份记下的文件名，不是响应式
// 数据，所以用普通函数而不是 computed，保证每次渲染都取到最新值。
const latestBackupLabel = () => {
  const name = localStorage.getItem('goldwise_latest_backup')
  if (!name) return '暂无自动备份（安卓端每次写入后自动生成）'
  const matched = name.match(/(\d{4}-\d{2}-\d{2})_(\d{2})-(\d{2})-(\d{2})/)
  return matched ? `最近一次：${matched[1]} ${matched[2]}:${matched[3]}` : `最近一次：${name}`
}

// 启动时若从原生镜像整库恢复过（localStorage 被系统回收、或主数据解析失败），
// localDatabase 会记下时间戳。这里提示出来：用户需要知道数据出过事。
const mirrorRestoredAt = ref(localStorage.getItem('goldwise_mirror_restored_at'))
const mirrorRestoredLabel = () => {
  const ts = Number(mirrorRestoredAt.value)
  if (!ts) return ''
  const d = new Date(ts)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const dismissMirrorNotice = () => {
  localStorage.removeItem('goldwise_mirror_restored_at')
  mirrorRestoredAt.value = null
}

// 从最近一次自动备份恢复。原先 backup.js 只把文件名写进 goldwise_latest_backup
// 却没人读，用户只能自己拿系统文件选择器翻到 Documents/GoldWise/
const restoreLatestBackup = async () => {
  const name = localStorage.getItem('goldwise_latest_backup')
  if (!name) {
    showToast('还没有自动备份可以恢复', 'error')
    return
  }
  if (!await showConfirmDialog(`确定从最近的自动备份恢复吗？\n\n文件：${name}\n\n警告：当前数据将被覆盖！`)) {
    return
  }

  try {
    const result = await backupService.restoreLatestBackup()
    if (!result.success) {
      showToast('恢复失败：' + result.message, 'error')
      return
    }
    showToast(result.message || '恢复成功', 'success')
    window.dispatchEvent(new CustomEvent('data-imported', {
      detail: { count: result.count || 0, timestamp: Date.now() }
    }))
    setTimeout(() => window.location.reload(), 1500)
  } catch (error) {
    console.error('从最近备份恢复失败:', error)
    showToast('恢复失败：' + error.message, 'error')
  }
}

const clearAllData = async () => {
  try {
    // 清空不可逆，而 /clear-all 又被排除在自动备份之外，所以必须在这里自己
    // 先落一份快照：备份没成功就干脆不清，别把唯一的一份数据赌进去。
    // 这份快照会成为"最近一次自动备份"，清空后可用上面的入口一键找回。
    const snapshot = await backupService.exportDatabase()
    if (!snapshot.success) {
      showToast('清空前备份失败，已取消清空：' + snapshot.message, 'error')
      return
    }

    await request.delete('/clear-all')
    showClearConfirmModal.value = false
    showClearDoubleConfirm.value = false
    showToast('数据已清空，可用「从最近备份恢复」找回', 'success')
    window.dispatchEvent(new CustomEvent('data-imported', {
      detail: { count: 0, timestamp: Date.now(), cleared: true }
    }))
  } catch (error) {
    console.error('清空数据失败:', error)
    showToast('清空数据失败', 'error')
  }
}

// 分类管理

const openCycleManage = async () => {
  const saved = localStorage.getItem('cycleStartDay')
  const parsed = parseInt(saved)
  cycleStartDay.value = (!isNaN(parsed) && parsed >= 1 && parsed <= 31) ? parsed : 1
  showCycleManage.value = true
}

const selectCycleDay = (day) => {
  cycleStartDay.value = day
  localStorage.setItem('cycleStartDay', day.toString())
  showToast(`已设置每月${day}日为新月份的开始`, 'success')
  showCycleManage.value = false
}

// 工具函数
const formatNumber = (num) => {
  if (!num && num !== 0) return '0.00'
  const n = parseFloat(num)
  if (isNaN(n)) return '0.00'
  return Math.round(n * 100) / 100
}

// 存储占用。以前只有一条 console.warn，用户界面上完全看不到，
// 真撞上 localStorage 5MB 上限时（应用会直接拒绝写入）才发现就晚了。
const storageUsage = ref(null)
const loadStorageUsage = async () => {
  try {
    storageUsage.value = await getUsage()
  } catch (error) {
    console.warn('[Settings] 读取存储占用失败:', error)
    storageUsage.value = null
  }
}
const formatBytes = (bytes) => {
  if (bytes >= 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + 'MB'
  return Math.round(bytes / 1024) + 'KB'
}
const storageUsageLabel = () => {
  const u = storageUsage.value
  if (!u) return '点此查看当前占用'
  if (u.limitBytes) {
    return `已用 ${formatBytes(u.bytes)} / 上限约 ${formatBytes(u.limitBytes)}（localStorage）`
  }
  return `已用 ${formatBytes(u.bytes)} · IndexedDB（受磁盘可用空间限制）`
}
// 只有 localStorage 回退路径会真的撞墙，那里才需要变红
const storageUsageNearLimit = computed(() => {
  const u = storageUsage.value
  return !!(u && u.warnBytes && u.bytes > u.warnBytes)
})

// 「所有文件访问」权限状态。null = 问不到（Web 端，或装的是没带该插件的旧包），
// 这时不显示这一行 —— 否则会一直提示一个根本开不了的东西
const fileAccessGranted = ref(null)
const refreshFileAccess = async () => {
  fileAccessGranted.value = await checkAllFilesAccess()
}
const fileAccessLabel = () => {
  if (fileAccessGranted.value === true) return '已开启，备份会写进 Documents/GoldWise'
  return '未开启 —— 备份只能落进应用私有目录，文件管理器/NAS 看不到'
}
const openFileAccessSettings = async () => {
  if (fileAccessGranted.value === true) {
    await refreshFileAccess()
    return
  }
  const go = await showConfirmDialog(
    '开启「所有文件访问」后，备份才会写进手机公共目录 Documents/GoldWise，\n' +
    '文件管理器和 NAS 才能看到。\n\n现在去开启吗？（开启后回到本页会自动刷新）'
  )
  if (!go) return
  await requestAllFilesAccess()
}

// 生命周期
let appStateListener = null
onMounted(async () => {
  const saved = localStorage.getItem('cycleStartDay')
  if (saved) {
    cycleStartDay.value = parseInt(saved)
  }
  loadStorageUsage()
  refreshFileAccess()
  // 用户是被我们送去系统设置页开权限的，回到应用时要自动重查一遍，
  // 否则他会看到权限行还写着「未开启」，以为没生效
  try {
    appStateListener = await CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) return
      refreshFileAccess()
      loadStorageUsage()
    })
  } catch {
    // 浏览器端没有这个事件
  }
})

onUnmounted(() => {
  if (appStateListener) {
    appStateListener.remove()
    appStateListener = null
  }
})
</script>

<style scoped>
/* ... 样式部分保持不变，使用之前的样式 ... */
.page-container {
  height: 0;
  min-height: 100%;
  overflow-y: auto;
  background: var(--bg-primary);
  padding: 0 0 20px;
}

.page-header {
  display: flex;
  align-items: center;
  padding: 8px 16px;
  padding-top: calc(8px + env(safe-area-inset-top, 33px));
  min-height: 56px;
  box-sizing: border-box;
  background: var(--bg-secondary);
  border-bottom: 1px solid var(--border-color);
  position: sticky;
  top: 0;
  z-index: 20;
}

.page-title {
  font-size: 20px;
  font-weight: 600;
  color: var(--text-primary);
  margin: 0;
}

.settings-content {
  padding: 16px;
}

.settings-section {
  background: var(--bg-secondary);
  border-radius: 12px;
  padding: 8px 0;
  margin-bottom: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.section-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-muted);
  padding: 8px 16px;
  margin: 0;
}

.setting-item {
  display: flex;
  align-items: center;
  padding: 16px;
  min-height: 56px;
  cursor: pointer;
  transition: background-color 0.2s var(--md-easing-standard);
  border-radius: var(--radius-md, 12px);
}

.setting-item:hover {
  background-color: var(--bg-tertiary);
}

.setting-item:active {
  background-color: var(--bg-secondary);
}

.setting-item.danger .setting-label {
  color: var(--danger-color);
}

.setting-icon {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 12px;
  color: var(--text-secondary);
}

.setting-icon svg {
  width: 100%;
  height: 100%;
}

.setting-info {
  flex: 1;
  min-width: 0;
}

.setting-label {
  font-size: 15px;
  color: var(--text-primary);
  margin-bottom: 2px;
}

.setting-desc {
  font-size: 13px;
  color: var(--text-muted);
}

.setting-arrow {
  font-size: 20px;
  color: var(--text-muted);
}

.setting-toggle {
  display: flex;
  align-items: center;
}

/* 模态框样式 */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 1000;
}

.bottom-sheet {
  background: var(--bg-secondary);
  border-radius: 16px 16px 0 0;
  width: 100%;
  max-width: 600px;
  margin-bottom: var(--nav-bar-height, env(safe-area-inset-bottom, 0px));
  max-height: 85vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.bottom-sheet-large {
  max-height: 90vh;
}

.bottom-sheet-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  border-bottom: 1px solid var(--border-color);
  position: relative;
}

.bottom-sheet-title {
  font-size: 17px;
  font-weight: 600;
  color: var(--text-primary);
  margin: 0;
  flex: 1;
  text-align: center;
}

.bottom-sheet-title.danger {
  color: var(--danger-color);
}

.bottom-sheet-close {
  background: none;
  border: none;
  font-size: 28px;
  color: var(--text-muted);
  cursor: pointer;
  padding: 0;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.bottom-sheet-content {
  padding: 16px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  flex: 1;
}

/* 无滚动条样式（安卓移动端） */
.bottom-sheet-content.no-scrollbar {
  scrollbar-width: none; /* Firefox */
  -ms-overflow-style: none; /* IE/Edge */
}

.bottom-sheet-content.no-scrollbar::-webkit-scrollbar {
  display: none; /* Chrome/Safari */
}

.bottom-sheet-actions {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 16px;
  border-top: 1px solid var(--border-color);
  margin-top: 16px;
}

/* 导入步骤 */
.import-step {
  padding: 0;
}

.file-selector {
  border: 2px dashed var(--border-color);
  border-radius: 12px;
  padding: 40px 20px;
  text-align: center;
  cursor: pointer;
  transition: border-color 0.2s;
}

.file-selector:hover {
  border-color: var(--primary-color);
}

.file-icon {
  width: 64px;
  height: 64px;
  margin: 0 auto 12px;
  color: var(--text-secondary);
}

.file-icon svg {
  width: 100%;
  height: 100%;
}

.file-text {
  color: var(--text-secondary);
}

.file-title {
  font-size: 16px;
  margin-bottom: 4px;
}

.file-hint {
  font-size: 13px;
  color: var(--text-muted);
}

.preview-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  font-size: 14px;
  color: var(--text-muted);
  border-bottom: 1px solid var(--border-color);
}

.btn-text {
  background: none;
  border: none;
  color: var(--primary-color);
  cursor: pointer;
  font-size: 14px;
}

.preview-table-wrapper {
  max-height: 300px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.preview-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.preview-table th {
  background: var(--bg-tertiary);
  padding: 10px 8px;
  text-align: left;
  font-weight: 500;
  color: var(--text-secondary);
  position: sticky;
  top: 0;
}

.preview-table td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--border-color);
}

.text-income {
  color: var(--income-color);
}

.text-expense {
  color: var(--expense-color);
}

.preview-more {
  text-align: center;
  padding: 12px;
  font-size: 13px;
  color: var(--text-muted);
}

.import-progress {
  padding: 40px 20px;
  text-align: center;
}

.progress-bar {
  height: 8px;
  background: var(--bg-tertiary);
  border-radius: 4px;
  overflow: hidden;
  margin-bottom: 12px;
}

.progress-fill {
  height: 100%;
  background: var(--primary-color);
  transition: width 0.3s;
}

.progress-text {
  font-size: 14px;
  color: var(--text-muted);
}

/* 清空警告 */
.clear-warning {
  display: flex;
  gap: 16px;
  padding: 20px;
  background: var(--bg-tertiary);
  border-radius: 12px;
  margin-bottom: 20px;
}

.warning-icon {
  width: 40px;
  height: 40px;
  color: var(--danger-color);
  flex-shrink: 0;
}

.warning-icon svg {
  width: 100%;
  height: 100%;
}

.warning-text {
  flex: 1;
}

.warning-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--danger-color);
  margin-bottom: 8px;
}

.warning-desc {
  font-size: 14px;
  color: var(--text-secondary);
  margin-bottom: 8px;
}

.warning-list {
  margin: 8px 0 8px 20px;
  font-size: 14px;
  color: var(--text-secondary);
}

.warning-list li {
  margin-bottom: 4px;
}

.clear-actions {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 结果摘要 */
.result-summary {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 20px;
}

.result-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  border-radius: 8px;
  font-size: 15px;
}

.result-item.success {
  background: rgba(76, 175, 80, 0.1);
  color: #4caf50;
}

.result-item.error {
  background: rgba(244, 67, 54, 0.1);
  color: #f44336;
}

.result-item.warning {
  background: rgba(255, 152, 0, 0.1);
  color: #ff9800;
}

.result-icon {
  font-size: 18px;
  font-weight: 600;
}

/* 导入结果的分类匹配报告 */
.import-match-report {
  margin-bottom: 16px;
  padding: 12px;
  border-radius: 8px;
  background: var(--bg-tertiary);
  color: var(--text-secondary);
  font-size: 13px;
  line-height: 1.5;
  word-break: break-word;
}

.import-match-report.warn {
  background: rgba(255, 152, 0, 0.1);
  color: #ff9800;
}

/* 按钮 */
.btn-primary {
  background-color: var(--primary-color) !important;
  color: var(--text-on-primary, white) !important;
  border: none !important;
  padding: 12px 20px !important;
  border-radius: 12px !important;
  font-size: 15px !important;
  font-weight: 500 !important;
  cursor: pointer !important;
  transition: all 0.2s ease !important;
}

.btn-primary:hover {
  filter: brightness(1.1) !important;
  transform: translateY(-2px) !important;
  box-shadow: 0 4px 12px rgba(245, 158, 11, 0.4) !important;
}

.btn-primary:active {
  transform: translateY(0) !important;
  filter: brightness(0.9) !important;
}

.btn-primary:disabled {
  opacity: 0.5 !important;
  cursor: not-allowed !important;
}

.btn-secondary {
  background-color: var(--bg-tertiary, #F3F4F6) !important;
  color: var(--text-primary, #1F2937) !important;
  border: none !important;
  padding: 12px 20px !important;
  border-radius: 12px !important;
  font-size: 15px !important;
  font-weight: 500 !important;
  cursor: pointer !important;
  transition: all 0.2s ease !important;
}

.btn-secondary:hover {
  background-color: var(--border-color, #E5E7EB) !important;
  transform: translateY(-2px) !important;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08) !important;
}

.btn-secondary:active {
  transform: translateY(0) !important;
  background-color: var(--border-color, #D1D5DB) !important;
}

.btn-danger {
  background: var(--danger-color);
  color: white;
  border: none;
  padding: 12px 20px;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  transition: opacity 0.2s;
}

.btn-danger:hover {
  opacity: 0.9;
}

.btn-block {
  width: 100%;
}

.btn-small {
  padding: 4px 12px;
  border-radius: 6px;
  border: none;
  background: var(--primary-color);
  color: white;
  font-size: 13px;
  cursor: pointer;
}

.btn-small.danger {
  background: var(--danger-color);
}

/* 记账周期 */
.cycle-setting {
  padding: 10px 0;
}

.cycle-label {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 8px;
}

.cycle-desc {
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 20px;
}

.cycle-days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 8px;
  margin-bottom: 20px;
}

.cycle-day-btn {
  width: 100%;
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--border-color);
  background: var(--bg-tertiary);
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.2s;
}

.cycle-day-btn:hover {
  border-color: var(--primary-color);
}

.cycle-day-btn.active {
  background: var(--primary-color);
  color: white;
  border-color: var(--primary-color);
}

.cycle-current {
  padding: 12px;
  background: var(--bg-tertiary);
  border-radius: 8px;
  text-align: center;
  font-size: 14px;
  color: var(--text-secondary);
}

/* 动画 */
.bottom-sheet-enter-active,
.bottom-sheet-leave-active {
  transition: transform 0.3s ease, opacity 0.3s ease;
}

.bottom-sheet-enter-from,
.bottom-sheet-leave-to {
  transform: translateY(100%);
  opacity: 0;
}

/* 确认弹窗动画 */
@keyframes slideUp {
  from {
    transform: translateY(100%);
    opacity: 0;
  }
  to {
    transform: translateY(0);
  }
  50% {
    opacity: 0.6;
    transform: scale(1.1);
  }
}
</style>
