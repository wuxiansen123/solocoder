import UserDevice from '../models/UserDevice';
import { generateId } from '../utils/snowflake';

interface DeviceInfo {
  os?: string;
  browser?: string;
  version?: string;
  platform?: string;
}

class DeviceService {
  async registerDevice(
    userId: string,
    deviceName: string,
    deviceType: 'web' | 'desktop' | 'mobile' | 'ios' | 'android',
    deviceInfo: DeviceInfo,
    ipAddress: string
  ): Promise<any> {
    const device = await UserDevice.create({
      id: generateId().toString(),
      user_id: userId,
      device_name: deviceName,
      device_type: deviceType,
      device_info: deviceInfo,
      last_ip: ipAddress,
      last_login_at: new Date(),
      is_active: true
    });

    return device;
  }

  async updateDeviceActivity(deviceId: string, ipAddress: string): Promise<void> {
    await UserDevice.update(
      {
        last_ip: ipAddress,
        last_login_at: new Date()
      },
      { where: { id: deviceId } }
    );
  }

  async getUserDevices(userId: string): Promise<any[]> {
    return await UserDevice.findAll({
      where: { user_id: userId },
      order: [['last_login_at', 'DESC']]
    });
  }

  async getActiveDevices(userId: string): Promise<any[]> {
    return await UserDevice.findAll({
      where: { user_id: userId, is_active: true },
      order: [['last_login_at', 'DESC']]
    });
  }

  async deactivateDevice(userId: string, deviceId: string): Promise<boolean> {
    const device = await UserDevice.findOne({
      where: { id: deviceId, user_id: userId }
    });

    if (!device) return false;

    await device.update({ is_active: false });
    return true;
  }

  async deactivateAllOtherDevices(userId: string, currentDeviceId: string): Promise<number> {
    const result = await UserDevice.update(
      { is_active: false },
      {
        where: {
          user_id: userId,
          id: { [require('sequelize').Op.ne]: currentDeviceId }
        }
      }
    );

    return result[0];
  }

  async getDeviceCountByType(userId: string): Promise<any> {
    const devices = await UserDevice.findAll({
      where: { user_id: userId, is_active: true },
      attributes: ['device_type', [require('sequelize').fn('COUNT', require('sequelize').col('id')), 'count']],
      group: ['device_type']
    });

    const counts: any = {};
    for (const device of devices) {
      const d = device as any;
      counts[d.device_type] = d.dataValues.count;
    }

    return counts;
  }

  async cleanupInactiveDevices(days: number = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    const result = await UserDevice.update(
      { is_active: false },
      {
        where: {
          last_login_at: { [require('sequelize').Op.lt]: cutoffDate },
          is_active: true
        }
      }
    );

    return result[0];
  }
}

export default new DeviceService();
