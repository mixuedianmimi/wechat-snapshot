/**
 * PM2 生产环境配置
 * 使用: pm2 start ecosystem.config.js
 */
module.exports = {
  apps: [{
    name: 'wechat-snapshot',
    script: 'server.js',
    cwd: __dirname,
    instances: 1,
    exec_mode: 'fork',
    max_memory_restart: '256M',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    // 日志配置
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    error_file: './logs/error.log',
    out_file: './logs/access.log',
    merge_logs: true,
    // 自动重启
    max_restarts: 10,
    min_uptime: '10s',
    // 优雅关闭
    kill_timeout: 5000,
    listen_timeout: 3000
  }]
}
