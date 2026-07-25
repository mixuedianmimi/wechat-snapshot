/**
 * 认证相关路由
 * - POST /auth/login  - wx.login code 换取 openId
 */

const express = require('express')
const axios = require('axios')

const router = express.Router()

/**
 * POST /api/auth/login
 * 小程序端 wx.login 获取 code 后，调用此接口换取 openId
 */
router.post('/login', async (req, res) => {
  try {
    const { code } = req.body

    if (!code) {
      return res.status(400).json({ 
        success: false, 
        message: '缺少 code 参数' 
      })
    }

    const appId = process.env.WECHAT_APPID
    const secret = process.env.WECHAT_SECRET

    if (!appId || !secret || appId === 'your_appid_here') {
      // 未配置 AppID/Secret 时，返回模拟数据（仅开发阶段）
      console.warn('[Auth] 未配置微信 AppID/Secret，使用开发模式')
      return res.json({
        success: true,
        openId: `dev_openid_${Date.now()}`,
        sessionKey: 'dev_session_key',
        unionId: ''
      })
    }

    // 调用微信 code2session 接口
    const response = await axios.get('https://api.weixin.qq.com/sns/jscode2session', {
      params: {
        appid: appId,
        secret: secret,
        js_code: code,
        grant_type: 'authorization_code'
      }
    })

    const { openid, session_key, unionid, errcode, errmsg } = response.data

    if (errcode) {
      console.error('[Auth] 微信 code2session 失败:', errcode, errmsg)
      return res.status(400).json({
        success: false,
        message: `登录失败: ${errmsg}`
      })
    }

    console.log('[Auth] 登录成功, openId:', openid)

    res.json({
      success: true,
      openId: openid,
      sessionKey: session_key,
      unionId: unionid || ''
    })

  } catch (err) {
    console.error('[Auth] 登录异常:', err)
    res.status(500).json({ 
      success: false, 
      message: '登录服务异常' 
    })
  }
})

module.exports = router
