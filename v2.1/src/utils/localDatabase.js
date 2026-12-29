/**
 * 本地数据库服务
 *
 * 落盘位置见 utils/dbStorage.js：主存储是 IndexedDB（localStorage 的 5MB 是硬上限，
 * 撞上之后应用会直接拒绝写入），IndexedDB 不可用时回退 localStorage。
 */

import { readRaw, writeRaw, removeRaw, didMigrate } from './dbStorage.js'

/**
 * 不认识的 SQL：不静默返回空，直接报错并带上原文，方便定位
 *
 * query()/execute() 是靠正则匹配 SQL 字符串来分派的。以前兜底是「返回空结果」，
 * 一个写法略有差异的 SELECT 就会让界面显示"没有数据"，而没有任何报错——
 * 用户会以为账目丢了。宁可吵，不要哑。
 */
function unsupportedSql(method, sql) {
    return new Error(
        `[LocalDB] ${method}() 不支持的 SQL：${String(sql).replace(/\s+/g, ' ').trim().slice(0, 200)}`
    );
}

class LocalDatabaseService {
    constructor() {
        this.initialized = false;
        this.data = {
            categories: [],
            accounts: [],
            transactions: []
        };
        this._batchMode = false;
        this._dirty = false;
        this._maxTxId = 0;
        this._maxCatId = 0;
        this._maxAccId = 0;
        this._schemaVersion = 4;
        this._writeLock = Promise.resolve();
        this._batchSnapshot = null;
    }

    async init() {
        if (this.initialized) {
            return;
        }

        let stored = null;
        try {
            stored = await readRaw();
            let fromMirror = false;

            if (!stored) {
                // 库为空：可能是首次安装，也可能是 WebView 的数据被系统回收了。
                // 原生端如果留有镜像，先拉回来 —— 总比直接给用户一份默认数据强。
                const mirrored = await this._loadMirrorData();
                if (mirrored) {
                    stored = JSON.stringify(mirrored);
                    fromMirror = true;
                }
            }

            if (stored) {
                this.data = JSON.parse(stored);
                
                const needMigration = !this.data._schemaVersion || this.data._schemaVersion < this._schemaVersion;
                if (needMigration) {
                    this.data.accounts.forEach(account => {
                        if (!account.icon && account.icon_key) {
                            account.icon = account.icon_key;
                        }
                        if (!account.custom_icon) {
                            account.custom_icon = '';
                        }
                    });
                    
                    this.data.categories.forEach(category => {
                        if (!category.custom_icon) {
                            category.custom_icon = '';
                        }
                        if (!category.icon && category.icon_key) {
                            category.icon = category.icon_key;
                        }
                    });

                    // v2：一级分类只做分组，流水一律挂在二级分类上
                    this._demoteTopLevelTransactions();

                    // v3：合并「公共交通」下重复的两个子分类（公交地铁 + 同名的公共交通），流水一条不丢
                    this._mergeDuplicateTransitCategories();

                    // v4：把「烟酒茶」并入内置的「饮料」，再给用户手动新增的分类换上新的 2D 扁平图标
                    this._mergeSmokeTeaIntoDrink();
                    this._applyCustomCategoryIcons();

                    this.data._schemaVersion = this._schemaVersion;
                }

                this._recalcMaxIds();

                if (needMigration || fromMirror || didMigrate()) {
                    await this._saveInternal();
                }

                if (fromMirror) {
                    localStorage.setItem('goldwise_mirror_restored_at', String(Date.now()));
                    console.warn('[LocalDB] 库为空，已从本地镜像恢复整库数据');
                }
            } else {
                await this.initDefaultData();
                this._recalcMaxIds();
            }
            this._pruneCorruptBackups();
            this.initialized = true;
        } catch (error) {
            // 只有"真的解析不出来"才算数据损坏。
            // 原来的 catch 把迁移阶段的保存失败（配额满、IO 异常）也当成损坏处理，
            // 会把还能用的数据直接换成默认数据 —— 而那恰恰是最不该清数据的场景。
            if (!(error instanceof SyntaxError)) {
                throw error;
            }
            await this._recoverFromCorruptData(stored);
        }
    }

    /**
     * 库数据解析失败后的兜底：尽力留一份原始内容，再重置为默认数据。
     *
     * 最关键的一点：**只有真的存下来了一份，才允许删掉原来的数据**。
     * 原实现里备份那一步失败（配额满时就会）只记一条 console.error，
     * 紧接着仍然无条件 removeItem，把唯一副本删掉，数据彻底不可恢复。
     *
     * @param {string|null} raw 刚读到的那份解析不出来的原始内容
     * @returns {Promise<void>}
     */
    async _recoverFromCorruptData(raw) {
        if (!raw) {
            await this.initDefaultData();
            this._recalcMaxIds();
            this.initialized = true;
            return;
        }

        let savedTo = null;

        // 优先存到原生文件系统：不占存储配额。
        // 损坏往往正赶上配额满，再往 localStorage 里塞一份大概率失败。
        try {
            const { backupService } = await import('./backup.js');
            const savedFile = await backupService.saveRawSnapshot(raw, 'corrupted');
            if (savedFile) {
                savedTo = '应用私有目录 GoldWise/' + savedFile;
            }
        } catch (e) {
            // 浏览器里没有可用的 Filesystem，走下面的 localStorage 分支
        }

        if (!savedTo) {
            try {
                localStorage.setItem('goldwise_data_backup_' + Date.now(), raw);
                savedTo = 'localStorage（goldwise_data_backup_*）';
            } catch (e) {
                console.error('[LocalDB] 损坏数据备份失败:', e);
            }
        }

        if (!savedTo) {
            // 一份都存不下来：宁可让启动失败，也不能把原始数据覆盖掉。
            // 数据还在存储里（IndexedDB 或 localStorage），可人工取回。
            throw new Error(
                '数据无法解析，且无处备份，已保留原始数据未做覆盖。' +
                '请先不要清空应用数据，从存储里取回后再重试。'
            );
        }

        console.error('[LocalDB] 原始数据已留存于：' + savedTo);

        // 有镜像就先用镜像，而不是把用户的数据直接换成一份默认数据
        const mirrored = await this._loadMirrorData();
        await removeRaw();

        if (mirrored) {
            this.data = mirrored;
            localStorage.setItem('goldwise_mirror_restored_at', String(Date.now()));
            console.warn('[LocalDB] 主数据解析失败，已从本地镜像恢复整库数据');
            await this._saveInternal();
        } else {
            await this.initDefaultData();
        }
        this._recalcMaxIds();
        this._pruneCorruptBackups();
        this.initialized = true;
    }

    /**
     * 读原生端的整库镜像。只在库为空或解析失败时才看它。
     *
     * 拿到的东西必须"看着像库数据"才认，免得一份半截文件把可用的数据顶掉。
     *
     * @returns {Promise<object|null>}
     */
    async _loadMirrorData() {
        try {
            const { backupService } = await import('./backup.js');
            const mirrored = await backupService.loadMirror();
            if (!mirrored || typeof mirrored !== 'object') return null;
            const looksLikeDb = ['categories', 'accounts', 'transactions']
                .some((key) => Array.isArray(mirrored[key]));
            return looksLikeDb ? mirrored : null;
        } catch (e) {
            return null;
        }
    }

    /**
     * 损坏备份每份约等于整库大小，攒多了会持续挤占 localStorage 配额，
     * 反而让后续写入更容易失败（正反馈）。只留最新一份。
     */
    _pruneCorruptBackups(keep = 1) {
        const found = [];
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            const matched = key && key.match(/^goldwise_data_backup_(?:reload_)?(\d+)$/);
            if (matched) {
                found.push({ key, ts: Number(matched[1]) });
            }
        }
        if (found.length <= keep) return;

        found.sort((a, b) => b.ts - a.ts);
        found.slice(keep).forEach(item => {
            try {
                localStorage.removeItem(item.key);
            } catch (e) { /* 清理失败不影响启动 */ }
        });
    }

    async initDefaultData() {
        // 默认分类 - 根据完整分类结构-最终版.md
        this.data.categories = [
            // === 收入分类 ===
            // 1. 工资收入 (一级)
            { id: 1, name: '工资收入', type: 'income', parent_id: null, icon: 'salary', color: '#4caf50', sort_order: 0 },
            { id: 2, name: '工资收入', type: 'income', parent_id: 1, icon: 'salary', color: '#4caf50', sort_order: 1 },
            { id: 3, name: '奖金收入', type: 'income', parent_id: 1, icon: 'bonus', color: '#8bc34a', sort_order: 2 },
            { id: 4, name: '公积金', type: 'income', parent_id: 1, icon: 'housing', color: '#66bb6a', sort_order: 3 },
            
            // 2. 投资收入 (一级)
            { id: 5, name: '投资收入', type: 'income', parent_id: null, icon: 'investment', color: '#00bcd4', sort_order: 4 },
            { id: 6, name: '投资收益', type: 'income', parent_id: 5, icon: 'investment', color: '#00bcd4', sort_order: 5 },
            
            // 3. 其他收入 (一级)
            { id: 7, name: '其他收入', type: 'income', parent_id: null, icon: 'gift', color: '#009688', sort_order: 6 },
            { id: 8, name: '礼金收入', type: 'income', parent_id: 7, icon: 'gift', color: '#009688', sort_order: 7 },
            { id: 9, name: '退税', type: 'income', parent_id: 7, icon: 'refund', color: '#26a69a', sort_order: 8 },
            
            // === 支出分类 ===
            // 4. 餐饮美食 (一级)
            { id: 10, name: '餐饮美食', type: 'expense', parent_id: null, icon: 'food', color: '#ff5722', sort_order: 10 },
            { id: 11, name: '早午晚餐', type: 'expense', parent_id: 10, icon: 'food', color: '#ff5722', sort_order: 11 },
            // 水果零食拆分为「水果」「零食」两类（只用于全新用户；已有用户的「水果零食」分类与记录保持不动）
            { id: 12, name: '水果', type: 'expense', parent_id: 10, icon: 'fruit', color: '#ff7043', sort_order: 12 },
            { id: 52, name: '零食', type: 'expense', parent_id: 10, icon: 'snack', color: '#ff8a65', sort_order: 13 },
            { id: 13, name: '腐败聚餐', type: 'expense', parent_id: 10, icon: 'feast', color: '#f4511e', sort_order: 14 },
            
            // 5. 公共交通 (一级)
            { id: 14, name: '公共交通', type: 'expense', parent_id: null, icon: 'subway', color: '#2196f3', sort_order: 14 },
            { id: 15, name: '公交地铁', type: 'expense', parent_id: 14, icon: 'subway', color: '#2196f3', sort_order: 15 },
            { id: 16, name: '共享单车', type: 'expense', parent_id: 14, icon: 'bike', color: '#42a5f5', sort_order: 16 },
            { id: 17, name: '打车租车', type: 'expense', parent_id: 14, icon: 'taxi', color: '#64b5f6', sort_order: 17 },
            
            // 6. 私家车 (一级)
            { id: 18, name: '私家车', type: 'expense', parent_id: null, icon: 'car', color: '#1e88e5', sort_order: 18 },
            { id: 19, name: '私家车费用', type: 'expense', parent_id: 18, icon: 'car', color: '#1e88e5', sort_order: 19 },
            { id: 20, name: '停车费', type: 'expense', parent_id: 18, icon: 'parking', color: '#1976d2', sort_order: 20 },
            { id: 21, name: '充电', type: 'expense', parent_id: 18, icon: 'charging', color: '#1565c0', sort_order: 21 },
            { id: 22, name: '维修保养', type: 'expense', parent_id: 18, icon: 'repair', color: '#0d47a1', sort_order: 22 },
            
            // 7. 服饰鞋包 (一级)
            { id: 23, name: '服饰鞋包', type: 'expense', parent_id: null, icon: 'clothes', color: '#e91e63', sort_order: 23 },
            { id: 24, name: '衣服裤子', type: 'expense', parent_id: 23, icon: 'clothes', color: '#e91e63', sort_order: 24 },
            { id: 25, name: '鞋帽包包', type: 'expense', parent_id: 23, icon: 'bag', color: '#ec407a', sort_order: 25 },
            
            // 8. 家用电器 (一级)
            { id: 26, name: '家用电器', type: 'expense', parent_id: null, icon: 'appliance', color: '#9c27b0', sort_order: 26 },
            { id: 27, name: '数码装备', type: 'expense', parent_id: 26, icon: 'game_console', color: '#9c27b0', sort_order: 27 },
            
            // 9. 日常购物 (一级)
            { id: 28, name: '日常购物', type: 'expense', parent_id: null, icon: 'shopping', color: '#673ab7', sort_order: 28 },
            { id: 29, name: '日常用品', type: 'expense', parent_id: 28, icon: 'shopping', color: '#673ab7', sort_order: 29 },
            
            // 10. 住房物业 (一级)
            { id: 31, name: '住房物业', type: 'expense', parent_id: null, icon: 'mortgage', color: '#795548', sort_order: 31 },
            { id: 32, name: '按揭还款', type: 'expense', parent_id: 31, icon: 'mortgage', color: '#795548', sort_order: 32 },
            
            // 11. 水电燃气 (一级)
            { id: 33, name: '水电燃气', type: 'expense', parent_id: null, icon: 'utilities', color: '#607d8b', sort_order: 33 },
            { id: 34, name: '水费', type: 'expense', parent_id: 33, icon: 'water', color: '#607d8b', sort_order: 34 },
            { id: 35, name: '电费', type: 'expense', parent_id: 33, icon: 'electricity', color: '#78909c', sort_order: 35 },
            { id: 54, name: '燃气费', type: 'expense', parent_id: 33, icon: 'gas', color: '#607d8b', sort_order: 54 },
            
            // 12. 通讯网络 (一级)
            { id: 36, name: '通讯网络', type: 'expense', parent_id: null, icon: 'network', color: '#3f51b5', sort_order: 36 },
            { id: 37, name: '手机费', type: 'expense', parent_id: 36, icon: 'mobile', color: '#3f51b5', sort_order: 37 },
            
            // 13. 休闲玩乐 (一级，原「休闲娱乐」)
            { id: 38, name: '休闲玩乐', type: 'expense', parent_id: null, icon: 'leisure', color: '#ff9800', sort_order: 38 },
            { id: 39, name: '腐败聚会', type: 'expense', parent_id: 38, icon: 'entertainment', color: '#ff9800', sort_order: 39 },
            { id: 40, name: '旅游度假', type: 'expense', parent_id: 38, icon: 'travel', color: '#ffa726', sort_order: 40 },
            { id: 41, name: '休闲玩乐', type: 'expense', parent_id: 38, icon: 'leisure', color: '#ffb74d', sort_order: 41 },
            { id: 42, name: '彩票', type: 'expense', parent_id: 38, icon: 'lottery', color: '#ffcc80', sort_order: 42 },
            { id: 43, name: '电影', type: 'expense', parent_id: 38, icon: 'movie', color: '#f57c00', sort_order: 43 },
            { id: 44, name: '玩具模型', type: 'expense', parent_id: 38, icon: 'toy', color: '#ef6c00', sort_order: 44 },
            
            // 14. 治疗费 (一级，原「医疗健康」)
            { id: 45, name: '治疗费', type: 'expense', parent_id: null, icon: 'medicine', color: '#f44336', sort_order: 45 },
            { id: 46, name: '药品费', type: 'expense', parent_id: 45, icon: 'medicine', color: '#f44336', sort_order: 46 },
            { id: 47, name: '医疗保险', type: 'expense', parent_id: 45, icon: 'insurance', color: '#ef5350', sort_order: 47 },
            
            // 15. 人情往来 (一级)
            { id: 48, name: '人情往来', type: 'expense', parent_id: null, icon: 'social', color: '#e91e63', sort_order: 48 },
            { id: 49, name: '送礼请客', type: 'expense', parent_id: 48, icon: 'social', color: '#e91e63', sort_order: 49 },
            
            // 16. 快递邮寄 (一级)
            { id: 50, name: '快递邮寄', type: 'expense', parent_id: null, icon: 'express', color: '#00bcd4', sort_order: 50 },
            { id: 51, name: '邮寄费', type: 'expense', parent_id: 50, icon: 'express', color: '#00bcd4', sort_order: 51 },

            // 17. 教育学习 (一级：书报杂志归入此类)
            { id: 53, name: '教育学习', type: 'expense', parent_id: null, icon: 'education', color: '#7e57c2', sort_order: 53 },
            { id: 30, name: '书报杂志', type: 'expense', parent_id: 53, icon: 'book', color: '#7e57c2', sort_order: 30 }
        ];

        // 默认账户
        this.data.accounts = [
            { id: 1, name: '现金', type: 'cash', balance: 0, color: '#4caf50', icon: 'wallet', custom_icon: '', billing_cycle_start: 1, is_default: 1, sort_order: 0 },
            { id: 2, name: '银行卡', type: 'bank', balance: 0, color: '#2196f3', icon: 'bank', custom_icon: '', billing_cycle_start: 1, is_default: 0, sort_order: 1 },
            { id: 3, name: '支付宝', type: 'digital', balance: 0, color: '#1677ff', icon: 'card', custom_icon: '', billing_cycle_start: 1, is_default: 0, sort_order: 2 },
            { id: 4, name: '微信', type: 'digital', balance: 0, color: '#07c160', icon: 'phone', custom_icon: '', billing_cycle_start: 1, is_default: 0, sort_order: 3 }
        ];
        
        this.data._schemaVersion = this._schemaVersion;

        this.data.categories.forEach(c => {
            if (!c.custom_icon) c.custom_icon = '';
        });

        // 默认数据是硬编码 id 的，必须重算自增游标，否则紧接着新增的分类/账户
        // 会拿到 1、2、3… 与默认数据撞 id（调用方如 clear() 会把游标清零）
        this._recalcMaxIds();

        await this._saveInternal();
    }

    /**
     * 执行查询
     */
    async query(sql, params = []) {
        if (!this.initialized) {
            throw new Error('数据库未初始化');
        }

        const lowerSql = sql.toLowerCase().trim();
        const hasFromTable = (table) => new RegExp('\\bfrom\\s+' + table + '\\b', 'i').test(sql);
        const hasJoinTable = (table) => new RegExp('\\bjoin\\s+' + table + '\\b', 'i').test(sql);
        
        // SELECT ... FROM categories (分类统计查询)
        if (hasFromTable('categories') && (hasJoinTable('transactions') || hasJoinTable('transactions_summary'))) {
            try {
                // 解析 SQL 中的 WHERE 条件（使用 [\s\S] 匹配包括换行符的所有字符）
                const whereMatch = sql.match(/WHERE\s+([\s\S]+?)(?:GROUP|ORDER|$)/i);
                
                // 解析 type 参数
                const filterType = params && params.length > 0 ? params[params.length - 1] : null;
                
                // 解析时间筛选条件
                let timeFilter = null;
                if (whereMatch) {
                    const whereClause = whereMatch[1];
                    // 解析 strftime('%Y-%m', datetime) = '2026-04' 或 strftime('%Y-%m', datetime) = ?
                    const yearMonthMatch = whereClause.match(/strftime\('%Y-%m',\s*datetime\)\s*=\s*(\?|['"](\d{4}-\d{2})['"])/);
                    if (yearMonthMatch) {
                        if (yearMonthMatch[1] === '?') {
                            // 从 params 中查找年月值（第一个包含 '-' 的参数，排除 type 参数）
                            const yearMonthParam = params.find(p => typeof p === 'string' && p.includes('-') && p.length === 7);
                            if (yearMonthParam) {
                                timeFilter = { type: 'month', value: yearMonthParam };
                            }
                        } else {
                            timeFilter = { type: 'month', value: yearMonthMatch[2] };
                        }
                    }
                    // 解析 strftime('%Y', datetime) = '2026' 或 strftime('%Y', datetime) = ?
                    const yearMatch = whereClause.match(/strftime\('%Y',\s*datetime\)\s*=\s*(\?|['"](\d{4})['"])/);
                    if (yearMatch) {
                        if (yearMatch[1] === '?') {
                            // 从 params 中查找年份值（4 位数字字符串）
                            const yearParam = params.find(p => typeof p === 'string' && p.length === 4 && /^\d+$/.test(p));
                            if (yearParam) {
                                timeFilter = { type: 'year', value: yearParam };
                            }
                        } else {
                            timeFilter = { type: 'year', value: yearMatch[2] };
                        }
                    }
                    // 解析 datetime BETWEEN ? AND ?
                    const betweenMatch = whereClause.match(/datetime\s+BETWEEN\s*\?\s+AND\s*\?/);
                    if (betweenMatch) {
                        const dateParams = params.filter(p => typeof p === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p));
                        if (dateParams.length >= 2) {
                            timeFilter = { type: 'range', start: dateParams[0], end: dateParams[1] };
                        }
                    }
                }
                
                
                let transactionsToProcess = this.data.transactions || [];
                
                // 应用时间筛选
                if (timeFilter) {
                    transactionsToProcess = transactionsToProcess.filter(t => {
                        const date = new Date(t.datetime);
                        if (timeFilter.type === 'range') {
                            return t.datetime && t.datetime >= timeFilter.start && t.datetime <= timeFilter.end;
                        } else if (timeFilter.type === 'month') {
                            const yearMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                            return yearMonth === timeFilter.value;
                        } else if (timeFilter.type === 'year') {
                            return date.getFullYear().toString() === timeFilter.value;
                        }
                        return true;
                    });
                }
                
                // 按分类分组统计
                const categoryStats = {};
                
                // 初始化所有分类
                this.data.categories.forEach(c => {
                    if (!filterType || c.type === filterType) {
                        categoryStats[c.id] = {
                            id: c.id,
                            name: c.name,
                            type: c.type,
                            parent_id: c.parent_id,
                            icon: c.icon,
                            color: c.color,
                            total: 0
                        };
                    }
                });
                
                // 统计交易 - 使用筛选后的数据集
                transactionsToProcess.forEach(t => {
                    if (!filterType || t.type === filterType) {
                        if (t.category_id && categoryStats[t.category_id]) {
                            // 有分类的交易，统计到对应分类
                            categoryStats[t.category_id].total += Math.abs(parseFloat(t.amount) || 0);
                        } else if (!t.category_id) {
                            // 没有分类的交易，创建一个"未分类"条目
                            const uncategorizedKey = `uncategorized_${t.type}`;
                            if (!categoryStats[uncategorizedKey]) {
                                categoryStats[uncategorizedKey] = {
                                    id: uncategorizedKey,
                                    name: '未分类',
                                    type: t.type,
                                    parent_id: null,
                                    icon: 'other',
                                    color: '#999999',
                                    total: 0
                                };
                            }
                            categoryStats[uncategorizedKey].total += Math.abs(parseFloat(t.amount) || 0);
                        }
                    }
                });
                
                
                // 转换为数组并按 total 降序排序
                const result = Object.values(categoryStats)
                    .filter(c => c.total > 0)
                    .sort((a, b) => b.total - a.total);
                
                
                return { values: result };
            } catch (error) {
                console.error('分类统计查询失败:', error);
                return { values: [] };
            }
        }
        
        // SELECT * FROM transactions
        if (lowerSql.startsWith('select * from transactions')) {
            // 解析 WHERE 条件
            const whereMatch = sql.match(/WHERE\s+(.+?)(?:ORDER|LIMIT|$)/i);
            const orderMatch = sql.match(/ORDER\s+BY\s+(.+?)(?:LIMIT|$)/i);
            const limitMatch = sql.match(/LIMIT\s+(\d+)/i);
            const offsetMatch = sql.match(/OFFSET\s+(\d+)/i);
            
            let result = [...this.data.transactions];
            
            // 先为交易数据添加分类名称和账户名称，确保后续 keyword 搜索可以匹配
            result = result.map(t => {
                const category = this.data.categories.find(c => c.id === t.category_id);
                const account = this.data.accounts.find(a => a.id === t.account_id);
                return {
                    ...t,
                    category_name: category ? category.name : (t.type === 'expense' ? '支出' : '收入'),
                    account_name: account ? account.name : '现金'
                };
            });
            
            // 应用 WHERE 条件
            // paramIndex 要在 WHERE 解析之外也能用：LIMIT ? / OFFSET ? 的占位符参数
            // 是按顺序排在 WHERE 参数后面的
            let paramIndex = 0;
            if (whereMatch) {
                const whereClause = whereMatch[1];
                
                // 根据 WHERE 子句中条件的顺序来提取对应的参数值
                // 这样可以确保参数与条件正确匹配
                const extractedValues = {};
                
                // 按 SQL 中条件出现的顺序提取参数值
                
                // 1. type = ?
                const typeMatchInWhere = whereClause.match(/\btype\s*=\s*\?/);
                if (typeMatchInWhere && paramIndex < params.length) {
                    extractedValues.type = params[paramIndex++];
                }
                
                // 2. category_id = ? (注意：不匹配 category_id IN (?,?,?))
                const categoryIdEqMatchInWhere = whereClause.match(/\bcategory_id\s*=\s*\?/);
                if (categoryIdEqMatchInWhere && paramIndex < params.length) {
                    extractedValues.category_id = params[paramIndex++];
                }
                
                // 2b. category_id IN (?,?,?) - 处理 IN 查询
                const categoryIdInMatchInWhere = whereClause.match(/\bcategory_id\s+IN\s*\(([^)]+)\)/);
                if (categoryIdInMatchInWhere && paramIndex < params.length) {
                    // 计算 IN 中有几个参数
                    const placeholderCount = (categoryIdInMatchInWhere[1].match(/\?/g) || []).length;
                    // 提取这些参数
                    extractedValues.category_id_in = [];
                    for (let i = 0; i < placeholderCount && paramIndex < params.length; i++) {
                        extractedValues.category_id_in.push(params[paramIndex++]);
                    }
                }
                
                // 3. parent_category_id = ?
                const parentCategoryIdMatchInWhere = whereClause.match(/\bparent_category_id\s*=\s*\?/);
                if (parentCategoryIdMatchInWhere && paramIndex < params.length) {
                    extractedValues.parent_category_id = params[paramIndex++];
                }
                
                // 4. account_id = ?
                const accountIdMatchInWhere = whereClause.match(/\baccount_id\s*=\s*\?/);
                if (accountIdMatchInWhere && paramIndex < params.length) {
                    extractedValues.account_id = params[paramIndex++];
                }
                
                // 5. strftime('%Y-%m', datetime) = ? 或 strftime('%Y', datetime) = ?
                // 先检查是否有 strftime 条件
                const strftimeMatchInWhere = whereClause.match(/strftime\(['"]%Y(?:-%m)?['"]\s*,\s*datetime\s*\)\s*=\s*\?/);
                if (strftimeMatchInWhere && paramIndex < params.length) {
                    // 检查是年月匹配还是年份匹配
                    const isYearOnly = whereClause.match(/strftime\(['"]%Y['"]\s*,\s*datetime\s*\)\s*=\s*\?/) && 
                                      !whereClause.includes('%Y-%m');
                    if (isYearOnly) {
                        extractedValues.year = String(params[paramIndex++]);
                    } else {
                        extractedValues.yearMonth = params[paramIndex++];
                    }
                }
                
                // 6. datetime BETWEEN ? AND ?
                // 必须排在关键字之前：参数是按「占位符出现的先后」依次消费的，而
                // request.js 拼 WHERE 时先写 datetime BETWEEN、后面才写 keyword，
                // 以前这里把 keyword 放在前面，一搜索就把两个日期参数当成了关键字、
                // 把 %关键字% 当成日期，结果是搜索恒为空
                const betweenMatchInWhere = whereClause.match(/\bdatetime\s+BETWEEN\s*\?\s+AND\s*\?/);
                if (betweenMatchInWhere && paramIndex + 1 < params.length) {
                    extractedValues.startDate = params[paramIndex++];
                    extractedValues.endDate = params[paramIndex++];
                }
                
                // 7. note LIKE ? (keyword 搜索，可能有 2 个或 4 个 LIKE 参数)
                const keywordMatchInWhere = whereClause.match(/\bnote\s+LIKE\s*\?/);
                if (keywordMatchInWhere && paramIndex < params.length) {
                    const keywordPattern1 = params[paramIndex++];
                    let extraLikeParams = 1;
                    while (paramIndex < params.length && typeof params[paramIndex] === 'string' && params[paramIndex].startsWith('%') && extraLikeParams < 4) {
                        paramIndex++;
                        extraLikeParams++;
                    }
                    // 下面过滤时是拿 t.note.toLowerCase() 去 includes 的，关键词也必须
                    // 先转小写，否则搜 "KFC" 永远搜不到备注里的 "kfc"（统计页那份实现
                    // 已经转过小写，这里是漏了的那个）
                    extractedValues.keyword = keywordPattern1.replace(/%/g, '').toLowerCase();
                }
                
                // 8. id = ? (用于 EditRecord 等页面加载单条记录)
                const idMatchInWhere = whereClause.match(/\bid\s*=\s*\?/);
                if (idMatchInWhere && paramIndex < params.length) {
                    extractedValues.id = params[paramIndex++];
                }
                
                
                // 应用筛选条件 - 使用外层的 result 变量
                // 注意：不要重新声明 result，直接修改外层的 result
                if (extractedValues.type !== undefined) {
                    result = result.filter(t => t.type === extractedValues.type);
                }
                
                if (extractedValues.category_id !== undefined) {
                    result = result.filter(t => t.category_id === extractedValues.category_id);
                }
                
                if (extractedValues.category_id_in !== undefined && extractedValues.category_id_in.length > 0) {
                    result = result.filter(t => extractedValues.category_id_in.includes(t.category_id));
                }
                
                if (extractedValues.parent_category_id !== undefined) {
                    result = result.filter(t => t.parent_category_id === extractedValues.parent_category_id);
                }
                
                // category_id IS NULL 没有占位符，单独处理：筛出「未分类」的历史流水
                if (/\bcategory_id\s+IS\s+NULL/i.test(whereClause)) {
                    result = result.filter(t => !t.category_id);
                }
                
                if (extractedValues.account_id !== undefined) {
                    result = result.filter(t => t.account_id === extractedValues.account_id);
                }
                
                if (extractedValues.id !== undefined) {
                    result = result.filter(t => t.id == extractedValues.id);
                }
                
                if (extractedValues.yearMonth !== undefined) {
                    result = result.filter(t => t.datetime && t.datetime.startsWith(extractedValues.yearMonth));
                }
                
                if (extractedValues.year !== undefined) {
                    result = result.filter(t => {
                        const tYear = new Date(t.datetime).getFullYear().toString();
                        return tYear === extractedValues.year;
                    });
                }
                
                if (extractedValues.keyword !== undefined) {
                    result = result.filter(t => 
                        (t.note && t.note.toLowerCase().includes(extractedValues.keyword)) ||
                        (t.category_name && t.category_name.toLowerCase().includes(extractedValues.keyword)) ||
                        (t.account_name && t.account_name.toLowerCase().includes(extractedValues.keyword)) ||
                        (t.amount != null && String(t.amount).includes(extractedValues.keyword))
                    );
                }
                
                if (extractedValues.startDate !== undefined && extractedValues.endDate !== undefined) {
                    result = result.filter(t => t.datetime >= extractedValues.startDate && t.datetime <= extractedValues.endDate);
                }
                
                // 解析 parent_category_id 条件 - 查找该一级分类下的所有二级分类的交易（硬编码 ID 的情况）
                const parentCategoryMatchHardcoded = whereClause.match(/parent_category_id\s*=\s*(\d+)/);
                if (parentCategoryMatchHardcoded) {
                    const parentCategoryId = parseInt(parentCategoryMatchHardcoded[1]);
                    const childCategoryIds = this.data.categories
                        .filter(c => c.parent_id === parentCategoryId)
                        .map(c => c.id);
                    result = result.filter(t => childCategoryIds.includes(t.category_id));
                }
            }
            
            // 应用 ORDER BY
            if (orderMatch) {
                const orderClause = orderMatch[1];
                if (orderClause.includes('datetime') && orderClause.includes('DESC')) {
                    result.sort((a, b) => new Date(b.datetime) - new Date(a.datetime));
                } else if (orderClause.includes('datetime') && orderClause.includes('ASC')) {
                    result.sort((a, b) => new Date(a.datetime) - new Date(b.datetime));
                }
            }
            
            // 应用 LIMIT 和 OFFSET
            // request.js 拼的是 `LIMIT ?` / `OFFSET ?`（占位符），只匹配字面数字会漏掉，
            // 分页就完全失效（每次都把符合条件的记录全查出来）。占位符参数排在 WHERE 参数之后
            let limit = limitMatch ? parseInt(limitMatch[1]) : undefined
            let offset = offsetMatch ? parseInt(offsetMatch[1]) : 0
            if (limit === undefined && /LIMIT\s*\?/i.test(sql) && paramIndex < params.length) {
                limit = parseInt(params[paramIndex++])
            }
            if (offsetMatch === null && /OFFSET\s*\?/i.test(sql) && paramIndex < params.length) {
                // 这里是最后一个消费 paramIndex 的地方，不需要再自增
                offset = parseInt(params[paramIndex])
            }
            
            if (limit !== undefined) {
                result = result.slice(offset, offset + limit);
            }
            
            
            return { values: result };
        }
        
        // 月度趋势查询：SELECT ... FROM transactions WHERE ... GROUP BY strftime('%Y', datetime), strftime('%m', datetime), type
        // 注意：这个检查必须在简单聚合查询之前，因为条件更具体
        // 严格匹配：必须包含 strftime('%Y', datetime) as year 和 strftime('%m', datetime) as month 在 SELECT 子句中
        const isMonthlyTrend = hasFromTable('transactions') && 
            lowerSql.includes('strftime(\'%y\', datetime) as year') && 
            lowerSql.includes('strftime(\'%m\', datetime) as month') &&
            lowerSql.includes('group by') && 
            lowerSql.includes('sum');
        
        if (isMonthlyTrend) {
            
            // 获取所有交易数据
            let transactions = [...this.data.transactions || []]
            
            // 先为交易数据添加分类名称和账户名称，确保 keyword 搜索可匹配
            transactions = transactions.map(t => {
                const category = this.data.categories.find(c => c.id === t.category_id);
                const account = this.data.accounts.find(a => a.id === t.account_id);
                return {
                    ...t,
                    category_name: category ? category.name : (t.type === 'expense' ? '支出' : '收入'),
                    account_name: account ? account.name : '现金'
                };
            });
            
            // 解析 WHERE 条件（使用 [\s\S] 匹配包括换行符的所有字符）
            const whereMatch = sql.match(/WHERE\s+([\s\S]+?)\s+GROUP\s+BY/i);
            if (whereMatch) {
                const whereClause = whereMatch[1];
                
                // 处理 date(?, '-5 months') 类型的参数
                let processedParams = [];
                let paramIndex = 0;
                
                // 检查是否有 date 函数，需要特殊处理
                if (whereClause.includes('date(?,')) {
                    // 提取日期计算逻辑
                    const dateMatch = whereClause.match(/date\(\?,\s*['"](-?\d+)\s*months?['"]\)/);
                    if (dateMatch && params.length > 0) {
                        const monthsOffset = parseInt(dateMatch[1]);
                        // 将 '2026-04' 格式转换为 '2026-04-01'
                        const baseDateStr = params[0].length === 7 ? params[0] + '-01' : params[0];
                        const baseDate = new Date(baseDateStr);
                        baseDate.setMonth(baseDate.getMonth() + monthsOffset);
                        const calculatedDate = baseDate.toISOString().split('T')[0];
                        processedParams.push(calculatedDate);
                        paramIndex++;
                    }
                }
                
                // 复制剩余参数
                for (let i = paramIndex; i < params.length; i++) {
                    processedParams.push(params[i]);
                }
                
                // 按条件顺序依次应用筛选
                let procIndex = 0;
                
                // 解析 >= date 条件
                if (whereClause.includes("strftime('%Y-%m', datetime) >= ?")) {
                    const startDate = processedParams[procIndex++];
                    // 比较年月部分
                    transactions = transactions.filter(t => {
                        if (!t.datetime) return false;
                        const tYearMonth = t.datetime.substring(0, 7); // 提取 '2026-04'
                        return tYearMonth >= startDate;
                    });
                }
                
                // 解析 <= 条件
                if (whereClause.includes("strftime('%Y-%m', datetime) <= ?")) {
                    const endDate = processedParams[procIndex++];
                    // 比较年月部分
                    transactions = transactions.filter(t => {
                        if (!t.datetime) return false;
                        const tYearMonth = t.datetime.substring(0, 7); // 提取 '2026-04'
                        return tYearMonth <= endDate;
                    });
                }
                
                // 解析 type 条件
                if (whereClause.includes('type = ?')) {
                    const type = processedParams[procIndex++];
                    transactions = transactions.filter(t => t.type === type);
                }
                
                // 解析年月条件（这两条是 procIndex 的最后消费点，之后不再自增）
                if (whereClause.includes("strftime('%Y-%m', datetime) = ?")) {
                    const yearMonth = processedParams[procIndex];
                    transactions = transactions.filter(t => t.datetime && t.datetime.startsWith(yearMonth));
                } else if (whereClause.includes("strftime('%Y', datetime) = ?")) {
                    const year = processedParams[procIndex];
                    transactions = transactions.filter(t => t.datetime && t.datetime.startsWith(String(year)));
                }
            }
            
            
            // 按年月和 type 分组统计
            const monthlyStats = {}
            
            transactions.forEach(t => {
                const date = new Date(t.datetime)
                const year = date.getFullYear().toString()
                const month = String(date.getMonth() + 1).padStart(2, '0')
                const key = `${year}-${month}-${t.type}`
                
                if (!monthlyStats[key]) {
                    monthlyStats[key] = {
                        year: year,
                        month: month,
                        type: t.type,
                        total: 0
                    }
                }
                
                monthlyStats[key].total += Math.abs(parseFloat(t.amount) || 0)
            })
            
            const result = Object.values(monthlyStats)
            
            return { values: result }
        }
        
        // SELECT type, SUM(amount) as total FROM transactions ... GROUP BY type (统计查询)
        if (hasFromTable('transactions') && lowerSql.includes('sum') && lowerSql.includes('group by')) {
            
            // 获取所有交易数据
            let transactions = [...this.data.transactions || []]
            
            // 解析 WHERE 条件
            const whereMatch = sql.match(/WHERE\s+(.+?)\s+GROUP\s+BY/i);
            if (whereMatch) {
                const whereClause = whereMatch[1];
                
                // 处理参数，构建 processedParams 数组
                let processedParams = [];
                let paramIndex = 0;
                
                // 按 WHERE 子句中的实际顺序解析参数
                // 构建条件解析顺序映射 (注意检测顺序，避免 parent_category_id 被误判为 category_id)
                const conditionOrder = [];
                
                
                // 使用正则表达式精确匹配，避免 parent_category_id 被误判为 category_id
                const hasType = whereClause.match(/\btype\s*=\s*\?/);
                const hasParentCategory = whereClause.match(/\bparent_category_id\s*=\s*\?/);
                const hasCategory = whereClause.match(/\bcategory_id\s*=\s*\?/);
                // category_id IN (?,?,?) —— 筛某个一级分类时要把它自己和它的二级分类一起算上
                const hasCategoryIn = whereClause.match(/\bcategory_id\s+IN\s*\(([^)]+)\)/);
                
                
                // 注意：这里必须严格按 WHERE 里条件的先后顺序 push，
                // 因为下面 forEach 是拿 params[paramIndex++] 按顺序取的。
                // 漏掉任何一个带占位符的条件，后面的参数就会整体错位
                // （曾经因为漏了 category_id IN，导致日期范围拿到分类 ID，统计结果恒为 0）
                if (hasType) conditionOrder.push('type');
                if (hasParentCategory) conditionOrder.push('parent_category_id');
                else if (hasCategory) conditionOrder.push('category_id');
                else if (hasCategoryIn) conditionOrder.push('categoryIn');
                if (whereClause.includes("strftime('%Y-%m', datetime) = ?")) conditionOrder.push('yearMonth');
                if (whereClause.includes("strftime('%Y', datetime) = ?")) conditionOrder.push('year');
                // 日期范围必须排在关键字之前：request.js 的 WHERE 就是这个顺序，
                // 反过来会让日期参数和 %关键字% 互换，搜索时统计恒为 0
                if (whereClause.includes('datetime BETWEEN ? AND ?')) conditionOrder.push('dateRange');
                if (whereClause.includes('note LIKE ?')) conditionOrder.push('keyword');
                
                
                // 按顺序解析每个条件
                conditionOrder.forEach(condition => {
                    const param = params[paramIndex++];
                    processedParams.push(param);
                    
                    switch(condition) {
                        case 'type':
                            transactions = transactions.filter(t => t.type === param);
                            break;
                        case 'category_id':
                            transactions = transactions.filter(t => t.category_id === param);
                            break;
                        case 'parent_category_id': {
                            // 找到该一级分类下的所有二级分类
                            const childCategoryIds = this.data.categories
                                .filter(c => c.parent_id === param)
                                .map(c => c.id);
                            transactions = transactions.filter(t => childCategoryIds.includes(t.category_id));
                            break;
                        }
                        case 'categoryIn': {
                            // IN 里有几个占位符就要吃掉几个参数，否则后面的日期范围会错位
                            const placeholderCount = (hasCategoryIn[1].match(/\?/g) || []).length;
                            const categoryIds = [param];
                            for (let i = 1; i < placeholderCount; i++) {
                                const next = params[paramIndex++];
                                processedParams.push(next);
                                categoryIds.push(next);
                            }
                            transactions = transactions.filter(t => categoryIds.includes(t.category_id));
                            break;
                        }
                        case 'yearMonth':
                            transactions = transactions.filter(t => t.datetime && t.datetime.startsWith(param));
                            break;
                        case 'year':
                            transactions = transactions.filter(t => t.datetime && t.datetime.startsWith(String(param)));
                            break;
                        case 'keyword':
                            if (param) {
                                const keyword = param.replace(/%/g, '');
                                const kw = keyword.toLowerCase();
                                // 这里是原始流水记录，没有 category_name / account_name
                                // （那是查询时 join 出来的）。只比 note 的话，按分类名或账户名
                                // 搜出来的记录会被统计漏掉，列表有数据、顶部汇总却是 0
                                const catNames = new Map((this.data.categories || []).map(c => [Number(c.id), c.name]));
                                const accNames = new Map((this.data.accounts || []).map(a => [Number(a.id), a.name]));
                                transactions = transactions.filter(t => 
                                    (t.note && t.note.toLowerCase().includes(kw)) ||
                                    ((catNames.get(Number(t.category_id)) || '').toLowerCase().includes(kw)) ||
                                    ((accNames.get(Number(t.account_id)) || '').toLowerCase().includes(kw)) ||
                                    (t.amount != null && String(t.amount).includes(keyword))
                                );
                            }
                            break;
                        case 'dateRange': {
                            const endDate = params[paramIndex++];
                            processedParams.push(endDate);
                            transactions = transactions.filter(t => 
                                t.datetime && t.datetime >= param && t.datetime <= endDate
                            );
                            break;
                        }
                    }
                });
                
                // category_id IS NULL 没有占位符，不参与上面的参数顺序解析，单独筛
                if (/\bcategory_id\s+IS\s+NULL/i.test(whereClause)) {
                    transactions = transactions.filter(t => !t.category_id);
                }
            }
            
            
            // 按 type 分组统计
            const stats = {
                income: 0,
                expense: 0
            }
            
            transactions.forEach(t => {
                const amount = Math.abs(parseFloat(t.amount) || 0)
                if (t.type === 'income') {
                    stats.income += amount
                } else if (t.type === 'expense') {
                    stats.expense += amount
                }
            })
            
            
            // 返回格式化为 SQL 查询结果
            const result = []
            if (stats.income > 0) {
                result.push({ type: 'income', total: stats.income })
            }
            if (stats.expense > 0) {
                result.push({ type: 'expense', total: stats.expense })
            }
            
            return { values: result }
        }
        
        // SELECT * FROM categories
        if (lowerSql.startsWith('select * from categories')) {
            let result = [...this.data.categories];
            
            // 解析 WHERE 条件
            const whereMatch = sql.match(/WHERE\s+(.+?)(?:ORDER|LIMIT|$)/i);
            if (whereMatch) {
                const whereClause = whereMatch[1];
                
                // 解析 id = ? 条件
                const idMatch = whereClause.match(/\bid\s*=\s*\?/);
                if (idMatch && params && params.length > 0) {
                    const idParam = params[0];
                    result = result.filter(c => c.id == idParam);
                }
                
                // 解析 type 条件
                const typeMatch = whereClause.match(/type\s*=\s*['"](\w+)['"]/);
                if (typeMatch) {
                    result = result.filter(c => c.type === typeMatch[1]);
                }
                
                // 解析 parent_id 条件（不区分大小写）
                const lowerWhereClause = whereClause.toLowerCase();
                if (lowerWhereClause.includes('parent_id is null')) {
                    result = result.filter(c => c.parent_id === null);
                }
            }
            
            // 解析 ORDER BY
            const orderMatch = sql.match(/ORDER\s+BY\s+(.+?)(?:LIMIT|$)/i);
            if (orderMatch) {
                const orderClause = orderMatch[1];
                if (orderClause.includes('sort_order')) {
                    result.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
                }
            }
            
            return { values: result };
        }
        
        // SELECT * FROM accounts
        if (lowerSql.startsWith('select * from accounts')) {
            let result = [...this.data.accounts];
            
            // 解析 WHERE 条件
            const whereMatch = sql.match(/WHERE\s+(.+?)(?:ORDER|LIMIT|$)/i);
            if (whereMatch) {
                const whereClause = whereMatch[1];
                
                // 解析 id = ? 条件
                const idMatch = whereClause.match(/\bid\s*=\s*\?/);
                if (idMatch && params && params.length > 0) {
                    const idParam = params[0];
                    result = result.filter(a => a.id == idParam);
                }
            }
            
            // 解析 ORDER BY
            const orderMatch = sql.match(/ORDER\s+BY\s+(.+?)(?:LIMIT|$)/i);
            if (orderMatch) {
                const orderClause = orderMatch[1];
                if (orderClause.includes('sort_order')) {
                    result.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
                }
            }
            
            return { values: result };
        }
        
        throw unsupportedSql('query', sql);
    }

    /**
     * 执行更新操作 (INSERT, UPDATE, DELETE)
     */
    async execute(sql, params = []) {
        if (!this.initialized) {
            throw new Error('数据库未初始化');
        }

        const lowerSql = sql.toLowerCase().trim();
        
        // INSERT INTO transactions
        if (lowerSql.startsWith('insert into transactions')) {
            const id = ++this._maxTxId;
            
            // params 现在是值数组而不是对象数组
            // INSERT INTO transactions (type, amount, category_id, account_id, note, datetime, installment_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            const transaction = {
                id,
                type: params[0],
                amount: params[1],
                category_id: params[2],
                account_id: params[3],
                note: params[4],
                datetime: params[5],
                installment_id: params[6] || null,
                created_at: params[7],
                updated_at: params[8]
            };
            
            this.data.transactions.push(transaction);
            await this.save();
            
            return { insertId: id };
        }
        
        // INSERT INTO categories
        if (lowerSql.startsWith('insert into categories')) {
            const id = ++this._maxCatId;
            
            // params 现在是值数组
            // INSERT INTO categories (name, type, parent_id, icon, custom_icon, color, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            const category = {
                id,
                name: params[0],
                type: params[1],
                parent_id: params[2],
                icon: params[3],
                custom_icon: params[4] || '',
                color: params[5],
                sort_order: params[6],
                created_at: params[7],
                updated_at: params[8]
            };
            
            this.data.categories.push(category);
            await this.save();
            
            return { insertId: id };
        }
        
        // INSERT INTO accounts
        if (lowerSql.startsWith('insert into accounts')) {
            const id = ++this._maxAccId;
            
            // params 现在是值数组
            // INSERT INTO accounts (name, type, balance, icon, custom_icon, billing_cycle_start, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)
            const account = {
                id,
                name: params[0],
                type: params[1],
                balance: params[2],
                icon: params[3],
                custom_icon: params[4] || '',
                billing_cycle_start: params[5],
                sort_order: params[6]
            };
            
            
            this.data.accounts.push(account);
            await this.save();
            
            return { insertId: id };
        }
        
        // UPDATE transactions
        if (lowerSql.startsWith('update transactions')) {
            
            // 修改正则表达式：匹配 WHERE id = ? 格式 (支持参数占位符)
            const whereMatch = sql.match(/WHERE\s+id\s*=\s*\?/i);
            
            if (whereMatch) {
                // ID 是 params 中的最后一个参数
                const id = params[params.length - 1];
                const index = this.data.transactions.findIndex(t => t.id === id);
                
                if (index !== -1) {
                    // 解析 SQL 中的字段顺序，按顺序映射 params 到字段名
                    const setMatch = sql.match(/SET\s+(.+?)\s+WHERE/i);
                    if (setMatch) {
                        const setClause = setMatch[1];
                        
                        // 分割字段
                        const setParts = setClause.split(',');
                        
                        const fieldNames = setParts.map(s => {
                            const fieldName = s.trim().split('=')[0].trim();
                            return fieldName
                        });
                        
                        const updates = {};
                        fieldNames.forEach((field, idx) => {
                            if (params[idx] !== undefined) {
                                updates[field] = params[idx];
                            }
                        });
                        
                        this.data.transactions[index] = {
                            ...this.data.transactions[index],
                            ...updates
                        };
                        
                        
                        await this.save();
                        return { rowsAffected: 1 };
                    } else {
                        throw unsupportedSql('execute', sql)
                    }
                } else {
                    // 目标记录不存在，0 行是正常语义（例如刚被别处删掉）
                    console.warn('[LocalDB] 未找到交易记录:', id)
                }
            } else {
                throw unsupportedSql('execute', sql)
            }
            
            return { rowsAffected: 0 };
        }
        
        // DELETE FROM transactions
        if (lowerSql.startsWith('delete from transactions')) {
            // 支持两种格式：参数化查询和字面量
            const paramMatch = sql.match(/WHERE\s+id\s*=\s*\?/i);
            const literalMatch = sql.match(/WHERE\s+id\s*=\s*(\d+)/i);
            
            let id;
            if (paramMatch) {
                id = params[0];
            } else if (literalMatch) {
                id = parseInt(literalMatch[1]);
            }
            
            if (id !== undefined) {
                const index = this.data.transactions.findIndex(t => t.id === id);
                
                if (index !== -1) {
                    this.data.transactions.splice(index, 1);
                    await this.save();
                    return { rowsAffected: 1 };
                }
            }
            
            return { rowsAffected: 0 };
        }
        
        // DELETE FROM categories
        if (lowerSql.startsWith('delete from categories')) {
            // 支持两种格式：参数化查询和字面量
            const paramMatch = sql.match(/WHERE\s+id\s*=\s*\?/i);
            const literalMatch = sql.match(/WHERE\s+id\s*=\s*(\d+)/i);
            
            let id;
            if (paramMatch) {
                id = params[0];
            } else if (literalMatch) {
                id = parseInt(literalMatch[1]);
            }
            
            if (id !== undefined) {
                const index = this.data.categories.findIndex(c => c.id === id);
                
                if (index !== -1) {
                    this.data.categories.splice(index, 1);
                    await this.save();
                    return { rowsAffected: 1 };
                }
            }
            
            return { rowsAffected: 0 };
        }
        
        // UPDATE categories
        if (lowerSql.startsWith('update categories')) {
            // 从 SQL 中提取硬编码 id (格式: WHERE id = 123)
            const whereMatchHardcoded = sql.match(/where\s+id\s*=\s*(\d+)/i);
            
            let id = null;
            
            if (whereMatchHardcoded) {
                // 硬编码 id
                id = parseInt(whereMatchHardcoded[1]);
            } else if (params && params.length > 0) {
                // 参数化 SQL: WHERE id = ?
                // ID 是 params 中的最后一个参数
                id = params[params.length - 1];
            }
            
            
            if (id !== null && id !== undefined) {
                const index = this.data.categories.findIndex(c => c.id === id);
                
                if (index !== -1) {
                    const setMatch = sql.match(/SET\s+(.+?)\s+WHERE/i);
                    if (setMatch) {
                        const setClause = setMatch[1];
                        const fieldNames = setClause.split(',').map(s => s.trim().split('=')[0].trim());
                        
                        const updates = {};
                        fieldNames.forEach((field, idx) => {
                            if (params[idx] !== undefined) {
                                updates[field] = params[idx];
                            }
                        });
                        
                        this.data.categories[index] = {
                            ...this.data.categories[index],
                            ...updates
                        };
                        await this.save();
                        return { rowsAffected: 1 };
                    } else {
                        throw unsupportedSql('execute', sql);
                    }
                } else {
                    console.warn('[LocalDB] 分类更新：找不到 id', id);
                }
            } else {
                throw unsupportedSql('execute', sql);
            }
            
            return { rowsAffected: 0 };
        }
        
        // UPDATE accounts
        if (lowerSql.startsWith('update accounts')) {
            
            // 匹配 WHERE id = ? 格式 (支持参数占位符)
            const whereMatch = sql.match(/WHERE\s+id\s*=\s*\?/i);
            
            if (whereMatch) {
                // ID 是 params 中的最后一个参数
                const id = params[params.length - 1];
                const index = this.data.accounts.findIndex(a => a.id === id);
                
                if (index !== -1) {
                    // 解析 SQL 中的字段顺序，按顺序映射 params 到字段名
                    const setMatch = sql.match(/SET\s+(.+?)\s+WHERE/i);
                    if (setMatch) {
                        const setClause = setMatch[1];
                        const fieldNames = setClause.split(',').map(s => s.trim().split('=')[0].trim());
                        
                        const updates = {};
                        fieldNames.forEach((field, idx) => {
                            if (params[idx] !== undefined) {
                                updates[field] = params[idx];
                            }
                        });
                        
                        this.data.accounts[index] = {
                            ...this.data.accounts[index],
                            ...updates
                        };
                        
                        
                        await this.save();
                        return { rowsAffected: 1 };
                    } else {
                        throw unsupportedSql('execute', sql)
                    }
                } else {
                    console.warn('[LocalDB] 未找到账户记录:', id)
                }
            } else {
                throw unsupportedSql('execute', sql)
            }
            
            return { rowsAffected: 0 };
        }
        
        // DELETE FROM accounts
        if (lowerSql.startsWith('delete from accounts')) {
            // 支持两种格式：
            // 1. WHERE id = ? (参数化查询)
            // 2. WHERE id = 4 (字面量)
            let id;
            if (sql.match(/WHERE\s+id\s*=\s*\?/i)) {
                // 参数化查询，从 params 中获取 ID
                id = params[0];
            } else {
                // 字面量查询，从 SQL 中提取 ID
                const literalMatch = sql.match(/WHERE\s+id\s*=\s*(\d+)/i);
                if (literalMatch) {
                    id = parseInt(literalMatch[1]);
                }
            }
            
            if (id !== undefined) {
                const index = this.data.accounts.findIndex(a => a.id === id);
                
                if (index !== -1) {
                    this.data.accounts.splice(index, 1);
                    await this.save();
                    return { rowsAffected: 1 };
                }
            }
            
            return { rowsAffected: 0 };
        }

        throw unsupportedSql('execute', sql);
    }

    /**
     * 带锁的保存（外部调用入口，串行化所有写操作）
     */
    async save() {
        const currentLock = this._writeLock;
        let releaseLock;
        this._writeLock = new Promise(resolve => { releaseLock = resolve; });
        try {
            await currentLock;
        } catch (e) { /* 上一个写入失败不应阻塞当前 */ }
        try {
            await this._doSave();
        } finally {
            releaseLock();
        }
    }

    /**
     * 内部直接保存（不加锁，仅供 init/importData 等已管理流程的方法调用）
     */
    async _saveInternal() {
        await this._doSave();
    }

    async _doSave() {
        if (this._batchMode) {
            this._dirty = true;
            return;
        }
        try {
            const json = JSON.stringify(this.data);
            // 体积拦截在 dbStorage 里：只有 localStorage 回退路径有 5MB 硬上限，
            // IndexedDB 没有这个量级的问题
            await writeRaw(json);
            this._dirty = false;
            this._mirrorLater(json);
        } catch (error) {
            this._dirty = true;
            await this._rollbackToLastSaved();
            if (error.name === 'QuotaExceededError' || error.message.includes('quota') || error.message.includes('存储空间不足')) {
                console.error('[LocalDB] 存储配额已满！数据量过大，请导出备份后清理旧数据');
                throw new Error('存储空间不足，请导出备份后清理旧数据');
            } else {
                console.error('[LocalDB] 保存失败:', error);
                throw error;
            }
        }
    }

    /**
     * 刚落盘的这份数据在原生端再镜像一份（浏览器端什么都不做）。
     *
     * 不 await、不抛错：存储里那份才是主库，镜像只是"另一份"，
     * 它的问题不该影响正在进行的保存。
     */
    _mirrorLater(json) {
        import('./backup.js')
            .then(({ backupService }) => backupService.scheduleMirror(json))
            .catch(() => {});
    }

    /**
     * 落盘失败时把内存回滚到上一次成功写入的状态（直接从存储里读回，
     * 不用额外缓存整份数据）。
     *
     * 不回滚的话，界面会继续显示一条其实没存下来的记录：用户只看到一句
     * 「保存失败」，列表里那条却还在，重启后凭空消失。
     */
    async _rollbackToLastSaved() {
        try {
            const stored = await readRaw();
            if (!stored) return;
            this.data = JSON.parse(stored);
            this._recalcMaxIds();
        } catch (e) {
            console.error('[LocalDB] 回滚到上次落盘状态失败:', e);
        }
    }

    beginBatch() {
        this._batchMode = true;
        this._dirty = false;
        this._batchSnapshot = JSON.parse(JSON.stringify(this.data));
    }

    async endBatch() {
        this._batchMode = false;
        if (this._dirty) {
            try {
                await this.save();
            } catch (error) {
                this.data = this._batchSnapshot;
                this._recalcMaxIds();
                this._batchSnapshot = null;
                console.error('[LocalDB] batch 保存失败，已回滚到操作前状态:', error.message);
                throw error;
            }
        }
        this._batchSnapshot = null;
    }

    async flushBatch() {
        if (this._dirty) {
            this._batchMode = false;
            await this.save();
            this._batchMode = true;
            this._dirty = false;
        }
    }

    /**
     * 清空所有数据
     */
    async clear() {
        this.data = {
            categories: [],
            accounts: [],
            transactions: []
        };
        this._maxTxId = 0;
        this._maxCatId = 0;
        this._maxAccId = 0;
        await this._saveInternal();
    }

    /**
     * 导出所有数据
     */
    exportData() {
        return JSON.parse(JSON.stringify(this.data));
    }

    /**
     * 导入数据
     */
    async importData(data) {
        this._batchMode = false;
        this._dirty = false;

        const oldSnapshot = JSON.parse(JSON.stringify(this.data));
        const oldMaxTxId = this._maxTxId;
        const oldMaxCatId = this._maxCatId;
        const oldMaxAccId = this._maxAccId;

        this.data = JSON.parse(JSON.stringify(data));
        if (!this.data.accounts) this.data.accounts = [];
        if (!this.data.categories) this.data.categories = [];
        if (!this.data.transactions) this.data.transactions = [];
        this.data.accounts.forEach(account => {
            if (!account.icon && account.icon_key) {
                account.icon = account.icon_key;
            }
            if (!account.custom_icon) {
                account.custom_icon = '';
            }
        });
        this.data.categories.forEach(category => {
            if (!category.custom_icon) {
                category.custom_icon = '';
            }
            if (!category.icon && category.icon_key) {
                category.icon = category.icon_key;
            }
        });
        // 恢复旧备份时也顺手做同样的整理，避免把已经合并好/换好图标的分类又带回去
        this._mergeDuplicateTransitCategories();
        this._mergeSmokeTeaIntoDrink();
        this._applyCustomCategoryIcons();
        this.data._schemaVersion = this._schemaVersion;
        this._recalcMaxIds();

        const txCount = this.data.transactions ? this.data.transactions.length : 0;
        const catCount = this.data.categories ? this.data.categories.length : 0;
        const accCount = this.data.accounts ? this.data.accounts.length : 0;

        try {
            await this._saveInternal();
        } catch (saveErr) {
            console.error('[LocalDB] importData save 失败，回滚数据:', saveErr);
            this.data = oldSnapshot;
            this._maxTxId = oldMaxTxId;
            this._maxCatId = oldMaxCatId;
            this._maxAccId = oldMaxAccId;
            throw new Error('数据写入失败：' + saveErr.message + '\n请尝试清理存储空间后重试');
        }

        const stored = await readRaw();
        if (!stored) {
            this.data = oldSnapshot;
            this._maxTxId = oldMaxTxId;
            this._maxCatId = oldMaxCatId;
            this._maxAccId = oldMaxAccId;
            throw new Error('数据写入验证失败：回读存储为空');
        }
        let verifyData;
        try {
            verifyData = JSON.parse(stored);
        } catch (parseErr) {
            this.data = oldSnapshot;
            this._maxTxId = oldMaxTxId;
            this._maxCatId = oldMaxCatId;
            this._maxAccId = oldMaxAccId;
            throw new Error('数据写入验证失败：写入的数据无法解析');
        }
        const vTx = (verifyData.transactions || []).length;
        const vCat = (verifyData.categories || []).length;
        const vAcc = (verifyData.accounts || []).length;
        if (vTx !== txCount || vCat !== catCount || vAcc !== accCount) {
            this.data = oldSnapshot;
            this._maxTxId = oldMaxTxId;
            this._maxCatId = oldMaxCatId;
            this._maxAccId = oldMaxAccId;
            throw new Error('数据写入验证失败：预期' + txCount + '条交易，实际' + vTx + '条');
        }
    }

    async reload() {
        const stored = await readRaw();
        if (!stored) {
            console.warn('[LocalDB] reload: 存储为空，使用默认数据');
            this.data = { categories: [], accounts: [], transactions: [] };
            this._maxTxId = 0;
            this._maxCatId = 0;
            this._maxAccId = 0;
            return { success: false, message: '无数据' };
        }
        try {
            this.data = JSON.parse(stored);
            this._recalcMaxIds();
            const txCount = this.data.transactions ? this.data.transactions.length : 0;
            const catCount = this.data.categories ? this.data.categories.length : 0;
            const accCount = this.data.accounts ? this.data.accounts.length : 0;
            return { success: true, count: txCount + catCount + accCount };
        } catch (error) {
            console.error('[LocalDB] reload 解析失败:', error);
            const backupKey = 'goldwise_data_backup_reload_' + Date.now();
            try {
                localStorage.setItem(backupKey, stored);
            } catch (e) { /* ignore */ }
            return { success: false, message: '数据解析失败，已备份损坏数据' };
        }
    }

    /**
     * 一级分类只做分组用，流水必须挂在二级分类上。
     * 历史数据里有一批流水直接挂在一级分类上（例如「其他支出」下曾经挂着几百笔），
     * 这里把它们下沉到同名的二级分类；没有同名二级分类就补一个，
     * 保证记账页（只能选二级分类）和统计页看到的是同一份数据。
     * @returns {number} 被改写的流水条数
     */
    _demoteTopLevelTransactions() {
        const categories = this.data.categories || [];
        const transactions = this.data.transactions || [];
        if (categories.length === 0 || transactions.length === 0) {
            return 0;
        }

        const isTopLevel = (c) => c.parent_id === null || c.parent_id === undefined || c.parent_id === 0;
        const topIds = new Set(categories.filter(isTopLevel).map(c => Number(c.id)));
        if (topIds.size === 0) {
            return 0;
        }

        const orphan = transactions.filter(t => topIds.has(Number(t.category_id)));
        if (orphan.length === 0) {
            return 0;
        }

        let nextId = categories.reduce((max, c) => Math.max(max, Number(c.id) || 0), 0);
        let moved = 0;

        topIds.forEach((parentId) => {
            const list = orphan.filter(t => Number(t.category_id) === parentId);
            if (list.length === 0) return;

            const parent = categories.find(c => Number(c.id) === parentId);
            if (!parent) return;

            // 已经有同名二级分类就复用，避免重复建
            let child = categories.find(c => Number(c.parent_id) === parentId && c.name === parent.name);
            if (!child) {
                child = {
                    id: ++nextId,
                    name: parent.name,
                    type: parent.type,
                    parent_id: parentId,
                    icon: parent.icon || 'other',
                    custom_icon: parent.custom_icon || '',
                    color: parent.color || '#999999',
                    sort_order: (Number(parent.sort_order) || 0) + 1
                };
                categories.push(child);
            }

            list.forEach(t => { t.category_id = child.id; moved++; });
        });

        return moved;
    }

    /**
     * 合并「公共交通」下重复的两个二级分类。
     *
     * 早期一次迁移把挂在一级分类「公共交通」上的旧流水，自动下沉成了同名的二级分类
     * 「公共交通」；后来用户实际记账选的是默认的二级分类「公交地铁」，于是同一组里
     * 同时存在「公交地铁」（新流水）和「公共交通」（2015~2025 的历史流水）。
     * 这里把旧流水的 category_id 全部改到「公交地铁」上，再删掉重复的那个分类；
     * 流水只改归属、不删记录。已合并过的数据不会命中条件，重复执行是幂等的。
     *
     * @returns {number} 被改归属的流水条数；没有可合并的分类时返回 0
     */
    _mergeDuplicateTransitCategories() {
        const categories = this.data.categories || [];
        const transactions = this.data.transactions || [];
        if (categories.length === 0) return 0;

        const isTopLevel = (c) => c.parent_id === null || c.parent_id === undefined || c.parent_id === 0;
        const parent = categories.find(c => isTopLevel(c) && c.type === 'expense' && c.name === '公共交通');
        if (!parent) return 0;

        const siblings = categories.filter(c => Number(c.parent_id) === Number(parent.id) && c.type === 'expense');
        const target = siblings.find(c => c.name === '公交地铁');
        const legacy = siblings.find(c => c.name === '公共交通');
        if (!target || !legacy || Number(target.id) === Number(legacy.id)) return 0;

        let moved = 0;
        for (const t of transactions) {
            if (Number(t.category_id) === Number(legacy.id)) {
                t.category_id = target.id;
                moved++;
            }
        }
        this.data.categories = categories.filter(c => Number(c.id) !== Number(legacy.id));
        console.log(`[LocalDB] 已合并重复分类「公共交通」→「公交地铁」，转移流水 ${moved} 条`);
        return moved;
    }

    /**
     * 把「烟酒茶」并入内置的「饮料」。
     *
     * 2026-09-18 用户把「烟酒茶」单独拆成了一个二级分类（挂在「餐饮美食」下，和「饮料」同级），
     * 后来希望只保留「饮料」，把烟酒茶的记录全部归到饮料下。
     * 这里只改流水的 category_id 并删掉「烟酒茶」分类本身，流水一条不删、金额/备注/时间原样保留。
     * 只有在「饮料」和「烟酒茶」同时存在时才合并，重复执行是幂等的。
     *
     * @returns {number} 被改归属的流水条数；条件不满足时返回 0
     */
    _mergeSmokeTeaIntoDrink() {
        const categories = this.data.categories || [];
        const transactions = this.data.transactions || [];
        if (categories.length === 0) return 0;

        const isTopLevel = (c) => c.parent_id === null || c.parent_id === undefined || c.parent_id === 0;
        const parent = categories.find(c => isTopLevel(c) && c.type === 'expense' && c.name === '餐饮美食');
        const siblings = parent
            ? categories.filter(c => Number(c.parent_id) === Number(parent.id) && c.type === 'expense')
            : categories.filter(c => c.type === 'expense');
        const target = siblings.find(c => c.name === '饮料');
        const source = siblings.find(c => c.name === '烟酒茶');
        if (!target || !source || Number(target.id) === Number(source.id)) return 0;

        let moved = 0;
        for (const t of transactions) {
            if (Number(t.category_id) === Number(source.id)) {
                t.category_id = target.id;
                moved++;
            }
        }
        // 万一「烟酒茶」下还建过子分类，一并挂到「饮料」下，避免变成孤儿
        for (const c of categories) {
            if (Number(c.parent_id) === Number(source.id)) {
                c.parent_id = target.id;
            }
        }
        this.data.categories = categories.filter(c => Number(c.id) !== Number(source.id));
        console.log(`[LocalDB] 已合并分类「烟酒茶」→「饮料」，转移流水 ${moved} 条`);
        return moved;
    }

    /**
     * 给用户手动新增的部分分类换上新设计的 2D 扁平图标（v2.0）。
     *
     * 只按「分类名 + 类型 + 所属父分类」精确命中，不认识的分类一律不动；
     * 用户自己上传过 custom_icon 的分类也跳过（自传图标优先）。
     * 罚款/教育学习/飞机/租房/火车/游戏 这 6 项继续沿用原图标，不在此列表中。
     *
     * @returns {number} 被更新图标的分类数
     */
    _applyCustomCategoryIcons() {
        const categories = this.data.categories || [];
        if (categories.length === 0) return 0;

        const isTopLevel = (c) => c.parent_id === null || c.parent_id === undefined || c.parent_id === 0;
        const rules = [
            // parents 同时列出改名前后的一级分类名：老用户库里是「数码电器/休闲娱乐」，
            // v2.1 全新安装的库（以及恢复其备份时）是「家用电器/休闲玩乐」
            { name: 'token', type: 'expense', parents: ['数码电器', '家用电器'], icon: 'token' },
            { name: '车险', type: 'expense', parent: '私家车', icon: 'car_insurance' },
            { name: '其他', type: 'income', parent: '其他收入', icon: 'other_income' },
            { name: '汽车用品', type: 'expense', parent: '私家车', icon: 'car_accessories' },
            { name: '其他支出', type: 'expense', top: true, icon: 'other_expense' },
            { name: '培训进修', type: 'expense', parent: '教育学习', icon: 'training' },
            { name: '医保', type: 'income', top: true, icon: 'medical_insurance' },
            { name: '意外保险', type: 'income', top: true, icon: 'accident_insurance' },
            { name: '酒店', type: 'expense', parents: ['休闲娱乐', '休闲玩乐'], icon: 'hotel' },
            { name: '高速费', type: 'expense', parent: '私家车', icon: 'highway_toll' }
        ];

        let changed = 0;
        for (const rule of rules) {
            let list = categories.filter(c => c.name === rule.name && c.type === rule.type);
            if (rule.top) {
                list = list.filter(isTopLevel);
            } else if (rule.parents) {
                let parent = null;
                for (const pn of rule.parents) {
                    parent = categories.find(p => p.name === pn && p.type === rule.type && isTopLevel(p))
                        || categories.find(p => p.name === pn && p.type === rule.type);
                    if (parent) break;
                }
                if (!parent) continue;
                list = list.filter(c => Number(c.parent_id) === Number(parent.id));
            } else if (rule.parent) {
                const parent = categories.find(p => p.name === rule.parent && p.type === rule.type && isTopLevel(p))
                    || categories.find(p => p.name === rule.parent && p.type === rule.type);
                if (!parent) continue;
                list = list.filter(c => Number(c.parent_id) === Number(parent.id));
            }
            for (const c of list) {
                if (c.custom_icon) continue;
                if (c.icon !== rule.icon) {
                    c.icon = rule.icon;
                    changed++;
                }
            }
        }

        if (changed > 0) {
            console.log(`[LocalDB] 已更新 ${changed} 个手动新增分类的图标`);
        }
        return changed;
    }

    _recalcMaxIds() {
        const txs = this.data.transactions || [];
        this._maxTxId = txs.length > 0 ? Math.max(...txs.map(t => t.id)) : 0;

        const cats = this.data.categories || [];
        this._maxCatId = cats.length > 0 ? Math.max(...cats.map(c => c.id)) : 0;

        const accs = this.data.accounts || [];
        this._maxAccId = accs.length > 0 ? Math.max(...accs.map(a => a.id)) : 0;
    }
}

// 创建单例
export const localDatabaseService = new LocalDatabaseService();

// 暴露到全局，方便其他组件访问（仅开发环境）
if (typeof window !== 'undefined') {
  window.localDB = localDatabaseService;
}
