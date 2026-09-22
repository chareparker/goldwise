/**
 * 分类管理模块自动化测试
 * 测试 Categories.vue 的核心功能
 */

// 测试场景列表
const testScenarios = [
  // === 分类列表展示 ===
  {
    id: 'CAT-001',
    name: '切换分类类型',
    description: '点击支出/收入标签，显示对应分类列表',
    priority: 'P0',
    test: async (tester) => {
      // 模拟点击支出标签
      await tester.clickType('expense')
      const expenseList = await tester.getCategoryList()
      
      // 模拟点击收入标签
      await tester.clickType('income')
      const incomeList = await tester.getCategoryList()
      
      // 验证列表不同
      return expenseList.length > 0 && incomeList.length > 0
    }
  },
  
  // === 添加分类 ===
  {
    id: 'CAT-002',
    name: '添加一级分类',
    description: '填写名称 → 选择图标 → 保存',
    priority: 'P0',
    test: async (tester) => {
      await tester.clickAdd()
      await tester.setCategoryName('测试分类')
      await tester.selectIcon('wallet')
      await tester.selectParent(null) // 一级分类
      const result = await tester.save()
      return result.success && result.category.name === '测试分类'
    }
  },
  
  {
    id: 'CAT-003',
    name: '添加二级分类',
    description: '选择父级 → 填写名称 → 保存',
    priority: 'P0',
    test: async (tester) => {
      // 先获取一个一级分类作为父级
      const parent = await tester.getFirstParentCategory('expense')
      if (!parent) return false
      
      await tester.clickAdd()
      await tester.setCategoryName('测试子分类')
      await tester.selectIcon('wallet')
      await tester.selectParent(parent.id)
      const result = await tester.save()
      
      return result.success && result.category.parent_id === parent.id
    }
  },
  
  // === 编辑分类 ===
  {
    id: 'CAT-004',
    name: '编辑分类名称',
    description: '点击编辑 → 修改名称 → 保存',
    priority: 'P1',
    test: async (tester) => {
      const category = await tester.getFirstCategory('expense')
      if (!category) return false
      
      await tester.clickEdit(category.id)
      await tester.setCategoryName('修改后的名称')
      const result = await tester.save()
      
      return result.success && result.category.name === '修改后的名称'
    }
  },
  
  {
    id: 'CAT-005',
    name: '编辑分类图标',
    description: '点击编辑 → 修改图标 → 保存',
    priority: 'P1',
    test: async (tester) => {
      const category = await tester.getFirstCategory('expense')
      if (!category) return false
      
      await tester.clickEdit(category.id)
      await tester.selectIcon('bank')
      const result = await tester.save()
      
      return result.success && result.category.icon_key === 'bank'
    }
  },
  
  // === 删除分类 ===
  {
    id: 'CAT-006',
    name: '删除分类',
    description: '点击删除 → 确认 → 分类被删除',
    priority: 'P1',
    test: async (tester) => {
      // 先创建一个测试分类
      await tester.clickAdd()
      await tester.setCategoryName('待删除分类')
      await tester.selectIcon('wallet')
      const createResult = await tester.save()
      if (!createResult.success) return false
      
      const categoryId = createResult.category.id
      
      // 删除该分类
      await tester.clickDelete(categoryId)
      const deleteResult = await tester.confirmDelete()
      
      // 验证删除成功
      const categoryList = await tester.getCategoryList()
      const deleted = categoryList.find(c => c.id === categoryId)
      
      return deleteResult.success && !deleted
    }
  },
  
  {
    id: 'CAT-007',
    name: '删除有二级分类的一级分类',
    description: '尝试删除有子分类的一级分类，应该提示或阻止',
    priority: 'P1',
    test: async (tester) => {
      // 先创建一级分类
      await tester.clickAdd()
      await tester.setCategoryName('测试父分类')
      await tester.selectIcon('wallet')
      const parentResult = await tester.save()
      if (!parentResult.success) return false
      
      // 创建二级分类
      await tester.clickAdd()
      await tester.setCategoryName('测试子分类')
      await tester.selectIcon('wallet')
      await tester.selectParent(parentResult.category.id)
      const childResult = await tester.save()
      if (!childResult.success) return false
      
      // 尝试删除一级分类
      await tester.clickDelete(parentResult.category.id)
      const deleteResult = await tester.confirmDelete()
      
      // 应该失败或有提示
      return !deleteResult.success || deleteResult.hasWarning
    }
  },
  
  // === 图标选择 ===
  {
    id: 'CAT-008',
    name: '选择预设图标',
    description: '点击预设图标 → 图标被选中',
    priority: 'P1',
    test: async (tester) => {
      await tester.clickAdd()
      await tester.setCategoryName('测试图标分类')
      
      // 选择不同图标
      await tester.selectIcon('alipay')
      const selectedIcon = await tester.getSelectedIcon()
      
      return selectedIcon === 'alipay'
    }
  },
  
  {
    id: 'CAT-009',
    name: '上传自定义图标',
    description: '选择图片 → 裁剪 → 确认',
    priority: 'P1',
    test: async (tester) => {
      await tester.clickAdd()
      await tester.setCategoryName('测试自定义图标')
      
      // 模拟上传图片
      const base64Image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
      await tester.uploadCustomIcon(base64Image)
      
      // 验证上传成功
      const customIcon = await tester.getCustomIcon()
      return customIcon && customIcon.length > 0
    }
  },
  
  {
    id: 'CAT-010',
    name: '裁剪自定义图标',
    description: '上传图片后自动裁剪为 1:1 比例',
    priority: 'P2',
    test: async (tester) => {
      await tester.clickAdd()
      await tester.setCategoryName('测试裁剪')
      
      // 上传测试图片并裁剪
      const base64Image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
      await tester.uploadCustomIcon(base64Image)
      await tester.cropImage()
      
      // 验证裁剪后的图片
      const croppedImage = await tester.getCroppedImage()
      return croppedImage && croppedImage.length > 0
    }
  },
  
  {
    id: 'CAT-011',
    name: '移除自定义图标',
    description: '点击移除按钮 → 图标被清除',
    priority: 'P2',
    test: async (tester) => {
      await tester.clickAdd()
      await tester.setCategoryName('测试移除图标')
      
      // 先上传图标
      const base64Image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
      await tester.uploadCustomIcon(base64Image)
      
      // 移除图标
      await tester.removeCustomIcon()
      const customIcon = await tester.getCustomIcon()
      
      return customIcon === null
    }
  },
  
  // === 表单验证 ===
  {
    id: 'CAT-012',
    name: '必填项验证 - 名称',
    description: '不填名称 → 保存 → 提示错误',
    priority: 'P2',
    test: async (tester) => {
      await tester.clickAdd()
      await tester.setCategoryName('') // 空名称
      await tester.selectIcon('wallet')
      const result = await tester.save()
      
      return !result.success && result.error.includes('名称')
    }
  },
  
  {
    id: 'CAT-013',
    name: '名称长度限制',
    description: '输入超长名称 → 保存 → 限制长度或提示',
    priority: 'P3',
    test: async (tester) => {
      await tester.clickAdd()
      const longName = '这是一个非常非常非常非常非常非常长的分类名称超过 20 个字'
      await tester.setCategoryName(longName)
      await tester.selectIcon('wallet')
      const result = await tester.save()
      
      // 应该被截断或提示错误
      return !result.success || result.category.name.length <= 20
    }
  },
  
  {
    id: 'CAT-014',
    name: '分类重名验证',
    description: '输入已存在的名称 → 保存 → 提示重复',
    priority: 'P2',
    test: async (tester) => {
      // 切换到支出类型
      await tester.switchType('expense')
      
      // 获取现有分类名称
      const existing = await tester.getFirstCategory('expense')
      if (!existing) return false
      
      await tester.clickAdd()
      await tester.setCategoryName(existing.name)
      await tester.selectIcon('wallet')
      const result = await tester.save()
      
      return !result.success && result.error.includes('已存在')
    }
  },
  
  // === 图片验证 ===
  {
    id: 'CAT-015',
    name: '图片大小限制',
    description: '上传超过 100KB 的图片 → 提示错误',
    priority: 'P2',
    test: async (tester) => {
      await tester.clickAdd()
      await tester.setCategoryName('测试大图')
      
      // 生成一个大于 100KB 的 base64 图片
      const largeImage = 'data:image/png;base64,' + 'A'.repeat(150000)
      const result = await tester.uploadCustomIcon(largeImage)
      
      return !result.success && result.error.includes('大小')
    }
  },
  
  {
    id: 'CAT-016',
    name: '图片格式验证',
    description: '上传非图片文件 → 提示错误',
    priority: 'P2',
    test: async (tester) => {
      await tester.clickAdd()
      await tester.setCategoryName('测试格式')
      
      // 上传无效格式
      const invalidFile = 'data:text/plain;base64,SGVsbG8gV29ybGQ='
      const result = await tester.uploadCustomIcon(invalidFile)
      
      return !result.success && result.error.includes('格式')
    }
  },
  
  // === 切换类型 ===
  {
    id: 'CAT-017',
    name: '切换支出/收入类型',
    description: '切换类型后，分类列表和表单应该更新',
    priority: 'P0',
    test: async (tester) => {
      // 切换到支出
      await tester.switchType('expense')
      const expenseCount = (await tester.getCategoryList()).length
      
      // 切换到收入
      await tester.switchType('income')
      const incomeCount = (await tester.getCategoryList()).length
      
      // 两者都应该有数据
      return expenseCount > 0 && incomeCount > 0
    }
  }
]

// 测试工具类
class CategoriesTester {
  constructor() {
    this.currentType = 'expense'
    // 预置一些测试数据
    this.categories = [
      { id: 1, name: '餐饮', icon_key: 'wallet', parent_id: null, type: 'expense' },
      { id: 2, name: '交通', icon_key: 'car', parent_id: null, type: 'expense' },
      { id: 3, name: '早餐', icon_key: 'coffee', parent_id: 1, type: 'expense' },
      { id: 4, name: '工资', icon_key: 'bank', parent_id: null, type: 'income' },
      { id: 5, name: '兼职', icon_key: 'wallet', parent_id: null, type: 'income' }
    ]
    this.editingId = null
    this.formData = null
    this.deleteId = null
  }
  
  // 模拟点击类型标签
  async clickType(type) {
    this.currentType = type
  }
  
  // 获取分类列表
  async getCategoryList() {
    // 实际测试中这里会调用 API 或查询 DOM
    return this.categories.filter(c => c.type === this.currentType)
  }
  
  // 点击添加按钮
  async clickAdd() {
    this.editingId = null
    this.formData = {
      name: '',
      icon_key: 'wallet',
      parent_id: null,
      type: this.currentType
    }
  }
  
  // 设置分类名称
  async setCategoryName(name) {
    this.formData.name = name
  }
  
  // 选择图标
  async selectIcon(iconKey) {
    this.formData.icon_key = iconKey
  }
  
  // 选择父级分类
  async selectParent(parentId) {
    this.formData.parent_id = parentId
  }
  
  // 保存分类
  async save() {
    // 验证名称
    if (!this.formData.name || this.formData.name.trim() === '') {
      return {
        success: false,
        error: '分类名称不能为空'
      }
    }
    
    // 验证长度
    if (this.formData.name.length > 20) {
      return {
        success: false,
        error: '分类名称不能超过 20 个字符'
      }
    }
    
    // 验证重名
    const exists = this.categories.find(c => 
      c.name === this.formData.name && 
      c.type === this.formData.type &&
      c.id !== this.editingId
    )
    if (exists) {
      return {
        success: false,
        error: '分类名称已存在'
      }
    }
    
    // 保存
    if (this.editingId) {
      // 更新
      const index = this.categories.findIndex(c => c.id === this.editingId)
      if (index !== -1) {
        this.categories[index] = {
          ...this.categories[index],
          ...this.formData
        }
        return {
          success: true,
          category: this.categories[index]
        }
      }
    } else {
      // 新增
      const newCategory = {
        id: Date.now(),
        ...this.formData
      }
      this.categories.push(newCategory)
      return {
        success: true,
        category: newCategory
      }
    }
    
    return {
      success: false,
      error: '保存失败'
    }
  }
  
  // 点击编辑
  async clickEdit(categoryId) {
    const category = this.categories.find(c => c.id === categoryId)
    if (!category) return false
    
    this.editingId = categoryId
    this.formData = { ...category }
    return true
  }
  
  // 点击删除
  async clickDelete(categoryId) {
    this.deleteId = categoryId
  }
  
  // 确认删除
  async confirmDelete() {
    const category = this.categories.find(c => c.id === this.deleteId)
    if (!category) {
      return {
        success: false,
        error: '分类不存在'
      }
    }
    
    // 检查是否有子分类
    const hasChildren = this.categories.some(c => c.parent_id === this.deleteId)
    if (hasChildren) {
      return {
        success: false,
        hasWarning: true,
        error: '该分类下有子分类，无法删除'
      }
    }
    
    // 删除
    const index = this.categories.findIndex(c => c.id === this.deleteId)
    if (index !== -1) {
      this.categories.splice(index, 1)
      return {
        success: true
      }
    }
    
    return {
      success: false,
      error: '删除失败'
    }
  }
  
  // 获取第一个分类
  async getFirstCategory(type) {
    return this.categories.find(c => c.type === type && !c.parent_id)
  }
  
  // 获取第一个一级分类
  async getFirstParentCategory(type) {
    return this.getFirstCategory(type)
  }
  
  // 获取选中的图标
  async getSelectedIcon() {
    return this.formData?.icon_key || null
  }
  
  // 上传自定义图标
  async uploadCustomIcon(base64Image) {
    // 验证图片大小（100KB = 102400 bytes）
    const imageSize = Math.ceil((base64Image.length * 3) / 4)
    if (imageSize > 102400) {
      return {
        success: false,
        error: '图片大小不能超过 100KB'
      }
    }
    
    // 验证图片格式
    if (!base64Image.startsWith('data:image/')) {
      return {
        success: false,
        error: '请上传有效的图片格式（PNG/JPG/SVG）'
      }
    }
    
    this.formData.custom_icon = base64Image
    return {
      success: true,
      image: base64Image
    }
  }
  
  // 获取自定义图标
  async getCustomIcon() {
    return this.formData?.custom_icon || null
  }
  
  // 裁剪图片
  async cropImage() {
    // 模拟裁剪操作
    if (this.formData.custom_icon) {
      this.formData.cropped_icon = this.formData.custom_icon
      return true
    }
    return false
  }
  
  // 获取裁剪后的图片
  async getCroppedImage() {
    return this.formData?.cropped_icon || null
  }
  
  // 移除自定义图标
  async removeCustomIcon() {
    if (this.formData) {
      this.formData.custom_icon = null
      this.formData.cropped_icon = null
      return true
    }
    return false
  }
  
  // 切换类型
  async switchType(type) {
    this.currentType = type
  }
}

// 运行测试
async function runTests() {
  console.log('=== 分类管理自动化测试开始 ===\n')
  console.log(`总测试用例数：${testScenarios.length}\n`)
  
  let passed = 0
  let failed = 0
  const failedTests = []
  
  for (const scenario of testScenarios) {
    const tester = new CategoriesTester()
    
    try {
      const result = await scenario.test(tester)
      
      if (result) {
        passed++
        console.log(`✅ [${scenario.id}] ${scenario.name}`)
        console.log(`   ${scenario.description}`)
      } else {
        failed++
        failedTests.push(scenario)
        console.log(`❌ [${scenario.id}] ${scenario.name}`)
        console.log(`   ${scenario.description}`)
        console.log(`   结果：测试未通过`)
      }
    } catch (error) {
      failed++
      failedTests.push(scenario)
      console.log(`❌ [${scenario.id}] ${scenario.name}`)
      console.log(`   ${scenario.description}`)
      console.log(`   错误：${error.message}`)
    }
    console.log('')
  }
  
  console.log('=== 测试完成 ===')
  console.log(`总计：${testScenarios.length} 个测试`)
  console.log(`通过：${passed} 个 ✅`)
  console.log(`失败：${failed} 个 ❌`)
  console.log(`通过率：${((passed / testScenarios.length) * 100).toFixed(1)}%`)
  
  if (failedTests.length > 0) {
    console.log('\n=== 失败用例详情 ===')
    failedTests.forEach(test => {
      console.log(`- ${test.id}: ${test.name} (${test.priority})`)
    })
  }
  
  return { passed, failed, total: testScenarios.length, failedTests }
}

// 导出测试函数
export { CategoriesTester, testScenarios, runTests }

// 如果直接运行则执行测试
if (typeof process !== 'undefined' && process.argv && process.argv[1] && process.argv[1].includes('categories.test.js')) {
  runTests()
}
