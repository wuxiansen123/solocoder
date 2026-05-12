const { client } = require('../config/redis');
const logger = require('../utils/logger');

class LockService {
  constructor() {
    this.lockPrefix = 'lock:appointment:';
    this.defaultTTL = 30000;
    this.retryAttempts = 3;
    this.retryDelay = 100;
  }

  _getLockKey(appointmentId) {
    return `${this.lockPrefix}${appointmentId}`;
  }

  _getPatientLockKey(patientId, date) {
    return `${this.lockPrefix}patient:${patientId}:${date}`;
  }

  _getScheduleLockKey(scheduleId) {
    return `${this.lockPrefix}schedule:${scheduleId}`;
  }

  async acquireLock(key, ttl = this.defaultTTL, value = null) {
    const lockValue = value || `${Date.now()}:${Math.random().toString(36).substr(2, 9)}`;

    try {
      const result = await client.set(key, lockValue, {
        NX: true,
        PX: ttl
      });

      if (result === 'OK') {
        logger.debug(`获取锁成功: ${key}`);
        return { acquired: true, value: lockValue };
      }

      return { acquired: false };
    } catch (error) {
      logger.error(`获取锁失败: ${key}`, error);
      return { acquired: false, error };
    }
  }

  async acquireLockWithRetry(key, ttl = this.defaultTTL, retryAttempts = this.retryAttempts) {
    for (let attempt = 0; attempt < retryAttempts; attempt++) {
      const result = await this.acquireLock(key, ttl);
      
      if (result.acquired) {
        return result;
      }

      if (attempt < retryAttempts - 1) {
        await new Promise(resolve => setTimeout(resolve, this.retryDelay * (attempt + 1)));
      }
    }

    return { acquired: false, message: '获取锁超时，请稍后重试' };
  }

  async releaseLock(key, value) {
    try {
      const currentValue = await client.get(key);
      
      if (currentValue === value) {
        await client.del(key);
        logger.debug(`释放锁成功: ${key}`);
        return true;
      }

      logger.warn(`锁值不匹配，无法释放: ${key}`);
      return false;
    } catch (error) {
      logger.error(`释放锁失败: ${key}`, error);
      return false;
    }
  }

  async isLocked(key) {
    try {
      const value = await client.get(key);
      return value !== null;
    } catch (error) {
      logger.error(`检查锁状态失败: ${key}`, error);
      return false;
    }
  }

  async acquireAppointmentLock(appointmentId, ttl = this.defaultTTL) {
    const key = this._getLockKey(appointmentId);
    return await this.acquireLockWithRetry(key, ttl);
  }

  async releaseAppointmentLock(appointmentId, value) {
    const key = this._getLockKey(appointmentId);
    return await this.releaseLock(key, value);
  }

  async acquirePatientLock(patientId, date, ttl = this.defaultTTL) {
    const key = this._getPatientLockKey(patientId, date);
    return await this.acquireLockWithRetry(key, ttl);
  }

  async releasePatientLock(patientId, date, value) {
    const key = this._getPatientLockKey(patientId, date);
    return await this.releaseLock(key, value);
  }

  async acquireScheduleLock(scheduleId, ttl = this.defaultTTL) {
    const key = this._getScheduleLockKey(scheduleId);
    return await this.acquireLockWithRetry(key, ttl);
  }

  async releaseScheduleLock(scheduleId, value) {
    const key = this._getScheduleLockKey(scheduleId);
    return await this.releaseLock(key, value);
  }

  async withLock(key, ttl, callback) {
    let lockResult = null;

    try {
      lockResult = await this.acquireLockWithRetry(key, ttl);
      
      if (!lockResult.acquired) {
        throw new Error(lockResult.message || '无法获取锁');
      }

      return await callback();
    } finally {
      if (lockResult && lockResult.acquired) {
        await this.releaseLock(key, lockResult.value);
      }
    }
  }

  async withAppointmentLock(appointmentId, callback) {
    const key = this._getLockKey(appointmentId);
    return await this.withLock(key, this.defaultTTL, callback);
  }

  async withPatientAndScheduleLock(patientId, date, scheduleId, callback) {
    const patientKey = this._getPatientLockKey(patientId, date);
    const scheduleKey = this._getScheduleLockKey(scheduleId);
    
    let patientLock = null;
    let scheduleLock = null;

    try {
      patientLock = await this.acquireLockWithRetry(patientKey, this.defaultTTL);
      if (!patientLock.acquired) {
        throw new Error('无法获取患者锁');
      }

      scheduleLock = await this.acquireLockWithRetry(scheduleKey, this.defaultTTL);
      if (!scheduleLock.acquired) {
        throw new Error('无法获取排班锁');
      }

      return await callback();
    } finally {
      if (patientLock && patientLock.acquired) {
        await this.releaseLock(patientKey, patientLock.value);
      }
      if (scheduleLock && scheduleLock.acquired) {
        await this.releaseLock(scheduleKey, scheduleLock.value);
      }
    }
  }
}

module.exports = new LockService();
