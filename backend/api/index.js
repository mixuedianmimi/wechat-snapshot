/**
 * Vercel Serverless 入口
 * 将 Express app 导出为 Vercel 函数
 */
const app = require('../server')

module.exports = app
