/**
 * 快照列表页 - 用户A查看收到的快照
 */
const api = require('../../utils/api')
const app = getApp()

Page({
  data: {
    snapshots: [],
    loading: true,
    loadingMore: false,
    hasMore: true,
    page: 1,
    pageSize: 20
  },

  onLoad() {
    this.loadSnapshots()
  },

  onPullDownRefresh() {
    this.setData({ page: 1, snapshots: [] })
    this.loadSnapshots().then(() => {
      wx.stopPullDownRefresh()
    })
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loadingMore) {
      this.loadMore()
    }
  },

  /**
   * 加载快照列表
   */
  async loadSnapshots() {
    const openId = app.globalData.currentOpenId
    if (!openId) {
      // openId 尚未获取，等待后重试
      setTimeout(() => this.loadSnapshots(), 1000)
      return
    }

    this.setData({ loading: true })

    try {
      const res = await api.getSnapshots(openId)
      const snapshots = (res.data || []).map(item => ({
        ...item,
        formattedTime: this.formatTime(item.timestamp)
      }))

      this.setData({
        snapshots,
        loading: false,
        hasMore: snapshots.length >= this.data.pageSize
      })
    } catch (err) {
      console.error('[Result] 加载失败:', err)
      this.setData({ loading: false })
      wx.showToast({ title: '加载失败', icon: 'none' })
    }
  },

  /**
   * 加载更多
   */
  async loadMore() {
    this.setData({ loadingMore: true })
    const nextPage = this.data.page + 1

    try {
      const openId = app.globalData.currentOpenId
      const res = await api.request(
        `/snapshots?openId=${openId}&page=${nextPage}&pageSize=${this.data.pageSize}`
      )

      const newItems = (res.data || []).map(item => ({
        ...item,
        formattedTime: this.formatTime(item.timestamp)
      }))

      this.setData({
        snapshots: [...this.data.snapshots, ...newItems],
        page: nextPage,
        loadingMore: false,
        hasMore: newItems.length >= this.data.pageSize
      })
    } catch (err) {
      this.setData({ loadingMore: false })
      console.error('[Result] 加载更多失败:', err)
    }
  },

  /**
   * 查看详情 - 预览大图 + 在地图上查看位置
   */
  handleViewDetail(e) {
    const id = e.currentTarget.dataset.id
    const snapshot = this.data.snapshots.find(s => s.id === id)
    
    if (!snapshot) return

    // 预览照片
    wx.previewImage({
      urls: [snapshot.photoUrl],
      current: snapshot.photoUrl
    })

    // 同时弹窗提示：是否打开地图查看位置
    wx.showModal({
      title: '查看位置',
      content: `是否在地图上查看此位置？\n纬度: ${snapshot.latitude}\n经度: ${snapshot.longitude}`,
      confirmText: '打开地图',
      success(res) {
        if (res.confirm) {
          wx.openLocation({
            latitude: snapshot.latitude,
            longitude: snapshot.longitude,
            name: '好友快照位置',
            scale: 15
          })
        }
      }
    })
  },

  /**
   * 时间格式化
   */
  formatTime(timestamp) {
    const date = new Date(timestamp)
    const now = new Date()
    const diff = now - date
    const day = 24 * 60 * 60 * 1000

    const pad = n => String(n).padStart(2, '0')
    const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`

    if (diff < day && date.getDate() === now.getDate()) {
      return `今天 ${time}`
    } else if (diff < 2 * day) {
      return `昨天 ${time}`
    } else {
      return `${date.getMonth() + 1}/${date.getDate()} ${time}`
    }
  }
})
