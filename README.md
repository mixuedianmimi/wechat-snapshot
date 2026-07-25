# 位置快照助手 - 微信小程序

> 分享即可获取好友位置快照：当用户A将小程序分享给用户B后，用户B打开时自动触发拍照并获取定位，照片与位置数据实时发送至用户A。

## 项目结构

```
wechat-share-camera/
├── miniprogram/                # 微信小程序前端
│   ├── config.js               # ⭐ 集中配置（API地址/拍照/定位参数）
│   ├── app.js                  # 入口：场景检测 + 静默登录
│   ├── app.json                # 全局配置 + 权限声明
│   ├── app.wxss                # 全局样式
│   ├── project.config.json     # 开发者工具配置
│   ├── sitemap.json            # SEO 配置
│   ├── pages/
│   │   ├── index/              # 主页面
│   │   │   ├── index.js        # 核心逻辑：分享/拍照/定位/上传
│   │   │   ├── index.wxml      # 页面模板
│   │   │   ├── index.wxss      # 页面样式
│   │   │   └── index.json      # 页面配置
│   │   └── result/             # 快照列表页（用户A查看）
│   │       ├── result.js
│   │       ├── result.wxml
│   │       ├── result.wxss
│   │       └── result.json
│   └── utils/
│       └── api.js              # API 封装（网络请求/定位/上传）
├── backend/                    # 后端服务
│   ├── server.js               # 服务入口（Express + WebSocket）
│   ├── package.json
│   ├── .env.example            # 环境变量模板
│   ├── .env                    # 本地环境变量（不提交 git）
│   ├── Dockerfile              # Docker 容器构建
│   ├── docker-compose.yml      # Docker 编排（含 Nginx）
│   ├── ecosystem.config.js     # PM2 生产进程管理
│   ├── nginx.conf              # Nginx 反向代理配置
│   ├── deploy.sh               # 一键部署脚本
│   ├── test.sh                 # API 自动化测试
│   ├── routes/
│   │   ├── upload.js           # 照片上传 + 快照查询
│   │   └── auth.js             # 微信登录（code → openId）
│   ├── models/
│   │   └── Snapshot.js         # JSON 文件存储模型
│   ├── middleware/
│   │   └── upload.js           # multer 文件上传中间件
│   └── uploads/                # 照片存储目录
└── README.md
```

## 功能流程

```
用户A                      用户B
  │                         │
  │  分享小程序 ──────────→  │
  │  (携带 sharer=A_ID)     │
  │                         │  打开小程序
  │                         │  ├─ 检测场景值 1007/1008
  │                         │  ├─ 请求相机权限
  │                         │  ├─ 自动拍照（chooseMedia）
  │                         │  ├─ 获取 GPS 定位（getLocation）
  │                         │  └─ 上传到后端
  │                         │
  │  收到推送 ◀──────────────┤  (WebSocket 实时通知)
  │  ├─ 查看照片            │
  │  ├─ 在地图查看位置      │
  │  └─ 浏览历史记录        │
```

## 快速开始

### 1. 后端部署

```bash
# 进入后端目录
cd backend

# 复制环境变量配置
cp .env.example .env

# 编辑 .env 文件，填入你的微信小程序 AppID 和 AppSecret
# WECHAT_APPID=wx1234567890abcdef
# WECHAT_SECRET=your_app_secret_here
# DOMAIN=https://your-domain.com

# 安装依赖
npm install

# 启动服务
node server.js
```

#### Docker 部署（推荐）

```bash
# 确保已编辑 .env 文件
docker compose up -d
```

#### 生产环境部署

```bash
# 一键部署脚本（Ubuntu/Debian）
bash deploy.sh

# 或手动 PM2 部署
npm install -g pm2
pm2 start ecosystem.config.js
pm2 save
pm2 startup

# 配置 Nginx（HTTPS 反向代理）
sudo cp nginx.conf /etc/nginx/sites-available/wechat-snapshot
sudo sed -i 's/your-domain.com/你的域名/g' /etc/nginx/sites-available/wechat-snapshot
sudo ln -s /etc/nginx/sites-available/wechat-snapshot /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

### 2. 小程序配置

只需修改一个文件：`miniprogram/config.js`

```js
const config = {
  apiBaseUrl: 'https://你的域名.com/api',  // ← 改这里
  share: { /* 分享文案 */ },
  camera: { /* 拍照参数 */ },
  location: { /* 定位参数 */ }
}
```

然后修改 `miniprogram/project.config.json` 中的 `appid` 字段为你注册的小程序 AppID。其他代码无需改动。

## API 接口文档

### POST /api/auth/login

wx.login 换取 openId。

```
请求：{ "code": "wx.login 返回的 code" }
响应：{ "success": true, "openId": "xxx", "sessionKey": "xxx" }
```

### POST /api/upload/snapshot

上传快照（multipart/form-data）。

```
表单字段：
  photo          - 图片文件（必填）
  sharerOpenId   - 分享者 openId（必填）
  takerOpenId    - 拍照者 openId
  latitude       - 纬度（必填）
  longitude      - 经度（必填）
  accuracy       - 精度（米）
  speed          - 速度（km/h）
  altitude       - 海拔（米）
  timestamp      - 时间戳
```

### GET /api/snapshots

查询快照列表。

```
参数：openId, page(默认1), pageSize(默认20)
响应：{ "success": true, "data": [...], "pagination": {...} }
```

### GET /api/snapshot/:id

查询单条快照详情。

```
响应：{ "success": true, "data": { "id": "", "photo_url": "", ... } }
```

### WebSocket

连接：`ws://your-domain:3000`

```
# 注册（绑定 openId）
发送：{ "type": "register", "openId": "xxx" }
接收：{ "type": "registered", "openId": "xxx" }

# 收到新快照推送
接收：{ "type": "new_snapshot", "data": { ... } }
```

## 微信小程序发布流程

### 第一步：注册小程序

1. 访问 [微信公众平台](https://mp.weixin.qq.com/)
2. 点击「立即注册」→ 选择「小程序」
3. 填写邮箱、密码等信息完成注册
4. 完善小程序信息：名称、图标、介绍、类目

### 第二步：完善小程序信息

```
类目建议：工具 → 图片处理 或 生活服务 → 其他生活服务
```

由于小程序涉及「获取位置信息」和「拍照」功能，需要补充：

- **地理位置用途说明**：用于获取用户当前定位，并分享给指定的微信好友
- **相册/摄像头用途说明**：用于拍照记录当前场景，与好友确认位置

### 第三步：配置服务器域名

登录小程序管理后台 → 开发管理 → 开发设置 → 服务器域名：

```
request合法域名：     https://your-domain.com
uploadFile合法域名：  https://your-domain.com
socket合法域名：      wss://your-domain.com
downloadFile合法域名：https://your-domain.com
```

**注意**：
- 域名必须备案，且支持 HTTPS
- WebSocket 使用 wss:// 协议
- 开发阶段可在「开发者工具」中勾选「不校验合法域名」

### 第四步：配置隐私保护指引

管理后台 → 设置 → 基本设置 → 服务内容声明 → 用户隐私保护指引：

1. 点击「更新」隐私保护指引
2. 在「开发者收集的用户信息」中勾选：
   - **位置信息**：说明「用于分享给好友以确认您当前所在位置」
   - **相册（仅写入）权限**：说明「用于保存拍摄的快照照片」
3. 提交审核

### 第五步：代码开发与调试

1. 下载 [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
2. 导入项目：选择 `miniprogram/` 目录，填写 AppID
3. 在开发者工具中进行功能调试：
   - 测试分享功能（开发者工具支持扫码预览分享）
   - 测试拍照功能（真机调试）
   - 测试定位功能（真机调试）
   - 测试上传功能（配置合法域名后）

### 第六步：提交审核

1. 在微信开发者工具中点击「上传」，填写版本号和备注
2. 登录小程序管理后台 → 管理 → 版本管理
3. 在「开发版本」中找到刚上传的版本，点击「提交审核」
4. 填写审核信息：
   - **功能页面配置**：选择首页
   - **测试账号**：提供体验版测试账号（如需要）
   - **补充说明**：描述核心功能流程

```
审核备注示例：
本小程序用于好友间实时位置确认。主要功能：
1. 用户A分享小程序给好友
2. 好友打开后自动获取摄像头拍摄照片
3. 同时获取用户GPS定位信息
4. 照片与位置数据发送给用户A
5. 用户A可查看历史快照，并在地图中查看位置

需测试流程：分享→打开→授权→拍照→定位→上传
```

### 第七步：发布上线

审核通过后（通常 1-7 个工作日）：
1. 在「管理 → 版本管理 → 审核版本」中点击「提交发布」
2. 确认发布，小程序即可正式上线

### 第八步：体验版测试（可选）

审核期间可以先生成体验版：
1. 在「开发版本」中选择版本，设为「体验版」
2. 添加体验成员（在「成员管理」中）
3. 体验成员扫码即可使用体验版

## 技术要点

### 场景值检测

| 场景值 | 说明 |
|--------|------|
| 1007 | 单人聊天会话中的卡片 |
| 1008 | 群聊会话中的卡片 |
| 1044 | 带 shareTicket 的消息卡片 |

在 `app.js` 的 `onLaunch` 中检测，判断是否被分享进入。

### 自动拍照

使用 `wx.chooseMedia` API，配置：
- `sourceType: ['camera']` — 仅相机
- `camera: 'back'` — 默认后置摄像头
- `count: 1` — 仅拍摄一张

注意：该 API 会弹出系统拍照界面，用户需点击快门。如需完全自动拍照，需要在小程序类目中申请「IT科技 → 软件服务提供商」或相关类目，使用 `<camera>` 组件 + `CameraContext.takePhoto()` 实现。

### 定位授权

微信要求 `wx.getLocation` 必须在 `app.json` 中提前声明：
```json
{
  "permission": {
    "scope.userLocation": {
      "desc": "需要获取您的位置信息以便分享给好友"
    }
  },
  "requiredPrivateInfos": ["getLocation"]
}
```

### 图片存储

后端使用 `multer` 处理文件上传，按日期分目录存储：
```
uploads/
├── 20260718/
│   ├── uuid-photo-1.jpg
│   └── uuid-photo-2.jpg
└── 20260719/
    └── ...
```

### 数据持久化

使用 `better-sqlite3` 本地 SQLite 数据库，表结构：

```sql
snapshots (
  id, sharer_open_id, taker_open_id, 
  photo_path, photo_url,
  latitude, longitude, accuracy, speed, altitude,
  timestamp, created_at
)
```

## 生产环境建议

1. **HTTPS 证书**：使用 Nginx 反向代理 + Let's Encrypt 免费证书
2. **进程守护**：使用 PM2 管理 Node.js 进程
3. **图片 CDN**：建议将图片上传到腾讯云 COS / 阿里云 OSS
4. **数据库**：生产环境建议切换到 MySQL/MongoDB
5. **日志**：接入日志收集系统
6. **限流**：防止恶意上传大量文件
7. **图片压缩**：后端压缩大图，减少存储和带宽

```bash
# PM2 部署示例
npm install -g pm2
pm2 start server.js --name wechat-snapshot
pm2 save
pm2 startup
```

## Nginx 反向代理配置示例

```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.com;

    ssl_certificate     /etc/ssl/cert.pem;
    ssl_certificate_key /etc/ssl/key.pem;

    # 代理后端 API
    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    # 代理图片访问
    location /uploads/ {
        proxy_pass http://127.0.0.1:3000;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    # WebSocket
    location /ws/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```
