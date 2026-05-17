# 用户行为分析平台 - Bug修复说明

## 修复的问题总览

### Bug 1: 漏斗分析数据不准确（转化率严重偏低）
**问题描述**:
- 漏斗分析报告显示步骤1到步骤2的转化率仅为12%，但实际应为65%左右
- 根本原因：事件采集的异步延迟导致ClickHouse中事件数据不同步
- 重复事件未正确处理导致转化计算错误

**影响范围**:
- 所有漏斗分析数据
- A/B实验评估指标
- 运营决策依据

---

## Bug 1: 漏斗分析延迟补偿与重复事件处理

### 修复方案

#### 1. 延迟补偿机制
**新增功能**:
- `latencyBufferMinutes` 参数（默认5分钟）
- 查询时自动扩展结束时间，确保Kafka队列中的延迟事件被纳入分析

**实现逻辑** (`services/funnelService.ts:43-47`):
```typescript
const bufferMinutes = latencyBufferMinutes ?? this.DEFAULT_LATENCY_BUFFER_MINUTES;
const adjustedEndTime = new Date(endTime.getTime() + bufferMinutes * 60 * 1000);
```

#### 2. 待定用户机制
**新增功能**:
- `funnel_pending_users` 表记录可能因延迟被漏算的用户
- 当用户存在后续步骤事件但缺失中间步骤时，标记为待定
- 最大3次重试检查，超过后标记为已放弃

**表结构** (`sql/init.sql:275-291`):
```sql
CREATE TABLE funnel_pending_users (
  id UUID PRIMARY KEY,
  funnel_id UUID NOT NULL REFERENCES funnels(id),
  unified_user_id VARCHAR(64) NOT NULL,
  missing_step_index INTEGER NOT NULL,
  detected_event_time TIMESTAMP NOT NULL,
  window_start TIMESTAMP NOT NULL,
  window_end TIMESTAMP NOT NULL,
  status VARCHAR(16) DEFAULT 'pending',
  recheck_count INTEGER DEFAULT 0,
  last_rechecked_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### 3. 重复事件正确处理
**修复逻辑**:
- `findFirstEventTimesPerStep()` 方法确保每个步骤只取首次事件
- 使用 `matchedEventIndices` 集合避免同一事件被多步骤重复使用
- 严格按事件时间序列验证转化路径

**关键实现** (`services/funnelService.ts:218-250`):
```typescript
private findFirstEventTimesPerStep(
  events: Array<{ eventName: string; eventTime: Date; properties: any }>,
  steps: FunnelStep[]
): Map<number, Date> {
  const stepTimes = new Map<number, Date>();
  const matchedEventIndices = new Set<number>();

  for (let stepIndex = 0; stepIndex < steps.length; stepIndex++) {
    for (let eventIndex = 0; eventIndex < events.length; eventIndex++) {
      if (matchedEventIndices.has(eventIndex)) continue;
      // ...匹配逻辑
      stepTimes.set(stepIndex, event.eventTime);
      matchedEventIndices.add(eventIndex);
    }
  }
  return stepTimes;
}
```

### API 变更
**端点**: `POST /api/v2/funnels/{funnelId}/analyze`

**请求参数**:
```json
{
  "startTime": "2024-01-01T00:00:00.000Z",
  "endTime": "2024-01-31T23:59:59.999Z",
  "latencyBufferMinutes": 5  // 可选，默认5分钟
}
```

**响应字段**:
```json
{
  "totalUsers": 10000,
  "steps": [...],
  "pendingUsers": 23,        // 待定用户数
  "latencyBufferMinutes": 5  // 实际使用的缓冲时间
}
```

**新增端点**:
- `GET /api/v2/funnels/{funnelId}/pending-users` - 获取待定用户列表

---

## Bug 2: 用户分群计算 - 事务保护与内存溢出

### 问题描述
1. **数据不一致**: 部分条件计算失败时，仍写入了不完整的用户列表
2. **内存溢出**: 大分群（>10万用户）一次性加载导致OOM
3. **缺乏回滚**: 计算失败时没有清理机制，遗留脏数据

### 修复方案

#### 1. 两步提交与事务保护
**新增临时表**:

**cohort_calculation_temp** - 计算中间结果存储
```sql
CREATE TABLE cohort_calculation_temp (
  id UUID PRIMARY KEY,
  cohort_id UUID NOT NULL REFERENCES cohorts(id),
  batch_id UUID NOT NULL,
  unified_user_id VARCHAR(64) NOT NULL,
  matched_rules TEXT[] DEFAULT '{}',
  calculation_stage VARCHAR(32) DEFAULT 'events',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**cohort_calculation_batches** - 计算批次追踪
```sql
CREATE TABLE cohort_calculation_batches (
  id UUID PRIMARY KEY,
  cohort_id UUID NOT NULL REFERENCES cohorts(id),
  status VARCHAR(16) DEFAULT 'running',
  stage VARCHAR(32) DEFAULT 'initializing',
  total_users_estimated INTEGER DEFAULT 0,
  total_users_processed INTEGER DEFAULT 0,
  error_message TEXT,
  started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### 2. 事务提交流程
```
┌─────────────────────────────────────────────────────────────┐
│                    事务保护计算流程                         │
├─────────────────────────────────────────────────────────────┤
│  1. 开启数据库事务                                          │
│  2. 创建计算批次记录 (running)                             │
│  3. 阶段: events → 分批查询ClickHouse事件用户               │
│  4. 阶段: attributes → 分批查询PostgreSQL用户属性           │
│  5. 任一阶段失败 → ROLLBACK + 清理临时数据 + 标记为failed   │
│  6. 全部成功 → DELETE旧成员 + INSERT新成员 (同一事务)        │
│  7. COMMIT事务 + 更新分群状态为ready                        │
└─────────────────────────────────────────────────────────────┘
```

**关键实现** (`services/cohortService.ts:28-130`):
```typescript
async calculateCohort(cohortId: string): Promise<Result> {
  const batchId = uuidv4();
  const transaction = await sequelize.transaction();

  try {
    // 事件条件计算
    const eventUserIds = await this.calculateEventConditions(..., transaction);

    // 属性条件计算
    const finalUserIds = await this.calculateAttributeConditions(..., transaction);

    // 提交分群成员 (DELETE + INSERT in transaction)
    await this.commitCohortMembers(cohortId, batchId, finalUserIds, transaction);

    await transaction.commit();
    return { success: true, userCount: finalUserIds.size };
  } catch (error) {
    await transaction.rollback();
    await this.cleanupTempData(cohortId, batchId);
    // 更新状态为failed
    return { success: false, error: error.message };
  }
}
```

#### 3. 分批查询与内存保护
**内存限制**: 200MB（可配置）
**批量大小**: 5000用户/批

**内存检查** (`services/cohortService.ts:207-210`):
```typescript
const estimatedMemory = userIds.size * this.UUID_SIZE_BYTES; // 36 bytes/UUID
if (estimatedMemory > this.MAX_MEMORY_BYTES) {
  throw new Error(`Memory limit exceeded: ${estimatedMemory} bytes > ${this.MAX_MEMORY_BYTES} bytes`);
}
```

**ClickHouse分批查询** (`services/cohortService.ts:176-217`):
```typescript
while (true) {
  const query = `
    SELECT DISTINCT COALESCE(user_id, anonymous_id)
    FROM user_events
    WHERE event_name = {eventName} AND event_time >= {startTime}
    LIMIT {limit} OFFSET {offset}
  `;
  // ...处理批次
  if (rows.length < this.BATCH_SIZE) break;
}
```

#### 4. 失败恢复机制
**新增功能**: `recoverFailedCalculations()`
- 自动检测超时2小时以上的running状态计算
- 自动标记为failed，清理临时数据
- 可通过API手动触发恢复

### API 变更

**新增端点**:
- `POST /api/v2/cohorts/{cohortId}/calculate` - 触发分群计算
- `GET /api/v2/cohorts/{cohortId}/history` - 计算历史记录
- `POST /api/v2/cohorts/recover` - 恢复失败的计算

**响应示例**:
```json
{
  "success": true,
  "userCount": 15234,
  "error": null  // 失败时包含错误信息
}
```

**分群状态说明**:
| 状态 | 说明 |
|------|------|
| draft | 草稿，未开始计算 |
| running | 计算中 |
| ready | 计算完成，数据可用 |
| failed | 计算失败，查看错误信息 |

---

## 新增数据模型

### 1. FunnelPendingUser (`models/FunnelPendingUser.ts`)
待定用户追踪，支持延迟补偿重试机制

### 2. CohortCalculationTemp (`models/CohortCalculationTemp.ts`)
分群计算中间结果临时存储

### 3. CohortCalculationBatch (`models/CohortCalculationBatch.ts`)
计算批次追踪与状态管理

### 4. Cohort 模型更新 (`models/Cohort.ts`)
新增字段:
- `last_calculation_error` - 上次计算错误信息
- `last_successful_calculation` - 上次成功计算时间

---

## 验证方案

### 漏斗分析验证

**测试场景 1: 延迟事件补偿**
1. 模拟Kafka延迟30秒写入事件
2. 执行漏斗分析（使用默认5分钟缓冲）
3. 验证转化率误差 < 3%（从原来的53%误差降低）

**测试场景 2: 重复事件处理**
1. 同一用户在时间窗口内重复触发步骤2事件2次
2. 验证只计1次转化
3. 验证后续步骤（步骤3）的转化计算正确

**测试场景 3: 待定用户机制**
1. 用户有步骤1和步骤3事件，但无步骤2
2. 验证用户被标记为pending
3. 5分钟后步骤2事件到达，重新检查后标记为converted

### 用户分群验证

**测试场景 1: 事务保护 - 中间失败**
1. 创建包含事件+属性条件的分群
2. 在属性查询阶段模拟数据库超时
3. 验证cohort_members表无数据写入
4. 验证分群状态为failed，包含错误信息

**测试场景 2: 大分群内存安全**
1. 模拟100万用户的事件条件结果
2. 验证分批处理
3. 验证内存占用不超过200MB阈值

**测试场景 3: 崩溃恢复**
1. 计算过程中断言崩溃（或手动kill进程）
2. 调用恢复API
3. 验证遗留的running批次被正确标记为failed
4. 验证临时数据被清理

---

## 性能优化

### 漏斗分析
- 待定用户检查: 异步执行，不阻塞主查询
- 事件匹配: O(n*m) 复杂度但实际数据量可控

### 用户分群
- 分批查询: 每批5000用户，内存占用约180KB/批
- 事务优化: 批量DELETE + 批量INSERT，减少事务持续时间
- 索引优化: 临时表batch_id索引，cohort_members cohort_id索引

---

## 部署说明

### 数据库迁移
1. 执行 `sql/init.sql` 中的新增表部分
2. 执行 `sql/init.sql` 中的ALTER TABLE部分添加cohort新字段

### 代码部署
1. 新增的3个数据模型文件
2. 更新的funnelService.ts和cohortService.ts
3. 更新的控制器和路由

### 配置说明
可通过环境变量调整阈值（需在代码中添加配置支持）:
- `FUNNEL_LATENCY_BUFFER_MINUTES` - 延迟缓冲分钟数（默认5）
- `COHORT_MAX_MEMORY_MB` - 分群计算内存阈值（默认200）
- `COHORT_BATCH_SIZE` - 分批查询大小（默认5000）
