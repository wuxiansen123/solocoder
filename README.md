# 实时数据同步平台

企业级实时数据同步平台，用于在不同数据源之间进行高效、可靠的数据复制和同步。

## 功能特性

### 1. 数据源管理
- 支持多种数据源：MySQL、PostgreSQL、MongoDB、Elasticsearch、Kafka、RabbitMQ、HTTP API
- 连接配置加密存储（AES-256-GCM）
- 自动健康检查和重连机制
- 连接测试功能

### 2. 同步任务管理
- 三种同步类型：全量同步、增量同步、实时CDC同步
- 字段映射和数据转换配置
- 任务生命周期管理：启动、暂停、恢复、停止
- 执行历史记录和统计

### 3. MySQL CDC Binlog解析
- 伪装为MySQL从节点实时捕获Binlog事件
- 支持INSERT、UPDATE、DELETE操作解析
- 断点续传功能
- 事件缓冲和背压机制

### 4. 数据转换引擎
- 字段映射重命名
- 数据脱敏（手机号、身份证、邮箱）
- 数据过滤（条件表达式）
- 值转换（日期格式、数字格式、枚举映射）

### 5. 任务调度引擎
- 令牌桶流量控制
- 自动重试机制（指数退避）
- 死信队列处理
- 详细运行日志

### 6. 监控告警
- 实时监控指标：延迟、TPS、任务状态
- 自定义告警规则
- 邮件和Webhook通知
- 可视化仪表盘

## 技术栈

### 后端
- Node.js 18+
- TypeScript
- Express.js
- PostgreSQL
- Redis
- Kafka
- Sequelize ORM

### 前端
- React 18
- TypeScript
- Ant Design
- ECharts
- Vite

## 快速开始

### 环境要求
- Docker & Docker Compose
- Node.js 18+ (开发环境)

### 使用Docker启动

```bash
# 克隆项目
cd s13

# 复制环境变量配置
cp .env.example .env

# 编辑环境变量（可选）
vim .env

# 启动所有服务
docker-compose up -d

# 查看服务状态
docker-compose ps

# 查看日志
docker-compose logs -f backend
```

访问地址：
- 前端管理界面：http://localhost
- 后端API：http://localhost:3000
- Kafka UI：http://localhost:8080

### 开发环境启动

#### 后端
```bash
cd backend

# 安装依赖
npm install

# 复制环境变量
cp .env.example .env

# 编辑环境变量配置数据库连接
vim .env

# 启动开发服务器
npm run dev
```

#### 前端
```bash
cd frontend

# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

## 项目结构

```
s13/
├── backend/                 # 后端服务
│   ├── src/
│   │   ├── config/         # 配置文件
│   │   ├── controllers/    # API控制器
│   │   ├── models/         # 数据模型
│   │   ├── routes/         # 路由定义
│   │   ├── services/       # 业务服务
│   │   ├── utils/          # 工具函数
│   │   └── index.ts        # 入口文件
│   ├── Dockerfile
│   └── package.json
├── frontend/               # 前端应用
│   ├── src/
│   │   ├── components/     # 公共组件
│   │   ├── pages/          # 页面组件
│   │   ├── services/       # API服务
│   │   └── types/          # 类型定义
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package.json
├── sql/                    # 数据库脚本
│   └── init.sql
├── docker-compose.yml
├── .env.example
└── README.md
```

## API文档

### 数据源管理
- `GET /api/v1/data-sources` - 获取数据源列表
- `POST /api/v1/data-sources` - 创建数据源
- `GET /api/v1/data-sources/:id` - 获取数据源详情
- `PUT /api/v1/data-sources/:id` - 更新数据源
- `DELETE /api/v1/data-sources/:id` - 删除数据源
- `POST /api/v1/data-sources/:id/test` - 测试连接

### 同步任务管理
- `GET /api/v1/sync-tasks` - 获取任务列表
- `POST /api/v1/sync-tasks` - 创建任务
- `GET /api/v1/sync-tasks/:id` - 获取任务详情
- `PUT /api/v1/sync-tasks/:id` - 更新任务
- `DELETE /api/v1/sync-tasks/:id` - 删除任务
- `POST /api/v1/sync-tasks/:id/start` - 启动任务
- `PUT /api/v1/sync-tasks/:id/pause` - 暂停任务
- `PUT /api/v1/sync-tasks/:id/resume` - 恢复任务
- `PUT /api/v1/sync-tasks/:id/stop` - 停止任务
- `GET /api/v1/sync-tasks/:id/executions` - 获取执行历史

### 监控管理
- `GET /api/v1/monitor/dashboard` - 仪表盘数据
- `GET /api/v1/monitor/tasks/:id/metrics` - 任务指标
- `GET /api/v1/monitor/alert-rules` - 告警规则列表
- `POST /api/v1/monitor/alert-rules` - 创建告警规则
- `GET /api/v1/monitor/alert-events` - 告警事件
- `GET /api/v1/monitor/dead-letter` - 死信队列
- `POST /api/v1/monitor/dead-letter/:id/retry` - 重试死信

## 数据库初始化

首次启动时，PostgreSQL容器会自动执行 `sql/init.sql` 脚本创建所有表结构。

主要数据表：
- `data_sources` - 数据源配置
- `sync_tasks` - 同步任务配置
- `task_executions` - 任务执行记录
- `binlog_position` - Binlog位置记录
- `dead_letter_queue` - 死信队列
- `alert_rules` - 告警规则
- `alert_events` - 告警事件

## 配置说明

### 环境变量

| 变量名 | 说明 | 默认值 |
|--------|------|--------|
| PORT | 后端服务端口 | 3000 |
| DB_HOST | 数据库主机 | localhost |
| DB_PORT | 数据库端口 | 5432 |
| DB_USER | 数据库用户名 | sync_user |
| DB_PASSWORD | 数据库密码 | sync_password |
| DB_NAME | 数据库名 | sync_platform |
| REDIS_HOST | Redis主机 | localhost |
| REDIS_PORT | Redis端口 | 6379 |
| KAFKA_BROKERS | Kafka Broker地址 | localhost:9092 |
| ENCRYPTION_KEY | 加密密钥（32字符） | - |
| ENCRYPTION_IV | 加密IV（16字符） | - |
| JWT_SECRET | JWT密钥 | - |

## 技术指标

- 支持50个同步任务同时运行
- CDC端到端延迟小于3秒（P99）
- 单任务处理吞吐量不低于5000行/秒
- 支持每日10亿行级别的数据同步量

## License

MIT
