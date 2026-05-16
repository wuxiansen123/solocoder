@echo off
chcp 65001 >nul
echo =========================================
echo 配置管理中心 - 启动验证脚本
echo =========================================

echo.
echo [1/5] 检查 Docker 状态...
docker --version >nul 2>&1
if %errorlevel% equ 0 (
    echo [OK] Docker 已安装: 
    docker --version
) else (
    echo [ERROR] Docker 未安装，请先安装 Docker
    pause
    exit /b 1
)

echo.
echo [2/5] 检查 Docker Compose 状态...
docker compose version >nul 2>&1
if %errorlevel% equ 0 (
    echo [OK] Docker Compose 已安装
) else (
    docker-compose --version >nul 2>&1
    if %errorlevel% equ 0 (
        echo [OK] Docker Compose 已安装
    ) else (
        echo [ERROR] Docker Compose 未安装，请先安装 Docker Compose
        pause
        exit /b 1
    )
)

echo.
echo [3/5] 检查环境变量文件...
if exist .env (
    echo [OK] .env 文件已存在
) else (
    echo [WARNING] .env 文件不存在，正在从 .env.example 复制...
    copy .env.example .env
    echo [OK] 已创建 .env 文件
)

echo.
echo [4/5] 检查端口占用...
set PORTS=3000 3001 5432 6379 9200
for %%p in (%PORTS%) do (
    netstat -ano | findstr ":%%p" | findstr "LISTENING" >nul 2>&1
    if %errorlevel% equ 0 (
        echo [WARNING] 端口 %%p 已被占用
    ) else (
        echo [OK] 端口 %%p 可用
    )
)

echo.
echo [5/5] 启动服务命令...
echo.
echo 启动所有服务:
echo   docker-compose up -d
echo.
echo 查看服务状态:
echo   docker-compose ps
echo.
echo 查看服务日志:
echo   docker-compose logs -f backend
echo   docker-compose logs -f frontend
echo.
echo 停止服务:
echo   docker-compose down
echo.
echo 访问地址:
echo   - 前端管理控制台: http://localhost:3001
echo   - 后端 API: http://localhost:3000
echo   - 健康检查: http://localhost:3000/health
echo.
echo 默认管理员账号:
echo   用户名: admin
echo   密码: admin123
echo.
echo =========================================
echo 准备完成！请执行 docker-compose up -d 启动服务
echo =========================================
echo.
pause
