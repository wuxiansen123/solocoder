#!/bin/bash

echo "========================================="
echo "配置管理中心 - 启动验证脚本"
echo "========================================="

# 颜色定义
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 检查 Docker
echo -e "\n${YELLOW}[1/5] 检查 Docker 状态...${NC}"
if command -v docker &> /dev/null; then
    echo -e "${GREEN}✓ Docker 已安装: $(docker --version)${NC}"
else
    echo -e "${RED}✗ Docker 未安装，请先安装 Docker${NC}"
    exit 1
fi

# 检查 Docker Compose
echo -e "\n${YELLOW}[2/5] 检查 Docker Compose 状态...${NC}"
if command -v docker-compose &> /dev/null || docker compose version &> /dev/null; then
    echo -e "${GREEN}✓ Docker Compose 已安装${NC}"
else
    echo -e "${RED}✗ Docker Compose 未安装，请先安装 Docker Compose${NC}"
    exit 1
fi

# 检查 .env 文件
echo -e "\n${YELLOW}[3/5] 检查环境变量文件...${NC}"
if [ -f .env ]; then
    echo -e "${GREEN}✓ .env 文件已存在${NC}"
else
    echo -e "${YELLOW}⚠ .env 文件不存在，正在从 .env.example 复制...${NC}"
    cp .env.example .env
    echo -e "${GREEN}✓ 已创建 .env 文件${NC}"
fi

# 检查端口
echo -e "\n${YELLOW}[4/5] 检查端口占用...${NC}"
PORTS=(3000 3001 5432 6379 9200)
for PORT in "${PORTS[@]}"; do
    if lsof -Pi :$PORT -sTCP:LISTEN -t >/dev/null 2>&1; then
        echo -e "${YELLOW}⚠ 端口 $PORT 已被占用${NC}"
    else
        echo -e "${GREEN}✓ 端口 $PORT 可用${NC}"
    fi
done

# 显示启动命令
echo -e "\n${YELLOW}[5/5] 启动服务命令...${NC}"
echo ""
echo "启动所有服务:"
echo "  docker-compose up -d"
echo ""
echo "查看服务状态:"
echo "  docker-compose ps"
echo ""
echo "查看服务日志:"
echo "  docker-compose logs -f backend"
echo "  docker-compose logs -f frontend"
echo ""
echo "停止服务:"
echo "  docker-compose down"
echo ""
echo "访问地址:"
echo "  - 前端管理控制台: http://localhost:3001"
echo "  - 后端 API: http://localhost:3000"
echo "  - 健康检查: http://localhost:3000/health"
echo ""
echo "默认管理员账号:"
echo "  用户名: admin"
echo "  密码: admin123"
echo ""
echo -e "${GREEN}=========================================${NC}"
echo -e "${GREEN}准备完成！请执行 docker-compose up -d 启动服务${NC}"
echo -e "${GREEN}=========================================${NC}"
