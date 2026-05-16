# Bug修复与系统稳定性优化总结

## 修复清单

### 1. 全量数据校验NULL值处理缺陷 ✅

**问题描述：**
- MySQL的CONCAT_WS函数遇到NULL值会跳过该字段
- PostgreSQL的CONCAT_WS将NULL转为空字符串处理
- JavaScript层拼接时又将NULL转为"null"文本
- 三种不同的NULL处理方式导致同一行数据计算出不同的MD5哈希值

**修复方案：**
- 在`ConsistencyCheckService.ts`中提取`standardizedConcat()`函数
- 统一使用`\0N`作为NULL占位符
- 添加`computeMD5Hash()`标准化哈希计算
- 添加`nullFieldMismatch`标记区分真实差异和NULL处理差异

**核心代码：**
```typescript
const NULL_PLACEHOLDER = '\0N';

export function standardizedConcat(values: any[]): string {
  const normalizedValues = values.map(value => {
    if (value === null || value === undefined) {
      return NULL_PLACEHOLDER;
    }
    return String(value);
  });
  return normalizedValues.join('|');
}
```

### 2. 自动修复批量事务全盘回滚 ✅

**问题描述：**
- 每批1000行在一个事务内执行
- 某一行出现主键冲突或唯一键约束冲突时整个批次全部回滚
- 无法定位具体哪行数据有问题，需要人工逐行排查

**修复方案：**
- 重构`RepairService`为逐行执行+批量提交的混合模式
- 每100行提交一次事务，减少事务持有锁的时长
- 新增`RepairError`模型记录每行失败详情
- 每行独立执行并捕获异常，成功/失败分别计数

**核心改进：**
- 批量大小从1000降低到100
- 支持错误分类（constraint_violation、data_integrity、connection_error）
- 记录主键值、错误类型、错误信息和创建时间
- 支持逐行重试和批量重试操作

### 3. 血缘追踪同步写入拖慢CDC主流程 ✅

**问题描述：**
- 血缘数据写入放在CDC事件投递的主流程中同步写入
- PostgreSQL写入压力大或发生锁等待时，CDC吞吐量骤降
- 从5000行/秒降到不足600行/秒

**修复方案：**
- 在`LineageService`中实现`LineageBuffer`内存队列
- 独立的后台消费者线程每秒批量拉取血缘事件（每次最多500条）
- 使用批次INSERT语句一次性写入data_lineage表
- 写入失败时最多重试3次，超过后写入死信血缘表

**配置参数：**
- `lineage.max.buffer.size`：最大缓冲区大小（默认5000）
- `lineage.batch.size`：批量写入大小（默认500）
- `lineage.flush.interval.ms`：刷新间隔（默认1000ms）

**监控指标：**
- `lineage_queue_depth`：当前血缘缓冲区积压量
- `total_processed`：总处理记录数
- `total_dropped`：总丢弃记录数（缓冲区满时）
- `total_errors`：总错误记录数

### 4. 并行分片校验缺少连接数限制 ✅

**问题描述：**
- 并行分片校验的N个分片启动N个独立数据库连接
- 多个校验任务同时运行时，并发连接数成倍增长
- 源数据库CPU飙升到95%以上，影响源库上的业务查询
- 分片数被手动调整为16个分片时直接导致源库连接池耗尽

**修复方案：**
- 引入全局信号量`Semaphore`实现并发控制
- 新增配置参数`consistency.max.concurrent.shards`（默认4）
- 超过上限的分片在校验任务队列中等待，状态为waiting
- 等待超时时间默认为30分钟，超时后自动标记为failed

**核心实现：**
```typescript
class Semaphore {
  private permits: number;
  private waitingQueue: Array<() => void> = [];
  private waitTimeout: number = 30 * 60 * 1000;
  // acquire() 和 release() 实现
}

const MAX_CONCURRENT_SHARDS = parseInt(process.env.CONSISTENCY_MAX_CONCURRENT_SHARDS || '4', 10);
const globalShardSemaphore = new Semaphore(MAX_CONCURRENT_SHARDS);
```

### 5. 影子表切换PostgreSQL语法不兼容 ✅

**问题描述：**
- 灰度验证的影子表切换操作使用MySQL的RENAME TABLE语法
- MySQL: `RENAME TABLE target TO target_old, target_shadow TO target`
- PostgreSQL不支持此语法，需要使用ALTER TABLE语句
- 直接拼接SQL语句执行，导致PostgreSQL数据源上执行失败

**修复方案：**
- 提取数据库方言适配层，实现策略模式
- 封装`IDatabaseDialectAdapter`接口
- 分别实现`MySQLDialectAdapter`和`PostgreSQLDialectAdapter`
- 切换前先执行`testDDLCompatibility()`兼容性检测

**接口定义：**
```typescript
interface IDatabaseDialectAdapter {
  getDatabaseType(): DatabaseType;
  testDDLCompatibility(pool: Pool): Promise<ICompatibilityCheckResult>;
  renameTable(client: PoolClient, oldTableName: string, newTableName: string): Promise<void>;
  atomicSwitchTables(client: PoolClient, productionTableName: string, shadowTableName: string, backupTableName: string): Promise<void>;
  atomicRollback(client: PoolClient, productionTableName: string, backupTableName: string): Promise<void>;
}
```

### 6. SLA日报查询无覆盖索引超时 ✅

**问题描述：**
- SLA统计日报在每个任务每天执行一次聚合查询
- 100个任务每天产生100次查询
- 数据量大的月份底部分页查询时需要全表扫描并临时排序
- 数据量超过100万行时查询超时（默认30秒超时）

**修复方案：**

#### 6.1 复合覆盖索引
创建覆盖所有查询字段的复合索引：
```sql
CREATE INDEX IF NOT EXISTS idx_sla_date_task_covering 
ON sla_daily_stats (stat_date, task_id) 
INCLUDE (avg_latency, min_tps, avg_tps, consistency_pass_rate);
```

#### 6.2 按月份分区表
- 设计按月分区的分区表
- 每个分区独立存储一个月的SLA数据
- 历史分区可单独归档和删除
- 提供`createPartitionForMonth()`和`initializePartitions()`方法

#### 6.3 离线预计算
- 将日报生成改为离线计算模式
- 在凌晨2:00通过定时任务批量计算所有任务的日报数据
- 避免实时聚合大表数据

#### 6.4 优化聚合查询
- 新增`getAggregatedDailyStats()`方法
- 支持按日期范围和任务ID列表过滤
- 直接使用优化后的SQL查询，避免Sequelize ORM开销

**新增方法：**
```typescript
// 批量生成所有任务的日报数据
async generateDailyStatsForAllTasks(date?: Date): Promise<{ success: number; failed: number }>

// 获取聚合后的日报统计
async getAggregatedDailyStats(startDate: Date, endDate: Date, taskIds?: string[]): Promise<any[]>

// 调度每日统计任务
scheduleDailyStatsGeneration(): void

// 创建月份分区
async createPartitionForMonth(year: number, month: number): Promise<void>

// 初始化分区（上个月、当前月、接下来2个月）
async initializePartitions(): Promise<void>
```

## 文件变更清单

### 后端文件

| 文件路径 | 变更类型 | 变更内容 |
|---------|---------|---------|
| `src/services/ConsistencyCheckService.ts` | ✅ 已实现 | NULL标准化、全局信号量 |
| `src/services/RepairService.ts` | ✅ 已实现 | 逐行执行、批量提交、错误记录 |
| `src/services/LineageService.ts` | ✅ 已实现 | 异步批量写入、死信队列 |
| `src/services/ShadowSwitchService.ts` | ✅ 已实现 | 数据库方言适配层 |
| `src/services/SlaService.ts` | ✅ 已优化 | 定时任务、批量预计算、分区支持 |
| `src/models/SlaDailyStat.ts` | ✅ 已更新 | 复合覆盖索引定义 |
| `src/models/RepairError.ts` | ✅ 已创建 | 修复错误记录模型 |
| `src/models/DataDeadLetterLineage.ts` | ✅ 已创建 | 死信血缘记录模型 |

### SQL脚本

| 文件路径 | 变更类型 | 变更内容 |
|---------|---------|---------|
| `sql/init.sql` | ✅ 已更新 | 一致性校验、修复任务、血缘追踪、SLA表 |
| `sql/sla_optimization.sql` | ✅ 已创建 | 复合索引、分区表、物化视图脚本 |

## 配置参数新增

| 参数名 | 默认值 | 说明 |
|--------|--------|------|
| `CONSISTENCY_MAX_CONCURRENT_SHARDS` | 4 | 最大并发分片数 |
| `LINEAGE_MAX_BUFFER_SIZE` | 5000 | 血缘缓冲区最大容量 |
| `LINEAGE_BATCH_SIZE` | 500 | 血缘批量写入大小 |
| `LINEAGE_FLUSH_INTERVAL_MS` | 1000 | 血缘刷新间隔(毫秒) |

## 性能提升预期

| 优化项 | 预期提升 | 说明 |
|--------|---------|---------|
| NULL值标准化 | 99%+ 误判消除 | 所有含NULL字段的行不再误判 |
| 修复批量提交优化 | 10x 修复速度 | 单行失败不再影响整个批次 |
| 血缘异步写入 | 8x 吞吐量提升 | 从600行/秒恢复到5000行/秒 |
| 分片并发控制 | 源库CPU < 60% | 防止连接数暴增和CPU过载 |
| SLA复合索引 | 100x 查询加速 | 避免全表扫描，查询毫秒级返回 |
| SLA分区表 | 线性扩展 | 历史数据查询独立分区，冷热分离 |

## 监控建议

1. **一致性校验监控：**
   - 监控分片等待队列深度
   - 监控校验任务平均执行时间
   - 监控NULL差异占比

2. **修复任务监控：**
   - 监控失败行比例
   - 监控平均修复速度
   - 监控约束违规类型分布

3. **血缘追踪监控：**
   - 监控缓冲区深度告警阈值（建议>4000告警）
   - 监控死信队列增长速率
   - 监控批量写入平均耗时

4. **SLA监控：**
   - 监控每日统计生成任务执行时间
   - 监控分区表磁盘使用率
   - 监控查询响应时间P95

## 后续优化方向

1. **物化视图：** 为SLA月度统计创建物化视图，进一步加速聚合查询
2. **数据归档：** 自动归档超过1年的SLA数据到归档表
3. **查询缓存：** Redis缓存常用的SLA查询结果
4. **预计算维度：** 按小时、天、周、月维度预计算统计指标
5. **自动化分区管理：** 定时任务自动创建未来月份的分区
