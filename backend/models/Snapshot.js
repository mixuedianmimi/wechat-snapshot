/**
 * 数据模型 - 快照记录
 * 使用 JSON 文件进行本地持久化存储（无需原生编译）
 */
const path = require('path')
const fs = require('fs')

class SnapshotModel {
  constructor(dbPath) {
    // 将 SQLite 路径转为 JSON 文件路径
    this.dataDir = path.dirname(dbPath)
    this.dataFile = path.join(this.dataDir, 'snapshots.json')

    // 确保数据目录存在
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true })
    }

    // 加载数据
    this.records = this._load()
    console.log(`[SnapshotModel] 数据文件: ${this.dataFile}`)
    console.log(`[SnapshotModel] 已加载 ${this.records.length} 条记录`)
  }

  /**
   * 从文件加载数据
   */
  _load() {
    try {
      if (fs.existsSync(this.dataFile)) {
        const raw = fs.readFileSync(this.dataFile, 'utf-8')
        return JSON.parse(raw)
      }
    } catch (err) {
      console.error('[SnapshotModel] 数据加载失败，创建新库:', err.message)
    }
    return []
  }

  /**
   * 持久化到文件
   */
  _save() {
    try {
      fs.writeFileSync(this.dataFile, JSON.stringify(this.records, null, 2), 'utf-8')
    } catch (err) {
      console.error('[SnapshotModel] 数据保存失败:', err.message)
    }
  }

  /**
   * 创建快照记录
   */
  create(record) {
    const entry = {
      id: record.id,
      sharer_open_id: record.sharerOpenId,
      taker_open_id: record.takerOpenId,
      photo_path: record.photoPath,
      photo_url: record.photoUrl,
      latitude: record.latitude,
      longitude: record.longitude,
      accuracy: record.accuracy || 0,
      speed: record.speed || 0,
      altitude: record.altitude || 0,
      timestamp: record.timestamp,
      created_at: new Date().toISOString()
    }

    this.records.push(entry)
    this._save()

    return entry
  }

  /**
   * 根据 ID 获取记录
   */
  getById(id) {
    return this.records.find(r => r.id === id) || null
  }

  /**
   * 获取分享者收到的所有快照（分页，按时间倒序）
   */
  getBySharer(sharerOpenId, page = 1, pageSize = 20) {
    const offset = (page - 1) * pageSize
    return this.records
      .filter(r => r.sharer_open_id === sharerOpenId)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(offset, offset + pageSize)
  }

  /**
   * 获取分享者收到的快照总数
   */
  countBySharer(sharerOpenId) {
    return this.records.filter(r => r.sharer_open_id === sharerOpenId).length
  }

  /**
   * 获取最新一条快照
   */
  getLatest(sharerOpenId) {
    const filtered = this.records
      .filter(r => r.sharer_open_id === sharerOpenId)
      .sort((a, b) => b.timestamp - a.timestamp)
    return filtered.length > 0 ? filtered[0] : null
  }
}

module.exports = SnapshotModel
