# 低代码表单引擎平台

一个企业级的低代码表单引擎平台，支持拖拽式表单设计、动态表单渲染、数据收集与管理、审批流程集成、报表统计等功能。

## 功能特性

### 表单设计器
- 拖拽式可视化表单设计
- 20+基础组件（文本、数字、下拉、单选、多选、日期、时间、文件上传等）
- 组件属性配置（字段名、标签、占位符、校验规则、显隐条件）
- 撤销/重做操作
- 实时预览
- 表单版本管理

### 表单渲染引擎
- JSON Schema驱动的动态渲染
- 条件显隐控制
- 动态选项加载
- 字段联动计算
- PC/移动端自适应
- 服务端数据校验（AJV）

### 数据管理
- 数据增删改查
- 多条件筛选查询
- 关键字搜索
- 数据导出（Excel/CSV）
- 异步导出队列（Bull）
- 数据导入
- 数据详情查看

### 权限控制
- 表单级别访问权限
- 字段级别可见权限
- 数据行级别权限

### 发布与分享
- 一键发布表单
- 表单访问链接和二维码
- iframe嵌入支持
- 提交次数限制
- 提交时间段限制

## 技术栈

### 后端
- Node.js + TypeScript
- Express - Web框架
- TypeORM - ORM框架
- PostgreSQL - 关系型数据库
- Redis - 缓存和消息队列
- Bull - 任务队列
- AJV - JSON Schema校验
- JWT - 身份认证

### 前端
- React 18
- TypeScript
- Ant Design - UI组件库
- React Router - 路由
- Vite - 构建工具
- Axios - HTTP客户端

## 快速开始

### 环境要求
- Node.js 18+
- PostgreSQL 14+
- Redis 6+
- Docker（可选）

### Docker部署（推荐）

```bash
# 克隆项目
cd s21

# 启动所有服务
docker-compose up -d

# 查看日志
docker-compose logs -f
```

访问：http://localhost

默认账号：admin / admin

### 本地开发

#### 启动后端
```bash
cd backend

# 安装依赖
npm install

# 复制环境变量
cp .env.example .env

# 编辑.env配置数据库连接

# 启动开发服务器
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

访问：http://localhost:5173

## 项目结构

```
s21/
├── backend/                 # 后端服务
│   ├── src/
│   │   ├── config/         # 配置文件
│   │   ├── models/         # 数据模型
│   │   ├── routes/         # 路由
│   │   ├── services/       # 业务服务
│   │   ├── middleware/     # 中间件
│   │   ├── utils/          # 工具函数
│   │   └── index.ts        # 入口文件
│   ├── Dockerfile
│   └── package.json
├── frontend/                # 前端应用
│   ├── src/
│   │   ├── pages/          # 页面组件
│   │   ├── components/     # 通用组件
│   │   ├── services/       # API服务
│   │   └── main.tsx        # 入口文件
│   ├── Dockerfile
│   └── package.json
├── sql/                     # 数据库脚本
│   └── init.sql
└── docker-compose.yml
```

## 数据库表结构

### 核心表
- `users` - 用户表
- `form_categories` - 表单分类
- `form_definitions` - 表单定义（包含JSON Schema）
- `form_submissions` - 表单提交数据（按form_id分区）
- `form_audit_logs` - 操作审计日志
- `export_jobs` - 导出任务

## API接口

### 认证相关
- `POST /api/v1/auth/login` - 登录
- `POST /api/v1/auth/register` - 注册
- `GET /api/v1/auth/me` - 获取当前用户

### 表单管理
- `GET /api/v1/forms` - 获取表单列表
- `GET /api/v1/forms/:id` - 获取表单详情
- `POST /api/v1/forms` - 创建表单
- `PUT /api/v1/forms/:id` - 更新表单
- `POST /api/v1/forms/:id/publish` - 发布表单
- `DELETE /api/v1/forms/:id` - 删除表单

### 数据管理
- `GET /api/v1/forms/:id/schema` - 获取表单Schema
- `POST /api/v1/forms/:id/submissions/submit` - 提交表单数据
- `POST /api/v1/forms/:id/submissions/search` - 查询提交数据
- `GET /api/v1/forms/:id/submissions/:sid` - 获取提交详情
- `PUT /api/v1/forms/:id/submissions/:sid` - 更新提交数据
- `DELETE /api/v1/forms/:id/submissions/:sid` - 删除提交数据

### 导出导入
- `POST /api/v1/forms/:id/exports` - 创建导出任务
- `GET /api/v1/forms/:id/exports/:jobId` - 获取导出任务状态

## 表单Schema示例

```json
{
  "title": "员工入职申请表",
  "description": "请填写以下信息完成入职申请",
  "type": "object",
  "required": ["name", "email", "department"],
  "properties": {
    "name": {
      "type": "string",
      "title": "姓名",
      "x-type": "input",
      "minLength": 2,
      "maxLength": 50
    },
    "email": {
      "type": "string",
      "title": "邮箱",
      "x-type": "input",
      "format": "email"
    },
    "department": {
      "type": "string",
      "title": "部门",
      "x-type": "select",
      "enum": ["技术部", "产品部", "运营部", "人力资源"]
    },
    "entryDate": {
      "type": "string",
      "title": "入职日期",
      "x-type": "date"
    }
  }
}
```

## 性能优化

- 表单定义使用乐观锁（版本号）
- 提交数据表按form_id分区
- JSONB字段创建GIN索引
- AJV Schema预编译缓存
- 大数据量异步导出队列
- Redis缓存热点数据

## 开发说明

### 添加新组件
1. 在前端设计器组件列表中注册
2. 在Schema定义中添加x-type标识
3. 实现渲染组件
4. 添加属性配置面板

### 扩展校验规则
1. 在后端AJV中注册自定义format
2. 在前端表单中添加对应规则
3. 更新属性面板配置

## License

MIT
