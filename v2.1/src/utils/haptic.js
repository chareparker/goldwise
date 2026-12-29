/**
 * 震动反馈工具 - 参考"亲属称谓计算器"项目
 * 提供仿实体按键的震动质感，短促有力无余震
 */

import { Haptics, ImpactStyle } from '@capacitor/haptics';

class HapticFeedback {
    constructor() {
        this.enabled = true;
        this.isCapacitor = typeof window !== 'undefined' && window.Capacitor !== undefined;
    }

    /**
     * 触发震动反馈
     * @param {string} pattern - 震动模式：'click' | 'heavy' | 'tick'
     */
    async vibrate(pattern = 'click') {
        if (!this.enabled) return;

        try {
            // 优先使用 Capacitor Haptics API
            if (this.isCapacitor && Haptics) {
                const style = pattern === 'heavy' ? ImpactStyle.Heavy :
                              pattern === 'tick' ? ImpactStyle.Light : ImpactStyle.Medium;
                await Haptics.impact({ style });
                return;
            }

            // Android 原生震动（Capacitor/WebView 接口）
            if (typeof AndroidVibrator !== 'undefined' && AndroidVibrator) {
                const androidPattern = pattern === 'heavy' ? 'heavy' :
                                       pattern === 'tick' ? 'tick' : 'click';
                AndroidVibrator.vibrate(androidPattern);
                return;
            }

            // Web Vibration API
            if (navigator.vibrate) {
                const webDuration = pattern === 'heavy' ? 15 :
                                    pattern === 'tick' ? 5 : 10;
                navigator.vibrate(webDuration);
                return;
            }

            // 触觉反馈 API
            if (window.navigator && window.navigator.haptics) {
                const hapticDuration = pattern === 'heavy' ? 15 :
                                       pattern === 'tick' ? 5 : 10;
                window.navigator.haptics.vibrate(hapticDuration);
            }
        } catch (e) {
            // 震动失败时静默处理
        }
    }

    /**
     * 启用震动
     */
    enable() {
        this.enabled = true;
        localStorage.setItem('haptic-enabled', 'true');
    }

    /**
     * 禁用震动
     */
    disable() {
        this.enabled = false;
        localStorage.setItem('haptic-enabled', 'false');
    }

    /**
     * 切换震动状态
     */
    toggle() {
        this.enabled = !this.enabled;
        localStorage.setItem('haptic-enabled', this.enabled.toString());
    }

    /**
     * 初始化震动设置
     */
    init() {
        const saved = localStorage.getItem('haptic-enabled');
        this.enabled = saved !== 'false'; // 默认为启用
    }
}

// 导出单例
export const hapticFeedback = new HapticFeedback();
export default hapticFeedback;
