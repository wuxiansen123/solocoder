import { createClient } from '@clickhouse/client';
import { config } from './index';

const clickhouse = createClient({
  host: `${config.clickhouse.host}:${config.clickhouse.port}`,
  username: config.clickhouse.username,
  password: config.clickhouse.password,
  database: config.clickhouse.database,
  clickhouse_settings: {
    async_insert: 1,
    wait_for_async_insert: 1,
  },
});

console.log('[ClickHouse] 客户端已初始化');

export default clickhouse;
