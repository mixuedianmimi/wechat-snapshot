/**
 * 小程序全局配置
 * 修改此文件中的配置项即可完成部署
 */

const config = {
  // 后端 API 地址 - Render 免费部署
  apiBaseUrl: 'https://wechat-snapshot.onrender.com/api',

  // 分享配置
  share: {
    title: '快看看你在哪里？立即拍照定位！',
    timelineTitle: '位置快照助手 - 分享即拍照定位',
    // 自定义分享图片路径（留空使用默认截图）
    imageUrl: ''
  },

  // 拍照配置
  camera: {
    // 照片压缩质量：original | compressed
    sizeType: 'compressed',
    // 摄像头方向：back（后置）| front（前置）
    devicePosition: 'back'
  },

  // 定位配置
  location: {
    // gcj02 国测局坐标系（微信地图使用）
    // wgs84 GPS 坐标系
    type: 'gcj02',
    // 是否使用高精度
    highAccuracy: true,
    // 高精度超时时间（毫秒）
    highAccuracyExpireTime: 5000
  }
}

module.exports = config
