# 企业级配置管理中心 (Config Center)

基于 Node.js + PostgreSQL + Redis + React + Docker 构建的企业级配置管理中心，提供应用的配置项管理、多环境配置、版本发布、灰度推送到客户端监听和变更审计的一站式解决方案。

## 功能特性

### 1. 应用与环境管理
- 应用注册和管理
- 多环境配置 (dev/test/staging/prod)
- 环境继承机制
- 部署组管理
- 应用健康状态监控

### 2. 配置项管理
- 多类型支持 (string/int/float/bool/json/yaml/properties)
- 配置分组管理
- 配置校验规则
- 敏感配置加密存储
- 配置标签管理
- 配置引用解析

### 3. 配置发布与版本管理
- 配置版本号生成
- 变更差异对比
- 配置回滚
- 灰度发布支持
- 发布状态追踪

### 4. 客户端SDK与长轮询监听
- Node.js SDK
- 长轮询机制监听配置变更
- 本地加密缓存
- 指数退避重连
- 配置变更回调

### 5. 推送与Webhook
- Redis Pub/Sub 实时推送
- Webhook通知外部系统
- 签名验证机制

### 6. 权限与审计
- 基于角色的权限控制
- 审批流程
- 完整审计日志
- 操作可追溯

### 7. 配置同步与迁移
- 配置导入导出 (JSON/YAML/Properties)
- 跨环境同步
- 同步差异预览
- 批量操作

## 技术栈

### 后端
- Node.js 20
- Express 4
- TypeScript
- PostgreSQL 15
- Redis 7
- Elasticsearch 8
- Sequelize ORM
- JWT 认证

### 前端
- React 18
- TypeScript
- Ant Design 5
- Tailwind CSS
- Vite
- Zustand 状态管理

### SDK
- TypeScript
- Axios
- Crypto-js

### 部署
- Docker & Docker Compose
- Nginx

## 快速开始

### 环境要求
- Docker 20+
- Docker Compose 2+
- Node.js 20+ (本地开发)

### 使用 Docker 启动

```bash
# 1. 克隆项目
cd s15

# 2. 复制环境变量文件
cp .env.example .env

# 3. 修改环境变量（根据需要）
vim .env

# 4. 启动所有服务
docker-compose up -d

# 5. 查看服务状态
docker-compose ps

# 6. 查看日志
docker-compose logs -f backend
docker-compose logs -f frontend
```

### 本地开发启动

#### 启动后端
```bash
cd backend

# 安装依赖
npm install

# 复制环境变量
cp .env.example .env

# 编译
npm run build

# 启动
npm run dev
```

#### 启动前端
```bash
cd frontend

# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

## 访问地址

- 前端管理控制台: http://localhost:3001
- 后端 API: http://localhost:3000
- PostgreSQL: localhost:5432
- Redis: localhost:6379
- Elasticsearch: http://localhost:9200

## API 文档

### 认证接口
- `POST /api/auth/register` - 用户注册
- `POST /api/auth/login` - 用户登录
- `GET /api/auth/me` - 获取当前用户信息

### 应用接口
- `GET /api/apps` - 获取应用列表
- `POST /api/apps` - 创建应用
- `GET /api/apps/:id` - 获取应用详情
- `PUT /api/apps/:id` - 更新应用
- `DELETE /api/apps/:id` - 删除/归档应用

### 配置接口
- `GET /api/apps/:appId/envs/:envId/configs` - 获取配置列表
- `POST /api/apps/:appId/envs/:envId/configs` - 创建配置
- `PUT /api/configs/:id` - 更新配置
- `DELETE /api/configs/:id` - 删除配置
- `POST /api/apps/:appId/configs/import` - 导入配置
- `GET /api/apps/:appId/envs/:envId/configs/export` - 导出配置
- `GET /api/configs/poll` - 长轮询监听配置变更

### 发布接口
- `GET /api/apps/:appId/envs/:envId/releases` - 获取发布列表
- `POST /api/apps/:appId/envs/:envId/releases` - 创建发布
- `POST /api/releases/:id/approve` - 审批发布
- `POST /api/releases/:id/rollback` - 回滚发布
- `GET /api/apps/:appId/envs/:envId/releases/diff` - 版本差异对比

### 审计接口
- `GET /api/audit-logs` - 获取审计日志列表
- `GET /api/audit-logs/:id` - 获取审计日志详情

## SDK 使用示例

### Node.js SDK

```typescript
import { ConfigClient } from 'config-center-sdk';

// 初始化客户端
const client = new ConfigClient({
  baseUrl: 'http://localhost:3000',
  appId: 'your-app-id',
  env: 'prod',
  enableCache: true,
});

// 初始化
await client.init();

// 获取配置
const dbHost = client.get('db.host');
const allConfigs = client.getAll();

// 监听配置变更
client.onConfigChange((event) => {
  console.log(`Config ${event.key} changed:`, event.oldValue, '->', event.newValue);
  if (event.key === 'db.host') {
    // 重新连接数据库
  }
});

// 停止监听
client.stopPolling();
```

## 项目结构

```
s15/
├── backend/                 # 后端服务
│   ├── src/
│   │   ├── config/         # 配置文件
│   │   ├── models/         # 数据模型
│   │   ├── routes/         # API 路由
│   │   ├── middleware/     # 中间件
│   │   ├── utils/          # 工具函数
│   │   └── index.ts        # 入口文件
│   ├── sql/                # 数据库初始化脚本
│   ├── package.json
│   ├── tsconfig.json
│   └── Dockerfile
│
├── frontend/               # 前端管理控制台
│   ├── src/
│   │   ├── components/     # 组件
│   │   ├── pages/          # 页面
│   │   ├── services/       # API 服务
│   │   ├── store/          # 状态管理
│   │   └── types/          # 类型定义
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   ├── nginx.conf
│   └── Dockerfile
│
├── sdk/                    # Node.js SDK
│   ├── src/
│   │   └── index.ts
│   ├── package.json
│   └── tsconfig.json
│
├── docker-compose.yml      # Docker Compose 配置
├── .env.example            # 环境变量示例
└── README.md
```

## 核心配置说明

### 环境变量

| 变量名 | 说明 | 默认值 |
|--------|------|--------|
| `PORT` | 后端服务端口 | 3000 |
| `DB_HOST` | 数据库主机 | localhost |
| `DB_PORT` | 数据库端口 | 5432 |
| `DB_NAME` | 数据库名 | config_center |
| `DB_USER` | 数据库用户 | postgres |
| `DB_PASSWORD` | 数据库密码 | postgres |
| `REDIS_HOST` | Redis 主机 | localhost |
| `REDIS_PORT` | Redis 端口 | 6379 |
| `JWT_SECRET` | JWT 密钥 | - |
| `JWT_EXPIRES_IN` | JWT 过期时间 | 24h |
| `CONFIG_ENCRYPTION_KEY` | 配置加密密钥 | - |
| `CONFIG_ENCRYPTION_IV` | 加密IV | - |

### 安全注意事项

1. **务必修改默认密钥**: JWT_SECRET、CONFIG_ENCRYPTION_KEY、CONFIG_ENCRYPTION_IV 必须在生产环境中修改为强随机字符串
2. **敏感配置加密**: 标记为敏感的配置值会自动使用 AES-256 加密存储
3. **HTTPS 建议**: 生产环境建议使用 HTTPS 协议
4. **访问控制**: 合理配置数据库和 Redis 的访问权限
5. **定期备份**: 定期备份数据库配置

## 常见问题

### 1. 数据库初始化失败？
- 检查 PostgreSQL 服务是否正常
- 确认数据库连接配置正确
- 查看 postgres 容器日志: `docker-compose logs postgres`

### 2. 配置变更后客户端没有收到通知？
- 检查 Redis Pub/Sub 是否正常工作
- 确认长轮询连接没有断开
- 查看 backend 容器日志

### 3. 如何重置管理员密码？
可以直接更新数据库中 users 表的密码字段，注意使用 bcrypt 加密。

### 4. 如何清理旧的审计日志？
审计日志建议保留，如需清理可以按时间范围删除:
```sql
DELETE FROM audit_logs WHERE created_at < '2024-01-01';
```

## 贡献指南

1. Fork 本项目
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

## 许可证

MIT License

## 联系方式

如有问题或建议，请提交 Issue。
