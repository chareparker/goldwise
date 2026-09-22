class ThemeManager {
    constructor() {
        this.themeMode = localStorage.getItem('themeMode') || 'auto';
        this.mediaQuery = null;
        this.init();
    }

    _log(msg) {
        console.log('[THEME]', msg)
    }

    init() {
        this._log('init mode=' + this.themeMode);
        this.mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
        this.mediaQuery.addEventListener('change', () => {
            this._log('system change, mode=' + this.themeMode);
            if (this.themeMode === 'auto') {
                this.applyTheme();
            }
        });
        // 监听其他组件（如 Pinia store）对主题的修改
        const syncTheme = (mode) => {
            if (mode && mode !== this.themeMode) {
                this._log('sync: ' + this.themeMode + ' -> ' + mode);
                this.themeMode = mode;
                this.applyTheme();
            }
        };
        window.addEventListener('storage', (e) => {
            if (e.key === 'themeMode' && e.newValue) {
                syncTheme(e.newValue);
            }
        });
        window.addEventListener('themechange', (e) => {
            if (e.detail && e.detail.mode) {
                syncTheme(e.detail.mode);
            }
        });
        this.applyTheme();
    }

    applyTheme() {
        const body = document.body;
        let isDark = false;

        if (this.themeMode === 'auto') {
            isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            body.classList.toggle('dark', isDark);
            document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
            document.body.setAttribute('data-theme', isDark ? 'dark' : 'light');
        } else if (this.themeMode === 'dark') {
            isDark = true;
            body.classList.add('dark');
            document.documentElement.setAttribute('data-theme', 'dark');
            document.body.setAttribute('data-theme', 'dark');
        } else {
            body.classList.remove('dark');
            document.documentElement.setAttribute('data-theme', 'light');
            document.body.setAttribute('data-theme', 'light');
        }

        this._log('applyTheme isDark=' + isDark + ' body.dark=' + body.classList.contains('dark') + ' data-theme=' + document.documentElement.getAttribute('data-theme'));

        this.updateMetaThemeColor(isDark);

        const bg = isDark ? '#0F172A' : '#F9FAFB';
        const style = isDark ? 'Light' : 'Dark';
        this._log('calling Capacitor: bg=' + bg + ' style=' + style);

        import('@capacitor/status-bar').then(({ StatusBar }) => {
            this._log('StatusBar module loaded OK');
            StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
            StatusBar.setBackgroundColor({ color: bg }).then(() => {
                this._log('setBackgroundColor SUCCESS ' + bg);
            }).catch(e => {
                this._log('setBackgroundColor FAILED: ' + e.message);
            });
            StatusBar.setStyle({ style: style }).then(() => {
                this._log('setStyle SUCCESS ' + style);
            }).catch(e => {
                this._log('setStyle FAILED: ' + e.message);
            });
        }).catch(e => {
            this._log('import StatusBar FAILED: ' + e.message);
        });
    }

    updateMetaThemeColor(isDark) {
        let meta = document.querySelector('meta[name="theme-color"]');
        if (!meta) {
            meta = document.createElement('meta');
            meta.name = 'theme-color';
            document.head.appendChild(meta);
        }
        meta.removeAttribute('media');
        meta.content = isDark ? '#0A101C' : '#F4F5F7';

        let iosMeta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
        if (iosMeta) {
            iosMeta.content = isDark ? 'black-translucent' : 'default';
        }
    }

    setThemeFromSystem(isDark) {
        if (this.themeMode === 'auto') {
            const body = document.body;
            body.classList.toggle('dark', isDark);
            this.updateMetaThemeColor(isDark);
        }
    }

    toggleTheme() {
        if (this.themeMode === 'auto') {
            this.themeMode = 'dark';
        } else if (this.themeMode === 'dark') {
            this.themeMode = 'light';
        } else {
            this.themeMode = 'auto';
        }
        localStorage.setItem('themeMode', this.themeMode);
        this.applyTheme();
        return this.themeMode;
    }

    setTheme(mode) {
        this.themeMode = mode;
        localStorage.setItem('themeMode', mode);
        this.applyTheme();
    }

    getThemeMode() { return this.themeMode; }
    getThemeModeText() {
        switch (this.themeMode) {
            case 'auto': return '自动';
            case 'light': return '浅色';
            case 'dark': return '深色';
            default: return '自动';
        }
    }
    getThemeModeIcon() {
        switch (this.themeMode) {
            case 'auto': return 'A';
            case 'light': return '☀️';
            case 'dark': return '🌙';
            default: return 'A';
        }
    }
    isDark() {
        if (this.themeMode === 'auto') {
            return window.matchMedia('(prefers-color-scheme: dark)').matches;
        }
        return this.themeMode === 'dark';
    }
}

export const themeManager = new ThemeManager();
export default themeManager;
