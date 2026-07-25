/**
 * API 工具模块
 * 封装小程序内所有网络请求
 */
const app = getApp()

/**
 * 基础请求封装
 */
function request(url, method = 'GET', data = {}, header = {}) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: `${app.globalData.apiBaseUrl}${url}`,
      method,
      data,
      header: {
        'content-type': 'application/json',
        'Bypass-Tunnel-Reminder': 'true',
        ...header
      },
      success(res) {
        if (res.statusCode === 200) {
          resolve(res.data)
        } else {
          reject(res)
        }
      },
      fail(err) {
        reject(err)
      }
    })
  })
}

/**
 * 上传文件（图片）
 * @param {string} filePath - 本地临时文件路径
 * @param {object} formData - 附加表单数据
 */
function uploadFile(filePath, formData = {}) {
  return new Promise((resolve, reject) => {
    wx.uploadFile({
      url: `${app.globalData.apiBaseUrl}/upload/snapshot`,
      filePath,
      name: 'photo',
      formData,
      header: {
        'Bypass-Tunnel-Reminder': 'true'
      },
      success(res) {
        if (res.statusCode === 200) {
          try {
            resolve(JSON.parse(res.data))
          } catch (e) {
            reject(new Error('响应解析失败'))
          }
        } else {
          reject(res)
        }
      },
      fail(err) {
        reject(err)
      }
    })
  })
}

/**
 * 获取地理位置
 * 优先使用高精度，降级为低精度
 */
function getLocation() {
  return new Promise((resolve, reject) => {
    // 先检查授权状态
    wx.getSetting({
      success(settingRes) {
        const auth = settingRes.authSetting['scope.userLocation']
        
        if (auth === false) {
          // 用户之前拒绝过，引导打开设置
          wx.showModal({
            title: '需要定位权限',
            content: '请授权位置信息，以便将您的定位发送给分享者',
            confirmText: '去授权',
            success(modalRes) {
              if (modalRes.confirm) {
                wx.openSetting({
                  success(settingResult) {
                    if (settingResult.authSetting['scope.userLocation']) {
                      // 用户已授权，重新获取
                      doGetLocation(resolve, reject)
                    } else {
                      reject(new Error('用户拒绝位置授权'))
                    }
                  }
                })
              } else {
                reject(new Error('用户取消位置授权'))
              }
            }
          })
          return
        }

        // 未询问过或已授权，直接获取
        doGetLocation(resolve, reject)
      },
      fail() {
        // getSetting 失败，直接尝试获取
        doGetLocation(resolve, reject)
      }
    })
  })
}

/**
 * 实际执行获取位置
 */
function doGetLocation(resolve, reject) {
  const locConf = app.globalData.config.location
  wx.getLocation({
    type: locConf.type,
    isHighAccuracy: locConf.highAccuracy,
    highAccuracyExpireTime: locConf.highAccuracyExpireTime,
    success(res) {
      resolve({
        latitude: res.latitude,
        longitude: res.longitude,
        speed: res.speed || 0,
        accuracy: res.accuracy || 0,
        altitude: res.altitude || 0
      })
    },
    fail(err) {
      // 高精度失败，降级尝试
      if (err.errMsg && err.errMsg.indexOf('timeout') >= 0) {
        wx.getLocation({
          type: locConf.type,
          isHighAccuracy: false,
          success(fallbackRes) {
            resolve({
              latitude: fallbackRes.latitude,
              longitude: fallbackRes.longitude,
              speed: fallbackRes.speed || 0,
              accuracy: fallbackRes.accuracy || 0,
              altitude: fallbackRes.altitude || 0
            })
          },
          fail(fallbackErr) {
            reject(fallbackErr)
          }
        })
      } else {
        reject(err)
      }
    }
  })
}

/**
 * 获取快照记录（用户A查看）
 * @param {string} openId - 用户openId
 */
function getSnapshots(openId) {
  return request(`/snapshots?openId=${openId}`)
}

/**
 * 查询某条快照详情
 */
function getSnapshotDetail(recordId) {
  return request(`/snapshot/${recordId}`)
}

module.exports = {
  request,
  uploadFile,
  getLocation,
  getSnapshots,
  getSnapshotDetail
}
