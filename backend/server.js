/**
 * 位置快照助手 - 后端服务入口
 * 
 * 功能：
 *   1. 接收用户B上传的照片 + 定位数据
 *   2. 存储到本地文件系统 + SQLite 数据库
 *   3. 通过 WebSocket 实时推送给用户A
 *   4. 提供 REST API 供用户A查询历史快照
 * 
 * 部署：node server.js
 * 建议使用 PM2: pm2 start server.js --name wechat-snapshot
 */

require('dotenv').config({ path: require('path').join(__dirname, '.env') })

const express = require('express')
const cors = require('cors')
const path = require('path')
const fs = require('fs')
const http = require('http')
const WebSocket = require('ws')

const SnapshotModel = require('./models/Snapshot')
const uploadRoutes = require('./routes/upload')
const authRoutes = require('./routes/auth')

// ==================== 配置 ====================
const PORT = process.env.PORT || 3000
const DB_PATH = process.env.DB_PATH || './data/snapshots.db'
const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads'

// ==================== 初始化 ====================
// 确保上传和数据目录存在
fs.mkdirSync(path.resolve(UPLOAD_DIR), { recursive: true })
fs.mkdirSync(path.dirname(path.resolve(DB_PATH)), { recursive: true })

const app = express()
const server = http.createServer(app)

// WebSocket 服务
const wss = new WebSocket.Server({ server })

// 数据库
const snapshotModel = new SnapshotModel(DB_PATH)

// 注入到 app 实例
app.set('snapshotModel', snapshotModel)
app.set('wss', wss)

// ==================== 中间件 ====================
app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// 静态文件服务 - 提供上传的图片
app.use('/uploads', express.static(path.resolve(UPLOAD_DIR)))

// 请求日志
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`)
  next()
})

// ==================== 路由 ====================

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    time: new Date().toISOString(),
    uptime: process.uptime()
  })
})

// 认证路由
app.use('/api/auth', authRoutes)

// 上传与查询路由
app.use('/api', uploadRoutes)

// 404
app.use((req, res) => {
  res.status(404).json({ success: false, message: '接口不存在' })
})

// 全局错误处理
app.use((err, req, res, next) => {
  console.error('[Error]', err)
  if (err.message && err.message.includes('仅支持')) {
    return res.status(400).json({ success: false, message: err.message })
  }
  res.status(500).json({ success: false, message: '服务器内部错误' })
})

// ==================== WebSocket ====================

// 存储 WebSocket 连接与 openId 的映射
const wsClients = new Map()

wss.on('connection', (ws, req) => {
  console.log('[WS] 新连接建立')

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message)
      
      if (data.type === 'register') {
        // 注册：绑定 openId 到该连接
        ws.openId = data.openId
        wsClients.set(data.openId, ws)
        console.log(`[WS] 用户 ${data.openId} 已注册`)
        ws.send(JSON.stringify({ type: 'registered', openId: data.openId }))
      }
    } catch (e) {
      console.error('[WS] 消息解析失败:', e)
    }
  })

  ws.on('close', () => {
    if (ws.openId) {
      wsClients.delete(ws.openId)
      console.log(`[WS] 用户 ${ws.openId} 断开连接`)
    }
  })

  ws.on('error', (err) => {
    console.error('[WS] 连接错误:', err)
  })
})

// ==================== 启动 ====================

// 导出 app 供 serverless 平台（Vercel）使用
module.exports = app

// 直接运行时启动 HTTP 服务
if (require.main === module) {
  server.listen(PORT, () => {
    console.log('')
    console.log('╔══════════════════════════════════════════╗')
    console.log('║     📍 位置快照助手 - 后端服务          ║')
    console.log('╠══════════════════════════════════════════╣')
    console.log(`║  地址: http://localhost:${PORT}           ║`)
    console.log(`║  API:  http://localhost:${PORT}/api       ║`)
    console.log(`║  WS:   ws://localhost:${PORT}             ║`)
    console.log(`║  图片: http://localhost:${PORT}/uploads    ║`)
    console.log('╚══════════════════════════════════════════╝')
    console.log('')
  })

  // 优雅退出
  process.on('SIGINT', () => {
    console.log('\n[Server] 正在关闭...')
    wss.close()
    server.close()
    process.exit(0)
  })
}
