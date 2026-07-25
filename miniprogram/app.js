/**
 * 位置快照助手 - 小程序入口
 * 功能：用户B通过用户A的分享进入时，
 *       自动拍照 + 获取位置 → 发送给用户A
 */
const config = require('./config')

App({
  globalData: {
    // 后端 API 地址（在 config.js 中统一配置）
    apiBaseUrl: config.apiBaseUrl,
    // 当前用户 openId（通过 wx.login 获取后由后端返回）
    currentOpenId: '',
    // 分享者 openId（从分享路径参数中获取）
    sharerOpenId: '',
    // 是否为被分享者进入
    isSharedEntry: false,
    // 全局配置引用
    config
  },

  onLaunch(options) {
    console.log('[App] onLaunch', JSON.stringify(options))

    // 使用同步 API 更可靠地检测分享入口
    try {
      const launchOpts = wx.getLaunchOptionsSync()
      this.detectShareEntry((options && options.query) || {}, launchOpts.scene)
    } catch (e) {
      console.warn('[App] 启动参数获取失败:', e)
    }

    // 静默登录，获取 openId
    this.silentLogin()
  },

  onShow(options) {
    console.log('[App] onShow')
    // 热启动时也检测场景
    try {
      const enterOpts = wx.getEnterOptionsSync()
      if (enterOpts && enterOpts.scene) {
        this.detectShareEntry(enterOpts.query || {}, enterOpts.scene)
      }
    } catch (e) {
      console.warn('[App] onShow 参数获取失败:', e)
    }
  },

  /**
   * 检测是否通过分享进入
   * 场景值说明：
   *   1007 - 单人聊天会话中的卡片
   *   1008 - 群聊会话中的卡片
   *   1044 - 带 shareTicket 的小程序消息卡片
   *   1036 - App 分享消息卡片
   */
  detectShareEntry(query, scene) {
    const shareScenes = [1007, 1008, 1044, 1036]
    const sceneNum = Number(scene)

    console.log('[App] 场景检测 scene:', sceneNum, 'query:', JSON.stringify(query))

    if (shareScenes.indexOf(sceneNum) >= 0) {
      this.globalData.isSharedEntry = true
      console.log('[App] 检测到分享入口，场景值:', sceneNum)

      // 从 query 参数中提取分享者的 openId
      if (query && query.sharer) {
        this.globalData.sharerOpenId = query.sharer
        console.log('[App] 分享者 openId:', this.globalData.sharerOpenId)
      }
    } else {
      console.log('[App] 非分享入口，场景值:', sceneNum)
    }
  },

  /**
   * 静默登录：wx.login 获取 code → 后端换取 openId
   */
  silentLogin() {
    wx.login({
      success: (res) => {
        if (res.code) {
          console.log('[App] wx.login 成功')
          // 将 code 发送给后端换取 openId
          this.exchangeOpenId(res.code)
        } else {
          console.error('[App] wx.login 失败:', res.errMsg)
        }
      },
      fail: (err) => {
        console.error('[App] wx.login 调用失败:', err)
      }
    })
  },

  /**
   * 后端 code → openId 交换
   */
  exchangeOpenId(code) {
    wx.request({
      url: `${this.globalData.apiBaseUrl}/auth/login`,
      method: 'POST',
      data: { code },
      success: (res) => {
        if (res.data && res.data.openId) {
          this.globalData.currentOpenId = res.data.openId
          console.log('[App] openId 获取成功')
        }
      },
      fail: (err) => {
        console.error('[App] openId 交换失败:', err)
      }
    })
  }
})
