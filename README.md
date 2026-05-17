# 微服务API网关平台

企业级微服务API网关平台，作为所有微服务API的统一入口，提供路由转发、认证鉴权、流量控制、灰度发布、服务发现、链路追踪和监控告警能力。平台已完成V2架构深度重构，支撑10万QPS吞吐量目标。

## 架构版本

### V2架构（高性能版，默认启用）
- 三级缓存架构：本地LRU缓存 + Redis集中缓存 + 数据库持久化
- Radix Tree前缀树路由匹配，O(log n)时间复杂度
- 本地原子计数限流，每100ms周期与Redis同步
- 纳秒精度令牌桶 + 漏桶双层限流
- Redis QPS从30万降低到<500
- 路由匹配延迟从毫秒级降低到微秒级

设置环境变量 `USE_V2_ARCHITECTURE=false` 可切回V1架构。

## 功能特性

### 1. 动态路由管理（V2架构重构）
- 基于请求域名、路径前缀、HTTP Header、请求参数等多种条件的路由匹配
- 路由规则支持优先级排序，最长路径优先匹配
- 负载均衡策略：轮询、最少连接、IP哈希
- 路由配置修改后实时生效，无需重启网关进程
- 支持路由的导入导出（JSON/YAML格式）
- **三级缓存架构：
  - 本地LRU缓存：maxAge 60秒，max 1000条
  - Redis集中缓存：Hash结构存储全量路由
  - 数据库持久化：PostgreSQL存储配置
- **Radix Tree前缀树路由匹配，O(log n)时间复杂度
- 支持路径参数路由匹配（如/users/:id）
- **Redis PubSub集群一致性广播，配置变更毫秒级同步
- 路由树差异增量更新，无需全量重建
- 匹配过程纯CPU计算，无IO等待
- 支持服务发现集成，动态解析上游服务实例

### 2. 认证与鉴权
- 支持JWT认证、OAuth2.0代理认证、API Key认证三种方式
- JWT认证支持RS256/HS256签名算法
- API Key支持按应用分配独立密钥，支持设置IP绑定和引用来源限制
- 鉴权通过后可在请求头注入用户身份信息传递给上游服务
- Secret Key使用AES-256-GCM加密存储

### 3. 流量控制
- 接口级别的QPS限流，支持按用户、按IP、按应用三种维度
- 限流算法支持令牌桶和滑动窗口两种模式
- 分布式限流使用Redis实现计数器跨节点共享
- 熔断保护支持连续错误次数阈值和错误百分比阈值两种触发方式
- 熔断后支持半开状态自动恢复

### 4. 灰度发布与蓝绿部署
- 基于Header、Cookie、IP、用户比例的流量灰度策略
- 支持指定比例的流量转发到新版本服务
- 蓝绿部署模式：同时维护两个完整的生产环境，一键切换流量
- 渐进式放量：从1%开始逐步增加到100%
- 灰度监控：自动监控灰度版本的错误率，超过阈值自动回滚
- 灰度规则支持条件匹配和比例匹配组合使用
- 灰度响应头X-Canary标识请求经过灰度路由

### 5. API版本管理
- 同一个路由路径的多版本映射
- URL前缀版本策略（/v1/users, /v2/users）
- Header版本策略（X-API-Version: v2）
- 版本废弃流程：标记版本为deprecated后返回Warning响应头
- 到达废弃日期后返回410 Gone状态码
- OpenAPI规范文档自动同步和版本兼容性检查
- 发布新版本时自动对比与上一版本的接口定义差异

### 6. 服务发现集成
- 集成Consul、Nacos、Eureka、Kubernetes等注册中心
- 网关自动从注册中心获取上游服务实例列表
- 无需手动配置上游地址，支持服务名称格式service://serviceName
- 支持多注册中心同时接入
- 服务实例健康检查自动摘除不健康节点
- 注册中心实例变化时网关动态更新负载均衡池无需重启
- 定期同步服务实例列表，保证服务发现实时性

### 7. 链路追踪与分布式追踪
- 集成OpenTelemetry标准生成和传播Trace上下文
- 网关自动为每个请求生成Trace ID
- 支持从上游传入的Trace上下文继续传播
- 通过W3C Trace Context HTTP头传播到上游服务
- 网关内置Span记录：路由匹配耗时、认证鉴权耗时、上游请求耗时
- Trace记录本地缓存，管理后台可快速查询和追踪请求链路

### 8. 请求镜像与流量复制
- 将请求复制一份发送到镜像服务，不影响正常响应
- 支持按比例镜像流量（0-100%）
- 镜像请求异步发送，不阻塞主请求
- 可用于新版本测试、流量回放、压力测试等场景
- 支持过滤条件配置，只镜像符合条件的请求

### 9. 连接预热
- 网关启动时预先建立到上游服务的TCP连接
- 减少冷启动延迟，提高首请求响应速度
- 路由配置更新时自动预热新的上游连接
- 支持按路由配置预热开关
- 定期健康检查保持连接池活跃

### 10. API文档与门户
- 自动从上游服务的OpenAPI规范文档同步生成API文档
- API门户页面提供给开发者浏览和测试API
- 支持在线API调试，在门户页面直接发送请求查看响应
- API文档按版本和路由分组管理
- 支持OpenAPI 3.0规范文档的自动导入和同步

### 11. 请求响应转换
- 插件系统支持请求/响应生命周期中的转换操作
- 内置插件：
  - header-transform：请求头增删改
  - path-rewrite：路径重写支持正则替换
  - query-param-transform：查询参数处理
  - cors：跨域配置支持预检请求
  - body-transform：请求体JSON字段映射和删除支持JSON Path语法

### 12. 访问日志与监控
- 全量记录每次请求的源IP、请求路径、响应状态码、响应时间、上游响应时间
- 日志输出到标准输出（JSON格式）和存储到数据库
- 日志写入使用异步队列缓冲区批量写入减少IO开销
- 监控指标通过Prometheus接口暴露：请求总数、QPS、错误率、P50/P90/P99延迟
- 支持配置慢请求告警阈值和错误率告警阈值

### 13. 管理API与后台
- 路由配置CRUD API
- 灰度发布规则管理
- 服务发现配置管理
- 应用管理（API Key发放与吊销）
- API版本和文档管理
- 流量镜像规则管理
- 健康检查API
- 所有配置变更记录操作审计日志
- Web管理后台界面进行可视化配置

## 技术栈

### 后端
- Node.js + TypeScript
- Express.js
- PostgreSQL + Sequelize ORM
- Redis
- Prometheus (prom-client)
- http-proxy-middleware

### 前端
- React 18 + TypeScript
- Vite
- Ant Design 5
- React Router
- ECharts

## 快速开始

### 环境要求
- Node.js >= 18.x
- PostgreSQL >= 14
- Redis >= 6

### 启动后端服务

1. 进入后端目录
```bash
cd backend
```

2. 安装依赖
```bash
npm install
```

3. 配置环境变量
```bash
cp .env.example .env
# 编辑 .env 文件，配置数据库连接、Redis连接等信息
```

4. 启动服务
```bash
npm run dev
```

后端服务默认运行在 http://localhost:3000

### 启动前端服务

1. 进入前端目录
```bash
cd frontend
```

2. 安装依赖
```bash
npm install
```

3. 启动服务
```bash
npm run dev
```

前端服务默认运行在 http://localhost:3001

### 默认管理员账号
- 用户名：admin
- 密码：admin123

## 项目结构

```
s20/
├── backend/                 # 后端服务
│   ├── src/
│   │   ├── config/         # 配置文件
│   │   ├── controllers/    # 控制器
│   │   ├── middleware/     # 中间件
│   │   ├── models/         # 数据模型
│   │   ├── plugins/        # 插件系统
│   │   ├── services/       # 业务服务
│   │   └── server.ts       # 入口文件
│   ├── package.json
│   ├── tsconfig.json
│   └── .env.example
└── frontend/               # 前端管理后台
    ├── src/
    │   ├── components/     # 公共组件
    │   ├── contexts/       # React Context
    │   ├── pages/          # 页面组件
    │   └── services/       # API服务
    ├── package.json
    ├── tsconfig.json
    └── vite.config.ts
```

## 主要API端点

### 管理API (需要管理员认证)
- `POST /api/v1/auth/login` - 管理员登录
- `GET /api/v1/routes` - 获取路由列表
- `POST /api/v1/routes` - 创建路由
- `PUT /api/v1/routes/:id` - 更新路由
- `DELETE /api/v1/routes/:id` - 删除路由
- `GET /api/v1/apps` - 获取应用列表
- `POST /api/v1/apps` - 创建应用
- `POST /api/v1/apps/:id/regenerate-key` - 重新生成密钥

### 网关API
- `GET /health` - 健康检查
- `GET /metrics` - Prometheus指标
- `/*` - 网关转发（根据路由配置）

## 性能指标

- 网关转发延迟 < 5ms (P99)
- 支持 10万 QPS
- 最大支持 100个上游服务注册
- 路由配置变更生效时间 < 1秒

## 开发说明

### 新增插件
1. 在 `backend/src/plugins/` 目录下创建新的插件文件
2. 实现插件接口（onRequest / onResponse 方法）
3. 在 `pluginManager.ts` 中注册新插件

### 扩展限流维度
1. 在 `RateLimitService.ts` 中添加新的维度类型
2. 实现维度值获取逻辑
3. 在路由配置中添加对应的配置项

## 许可证

MIT
