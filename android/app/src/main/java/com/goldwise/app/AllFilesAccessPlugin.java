package com.goldwise.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.Settings;
import android.util.Log;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 「所有文件访问」权限（MANAGE_EXTERNAL_STORAGE）。
 *
 * 为什么需要：targetSdk 已经是 36，而 requestLegacyExternalStorage 从 targetSdk 30 起
 * 被系统忽略，READ/WRITE_EXTERNAL_STORAGE 在 Android 11+ 也不再授予公共目录的写权限。
 * 结果 @capacitor/filesystem 写 Directory.Documents 会失败，导出只能降到应用私有目录
 * （/data/user/0/<包名>/files），用户和文件同步工具（NAS）都看不到 —— 备份等于没导出去。
 *
 * 这个权限不能像普通运行时权限那样用 requestPermissions 申请，只能把用户送到系统设置页
 * 自己打开。所以 check 返回当前状态、request 只负责跳转，调用方在页面回到前台后再 check 一次。
 */
@CapacitorPlugin(name = "AllFilesAccess")
public class AllFilesAccessPlugin extends Plugin {

    private static final String TAG = "AllFilesAccess";

    @PluginMethod
    public void check(PluginCall call) {
        resolveGranted(call, isGranted());
    }

    @PluginMethod
    public void request(PluginCall call) {
        if (isGranted()) {
            resolveGranted(call, true);
            return;
        }

        try {
            Intent intent = new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION);
            intent.setData(Uri.parse("package:" + getContext().getPackageName()));
            getActivity().startActivity(intent);
        } catch (Exception e) {
            // 个别 ROM 没有单应用页面，退到「所有文件访问」总列表
            Log.w(TAG, "单应用权限页打不开，改用总列表: " + e.getMessage());
            try {
                getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION));
            } catch (Exception e2) {
                call.reject("打不开文件访问权限设置页，请手动到「设置 → 应用 → 存金有道 → 权限」里开启", e2);
                return;
            }
        }

        // 授权结果要等用户回到应用后再查，这里只表示"已经把他送过去了"
        resolveGranted(call, false);
    }

    private void resolveGranted(PluginCall call, boolean granted) {
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        call.resolve(ret);
    }

    /** API 30 以下没有这个权限，公共目录靠 READ/WRITE_EXTERNAL_STORAGE，视为已满足 */
    private boolean isGranted() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return true;
        return Environment.isExternalStorageManager();
    }
}
