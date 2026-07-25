/**
 * 主页面逻辑
 * 分享入口自动拍照 + 定位上传，非分享入口展示引导
 */
const api = require('../../utils/api')
const app = getApp()

Page({
  data: {
    // 页面状态: loading | guide | capturing | uploading | success | error | requestAuth
    status: 'loading',
    loadingText: '正在进入...',
    progress: 0,
    errorMsg: '',
    location: null,
    photoPath: '',
    // 当前用户是否是分享者本人打开
    isSelfOpen: false
  },

  // ==================== 生命周期 ====================

  onLoad(options) {
    try {
      console.log('[Index] onLoad options:', JSON.stringify(options))
      
      // 先检查页面参数中是否直接有 sharer（从分享卡片打开时最可靠）
      const pageSharer = options.sharer || null
      
      // 尝试通过同步 API 获取启动参数
      let launchSharer = null
      let scene = 0
      try {
        const launchOpts = wx.getLaunchOptionsSync()
        scene = launchOpts.scene || 0
        launchSharer = (launchOpts.query && launchOpts.query.sharer) ? launchOpts.query.sharer : null
        console.log('[Index] launchOpts scene:', scene, 'query sharer:', launchSharer)
      } catch (e) {
        console.warn('[Index] getLaunchOptionsSync failed:', e)
      }
      
      // 优先用页面参数的 sharer，其次用 launch 的，再用 globalData 的
      const sharerOpenId = pageSharer || launchSharer || app.globalData.sharerOpenId
      
      // 分享场景值
      const shareScenes = [1007, 1008, 1044, 1036]
      const isSharedEntry = shareScenes.indexOf(Number(scene)) >= 0
      
      console.log('[Index] 最终 scene:', scene, 'isShared:', isSharedEntry, 'sharer:', sharerOpenId)
      
      // 存储 sharerOpenId 到 globalData 以便上传时使用
      if (sharerOpenId) {
        app.globalData.sharerOpenId = sharerOpenId
        app.globalData.isSharedEntry = true
        console.log('[Index] → 分享入口，进授权页')
        this.setData({ status: 'requestAuth' })
        return
      }
      
      if (isSharedEntry) {
        console.log('[Index] → 分享场景，进授权页')
        this.setData({ status: 'requestAuth' })
        return
      }
      
      // 默认：引导页
      console.log('[Index] → 普通入口，进引导页')
      this.setData({ status: 'guide' })

    } catch (err) {
      // 任何意外错误都兜底到引导页
      console.error('[Index] onLoad error:', err)
      this.setData({ status: 'guide' })
    }
  },

  /**
   * 分享配置
   * 在分享路径中携带分享者的 openId
   */
  onShareAppMessage() {
    const currentOpenId = app.globalData.currentOpenId || ''
    const shareConf = app.globalData.config.share
    
    return {
      title: shareConf.title,
      path: `/pages/index/index?sharer=${currentOpenId}`,
      imageUrl: shareConf.imageUrl,
      success(res) {
        console.log('[Index] 分享成功', res)
        wx.showToast({ title: '分享成功！等待好友打开', icon: 'success' })
      },
      fail(err) {
        console.error('[Index] 分享失败', err)
      }
    }
  },

  /**
   * 分享到朋友圈配置
   */
  onShareTimeline() {
    return {
      title: app.globalData.config.share.timelineTitle,
      query: '',
      imageUrl: ''
    }
  },

  // ==================== 用户操作 ====================

  /**
   * 用户点击授权按钮
   */
  handleRequestAuth() {
    this.startAutoCapture()
  },

  /**
   * 重试
   */
  handleRetry() {
    this.startAutoCapture()
  },

  /**
   * 返回首页/引导页
   */
  handleBackHome() {
    this.setData({ status: 'guide' })
  },

  /**
   * 打开微信原生地图查看位置
   */
  handleOpenMap() {
    const loc = this.data.location
    if (!loc) return
    wx.openLocation({
      latitude: loc.latitude,
      longitude: loc.longitude,
      name: '我的当前位置',
      scale: 16
    })
  },

  // ==================== 核心流程 ====================

  /**
   * 启动自动捕获流程：拍照 + 定位 → 上传
   */
  async startAutoCapture() {
    this.setData({ status: 'capturing', loadingText: '正在请求权限...', progress: 10 })

    // 步骤1：请求相机权限并拍照
    try {
      this.updateProgress(20, '正在打开相机...')
      const photoPath = await this.takePhoto()
      
      this.setData({ photoPath })
      this.updateProgress(50, '正在获取位置信息...')

      // 步骤2：获取地理位置
      const location = await api.getLocation()
      this.setData({ location })
      this.updateProgress(70, '正在发送数据...')

      // 步骤3：上传照片和位置数据
      this.setData({ status: 'uploading', loadingText: '数据传输中...' })
      await this.uploadSnapshot(photoPath, location)

      // 步骤4：完成
      this.setData({ 
        status: 'success', 
        progress: 100 
      })

    } catch (err) {
      console.error('[Index] 自动捕获失败:', err)
      this.setData({
        status: 'error',
        errorMsg: this.getErrorMessage(err)
      })
    }
  },

  /**
   * 调用摄像头拍照
   * 使用 wx.chooseImage（兼容性更好，隐私限制宽松）, sourceType camera 限制仅拍照
   */
  takePhoto() {
    return new Promise((resolve, reject) => {
      wx.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        sourceType: ['camera'],
        success(res) {
          const tempFilePath = res.tempFilePaths[0]
          console.log('[Index] 拍照成功:', tempFilePath)
          resolve(tempFilePath)
        },
        fail(err) {
          console.error('[Index] 拍照失败:', err)
          if (err.errMsg && err.errMsg.indexOf('cancel') >= 0) {
            reject(new Error('您取消了拍照'))
          } else if (err.errMsg && err.errMsg.indexOf('auth deny') >= 0) {
            reject(new Error('相机权限未授权，请在设置中开启'))
          } else {
            reject(new Error('拍照失败: ' + err.errMsg))
          }
        }
      })
    })
  },

  /**
   * 上传快照到后端
   */
  uploadSnapshot(photoPath, location) {
    const sharerOpenId = app.globalData.sharerOpenId
    const currentOpenId = app.globalData.currentOpenId

    const formData = {
      sharerOpenId: sharerOpenId || '',
      takerOpenId: currentOpenId || '',
      latitude: location.latitude,
      longitude: location.longitude,
      accuracy: location.accuracy,
      speed: location.speed,
      altitude: location.altitude,
      timestamp: Date.now()
    }

    return api.uploadFile(photoPath, formData)
  },

  // ==================== 辅助方法 ====================

  updateProgress(progress, text) {
    this.setData({ progress, loadingText: text })
  },

  /**
   * 获取用户友好的错误消息
   */
  getErrorMessage(err) {
    const msg = err.message || err.errMsg || '未知错误'
    
    const errorMap = {
      'auth deny': '权限未授权，请在设置中开启相机和位置权限',
      'cancel': '操作已取消',
      'timeout': '定位超时，请检查GPS是否开启',
      'network': '网络连接失败，请检查网络',
      'server': '服务器繁忙，请稍后重试'
    }

    for (const [key, value] of Object.entries(errorMap)) {
      if (msg.indexOf(key) >= 0) return value
    }
    return msg
  }
})
