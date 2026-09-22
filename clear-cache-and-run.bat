@echo off
echo ========================================
echo 清理缓存并重启开发服务器
echo ========================================
echo.

echo [1/3] 删除 Vite 缓存...
if exist "node_modules\.vite" (
    rmdir /s /q "node_modules\.vite"
    echo 已删除 node_modules\.vite
) else (
    echo node_modules\.vite 不存在，跳过
)
echo.

echo [2/3] 删除 dist 目录...
if exist "dist" (
    rmdir /s /q "dist"
    echo 已删除 dist
) else (
    echo dist 不存在，跳过
)
echo.

echo [3/3] 启动开发服务器...
echo.
echo ========================================
echo 开发服务器启动后，请在浏览器中按 Ctrl+Shift+R 强制刷新
echo ========================================
echo.

npm run dev
