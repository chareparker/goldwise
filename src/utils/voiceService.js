/**
 * 语音识别服务 - 封装 Capacitor 原生插件（VoiceRecognition）
 */
import { registerPlugin } from '@capacitor/core'

const VoiceRecognition = registerPlugin('VoiceRecognition')

class VoiceService {
  constructor() {
    this.state = 'idle' // idle | model_loading | model_ready | recording | processing | canceled
    this.listeners = { state: [], volume: [], result: [], error: [] }
    this._bound = false
  }

  isNative() {
    return typeof window !== 'undefined' && !!window.Capacitor && window.Capacitor.isNativePlatform()
  }

  /** 首次使用时绑定事件（幂等） */
  _bind() {
    if (this._bound || !this.isNative()) return
    this._bound = true
    VoiceRecognition.addListener('onState', (e) => {
      this.state = e.state
      this.listeners.state.forEach((cb) => cb(e.state))
    })
    VoiceRecognition.addListener('onVolume', (e) => {
      this.listeners.volume.forEach((cb) => cb(e.level || 0))
    })
    VoiceRecognition.addListener('onResult', (e) => {
      this.listeners.result.forEach((cb) => cb(e.text))
    })
    VoiceRecognition.addListener('onError', (e) => {
      this.listeners.error.forEach((cb) => cb(e.message))
    })
  }

  async loadModel() {
    if (!this.isNative()) return { ready: false }
    this._bind()
    try {
      await VoiceRecognition.loadModel()
      return { ready: true }
    } catch (e) {
      return { ready: false, error: e.message }
    }
  }

  /** 开始录音（长按按下时调用） */
  async start() {
    if (!this.isNative()) return { started: false }
    this._bind()
    try {
      await VoiceRecognition.start()
      return { started: true }
    } catch (e) {
      return { started: false, error: e.message }
    }
  }

  /** 停止录音并触发识别（松手时调用） */
  async stop() {
    if (!this.isNative()) return
    this._bind()
    try {
      await VoiceRecognition.stop()
    } catch (e) {
      this.listeners.error.forEach((cb) => cb(e.message))
    }
  }

  /** 取消（长按滑出按钮区域） */
  async cancel() {
    if (!this.isNative()) return
    this._bind()
    try {
      await VoiceRecognition.cancel()
    } catch (e) { /* ignore */ }
  }

  async getStatus() {
    if (!this.isNative()) return { modelReady: false, recording: false }
    this._bind()
    try {
      return await VoiceRecognition.getStatus()
    } catch (e) {
      return { modelReady: false, recording: false }
    }
  }

  onState(cb) { this.listeners.state.push(cb) }
  onVolume(cb) { this.listeners.volume.push(cb) }
  onResult(cb) { this.listeners.result.push(cb) }
  onError(cb) { this.listeners.error.push(cb) }

  /** 清空所有 JS 层回调（组件卸载/重新进入时调用，避免监听器累积导致重复触发） */
  reset() {
    this.listeners = { state: [], volume: [], result: [], error: [] }
  }
}

export const voiceService = new VoiceService()
