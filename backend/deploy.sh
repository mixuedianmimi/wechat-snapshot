#!/bin/bash
# ============================================
# 位置快照助手 - 一键部署脚本
# 适用于 Ubuntu/Debian 服务器
# ============================================

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

log() { echo -e "${GREEN}[✓]${NC} $1"; }
warn() { echo -e "${YELLOW}[!]${NC} $1"; }
error() { echo -e "${RED}[✗]${NC} $1"; exit 1; }

echo "========================================"
echo "  位置快照助手 - 后端部署"
echo "========================================"
echo ""

# ------------------- 1. 环境检测 -------------------
log "检测环境..."

command -v node >/dev/null 2>&1 || error "请先安装 Node.js 18+"
command -v npm >/dev/null 2>&1 || error "请先安装 npm"
command -v nginx >/dev/null 2>&1 || warn "未检测到 Nginx，HTTPS 代理将不可用"

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
log "Node.js 版本: $(node -v)"
log "npm 版本: $(npm -v)"

# ------------------- 2. 安装依赖 -------------------
log "安装依赖..."
npm install --production

# ------------------- 3. 环境变量 -------------------
if [ ! -f .env ]; then
    warn ".env 文件不存在，从模板创建..."
    cp .env.example .env
    echo ""
    echo "请编辑 .env 文件，填入微信小程序的 AppID 和 Secret："
    echo "  WECHAT_APPID=wx_your_appid"
    echo "  WECHAT_SECRET=your_secret"
    echo "  DOMAIN=https://your-domain.com"
    echo ""
    read -p "按 Enter 继续（稍后手动编辑 .env）..."
fi

# ------------------- 4. 目录准备 -------------------
log "创建运行目录..."
mkdir -p uploads data logs

# ------------------- 5. PM2 配置 -------------------
if command -v pm2 >/dev/null 2>&1; then
    log "检测到 PM2，使用 PM2 启动..."
    pm2 start ecosystem.config.js
    pm2 save
    pm2 startup | bash 2>/dev/null || warn "PM2 开机自启设置失败，请手动执行 pm2 startup"
else
    warn "未安装 PM2，使用 nohup 启动..."
    log "安装 PM2 推荐: npm install -g pm2"
    nohup node server.js > logs/server.log 2>&1 &
    echo $! > app.pid
    log "进程 PID: $(cat app.pid)"
fi

# ------------------- 6. Nginx 配置提示 -------------------
if command -v nginx >/dev/null 2>&1; then
    echo ""
    log "Nginx 配置步骤："
    echo "  1. 复制配置: sudo cp nginx.conf /etc/nginx/sites-available/wechat-snapshot"
    echo "  2. 替换域名: sudo sed -i 's/your-domain.com/你的域名/g' /etc/nginx/sites-available/wechat-snapshot"
    echo "  3. 启用站点: sudo ln -s /etc/nginx/sites-available/wechat-snapshot /etc/nginx/sites-enabled/"
    echo "  4. 测试配置: sudo nginx -t"
    echo "  5. 重载:     sudo systemctl reload nginx"
    echo "  6. SSL证书:  sudo certbot --nginx -d 你的域名"
fi

echo ""
echo "========================================"
log "部署完成！"
echo ""
echo "API 地址: http://localhost:3000/api"
echo "健康检查: http://localhost:3000/api/health"
echo "========================================"
