# Android 打包完整指南

**项目**: 记账应用  
**版本**: 1.0.0  
**日期**: 2026-04-23

---

## 📦 打包前准备

### 1. 环境要求

#### 必需软件
- ✅ Node.js >= 18.0.0
- ✅ npm >= 8.0.0
- ✅ Android Studio Hedgehog (2023.1.1) 或更高版本
- ✅ JDK 17 或更高版本
- ✅ Android SDK Platform 34

#### 检查环境
```bash
# 检查 Node.js
node -v  # 应该 >= v18.0.0

# 检查 npm
npm -v   # 应该 >= 8.0.0

# 检查 Java
java -version  # 应该 >= 17

# 检查 Capacitor
npx cap --version  # 应该 >= 5.0.0
```

### 2. 安装依赖

```bash
cd frontend

# 安装项目依赖
npm install

# 验证 Capacitor
npx cap doctor
```

---

## 🚀 打包步骤

### 步骤 1: 构建 Web 应用

```bash
# 生产环境构建
npm run build

# 验证构建成功
ls dist/
```

**预期输出**:
```
dist/
├── assets/
│   ├── css/
│   └── js/
├── index.html
└── ...
```

### 步骤 2: 同步到 Android

```bash
# 同步 Web 代码到 Android 项目
npx cap sync android
```

**同步过程**:
1. 复制 dist 目录到 android/app/src/main/assets/public
2. 更新 Android 项目配置
3. 安装 Capacitor 插件

**成功标志**:
```
✔ Copying web assets to android/app/src/main/assets/public in 2.5s
✔ Creating capacitor.config.json in android/app/src/main/assets in 360.0μs
✔ copy android in 2.9s
✔ Updating Android plugins in 15.2ms
✔ Updating Android assets in 3.2ms
✔ Syncing Gradle in 2.1ms
```

### 步骤 3: 打开 Android Studio

```bash
# 使用 Android Studio 打开项目
npx cap open android
```

或者手动打开:
1. 打开 Android Studio
2. File → Open
3. 选择 `frontend/android` 目录

### 步骤 4: 在 Android Studio 中构建

#### 方式 A: 构建 Debug APK (开发测试用)

1. **等待 Gradle 同步完成**
   - 首次打开需要下载依赖 (可能需要 5-10 分钟)
   - 查看底部进度条

2. **选择构建类型**
   - Build → Build Bundle(s) / APK(s)
   - Build APK(s)

3. **等待构建完成**
   - 查看底部 Build 输出
   - 成功后会弹出通知

4. **获取 APK 文件**
   ```
   frontend/android/app/build/outputs/apk/debug/app-debug.apk
   ```

#### 方式 B: 构建 Release APK (发布用)

**需要签名配置**:

1. **生成签名密钥**
   ```bash
   keytool -genkey -v -keystore bookkeeping.keystore -alias bookkeeping -keyalg RSA -keysize 2048 -validity 10000
   ```

2. **配置签名**
   
   在 `android/app/build.gradle` 中添加:
   ```gradle
   android {
       ...
       signingConfigs {
           release {
               storeFile file('bookkeeping.keystore')
               storePassword 'your-store-password'
               keyAlias 'bookkeeping'
               keyPassword 'your-key-password'
           }
       }
       buildTypes {
           release {
               signingConfig signingConfigs.release
               minifyEnabled true
               proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
           }
       }
   }
   ```

3. **构建 Release APK**
   - Build → Generate Signed Bundle / APK
   - 选择 APK
   - 选择 release 构建类型
   - 完成

### 步骤 5: 安装测试

#### 方式 A: 通过 USB 安装

1. **启用开发者模式**
   - 手机设置 → 关于手机 → 连续点击"版本号"7 次
   - 返回设置 → 开发者选项 → 开启"USB 调试"

2. **连接手机**
   - USB 连接电脑
   - 授权 USB 调试

3. **安装 APK**
   ```bash
   adb install app-debug.apk
   ```

#### 方式 B: 直接传输安装

1. **复制 APK 到手机**
   - 通过 USB 传输
   - 或通过微信/QQ 发送

2. **在手机上安装**
   - 使用文件管理器找到 APK
   - 点击安装
   - 允许"未知来源"

#### 方式 C: 使用 Android Studio

1. **运行应用**
   - 点击 Run 按钮 (绿色三角形)
   - 或 Shift + F10

2. **选择设备**
   - 选择连接的 USB 设备
   - 或选择模拟器

---

## 📱 真机测试清单

### 基础功能测试
- [ ] 应用启动正常
- [ ] 首页加载正常
- [ ] 底部导航切换正常

### 核心功能测试
- [ ] 记一笔支出
- [ ] 记一笔收入
- [ ] 查看流水记录
- [ ] 管理分类
- [ ] 管理账户
- [ ] 查看统计

### 数据持久化测试
- [ ] 关闭应用后数据不丢失
- [ ] 重启应用后数据完整
- [ ] 新增数据正常保存
- [ ] 修改数据正常更新
- [ ] 删除数据正常清除

### UI/UX 测试
- [ ] 触摸响应正常
- [ ] 滚动流畅无卡顿
- [ ] 动画效果流畅
- [ ] 深色主题正常
- [ ] 横竖屏切换正常

### 性能测试
- [ ] 启动时间 < 3 秒
- [ ] 页面切换 < 1 秒
- [ ] 列表滚动 60fps
- [ ] 无明显发热
- [ ] 无明显耗电

---

## 🐛 常见问题及解决方案

### 问题 1: Gradle 同步失败

**错误信息**:
```
Could not resolve all files for configuration ':app:debugCompileClasspath'
```

**解决方案**:
1. 检查网络连接
2. 配置国内镜像 (阿里云/腾讯云)
3. File → Invalidate Caches / Restart

### 问题 2: SDK 版本不匹配

**错误信息**:
```
Please select Android SDK
```

**解决方案**:
1. Tools → SDK Manager
2. 安装 Android SDK Platform 34
3. 安装 Build-Tools 34.0.0

### 问题 3: 构建失败 - 内存不足

**错误信息**:
```
Java heap space
```

**解决方案**:
1. File → Settings → Build, Execution, Deployment → Compiler
2. 增加 Heap Size: 2048 MB
3. 重启 Android Studio

### 问题 4: 应用闪退

**可能原因**:
- WebView 未初始化
- 权限未授予
- 数据库初始化失败

**调试方法**:
```bash
# 查看日志
adb logcat | grep -i bookkeeping

# 清除数据
adb shell pm clear com.bookkeeping.app
```

### 问题 5: 网络请求失败

**错误信息**:
```
CLEARTEXT communication not allowed
```

**解决方案**:
在 `android/app/src/main/AndroidManifest.xml` 中添加:
```xml
<application
    android:usesCleartextTraffic="true"
    ...>
```

---

## 🔧 优化建议

### 1. 性能优化

#### 启用 ProGuard
```gradle
buildTypes {
    release {
        minifyEnabled true
        proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
    }
}
```

#### 资源压缩
```gradle
android {
    ...
    buildTypes {
        release {
            shrinkResources true
        }
    }
}
```

### 2. 包体积优化

#### 启用 AAPT2
```gradle
android {
    ...
    aaptOptions {
        cruncherEnabled = true
    }
}
```

#### 移除无用资源
```gradle
android {
    defaultConfig {
        resConfigs "zh", "en"
    }
}
```

### 3. 签名配置

#### 使用环境变量
```gradle
signingConfigs {
    release {
        storeFile file(System.getenv("KEYSTORE") ?: "bookkeeping.keystore")
        storePassword System.getenv("KEYSTORE_PASSWORD") ?: ""
        keyAlias System.getenv("KEY_ALIAS") ?: "bookkeeping"
        keyPassword System.getenv("KEY_PASSWORD") ?: ""
    }
}
```

---

## 📊 构建输出

### Debug APK
- **位置**: `android/app/build/outputs/apk/debug/app-debug.apk`
- **大小**: ~5-10 MB
- **用途**: 开发测试
- **签名**: Debug 签名

### Release APK
- **位置**: `android/app/build/outputs/apk/release/app-release.apk`
- **大小**: ~3-5 MB (经过优化)
- **用途**: 发布给用户
- **签名**: Release 签名

### Bundle (AAB)
- **位置**: `android/app/build/outputs/bundle/release/app-release.aab`
- **大小**: ~2-4 MB
- **用途**: Google Play 发布
- **优势**: 按需分发，减小用户下载体积

---

## 🎯 验收标准

### 必须满足
- ✅ APK 成功构建
- ✅ 应用正常启动
- ✅ 所有核心功能可用
- ✅ 数据持久化正常
- ✅ 无崩溃

### 应该满足
- ✅ 性能表现良好
- ✅ UI 显示完整
- ✅ 触摸响应正常
- ✅ 深色主题正常

### 建议满足
- ✅ 包体积优化
- ✅ 启动速度优化
- ✅ 内存使用合理
- ✅ 电量消耗低

---

## 📝 打包记录

### 第一次打包

**日期**: 2026-04-23  
**版本**: 1.0.0  
**构建类型**: Debug  
**APK 大小**: __ MB

**遇到的问题**:
1. ________________________________
2. ________________________________

**解决方案**:
1. ________________________________
2. ________________________________

### 正式发布

**日期**: _______________  
**版本**: 1.0.0  
**构建类型**: Release  
**APK 大小**: __ MB  
**签名**: 已配置

**发布渠道**:
- [ ] Google Play
- [ ] 应用宝
- [ ] 华为应用市场
- [ ] 小米应用商店
- [ ] 其他: _______________

---

## 🔗 相关资源

### 官方文档
- [Capacitor 文档](https://capacitorjs.com/)
- [Android Studio 指南](https://developer.android.com/studio/intro)
- [Android 打包指南](https://developer.android.com/studio/publish/app-signing)

### 工具下载
- [Android Studio](https://developer.android.com/studio)
- [JDK 下载](https://www.oracle.com/java/technologies/downloads/)
- [Android SDK](https://developer.android.com/studio#command-tools)

### 参考资料
- [Material Design 3](https://m3.material.io/)
- [Vue 3 文档](https://vuejs.org/)
- [Vite 文档](https://vitejs.dev/)

---

**最后更新**: 2026-04-23  
**维护者**: AI Assistant  
**版本**: 1.0.0
