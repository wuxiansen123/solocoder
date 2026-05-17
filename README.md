# 分布式日志采集与分析平台

基于 Node.js + TypeScript + Kafka + Elasticsearch + Redis + React 的企业级分布式日志采集与分析平台。

## 项目结构

```
s19/
├── src/                      # 后端服务代码
│   ├── config/              # 配置文件
│   │   ├── database.ts      # 数据库配置
│   │   ├── elasticsearch.ts # ES配置
│   │   ├── kafka.ts         # Kafka配置
│   │   └── redis.ts         # Redis配置
│   ├── controllers/         # 控制器
│   │   ├── log.controller.ts
│   │   ├── parseRule.controller.ts
│   │   ├── alert.controller.ts
│   │   └── agent.controller.ts
│   ├── models/             # 数据模型
│   │   ├── CollectTask.ts
│   │   ├── ParseRule.ts
│   │   ├── AlertRule.ts
│   │   ├── AlertEvent.ts
│   │   └── AgentHeartbeat.ts
│   ├── routes/             # 路由
│   │   ├── logs.routes.ts
│   │   ├── parseRules.routes.ts
│   │   ├── alerts.routes.ts
│   │   └── agents.routes.ts
│   ├── services/           # 服务
│   │   ├── elasticsearch.service.ts
│   │   ├── kafkaConsumer.service.ts
│   │   └── websocket.service.ts
│   └── server.ts           # 服务入口
├── agent/                  # 日志采集Agent
│   ├── config/
│   │   └── config.json    # Agent配置
│   ├── CheckpointManager.ts
│   ├── FileCollector.ts
│   ├── BatchSender.ts
│   ├── HeartbeatReporter.ts
│   ├── types/
│   │   └── index.ts
│   └── index.ts           # Agent入口
├── package.json
├── tsconfig.json
└── .env.example
```

## 核心功能

### 1. 日志采集Agent

- 文件尾部采集（tail），支持通配符匹配多文件
- 自动检测文件轮转（log rotation）
- 断点续采（记录读取位置到本地checkpoint）
- 批量发送到Kafka（每批1000条或每5秒）
- 每30秒上报一次心跳状态

### 2. 日志传输管道

- Kafka消息队列缓冲传输
- 至少一次投递语义
- 按日志类型分区（logs-application, logs-nginx, logs-system）

### 3. 日志存储引擎

- Elasticsearch集群存储
- 按天创建索引（log-YYYY-MM-DD）
- ILM策略管理生命周期：热节点7天 → 温节点30天 → 删除
- 自动分片管理

### 4. 日志查询与分析

- 全文搜索支持Lucene查询语法
- 结构化查询支持按字段过滤
- 聚合分析（时间直方图、字段统计）
- 查询结果导出CSV
- 查询响应时间99%在3秒以内

### 5. 日志解析引擎

- 内置20+常用Grok模式（NGINX, Apache, MySQL, Java等）
- 正则表达式解析
- JSON格式自动解析
- 自定义字段映射
- 解析测试功能

### 6. 实时日志流

- WebSocket接口实时推送
- 支持多过滤器组合（关键字、级别、主机、服务）
- 实时流延迟不超过3秒
- 心跳保活机制

### 7. 告警规则

- 基于查询结果的告警触发
- 支持多种比较运算符（gt, lt, gte, lte, eq）
- 静默周期配置
- 多渠道通知（webhook, slack, email）

## API文档

### 日志查询

```
POST /api/v2/logs/search
Content-Type: application/json

{
  "query": "error OR exception",
  "timeRange": {
    "start": "2024-01-01T00:00:00Z",
    "end": "2024-01-01T23:59:59Z"
  },
  "filters": [
    { "field": "level", "operator": "eq", "value": "ERROR" }
  ],
  "aggregations": [
    { "type": "date_histogram", "field": "@timestamp", "interval": "1h" }
  ],
  "page": 1,
  "pageSize": 20
}
```

```
GET /api/v2/logs/stats
POST /api/v2/logs/export
```

### 解析规则

```
GET    /api/v2/parse-rules
GET    /api/v2/parse-rules/:id
POST   /api/v2/parse-rules
PUT    /api/v2/parse-rules/:id
DELETE /api/v2/parse-rules/:id
POST   /api/v2/parse-rules/:id/test
```

### 告警规则

```
GET    /api/v2/alerts/rules
GET    /api/v2/alerts/rules/:id
POST   /api/v2/alerts/rules
PUT    /api/v2/alerts/rules/:id
DELETE /api/v2/alerts/rules/:id
GET    /api/v2/alerts/events
```

### Agent管理

```
POST /api/v1/agents/heartbeat
GET  /api/v1/agents
GET  /api/v1/agents/collect-tasks
POST /api/v1/agents/collect-tasks
PUT  /api/v1/agents/collect-tasks/:id
DELETE /api/v1/agents/collect-tasks/:id
```

### WebSocket

```
ws://localhost:3000/ws/logs/realtime

Subscribe message:
{
  "type": "subscribe",
  "filters": {
    "keywords": ["error", "timeout"],
    "level": "ERROR",
    "hostname": "web-*"
  }
}
```

## 快速开始

### 环境要求

- Node.js 18+
- PostgreSQL 14+
- Elasticsearch 8.x
- Kafka 3.x
- Redis 7.x

### 安装依赖

```bash
npm install
```

### 配置环境变量

```bash
cp .env.example .env
# 编辑 .env 文件，配置数据库、Elasticsearch、Kafka、Redis连接信息
```

### 编译

```bash
npm run build
```

### 启动服务

```bash
npm start
```

### 启动Agent

```bash
npm run agent
```

### 开发模式

```bash
npm run dev        # 后端服务
npm run agent:dev  # Agent
```

## 技术指标

- 日处理日志量：100TB+
- 查询响应时间：<3秒（95分位）
- 日志采集延迟：<5秒
- 单Agent采集性能：50MB/s
- 支持Agent并发数：500+
- WebSocket最大连接数：500

## License

MIT
