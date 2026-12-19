/**
 * 手势识别工具 - 右滑返回
 */

class GestureHandler {
    constructor() {
        this.startX = 0;
        this.startY = 0;
        this.threshold = 50; // 滑动阈值（像素）
        this.maxAngle = 30; // 最大角度（度），确保是水平滑动
        this.enabled = true;
        this.onSwipeRight = null;
        
        this.touchStartHandler = this.touchStartHandler.bind(this);
        this.touchEndHandler = this.touchEndHandler.bind(this);
    }

    /**
     * 启用手势
     */
    enable() {
        this.enabled = true;
    }

    /**
     * 禁用手势
     */
    disable() {
        this.enabled = false;
    }

    /**
     * 绑定右滑返回手势
     * @param {Function} callback - 右滑回调函数
     */
    bindSwipeRight(callback) {
        this.onSwipeRight = callback;
        
        document.addEventListener('touchstart', this.touchStartHandler, { passive: true });
        document.addEventListener('touchend', this.touchEndHandler, { passive: true });
    }

    unbind() {
        document.removeEventListener('touchstart', this.touchStartHandler);
        document.removeEventListener('touchend', this.touchEndHandler);
    }

    touchStartHandler(e) {
        if (!this.enabled || !this.onSwipeRight) return;

        const touch = e.touches[0];
        if (touch.clientX > window.innerWidth / 3) {
            this.startX = -1;
            return;
        }

        this.startX = touch.clientX;
        this.startY = touch.clientY;
    }

    touchEndHandler(e) {
        if (!this.enabled || !this.onSwipeRight) return;
        if (this.startX < 0) return;

        const touch = e.changedTouches[0];
        const endX = touch.clientX;
        const endY = touch.clientY;

        const diffX = endX - this.startX;
        const diffY = Math.abs(endY - this.startY);

        // 检查是否是右滑
        if (diffX > this.threshold) {
            // 检查滑动角度，确保是水平滑动
            const angle = Math.atan2(diffY, diffX) * 180 / Math.PI;
            if (angle < this.maxAngle) {
                // 触发右滑回调
                this.onSwipeRight();
            }
        }

        this.startX = 0;
        this.startY = 0;
    }
}

// 导出单例
export const gestureHandler = new GestureHandler();
export default gestureHandler;
