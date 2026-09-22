package com.goldwise.app;

import android.Manifest;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.util.Log;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import com.k2fsa.sherpa.onnx.OfflineRecognizer;
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig;
import com.k2fsa.sherpa.onnx.OfflineModelConfig;
import com.k2fsa.sherpa.onnx.OfflineParaformerModelConfig;
import com.k2fsa.sherpa.onnx.OfflineStream;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * 离线语音识别插件（长按说话）
 * 录音(16kHz 单声道) -> sherpa-onnx paraformer 离线识别 -> 回传文本
 */
@CapacitorPlugin(
        name = "VoiceRecognition",
        permissions = {
                @Permission(alias = "microphone", strings = {Manifest.permission.RECORD_AUDIO})
        }
)
public class VoiceRecognitionPlugin extends Plugin {

    private static final String TAG = "VoiceRec";
    private static final int SAMPLE_RATE = 16000;

    // 模型文件（assets 内）
    private static final String MODEL_ASSET = "sherpa-onnx-paraformer-zh-small-2024-03-09/model.int8.onnx";
    private static final String TOKENS_ASSET = "sherpa-onnx-paraformer-zh-small-2024-03-09/tokens.txt";

    private AudioRecord audioRecord;
    private volatile boolean recording = false;
    private volatile boolean cancelRequested = false;
    private Thread recordThread;
    private final List<short[]> recordedChunks = new ArrayList<>();

    // 模型加载进行中时暂存回调：避免预热期间长按 start() 的回调被丢弃导致调用永久挂起
    private final List<Runnable> pendingReadyCallbacks = new ArrayList<>();
    private final List<Runnable> pendingFailCallbacks = new ArrayList<>();

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private OfflineRecognizer recognizer = null;
    private volatile boolean modelReady = false;
    private volatile boolean modelLoading = false;

    // ------------------------------------------------------------------
    // 模型加载
    // ------------------------------------------------------------------
    @PluginMethod
    public void loadModel(PluginCall call) {
        if (modelReady) {
            call.resolve(new JSObject().put("ready", true));
            return;
        }
        loadModelInternal(
                () -> call.resolve(new JSObject().put("ready", true)),
                () -> call.reject("模型加载失败")
        );
    }

    private void loadModelInternal(final Runnable onReady, final Runnable onFail) {
        if (modelLoading) {
            // 已在加载中：暂存回调，加载完成后一并执行，避免调用方永久挂起
            if (onReady != null) pendingReadyCallbacks.add(onReady);
            if (onFail != null) pendingFailCallbacks.add(onFail);
            return;
        }
        modelLoading = true;
        notifyState("model_loading");
        executor.execute(() -> {
            try {
                // v1.13.x Java API：Kotlin 数据类 + setter 风格配置，模型直接从 assets 读取
                com.k2fsa.sherpa.onnx.FeatureConfig feat = new com.k2fsa.sherpa.onnx.FeatureConfig();
                feat.setSampleRate(16000);
                feat.setFeatureDim(80);

                com.k2fsa.sherpa.onnx.OfflineParaformerModelConfig paraformer =
                        new com.k2fsa.sherpa.onnx.OfflineParaformerModelConfig();
                paraformer.setModel(MODEL_ASSET);

                com.k2fsa.sherpa.onnx.OfflineModelConfig model =
                        new com.k2fsa.sherpa.onnx.OfflineModelConfig();
                model.setParaformer(paraformer);
                model.setTokens(TOKENS_ASSET);
                model.setNumThreads(2);
                model.setProvider("cpu");
                model.setModelType("paraformer");

                com.k2fsa.sherpa.onnx.OfflineRecognizerConfig config =
                        new com.k2fsa.sherpa.onnx.OfflineRecognizerConfig();
                config.setFeatConfig(feat);
                config.setModelConfig(model);

                recognizer = new OfflineRecognizer(getContext().getAssets(), config);
                modelReady = true;
                modelLoading = false;
                notifyState("model_ready");
                Log.i(TAG, "model loaded from assets");
                runOnUi(() -> {
                    if (onReady != null) onReady.run();
                    for (Runnable r : pendingReadyCallbacks) r.run();
                    pendingReadyCallbacks.clear();
                    pendingFailCallbacks.clear();
                });
            } catch (Exception e) {
                modelLoading = false;
                Log.e(TAG, "model load failed", e);
                notifyError("模型加载失败: " + e.getMessage());
                runOnUi(() -> {
                    if (onFail != null) onFail.run();
                    for (Runnable r : pendingFailCallbacks) r.run();
                    pendingReadyCallbacks.clear();
                    pendingFailCallbacks.clear();
                });
            }
        });
    }

    private void runOnUi(Runnable action) {
        if (getActivity() != null) {
            getActivity().runOnUiThread(action);
        } else {
            action.run();
        }
    }

    // ------------------------------------------------------------------
    // 录音控制（长按说话）
    // ------------------------------------------------------------------
    @PluginMethod
    public void start(PluginCall call) {
        if (recording) {
            call.resolve(new JSObject().put("started", true));
            return;
        }
        if (getPermissionState("microphone") != com.getcapacitor.PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "permissionCallback");
            return;
        }
        if (!modelReady) {
            loadModelInternal(() -> startRecording(call), () -> call.reject("模型加载失败"));
            return;
        }
        startRecording(call);
    }

    @PermissionCallback
    private void permissionCallback(PluginCall call) {
        if (getPermissionState("microphone") != com.getcapacitor.PermissionState.GRANTED) {
            call.reject("需要麦克风权限才能使用语音记账");
            notifyError("需要麦克风权限");
            return;
        }
        if (!modelReady) {
            loadModelInternal(() -> startRecording(call), () -> call.reject("模型加载失败"));
            return;
        }
        startRecording(call);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (!recording) {
            call.resolve(new JSObject().put("stopped", false));
            return;
        }
        cancelRequested = false;
        stopRecording();
        call.resolve(new JSObject().put("stopped", true));
        recognize();
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        cancelRequested = true;
        stopRecording();
        notifyState("canceled");
        call.resolve(new JSObject().put("canceled", true));
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("modelReady", modelReady);
        ret.put("recording", recording);
        call.resolve(ret);
    }

    // ------------------------------------------------------------------
    // 内部实现
    // ------------------------------------------------------------------
    private void startRecording(PluginCall call) {
        if (recording) return;
        recordedChunks.clear();
        cancelRequested = false;
        recording = true;
        notifyState("recording");
        call.resolve(new JSObject().put("started", true));

        recordThread = new Thread(() -> recordLoop());
        recordThread.start();
    }

    private void recordLoop() {
        int minBuf = AudioRecord.getMinBufferSize(SAMPLE_RATE,
                AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        int bufSize = Math.max(minBuf, SAMPLE_RATE); // 至少 1 秒缓冲
        audioRecord = new AudioRecord(MediaRecorder.AudioSource.MIC,
                SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT, bufSize);
        if (audioRecord.getState() != AudioRecord.STATE_INITIALIZED) {
            recording = false;
            notifyError("录音初始化失败");
            return;
        }
        short[] buffer = new short[4096];
        audioRecord.startRecording();
        long lastVolumeEmit = 0;
        while (recording) {
            int read = audioRecord.read(buffer, 0, buffer.length);
            if (read > 0) {
                short[] chunk = new short[read];
                System.arraycopy(buffer, 0, chunk, 0, read);
                synchronized (recordedChunks) {
                    recordedChunks.add(chunk);
                }
                long now = System.currentTimeMillis();
                if (now - lastVolumeEmit > 100) {
                    lastVolumeEmit = now;
                    float peak = 0f;
                    for (int i = 0; i < read; i++) {
                        float v = Math.abs(buffer[i]) / 32768f;
                        if (v > peak) peak = v;
                    }
                    JSObject vol = new JSObject();
                    vol.put("level", Math.min(1f, peak * 6f));
                    notifyListeners("onVolume", vol);
                }
            }
        }
        try {
            audioRecord.stop();
            audioRecord.release();
        } catch (Exception ignored) {
        }
        audioRecord = null;
    }

    private void stopRecording() {
        recording = false;
        if (recordThread != null) {
            try {
                recordThread.join(2000);
            } catch (InterruptedException ignored) {
            }
            recordThread = null;
        }
    }

    private void recognize() {
        if (cancelRequested) return;
        if (!modelReady || recognizer == null) {
            notifyError("模型未就绪");
            return;
        }
        notifyState("processing");
        executor.execute(() -> {
            try {
                float[] samples = collectSamples();
                if (samples.length < SAMPLE_RATE / 2) { // < 0.5 秒视为无效
                    notifyState("idle");
                    notifyError("录音时间太短");
                    return;
                }
                OfflineStream stream = recognizer.createStream();
                stream.acceptWaveform(samples, SAMPLE_RATE);
                recognizer.decode(stream);
                String text = recognizer.getResult(stream).getText().trim();
                stream.release();
                notifyState("idle");
                if (text.isEmpty()) {
                    notifyError("没有识别到内容");
                    return;
                }
                JSObject ret = new JSObject();
                ret.put("text", text);
                notifyListeners("onResult", ret);
                Log.i(TAG, "recognized: " + text);
            } catch (Exception e) {
                Log.e(TAG, "recognize failed", e);
                notifyState("idle");
                notifyError("识别失败: " + e.getMessage());
            }
        });
    }

    private float[] collectSamples() {
        List<short[]> chunks;
        synchronized (recordedChunks) {
            chunks = new ArrayList<>(recordedChunks);
            recordedChunks.clear();
        }
        int total = 0;
        for (short[] c : chunks) total += c.length;
        float[] out = new float[total];
        int idx = 0;
        for (short[] c : chunks) {
            for (short s : c) {
                out[idx++] = s / 32768f;
            }
        }
        return out;
    }

    private void notifyState(String state) {
        JSObject o = new JSObject();
        o.put("state", state);
        notifyListeners("onState", o);
    }

    private void notifyError(String message) {
        JSObject o = new JSObject();
        o.put("message", message);
        notifyListeners("onError", o);
    }
}
