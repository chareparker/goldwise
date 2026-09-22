import { Filesystem, Directory } from '@capacitor/filesystem';
import { localDatabaseService } from './localDatabase';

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
  }

  async exportDatabase() {
    try {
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

  async _exportNative() {
    try {
      const dbData = localDatabaseService.exportData();
      const keys = this._collectLocalStorage();

      const txCount = dbData.transactions ? dbData.transactions.length : 0;
      const totalCount = Object.values(dbData).reduce((s, a) => Array.isArray(a) ? s + a.length : s, 0);

      const backup = {
        version: '2.1',
        timestamp: new Date().toISOString(),
        tables: dbData,
        localStorage: keys
      };

      const jsonStr = JSON.stringify(backup);

      const bytes = new TextEncoder().encode(jsonStr);
      let binary = '';
      bytes.forEach(byte => binary += String.fromCharCode(byte));
      const base64Data = btoa(binary);

      const now = new Date();
      const dateStr = now.toISOString().split('T')[0];
      const timeStr = now.toTimeString().slice(0, 8).replace(/:/g, '-');
      const tsFileName = `goldwise_backup_${dateStr}_${timeStr}.json`;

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

      const prevList = JSON.parse(localStorage.getItem('goldwise_backup_files') || '[]');
      prevList.push(tsFileName);
      if (prevList.length > 2) {
        const toDelete = prevList.splice(0, prevList.length - 2);
        for (const fn of toDelete) {
          try {
            await Filesystem.deleteFile({
              path: `GoldWise/${fn}`,
              directory: Directory.Documents
            });
          } catch (e) {}
        }
      }
      localStorage.setItem('goldwise_backup_files', JSON.stringify(prevList));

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
        return {
          success: true,
          count: totalCount,
          recordCount: txCount,
          message: '已备份' + totalCount + '条\n仅本地'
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
      const preview = text ? text.substring(0, 50) : '(空文件)';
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
}

export const backupService = new BackupService();
export default backupService;
