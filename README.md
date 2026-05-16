# 企业培训管理系统

一个功能完整的企业级培训管理系统，支持课程发布、学员培训、在线考试和培训效果追踪。

## 功能特性

### 1. 课程管理
- 支持线上课程（视频、文档、图文）和线下课程
- 课程章节拖拽排序
- 课程状态管理（草稿、已发布、已归档）

### 2. 培训计划
- 多课程组合培训计划
- 必修/选修课程规则配置
- 周期性培训计划
- 截止日期管理

### 3. 学员报名与学习追踪
- 自主报名和管理员批量指派
- 学习进度实时记录
- 视频观看90%以上标记完成
- 截止日期前提醒

### 4. 在线考试系统
- 单选题、多选题、判断题、简答题
- 题库随机抽题
- 自动阅卷（客观题）
- 防作弊（全屏模式、切屏检测）
- 考试次数限制

### 5. 证书管理
- 自动生成PDF证书
- 证书编号（CER+日期+流水号）
- 在线验证功能

### 6. 数据看板
- 培训完成率统计
- 学员活跃度分析
- 课程完课率排行
- 各部门培训覆盖率

## 技术栈

### 后端
- Node.js + TypeScript
- Express.js
- PostgreSQL + Sequelize ORM
- Redis
- JWT 认证
- PDFKit (证书生成)
- node-cron (定时任务)

### 前端
- React 18 + TypeScript
- Ant Design
- React Router
- ECharts (数据可视化)
- Vite

### 部署
- Docker + Docker Compose
- Nginx

## 快速开始

### 使用 Docker 部署（推荐）

```bash
# 克隆项目
cd s16

# 复制环境变量配置
cp .env.example .env

# 启动所有服务
docker-compose up -d

# 查看服务状态
docker-compose ps
```

访问地址：
- 前端: http://localhost
- 后端API: http://localhost/api

### 本地开发

#### 后端开发

```bash
cd backend

# 安装依赖
npm install

# 复制环境变量
cp .env.example .env

# 编译
npm run build

# 启动开发服务器
npm run dev
```

#### 前端开发

```bash
cd frontend

# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

## 数据库初始化

系统会自动执行 `sql/init.sql` 中的初始化脚本，创建所有必要的数据表。

主要数据表：
- users - 用户表
- departments - 部门表
- courses - 课程表
- course_sections - 课程章节表
- training_plans - 培训计划表
- enrollments - 报名表
- learning_records - 学习记录表
- exams - 考试表
- exam_questions - 试题表
- exam_attempts - 考试记录表
- certificates - 证书表

## API 文档

### 认证接口
- `POST /api/auth/register` - 用户注册
- `POST /api/auth/login` - 用户登录
- `GET /api/auth/profile` - 获取用户信息

### 课程接口
- `GET /api/courses` - 获取课程列表
- `POST /api/courses` - 创建课程
- `PUT /api/courses/:id` - 更新课程
- `DELETE /api/courses/:id` - 删除课程
- `GET /api/courses/:id/sections` - 获取课程章节

### 培训计划接口
- `GET /api/training-plans` - 获取培训计划列表
- `POST /api/training-plans` - 创建培训计划
- `PUT /api/training-plans/:id` - 更新培训计划
- `DELETE /api/training-plans/:id` - 删除培训计划
- `POST /api/training-plans/:id/enroll` - 报名培训计划

### 考试接口
- `GET /api/exams` - 获取考试列表
- `POST /api/exams` - 创建考试
- `POST /api/exams/:id/start` - 开始考试
- `POST /api/exam-attempts/:id/submit` - 提交考试

### 证书接口
- `GET /api/certificates/my-certificates` - 获取我的证书
- `GET /api/certificates/verify` - 验证证书

### 数据看板接口
- `GET /api/dashboard/overview` - 获取概览数据
- `GET /api/dashboard/completion-stats` - 获取完成趋势
- `GET /api/dashboard/course-completion-rank` - 获取课程排行
- `GET /api/dashboard/exam-pass-rate` - 获取考试通过率
- `GET /api/dashboard/department-training-coverage` - 获取部门覆盖率

## 项目结构

```
s16/
├── backend/
│   ├── src/
│   │   ├── models/          # 数据模型
│   │   ├── routes/          # API路由
│   │   ├── services/        # 业务服务
│   │   ├── middleware/      # 中间件
│   │   ├── config/          # 配置文件
│   │   └── index.ts         # 入口文件
│   ├── package.json
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── pages/           # 页面组件
│   │   ├── components/      # 通用组件
│   │   ├── services/        # API服务
│   │   ├── types/           # 类型定义
│   │   └── main.tsx         # 入口文件
│   ├── package.json
│   ├── vite.config.ts
│   └── Dockerfile
├── sql/
│   └── init.sql             # 数据库初始化脚本
├── docker-compose.yml
└── README.md
```

## 配置说明

### 环境变量

复制 `.env.example` 为 `.env` 并修改以下配置：

- `JWT_SECRET`: JWT 密钥，生产环境必须修改
- `DB_*`: 数据库连接配置
- `REDIS_*`: Redis 连接配置

## 防作弊功能

考试系统内置防作弊功能：
1. 强制全屏模式
2. 切屏次数检测（超过3次自动交卷）
3. 窗口失焦检测
4. 考试时间限制

## 性能优化

- Redis 缓存热点数据
- 数据库索引优化
- 前端懒加载
- 视频流优化

## License

MIT
