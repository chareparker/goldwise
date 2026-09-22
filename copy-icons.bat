@echo off
echo 复制记账应用图标到所有尺寸目录...

set SOURCE=android\app\src\main\res\mipmap-xxxhdpi\ic_launcher_foreground.png
set SOURCE_BG=android\app\src\main\res\mipmap-xxxhdpi\ic_launcher_round.png

echo 复制 ic_launcher_foreground.png...
copy /Y %SOURCE% android\app\src\main\res\mipmap-xxhdpi\ic_launcher_foreground.png >nul
copy /Y %SOURCE% android\app\src\main\res\mipmap-xhdpi\ic_launcher_foreground.png >nul
copy /Y %SOURCE% android\app\src\main\res\mipmap-hdpi\ic_launcher_foreground.png >nul
copy /Y %SOURCE% android\app\src\main\res\mipmap-mdpi\ic_launcher_foreground.png >nul
echo 完成 foreground 复制

echo 复制 ic_launcher_round.png (背景)...
copy /Y %SOURCE_BG% android\app\src\main\res\mipmap-xxhdpi\ic_launcher_round.png >nul
copy /Y %SOURCE_BG% android\app\src\main\res\mipmap-xhdpi\ic_launcher_round.png >nul
copy /Y %SOURCE_BG% android\app\src\main\res\mipmap-hdpi\ic_launcher_round.png >nul
copy /Y %SOURCE_BG% android\app\src\main\res\mipmap-mdpi\ic_launcher_round.png >nul
echo 完成 round 复制

echo.
echo 复制 ic_launcher.png (完整图标)...
copy /Y %SOURCE% android\app\src\main\res\mipmap-xxhdpi\ic_launcher.png >nul
copy /Y %SOURCE% android\app\src\main\res\mipmap-xhdpi\ic_launcher.png >nul
copy /Y %SOURCE% android\app\src\main\res\mipmap-hdpi\ic_launcher.png >nul
copy /Y %SOURCE% android\app\src\main\res\mipmap-mdpi\ic_launcher.png >nul
echo 完成 launcher 复制

echo.
echo 所有图标已复制完成！