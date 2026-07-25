/**
 * 文件上传中间件配置
 * 使用 multer 处理 multipart/form-data 上传
 */

const multer = require('multer')
const path = require('path')
const { v4: uuidv4 } = require('uuid')
const fs = require('fs')

const uploadDir = process.env.UPLOAD_DIR || './uploads'

// 确保上传目录存在
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true })
}

// 文件存储配置
const storage = multer.diskStorage({
  destination(req, file, cb) {
    // 按日期分目录存储
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '')
    const dir = path.join(uploadDir, today)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    cb(null, dir)
  },
  filename(req, file, cb) {
    // 生成唯一文件名
    const ext = path.extname(file.originalname) || '.jpg'
    const filename = `${uuidv4()}${ext}`
    cb(null, filename)
  }
})

// 文件过滤器 - 仅允许图片
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true)
  } else {
    cb(new Error('仅支持 JPG、PNG、WebP、GIF 格式的图片'), false)
  }
}

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 限制 10MB
    files: 1
  }
})

module.exports = upload
