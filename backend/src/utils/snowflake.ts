import { SnowflakeIdGenerator } from 'snowflake-id';
import { config } from '../config';

const generator = new SnowflakeIdGenerator({
  machineId: config.snowflake.machineId,
  datacenterId: config.snowflake.datacenterId
});

export const generateId = (): bigint => {
  return BigInt(generator.generate());
};

export default generateId;