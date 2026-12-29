/**
 * 分类映射配置
 * 用于 CSV 导入时将 CSV 中的分类名映射到系统分类
 * 
 * 每个映射包含：
 * - parent: 父分类名称
 * - child: 子分类名称
 * - icon: 预设图标 key，必须存在于 utils/icons.js 的 presetIcons 里，
 *   否则渲染时会静默退回「其他」图标（getIconByKey 的兜底）
 */

export const categoryMapping = {
  // 收入分类
  '工资': { parent: '工资收入', child: '工资收入', icon: 'salary' },
  '奖金': { parent: '工资收入', child: '奖金收入', icon: 'bonus' },
  '工资收入': { parent: '工资收入', child: '工资收入', icon: 'salary' },
  '奖金收入': { parent: '工资收入', child: '奖金收入', icon: 'bonus' },
  '公积金': { parent: '工资收入', child: '公积金', icon: 'housing' },
  '投资收益': { parent: '投资收入', child: '投资收益', icon: 'investment' },
  '利息收入': { parent: '投资收入', child: '利息收入', icon: 'interest' },
  '彩票': { parent: '其他收入', child: '彩票收入', icon: 'lottery' },
  '礼金': { parent: '其他收入', child: '礼金收入', icon: 'gift' },
  '礼金收入': { parent: '其他收入', child: '礼金收入', icon: 'gift' },
  '退税': { parent: '其他收入', child: '退税', icon: 'refund' },
  '报销': { parent: '其他收入', child: '报销收入', icon: 'refund' },
  '兼职': { parent: '其他收入', child: '兼职收入', icon: 'parttime' },
  '兼职收入': { parent: '其他收入', child: '兼职收入', icon: 'parttime' },
  '二手': { parent: '其他收入', child: '二手收入', icon: 'shopping' },
  '父母给': { parent: '其他收入', child: '礼金收入', icon: 'gift' },
  '经营所得': { parent: '其他收入', child: '其他收入', icon: 'other' },
  '其他收入': { parent: '其他收入', child: '其他收入', icon: 'other' },
  
  // 支出分类
  '早午晚餐': { parent: '餐饮美食', child: '早午晚餐', icon: 'food' },
  // 原「水果零食」在 v2.1 默认结构里拆成「水果」「零食」；老用户库里仍叫「水果零食」时，
  // 导入逻辑会按改名对照表把「零食」回退匹配到旧分类，CSV 里的旧名「水果零食」也照旧导入到零食品类
  '水果零食': { parent: '餐饮美食', child: '零食', icon: 'snack' },
  '水果': { parent: '餐饮美食', child: '水果', icon: 'fruit' },
  '零食': { parent: '餐饮美食', child: '零食', icon: 'snack' },
  '腐败聚餐': { parent: '餐饮美食', child: '腐败聚餐', icon: 'feast' },
  '衣服裤子': { parent: '服饰鞋包', child: '衣服裤子', icon: 'clothes' },
  '鞋帽包包': { parent: '服饰鞋包', child: '鞋帽包包', icon: 'bag' },
  '化妆饰品': { parent: '服饰鞋包', child: '鞋帽包包', icon: 'clothes' },
  '数码装备': { parent: '家用电器', child: '数码装备', icon: 'game_console' },
  '家电': { parent: '家用电器', child: '家电', icon: 'furniture' },
  '电器': { parent: '家用电器', child: '家电', icon: 'furniture' },
  '日常用品': { parent: '日常购物', child: '日常用品', icon: 'shopping' },
  '书报杂志': { parent: '教育学习', child: '书报杂志', icon: 'book' },
  '书': { parent: '教育学习', child: '书报杂志', icon: 'book' },
  '公交地铁': { parent: '公共交通', child: '公交地铁', icon: 'subway' },
  '共享单车': { parent: '公共交通', child: '共享单车', icon: 'bike' },
  '打车租车': { parent: '公共交通', child: '打车租车', icon: 'taxi' },
  '私家车费用': { parent: '私家车', child: '私家车费用', icon: 'car' },
  '汽车购买': { parent: '私家车', child: '私家车费用', icon: 'car' },
  '汽车用品': { parent: '私家车', child: '私家车费用', icon: 'car' },
  '停车费': { parent: '私家车', child: '停车费', icon: 'parking' },
  '充电': { parent: '私家车', child: '充电', icon: 'charging' },
  '维修保养': { parent: '私家车', child: '维修保养', icon: 'repair' },
  '保养': { parent: '私家车', child: '维修保养', icon: 'repair' },
  '修车': { parent: '私家车', child: '维修保养', icon: 'repair' },
  '过路费': { parent: '私家车', child: '私家车费用', icon: 'car' },
  '按揭还款': { parent: '住房物业', child: '按揭还款', icon: 'mortgage' },
  '房租': { parent: '住房物业', child: '按揭还款', icon: 'mortgage' },
  '物业管理': { parent: '住房物业', child: '物业管理', icon: 'property' },
  '水': { parent: '水电燃气', child: '水费', icon: 'water' },
  '电': { parent: '水电燃气', child: '电费', icon: 'electricity' },
  '煤气': { parent: '水电燃气', child: '燃气费', icon: 'gas' },
  '水费': { parent: '水电燃气', child: '水费', icon: 'water' },
  '电费': { parent: '水电燃气', child: '电费', icon: 'electricity' },
  '燃气费': { parent: '水电燃气', child: '燃气费', icon: 'gas' },
  // 「水电煤气」是老结构里的合并分类：老用户库里仍叫这个名字时按原样命中；
  // 新用户库里没有这个分类时按映射补建在「水电燃气」下，不会丢数据
  '水电煤气': { parent: '水电燃气', child: '水电煤气', icon: 'utilities' },
  '手机费': { parent: '通讯网络', child: '手机费', icon: 'phone' },
  '宽带费': { parent: '通讯网络', child: '宽带费', icon: 'internet' },
  '上网费': { parent: '通讯网络', child: '宽带费', icon: 'internet' },
  '座机费': { parent: '通讯网络', child: '手机费', icon: 'phone' },
  '腐败聚会': { parent: '休闲玩乐', child: '腐败聚会', icon: 'feast' },
  '旅游度假': { parent: '休闲玩乐', child: '旅游度假', icon: 'travel' },
  '休闲玩乐': { parent: '休闲玩乐', child: '休闲玩乐', icon: 'leisure' },
  '电影': { parent: '休闲玩乐', child: '电影', icon: 'movie' },
  '玩具模型': { parent: '休闲玩乐', child: '玩具模型', icon: 'toy' },
  '游戏': { parent: '休闲玩乐', child: '游戏', icon: 'gamepad' },
  '运动健身': { parent: '休闲玩乐', child: '运动健身', icon: 'sports' },
  '演出': { parent: '休闲玩乐', child: '电影', icon: 'movie' },
  '药品费': { parent: '治疗费', child: '药品费', icon: 'medicine' },
  '医疗保险': { parent: '治疗费', child: '医疗保险', icon: 'insurance' },
  '医保': { parent: '治疗费', child: '医疗保险', icon: 'insurance' },
  // CSV 里的「治疗费」落到治疗费分类（老库里是「医疗健康」二级/一级时按改名对照表命中）
  '治疗费': { parent: '治疗费', child: '治疗费', icon: 'medicine' },
  '美容费': { parent: '治疗费', child: '美容美发', icon: 'beauty' },
  '保健费': { parent: '治疗费', child: '医疗保险', icon: 'insurance' },
  '保险': { parent: '治疗费', child: '医疗保险', icon: 'insurance' },
  '意外保险': { parent: '治疗费', child: '医疗保险', icon: 'insurance' },
  '送礼请客': { parent: '人情往来', child: '送礼请客', icon: 'gift' },
  '孝敬家长': { parent: '人情往来', child: '送礼请客', icon: 'gift' },
  '邮寄费': { parent: '快递邮寄', child: '邮寄费', icon: 'express' },
  '快递费': { parent: '快递邮寄', child: '邮寄费', icon: 'express' },
  '罚款': { parent: '其他支出', child: '罚款', icon: 'penalty' },
  '投资亏损': { parent: '其他支出', child: '其他支出', icon: 'other' },
  '烂账损失': { parent: '其他支出', child: '其他支出', icon: 'other' },
  '意外丢失': { parent: '其他支出', child: '其他支出', icon: 'other' },
  '银行手续': { parent: '其他支出', child: '其他支出', icon: 'other' },
  '手续费': { parent: '其他支出', child: '其他支出', icon: 'other' },
  '借款': { parent: '其他支出', child: '其他支出', icon: 'other' },
  '还人钱物': { parent: '其他支出', child: '其他支出', icon: 'other' },
  '转出': { parent: '其他支出', child: '其他支出', icon: 'other' },
  '意外来钱': { parent: '其他收入', child: '其他收入', icon: 'other' },
  '培训进修': { parent: '教育学习', child: '培训进修', icon: 'education' },
  '学费': { parent: '教育学习', child: '培训进修', icon: 'education' },
  '其他支出': { parent: '其他支出', child: '其他支出', icon: 'other' }
}

/**
 * 配置验证函数
 * 检查每个映射项是否包含必需的字段（parent、child、icon）
 */
const validateCategoryMapping = () => {
  const requiredFields = ['parent', 'child', 'icon']
  const errors = []
  
  Object.entries(categoryMapping).forEach(([key, value]) => {
    requiredFields.forEach(field => {
      if (!value[field]) {
        errors.push(`映射项 "${key}" 缺少必需字段 "${field}"`)
      }
    })
  })
  
  if (errors.length > 0) {
    console.error('分类映射配置验证失败:', errors)
    if (import.meta.env.DEV) {
      throw new Error('分类映射配置验证失败')
    }
  }
  
  return errors.length === 0
}

// 开发环境下自动验证（Node 单测里没有 import.meta.env，加个存在性判断）
if (import.meta.env && import.meta.env.DEV) {
  validateCategoryMapping()
}
