// POST /import/parse - 解析导入文件
export const parseImportFile = async (formData) => {
  const file = formData.get('file')
  if (!file) {
    throw new Error('未选择文件')
  }
  
  
  // 读取文件内容
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    
    reader.onload = async (event) => {
      try {
        const content = event.target.result
        
        // 根据文件类型解析
        if (file.name.endsWith('.csv')) {
          // CSV 文件解析
          const lines = content.split('\n').filter(line => line.trim())
          const headers = lines[0].split(',').map(h => h.trim())
          
          const records = []
          
          // 检测 CSV 格式
          const isEnglishFormat = headers.includes('Time') || headers.includes('Type')
          
          for (let i = 1; i < lines.length; i++) {
            const line = lines[i].trim()
            if (!line) continue
            
            const values = line.split(',').map(v => v.trim())
            
            let record
            
            if (isEnglishFormat) {
              // 英文格式：Time,Category,Type,Amount,Merchant,Project,Remark
              const timeIndex = headers.indexOf('Time')
              const categoryIndex = headers.indexOf('Category')
              const typeIndex = headers.indexOf('Type')
              const amountIndex = headers.indexOf('Amount')
              const remarkIndex = headers.indexOf('Remark')
              
              if (timeIndex === -1 || typeIndex === -1 || amountIndex === -1) {
                continue
              }
              
              const typeValue = values[typeIndex] || ''
              
              // 判断类型：(支) -> expense, (收) -> income
              // 注意：要先检查原始值是否包含'支'，再转小写检查expense
              const isExpense = typeValue.includes('支') || 
                                typeValue === '(支)' ||
                                typeValue.toLowerCase().includes('expense')
              
              record = {
                date: values[timeIndex] || new Date().toISOString().split('T')[0],
                type: isExpense ? 'expense' : 'income',
                category: values[categoryIndex] || null,
                account: '现金', // 默认账户
                amount: parseFloat(values[amountIndex]) || 0,
                note: values[remarkIndex] || '',
                normalizedType: isExpense ? 'expense' : 'income'
              }
            } else {
              // 中文格式：日期，类型，分类，账户，金额，备注
              if (values.length < 4) continue
              
              record = {
                date: values[0] || new Date().toISOString().split('T')[0],
                type: values[1] === '支出' ? 'expense' : values[1] === '收入' ? 'income' : 'expense',
                category: values[2] || '其他支出',
                account: values[3] || '现金',
                amount: parseFloat(values[4]) || 0,
                note: values[5] || '',
                normalizedType: values[1] === '支出' ? 'expense' : values[1] === '收入' ? 'income' : 'expense'
              }
            }
            
            records.push(record)
          }
          
          resolve(records)
        } else if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
          // Excel 文件 - 需要 xlsx 库
          console.warn('Excel 文件解析需要 xlsx 库支持')
          reject(new Error('Excel 文件解析暂不支持，请使用 CSV 格式'))
        } else {
          reject(new Error('不支持的文件格式，请使用 CSV 文件'))
        }
      } catch (error) {
        console.error('文件解析失败:', error)
        reject(error)
      }
    }
    
    reader.onerror = () => {
      reject(new Error('文件读取失败'))
    }
    
    reader.readAsText(file)
  })
}
