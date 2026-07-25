#!/bin/bash
# ============================================
# 位置快照助手 - API 功能测试
# 使用方法: bash test.sh
# ============================================

BASE_URL="http://localhost:3000"

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

PASS=0
FAIL=0

check() {
    local name="$1"
    local expected="$2"
    local actual="$3"
    if echo "$actual" | grep -q "$expected"; then
        echo -e "  ${GREEN}✓${NC} $name"
        PASS=$((PASS + 1))
    else
        echo -e "  ${RED}✗${NC} $name (期望包含: $expected)"
        FAIL=$((FAIL + 1))
    fi
}

echo "========================================"
echo "  位置快照助手 - API 测试"
echo "========================================"
echo ""

# ------------------- 1. 健康检查 -------------------
echo "[1] 健康检查"
RESP=$(curl -s "$BASE_URL/api/health")
check "GET /api/health" "ok" "$RESP"
echo ""

# ------------------- 2. 登录接口 -------------------
echo "[2] 登录接口"
RESP=$(curl -s -X POST "$BASE_URL/api/auth/login" \
    -H "Content-Type: application/json" \
    -d '{"code":"test_code_123"}')
check "POST /api/auth/login" "success" "$RESP"
SHARER_ID=$(echo "$RESP" | python3 -c "import sys,json; print(json.load(sys.stdin)['openId'])" 2>/dev/null || echo "dev_unknown")
echo ""

# ------------------- 3. 上传快照 -------------------
echo "[3] 上传照片 + 定位"

# 创建测试图片（1x1 红色 PNG）
python3 -c "
import struct, zlib, os, tempfile
def chunk(t,d): c=t+d; return struct.pack('>I',len(d))+c+struct.pack('>I',zlib.crc32(c)&0xffffffff)
ihdr=struct.pack('>IIBBBBB',1,1,8,2,0,0,0)
raw=b'\x00\xff\x00\x00'
idat=zlib.compress(raw)
png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',ihdr)+chunk(b'IDAT',idat)+chunk(b'IEND',b'')
p=os.path.join(tempfile.gettempdir(),'api_test.png')
with open(p,'wb') as f: f.write(png)
print(p)
" 2>/dev/null

TEST_IMG=$(python3 -c "import tempfile,os; print(os.path.join(tempfile.gettempdir(),'api_test.png'))" 2>/dev/null)

if [ -f "$TEST_IMG" ]; then
    RESP=$(curl -s -X POST "$BASE_URL/api/upload/snapshot" \
        -F "photo=@$TEST_IMG" \
        -F "sharerOpenId=test_sharer" \
        -F "takerOpenId=test_taker" \
        -F "latitude=39.9042" \
        -F "longitude=116.4074")
    check "POST /api/upload/snapshot" "success" "$RESP"
else
    echo -e "  ${YELLOW}⊘${NC} 跳过（无法创建测试图片）"
fi
echo ""

# ------------------- 4. 查询快照列表 -------------------
echo "[4] 查询快照列表"
RESP=$(curl -s "$BASE_URL/api/snapshots?openId=test_sharer")
check "GET /api/snapshots" "success" "$RESP"
check "  包含分页信息" "page" "$RESP"
echo ""

# ------------------- 5. 404 处理 -------------------
echo "[5] 错误处理"
RESP=$(curl -s "$BASE_URL/api/nonexistent")
check "GET /api/nonexistent 返回404" "接口不存在" "$RESP"
echo ""

# ------------------- 6. 参数校验 -------------------
echo "[6] 参数校验"
RESP=$(curl -s -X POST "$BASE_URL/api/upload/snapshot" \
    -F "sharerOpenId=test" \
    -F "latitude=39.9" \
    -F "longitude=116.4")
check "POST /api/upload/snapshot 无文件" "未接收到照片文件" "$RESP"
echo ""

# ------------------- 结果汇总 -------------------
echo "========================================"
echo -e "  通过: ${GREEN}$PASS${NC}   失败: ${RED}$FAIL${NC}"
if [ $FAIL -eq 0 ]; then
    echo -e "  ${GREEN}全部测试通过!${NC}"
else
    echo -e "  ${RED}存在失败项，请检查${NC}"
fi
echo "========================================"
