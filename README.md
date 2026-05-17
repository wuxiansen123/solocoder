# 用户行为分析平台 - 后端API服务

企业级用户行为分析平台后端API服务，基于 Node.js + TypeScript + PostgreSQL + Redis + ClickHouse + Kafka 构建。

## 功能特性

- **事件采集**: 支持单条和批量事件上报，通过 Kafka 消息队列缓冲
- **用户识别**: 支持多设备用户关联和统一用户画像
- **漏斗分析**: 定义多步骤转化漏斗，计算转化率和流失率
- **留存分析**: 支持日/周/月留存分析，同期群分析
- **事件分析**: 聚合查询、趋势分析、维度下钻
- **用户分群**: 基于规则定义用户分群，自动更新

## 技术栈

- **运行时**: Node.js 18+
- **语言**: TypeScript
- **Web框架**: Express
- **ORM**: Sequelize
- **数据库**: PostgreSQL (主存储), ClickHouse (分析存储)
- **缓存**: Redis
- **消息队列**: Kafka
- **认证**: JWT
- **日志**: Winston

## 快速开始

### 环境要求

- Node.js 18+
- Docker & Docker Compose (推荐)

### 使用 Docker 启动基础设施

```bash
cd s18
docker-compose up -d
```

这将启动:
- PostgreSQL (端口 5432)
- Redis (端口 6379)
- ZooKeeper (端口 2181)
- Kafka (端口 9092)
- ClickHouse (端口 8123)

### 初始化数据库

```bash
# PostgreSQL
docker exec -i s18-postgres-1 psql -U postgres < sql/init.sql

# ClickHouse
docker exec -i s18-clickhouse-1 clickhouse-client < sql/clickhouse_init.sql
```

### 启动后端服务

```bash
cd backend
npm install

# 开发模式
npm run dev

# 生产模式
npm run build
npm start

# 启动 Kafka 消费者 (单独进程)
npm run start:consumer
```

## API 文档

### 基础路径

所有 API 路径前缀: `http://localhost:3000/api`

### 认证接口

#### 注册
```
POST /auth/register
Content-Type: application/json

{
  "username": "admin",
  "email": "admin@example.com",
  "password": "password123"
}
```

#### 登录
```
POST /auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "password123"
}
```

#### 获取当前用户
```
GET /auth/me
Authorization: Bearer <token>
```

### 事件采集接口

#### 单条事件上报
```
POST /v1/events/track
Content-Type: application/json

{
  "event_name": "page_view",
  "user_id": "user123",
  "anonymous_id": "anon456",
  "properties": {
    "page_name": "home",
    "referrer": "google"
  },
  "device": {
    "os": "iOS",
    "browser": "Safari"
  },
  "page": {
    "url": "https://example.com",
    "title": "Home"
  },
  "event_time": "2024-01-01T00:00:00Z"
}
```

#### 批量事件上报
```
POST /v1/events/batch
Content-Type: application/json

[
  {
    "event_name": "page_view",
    "user_id": "user123",
    "event_time": "2024-01-01T00:00:00Z",
    "properties": {}
  },
  {
    "event_name": "button_click",
    "user_id": "user123",
    "event_time": "2024-01-01T00:00:05Z",
    "properties": {}
  }
]
```

### 事件分析接口

```
POST /v1/events/analyze
Content-Type: application/json

{
  "eventName": "page_view",
  "startTime": "2024-01-01T00:00:00Z",
  "endTime": "2024-01-31T23:59:59Z",
  "groupBy": "day",
  "aggregate": "count",
  "filters": [
    {
      "field": "user_id",
      "operator": "eq",
      "value": "user123"
    }
  ]
}
```

### 用户识别接口

```
POST /v2/users/identify
Content-Type: application/json

{
  "user_id": "user123",
  "anonymous_id": "anon456",
  "properties": {
    "email": "user@example.com",
    "name": "John Doe"
  },
  "tags": ["vip", "early_adopter"]
}
```

### 漏斗分析接口

#### 创建漏斗
```
POST /v2/funnels
Content-Type: application/json

{
  "name": "注册转化漏斗",
  "description": "用户从访问到完成注册的转化分析",
  "steps": [
    { "name": "访问首页", "eventName": "page_view" },
    { "name": "点击注册", "eventName": "button_click" },
    { "name": "提交表单", "eventName": "form_submit" },
    { "name": "完成注册", "eventName": "registration_complete" }
  ],
  "time_window_minutes": 60
}
```

#### 分析漏斗
```
POST /v2/funnels/{id}/analyze
Content-Type: application/json

{
  "startTime": "2024-01-01T00:00:00Z",
  "endTime": "2024-01-31T23:59:59Z"
}
```

### 留存分析接口

```
POST /v2/retention/analyze
Content-Type: application/json

{
  "startDate": "2024-01-01",
  "endDate": "2024-01-31",
  "periodType": "daily",
  "startEvent": "page_view",
  "returnEvent": "page_view"
}
```

### 用户分群接口

#### 创建分群
```
POST /v2/cohorts
Content-Type: application/json

{
  "name": "最近7天活跃用户",
  "description": "过去7天内有访问行为的用户",
  "rules": [
    {
      "type": "event",
      "conditions": [
        { "field": "event_name", "operator": "eq", "value": "page_view" }
      ]
    }
  ],
  "auto_refresh": true,
  "refresh_interval_hours": 24
}
```

## 项目结构

```
s18/
├── backend/
│   ├── src/
│   │   ├── config/          # 配置文件
│   │   │   ├── index.ts
│   │   │   ├── database.ts
│   │   │   ├── redis.ts
│   │   │   ├── kafka.ts
│   │   │   └── clickhouse.ts
│   │   ├── models/           # 数据模型
│   │   ├── middleware/       # 中间件
│   │   ├── controllers/      # 控制器
│   │   ├── routes/           # 路由定义
│   │   ├── services/         # 业务服务
│   │   ├── workers/          # 后台工作进程
│   │   ├── utils/            # 工具函数
│   │   └── index.ts          # 应用入口
│   ├── package.json
│   ├── tsconfig.json
│   └── jest.config.js
├── sql/                      # 数据库脚本
│   ├── init.sql
│   └── clickhouse_init.sql
└── docker-compose.yml
```

## 性能指标

- 日处理事件量: 1亿+ 条
- 查询响应时间: < 5秒 (95分位)
- 事件回传延迟: < 1秒
- 支持同时在线: 500万活跃用户

## 配置说明

主要环境变量:

| 变量名 | 说明 | 默认值 |
|--------|------|--------|
| PORT | 服务端口 | 3000 |
| POSTGRES_HOST | PostgreSQL主机 | localhost |
| REDIS_HOST | Redis主机 | localhost |
| KAFKA_BROKERS | Kafka地址 | localhost:9092 |
| CLICKHOUSE_HOST | ClickHouse主机 | http://localhost |
| JWT_SECRET | JWT密钥 | - |
| MAX_BATCH_SIZE | 最大批量事件数 | 1000 |

## 许可证

MIT
