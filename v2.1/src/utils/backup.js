import { Filesystem, Directory } from '@capacitor/filesystem';
import { localDatabaseService } from './localDatabase.js';
import { checkAllFilesAccess } from './allFilesAccess.js';

const fromBase64 = (base64) => {
  const binary = atob(base64.trim());
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
};

class BackupService {
  constructor() {
    this.backupFolder = 'GoldWise';
    this.backupFileName = 'goldwise_backup.json';
    // 自动备份保留的份数。清空数据前也会先存一份快照，份数太少的话
    // 用户清空后再录入两笔，那份「清空前快照」就被轮换删掉了。
    this.maxAutoBackups = 5;
    // 整库镜像的文件名与落盘节流
    this.mirrorFileName = 'goldwise_mirror.json';
    this._mirrorTimer = null;
    this._pendingMirror = null;
  }

  async exportDatabase() {
    try {
      // 备份前必须确保库已加载：恢复数据后页面重载会停在设置页，若此时还没人调用过
      // init()，localDatabaseService.data 还是空壳，直接导出会把 0 条分类/0 条流水的
      // 空备份写进 Documents，还会把「最近备份」指针指过去并轮换掉真正有用的旧备份。
      const { ensureDbInitialized } = await import('../api/db.js');
      await ensureDbInitialized();
      const d = localDatabaseService.data || {};
      const hasData = (d.categories && d.categories.length) || (d.accounts && d.accounts.length) || (d.transactions && d.transactions.length);
      if (!hasData) {
        return { success: false, message: '数据库尚未加载或为空，已取消备份' };
      }
      const result = await this._exportNative();
      if (result.success) {
        return result;
      }
      return await this._exportWeb();
    } catch (err) {
      return { success: false, message: err.message };
    }
  }

  async _exportWeb() {
    try {
      const dbData = localDatabaseService.exportData();
      const keys = this._collectLocalStorage();
      const backup = {
        version: '2.1',
        timestamp: new Date().toISOString(),
        dbData,
        localStorage: keys
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'goldwise_backup.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return { success: true, message: '备份已下载' };
    } catch (err) {
      return { success: false, message: 'Web备份失败：' + err.message };
    }
  }

  /**
   * 生成备份文件内容（base64）。
   *
   * 采集 localStorage 快照时，把「最近备份」指针和备份清单替换成调用方给定的值：
   * 写盘成功后最新的那份就是本次文件，所以快照里要记本次文件名与轮换后的清单，
   * 否则恢复这份备份后指针会往回退一格。
   * 主目录写失败、降级写应用私有目录时传入的则是写之前旧的指针/清单——
   * 私有目录那份不是时间戳文件，不能让「最近备份」指向没写进 Documents 的文件名。
   */
  _encodeBackupPayload(dbData, latestName, filesList) {
    const keys = this._collectLocalStorage().filter(k =>
      k.key !== 'goldwise_latest_backup' && k.key !== 'goldwise_backup_files');
    if (latestName) keys.push({ key: 'goldwise_latest_backup', value: latestName });
    if (Array.isArray(filesList)) keys.push({ key: 'goldwise_backup_files', value: JSON.stringify(filesList) });

    const backup = {
      version: '2.1',
      timestamp: new Date().toISOString(),
      tables: dbData,
      localStorage: keys
    };

    const bytes = new TextEncoder().encode(JSON.stringify(backup));
    let binary = '';
    // 分块 fromCharCode：2MB+ 的 Uint8Array 一次性 apply 容易触发参数个数上限
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  async _exportNative() {
    // 这些值在下面 catch 的兜底分支（写 Directory.Data）里同样要用到，
    // 必须声明在方法作用域，否则兜底分支会抛 ReferenceError 而静默失败
    let txCount = 0;
    let totalCount = 0;
    let base64Data = '';
    // null = 问不到（非原生端，或装的是没带该插件的旧包），只有明确 false 才算没授权。
    // 声明在方法作用域，下面的兜底分支要用
    let allFilesGranted = null;
    let dbData = null;
    let prevLatest = '';
    let prevList = [];
    try {
      dbData = localDatabaseService.exportData();

      txCount = dbData.transactions ? dbData.transactions.length : 0;
      totalCount = Object.values(dbData).reduce((s, a) => Array.isArray(a) ? s + a.length : s, 0);

      prevLatest = localStorage.getItem('goldwise_latest_backup') || '';
      try {
        const parsed = JSON.parse(localStorage.getItem('goldwise_backup_files') || '[]');
        if (Array.isArray(parsed)) prevList = parsed.filter((f) => typeof f === 'string' && f);
      } catch (e) {
        prevList = [];
      }

      // 文件名沿用本地时间：原先日期取的是 UTC 日期、时分秒取的是本地时间，
      // 北京时间 0~8 点打的备份会被写成「昨天」的日期，对不上用户的记忆
      const now = new Date();
      const pad2 = (n) => String(n).padStart(2, '0');
      const dateStr = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
      const timeStr = `${pad2(now.getHours())}-${pad2(now.getMinutes())}-${pad2(now.getSeconds())}`;
      const tsFileName = `goldwise_backup_${dateStr}_${timeStr}.json`;

      // 同一秒内重复备份时沿用同一个文件名，清单里不能出现重复项
      const nextList = prevList.filter((f) => f !== tsFileName).concat(tsFileName);
      // 轮换后真正会留下的清单（含本次）；快照里存的就是它，恢复后清单与实际文件一一对应
      const keepList = nextList.length > this.maxAutoBackups
        ? nextList.slice(nextList.length - this.maxAutoBackups)
        : nextList;

      base64Data = this._encodeBackupPayload(dbData, tsFileName, keepList);
      allFilesGranted = await checkAllFilesAccess();

      // 没有「所有文件访问」权限时公共目录必然写不进去（targetSdk 30+ 系统不再放行），
      // 直接走下面的私有目录兜底，省一次注定失败的 IO
      if (allFilesGranted === false) {
        throw new Error('缺少「所有文件访问」权限，写不进公共 Documents 目录');
      }

      await Filesystem.mkdir({
        path: 'GoldWise',
        directory: Directory.Documents,
        recursive: true
      }).catch(() => {});
      await Filesystem.writeFile({
        path: `GoldWise/${tsFileName}`,
        data: base64Data,
        directory: Directory.Documents
      });

      localStorage.setItem('goldwise_latest_backup', tsFileName);

      // 写盘成功后再轮换旧备份（保留最近 maxAutoBackups 份，含本次）
      if (nextList.length > this.maxAutoBackups) {
        const toDelete = nextList.slice(0, nextList.length - this.maxAutoBackups);
        for (const fn of toDelete) {
          try {
            await Filesystem.deleteFile({
              path: `GoldWise/${fn}`,
              directory: Directory.Documents
            });
          } catch (e) {}
        }
      }
      localStorage.setItem('goldwise_backup_files', JSON.stringify(keepList));

      try {
        await Filesystem.mkdir({
          path: 'GoldWise',
          directory: Directory.Data,
          recursive: true
        }).catch(() => {});
        await Filesystem.writeFile({
          path: 'GoldWise/goldwise_backup.json',
          data: base64Data,
          directory: Directory.Data
        });
      } catch (e) {}

      return {
        success: true,
        count: totalCount,
        recordCount: txCount,
        message: '已备份' + totalCount + '条\nDocuments/GoldWise/'
      };
    } catch (err) {
      // 兜底：主目录写不进去时，改写到应用私有目录。
      // 若备份数据本身都没生成出来（base64Data 为空），就不能写个空文件还报"已备份"
      if (!base64Data || !dbData) {
        return { success: false, message: '备份失败: ' + (err.message || '') };
      }
      try {
        const fallbackBase64 = this._encodeBackupPayload(dbData, prevLatest, prevList);
        await Filesystem.mkdir({
          path: 'GoldWise',
          directory: Directory.Data,
          recursive: true
        }).catch(() => {});
        await Filesystem.writeFile({
          path: 'GoldWise/goldwise_backup.json',
          data: fallbackBase64,
          directory: Directory.Data
        });
        // 私人目录那份仍然留着（应用内恢复要用），但必须如实告诉用户它导不出去：
        // 只报「已备份N条」而不提落点，用户会以为 NAS 已经同步到了。
        // 只有原生端才谈得上「文件管理器看不到」—— 浏览器里没有这个概念，别去弹开权限的窗
        const onlyInPrivateDir = this.isNativePlatform() && allFilesGranted !== true;
        return {
          success: true,
          count: totalCount,
          recordCount: txCount,
          needsAllFilesAccess: onlyInPrivateDir,
          message: '已备份' + totalCount + '条\n' + (onlyInPrivateDir
            ? '仅存进应用私有目录，文件管理器/NAS 看不到'
            : '仅本地')
        };
      } catch (e2) {
        return { success: false, message: '备份失败: ' + (err.message || '') };
      }
    }
  }

  async restoreDatabase(file) {
    try {
      let text;
      if (file && typeof file.name === 'string') {
        text = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error('读取失败'));
          reader.onabort = () => reject(new Error('读取被取消'));
          reader.readAsText(file);
        });
      } else if (typeof file === 'string') {
        text = file;
      } else {
        return { success: false, message: '无效的文件参数' };
      }

      return await this._parseBackupContent(text, file.name || 'backup');
    } catch (err) {
      return { success: false, message: err.message };
    }
  }

  async _parseBackupContent(text, fileName) {
    if (!text || text.trim().length === 0) {
      return { success: false, message: '文件内容为空或无效\n文件: ' + fileName };
    }

    let backup = null;
    const errors = [];

    try {
      const jsonStr = fromBase64(text);
      backup = JSON.parse(jsonStr);
    } catch (e1) {
      errors.push('base64: ' + e1.message);
      try {
        const cleaned = text.replace(/^[\uFEFF\s]*/, '').replace(/^data:.*?base64,/, '').trim();
        if (cleaned !== text.replace(/^[\uFEFF\s]*/, '').trim()) {
          const jsonStr = fromBase64(cleaned);
          backup = JSON.parse(jsonStr);
        }
      } catch (e1b) {
        errors.push('dataurl base64: ' + e1b.message);
      }

      if (!backup) {
        try {
          const cleanText = text.replace(/^[\uFEFF\s]*/, '').trim();
          backup = JSON.parse(cleanText);
        } catch (e2) {
          errors.push('json: ' + e2.message);

          const preview = text.substring(0, 100).replace(/[\x00-\x1f\x7f-\x9f]/g, '?');
          return {
            success: false,
            message: '不是有效的备份文件\n文件: ' + fileName + '\n错误: ' + errors.join('; ') + '\n预览: ' + preview
          };
        }
      }
    }

    if (!backup || !backup.version) {
      return { success: false, message: '无效的备份格式（缺少 version）\n文件: ' + fileName };
    }

    let dbData;
    if (backup.tables) {
      dbData = backup.tables;
    } else if (backup.dbData) {
      dbData = backup.dbData;
    } else {
      return { success: false, message: '无效的备份格式（缺少数据）\n文件: ' + fileName };
    }

    if (!dbData.categories && !dbData.accounts && !dbData.transactions) {
      const keys = Object.keys(dbData || {});
      return { success: false, message: '备份文件中没有有效数据（字段: ' + keys.join(',') + '）\n文件: ' + fileName };
    }

    // 空备份（0 分类、0 账户、0 流水）拿来恢复只会把现有数据清空，直接拒绝。
    // 正常情况下即使刚安装也有默认分类，真正的空库备份不该出现。
    const tableCount = (k) => (Array.isArray(dbData[k]) ? dbData[k].length : 0);
    if (tableCount('categories') + tableCount('accounts') + tableCount('transactions') === 0) {
      return { success: false, message: '备份文件里没有任何分类、账户或流水，已拒绝导入以免清空现有数据\n文件: ' + fileName };
    }

    try {
      await localDatabaseService.importData(dbData);
    } catch (importErr) {
      return { success: false, message: '数据写入失败：' + importErr.message + '\n文件: ' + fileName };
    }

    const verifyTxCount = localDatabaseService.data.transactions
      ? localDatabaseService.data.transactions.length : 0;
    const verifyCatCount = localDatabaseService.data.categories
      ? localDatabaseService.data.categories.length : 0;
    const verifyAccCount = localDatabaseService.data.accounts
      ? localDatabaseService.data.accounts.length : 0;

    if (backup.localStorage) {
      try {
        const lsData = Array.isArray(backup.localStorage)
          ? backup.localStorage
          : Object.entries(backup.localStorage).map(([k, v]) => ({ key: k, value: v }));
        lsData.forEach(({ key, value }) => {
          if (key === 'goldwise_data') return;
          if (value != null) localStorage.setItem(key, value);
        });
      } catch (e) {}
    }

    const total = verifyTxCount + verifyCatCount + verifyAccCount;
    const parts = [];
    if (verifyTxCount > 0) parts.push(verifyTxCount + '条交易');
    if (verifyCatCount > 0) parts.push(verifyCatCount + '个分类');
    if (verifyAccCount > 0) parts.push(verifyAccCount + '个账户');
    const detail = parts.length > 0 ? parts.join('、') : '0条记录';
    return {
      success: true,
      count: total,
      message: '恢复成功（' + detail + '）'
    };
  }

  _collectLocalStorage() {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key !== 'goldwise_data') keys.push({ key, value: localStorage.getItem(key) });
    }
    return keys;
  }

  isNativePlatform() {
    return typeof window !== 'undefined' &&
      typeof window.Capacitor !== 'undefined' &&
      window.Capacitor.isNativePlatform();
  }

  /**
   * 整库镜像：把 localStorage 里那份唯一数据在应用私有目录再放一份。
   *
   * 它解决的不是 5MB 天花板（那个由 _doSave 的 4.5MB 拦截兜着），而是
   * 「磁盘上只有一份、丢了就没了」：WebView 的数据被系统回收、升级 WebView
   * 导致 localStorage 失效时，还能从这里把整库拉回来。
   *
   * 注意它挡不住「清除应用数据」和卸载 —— 那种情况下两个目录一起没。
   *
   * 节流 1s：拖拽排序之类会连着写好几次，没必要每次都落一遍文件。
   * 掉的那一两秒无关紧要，localStorage 才是主库。
   */
  scheduleMirror(json) {
    if (!this.isNativePlatform()) return;
    this._pendingMirror = json;
    if (this._mirrorTimer) return;
    this._mirrorTimer = setTimeout(() => {
      this._mirrorTimer = null;
      const payload = this._pendingMirror;
      this._pendingMirror = null;
      if (payload) this._writeMirror(payload);
    }, 1000);
  }

  async _writeMirror(json) {
    try {
      const bytes = new TextEncoder().encode(json);
      let binary = '';
      bytes.forEach((byte) => { binary += String.fromCharCode(byte); });

      await Filesystem.mkdir({
        path: this.backupFolder,
        directory: Directory.Data,
        recursive: true
      }).catch(() => {});
      await Filesystem.writeFile({
        path: `${this.backupFolder}/${this.mirrorFileName}`,
        data: btoa(binary),
        directory: Directory.Data
      });
    } catch (err) {
      // 镜像写不进去不能影响主流程：localStorage 才是主库，镜像只是另一份
      console.warn('[Backup] 写入本地镜像失败:', err && err.message);
    }
  }

  /**
   * 读回整库镜像。只在 localStorage 缺失或解析失败时才用。
   *
   * @returns {Promise<object|null>} 镜像里的库数据；读不到或不像库数据则返回 null
   */
  async loadMirror() {
    if (!this.isNativePlatform()) return null;
    try {
      const res = await Filesystem.readFile({
        path: `${this.backupFolder}/${this.mirrorFileName}`,
        directory: Directory.Data
      });
      const text = typeof res.data === 'string' ? res.data : await res.data.text();
      return JSON.parse(fromBase64(text));
    } catch (err) {
      return null;
    }
  }

  /**
   * 把一段原始文本原样存进应用私有目录，刻意不走 localStorage。
   *
   * 给「库数据解析失败」的兜底用：那种时候往往正是 localStorage 配额满，
   * 再往 localStorage 里塞一份完整副本大概率失败 —— 而这一步失败就意味着
   * 唯一副本会被删掉，所以必须有个不吃配额的去处。
   *
   * @param {string} text 原始文本
   * @param {string} prefix 文件名前缀
   * @returns {Promise<string|null>} 存下来的文件名；存不下来返回 null
   */
  async saveRawSnapshot(text, prefix = 'snapshot') {
    if (!this.isNativePlatform()) return null;
    try {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const name = `${prefix}_${stamp}.json`;
      const bytes = new TextEncoder().encode(text);
      let binary = '';
      bytes.forEach((byte) => { binary += String.fromCharCode(byte); });

      await Filesystem.mkdir({
        path: this.backupFolder,
        directory: Directory.Data,
        recursive: true
      }).catch(() => {});
      await Filesystem.writeFile({
        path: `${this.backupFolder}/${name}`,
        data: btoa(binary),
        directory: Directory.Data
      });
      return name;
    } catch (err) {
      console.error('[Backup] 保存原始快照失败:', err);
      return null;
    }
  }

  /**
   * 从最近一次自动备份恢复。
   *
   * 自动备份的文件名记在 localStorage 的 goldwise_latest_backup 里（原先只写不读），
   * 这里把它接上，用户就不用自己拿系统文件选择器翻到 Documents/GoldWise/。
   *
   * @returns {Promise<{success: boolean, count?: number, message: string}>}
   */
  async restoreLatestBackup() {
    const fileName = localStorage.getItem('goldwise_latest_backup');
    if (!fileName) {
      return { success: false, message: '还没有自动备份可以恢复' };
    }
    if (!this.isNativePlatform()) {
      return {
        success: false,
        message: '浏览器端请用「恢复数据」手动选择备份文件\n最近的自动备份是：' + fileName
      };
    }

    let content = null;
    // 导出时先写 Documents，写不进去才降级到应用私有目录，所以两个都要试
    for (const directory of [Directory.Documents, Directory.Data]) {
      try {
        const res = await Filesystem.readFile({
          path: `${this.backupFolder}/${fileName}`,
          directory
        });
        content = typeof res.data === 'string' ? res.data : await res.data.text();
        break;
      } catch (e) { /* 换下一个目录继续试 */ }
    }

    if (!content) {
      return { success: false, message: '找不到备份文件：' + fileName };
    }
    return await this._parseBackupContent(content, fileName);
  }
}

export const backupService = new BackupService();
export default backupService;
