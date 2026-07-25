/**
 * 上传相关路由
 * - POST /upload/snapshot  - 接收快照（照片+位置）
 * - GET  /snapshots        - 查询快照列表
 * - GET  /snapshot/:id     - 查询快照详情
 */

const express = require('express')
const { v4: uuidv4 } = require('uuid')
const path = require('path')
const upload = require('../middleware/upload')

const router = express.Router()

/**
 * POST /api/upload/snapshot
 * 接收用户B上传的照片与定位数据
 * 
 * 表单字段：
 *   - photo: 图片文件（multipart）
 *   - sharerOpenId: 分享者（用户A）openId
 *   - takerOpenId: 拍照者（用户B）openId
 *   - latitude: 纬度
 *   - longitude: 经度
 *   - accuracy: 定位精度（米）
 *   - speed: 速度（km/h）
 *   - altitude: 海拔（米）
 *   - timestamp: 拍照时间戳
 */
router.post('/upload/snapshot', upload.single('photo'), (req, res) => {
  try {
    const file = req.file
    if (!file) {
      return res.status(400).json({ 
        success: false, 
        message: '未接收到照片文件' 
      })
    }

    const {
      sharerOpenId,
      takerOpenId,
      latitude,
      longitude,
      accuracy,
      speed,
      altitude,
      timestamp
    } = req.body

    // 参数校验
    if (!sharerOpenId) {
      return res.status(400).json({ 
        success: false, 
        message: '缺少分享者信息 (sharerOpenId)' 
      })
    }
    if (!latitude || !longitude) {
      return res.status(400).json({ 
        success: false, 
        message: '缺少位置信息 (latitude/longitude)' 
      })
    }

    // 构建访问 URL
    const domain = process.env.DOMAIN || `http://localhost:${process.env.PORT || 3000}`
    const photoUrl = `${domain}/uploads/${path.basename(path.dirname(file.path))}/${file.filename}`

    // 创建数据库记录
    const snapshotModel = req.app.get('snapshotModel')
    const record = snapshotModel.create({
      id: uuidv4(),
      sharerOpenId,
      takerOpenId: takerOpenId || '',
      photoPath: file.path,
      photoUrl,
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      accuracy: parseFloat(accuracy) || 0,
      speed: parseFloat(speed) || 0,
      altitude: parseFloat(altitude) || 0,
      timestamp: parseInt(timestamp) || Date.now()
    })

    console.log(`[Upload] 快照已保存: ${record.id}`)
    console.log(`  分享者: ${sharerOpenId}`)
    console.log(`  拍照者: ${takerOpenId || '未知'}`)
    console.log(`  位置: ${latitude}, ${longitude}`)

    // 通过 WebSocket 实时推送给分享者（如果已连接）
    const wss = req.app.get('wss')
    if (wss) {
      wss.clients.forEach(client => {
        if (client.openId === sharerOpenId && client.readyState === 1) {
          client.send(JSON.stringify({
            type: 'new_snapshot',
            data: record
          }))
        }
      })
    }

    res.json({
      success: true,
      message: '快照上传成功',
      data: {
        id: record.id,
        photoUrl: record.photo_url,
        latitude: record.latitude,
        longitude: record.longitude
      }
    })

  } catch (err) {
    console.error('[Upload] 上传处理失败:', err)
    res.status(500).json({ 
      success: false, 
      message: '服务器处理失败，请稍后重试' 
    })
  }
})

/**
 * GET /api/snapshots?openId=xxx&page=1&pageSize=20
 * 查询分享者收到的所有快照
 */
router.get('/snapshots', (req, res) => {
  try {
    const { openId, page = 1, pageSize = 20 } = req.query

    if (!openId) {
      return res.status(400).json({ 
        success: false, 
        message: '缺少 openId 参数' 
      })
    }

    const snapshotModel = req.app.get('snapshotModel')
    const snapshots = snapshotModel.getBySharer(
      openId,
      parseInt(page),
      parseInt(pageSize)
    )
    const total = snapshotModel.countBySharer(openId)

    res.json({
      success: true,
      data: snapshots,
      pagination: {
        page: parseInt(page),
        pageSize: parseInt(pageSize),
        total
      }
    })

  } catch (err) {
    console.error('[Snapshots] 查询失败:', err)
    res.status(500).json({ 
      success: false, 
      message: '查询失败' 
    })
  }
})

/**
 * GET /api/snapshot/:id
 * 查询单条快照详情
 */
router.get('/snapshot/:id', (req, res) => {
  try {
    const { id } = req.params
    const snapshotModel = req.app.get('snapshotModel')
    const record = snapshotModel.getById(id)

    if (!record) {
      return res.status(404).json({ 
        success: false, 
        message: '记录不存在' 
      })
    }

    res.json({
      success: true,
      data: record
    })

  } catch (err) {
    console.error('[Snapshot] 查询详情失败:', err)
    res.status(500).json({ 
      success: false, 
      message: '查询失败' 
    })
  }
})

module.exports = router
