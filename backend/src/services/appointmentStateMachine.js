const logger = require('../utils/logger');

const AppointmentStatus = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
  NO_SHOW: 'no_show',
  EXPIRED: 'expired'
};

const AppointmentStatusLabel = {
  pending: '待确认',
  confirmed: '已确认',
  completed: '已完成',
  cancelled: '已取消',
  no_show: '未就诊',
  expired: '已过期'
};

const CancellationReasons = {
  PATIENT_REQUEST: {
    code: 'patient_request',
    label: '患者主动取消'
  },
  PATIENT_SCHEDULE_CONFLICT: {
    code: 'patient_schedule_conflict',
    label: '患者时间冲突'
  },
  PATIENT_CONDITION_CHANGE: {
    code: 'patient_condition_change',
    label: '患者病情变化'
  },
  DOCTOR_EMERGENCY: {
    code: 'doctor_emergency',
    label: '医生紧急情况'
  },
  DOCTOR_SCHEDULE_CHANGE: {
    code: 'doctor_schedule_change',
    label: '医生排班变更'
  },
  SYSTEM_TIMEOUT: {
    code: 'system_timeout',
    label: '系统超时未确认'
  },
  SYSTEM_AUTOMATIC: {
    code: 'system_automatic',
    label: '系统自动取消'
  },
  ADMIN_INTERVENTION: {
    code: 'admin_intervention',
    label: '管理员操作'
  }
};

const StateTransitions = {
  [AppointmentStatus.PENDING]: {
    allowedTransitions: [
      AppointmentStatus.CONFIRMED,
      AppointmentStatus.CANCELLED,
      AppointmentStatus.EXPIRED
    ],
    description: '待确认状态，可以确认、取消或过期'
  },
  [AppointmentStatus.CONFIRMED]: {
    allowedTransitions: [
      AppointmentStatus.COMPLETED,
      AppointmentStatus.CANCELLED,
      AppointmentStatus.NO_SHOW,
      AppointmentStatus.EXPIRED
    ],
    description: '已确认状态，可以完成、取消、未就诊或过期'
  },
  [AppointmentStatus.COMPLETED]: {
    allowedTransitions: [],
    description: '已完成状态，终止状态'
  },
  [AppointmentStatus.CANCELLED]: {
    allowedTransitions: [],
    description: '已取消状态，终止状态'
  },
  [AppointmentStatus.NO_SHOW]: {
    allowedTransitions: [],
    description: '未就诊状态，终止状态'
  },
  [AppointmentStatus.EXPIRED]: {
    allowedTransitions: [],
    description: '已过期状态，终止状态'
  }
};

const RolePermissions = {
  patient: {
    [AppointmentStatus.PENDING]: [AppointmentStatus.CANCELLED],
    [AppointmentStatus.CONFIRMED]: [AppointmentStatus.CANCELLED],
    [AppointmentStatus.COMPLETED]: [],
    [AppointmentStatus.CANCELLED]: [],
    [AppointmentStatus.NO_SHOW]: [],
    [AppointmentStatus.EXPIRED]: []
  },
  doctor: {
    [AppointmentStatus.PENDING]: [AppointmentStatus.CONFIRMED, AppointmentStatus.CANCELLED],
    [AppointmentStatus.CONFIRMED]: [AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW],
    [AppointmentStatus.COMPLETED]: [],
    [AppointmentStatus.CANCELLED]: [],
    [AppointmentStatus.NO_SHOW]: [],
    [AppointmentStatus.EXPIRED]: []
  },
  admin: {
    [AppointmentStatus.PENDING]: [AppointmentStatus.CONFIRMED, AppointmentStatus.CANCELLED, AppointmentStatus.EXPIRED],
    [AppointmentStatus.CONFIRMED]: [AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW, AppointmentStatus.EXPIRED],
    [AppointmentStatus.COMPLETED]: [],
    [AppointmentStatus.CANCELLED]: [],
    [AppointmentStatus.NO_SHOW]: [],
    [AppointmentStatus.EXPIRED]: []
  },
  system: {
    [AppointmentStatus.PENDING]: [AppointmentStatus.EXPIRED, AppointmentStatus.CANCELLED],
    [AppointmentStatus.CONFIRMED]: [AppointmentStatus.EXPIRED, AppointmentStatus.COMPLETED, AppointmentStatus.NO_SHOW],
    [AppointmentStatus.COMPLETED]: [],
    [AppointmentStatus.CANCELLED]: [],
    [AppointmentStatus.NO_SHOW]: [],
    [AppointmentStatus.EXPIRED]: []
  }
};

class AppointmentStateMachine {
  constructor() {
    this.statuses = AppointmentStatus;
    this.labels = AppointmentStatusLabel;
    this.reasons = CancellationReasons;
    this.transitions = StateTransitions;
    this.permissions = RolePermissions;
  }

  canTransition(currentStatus, targetStatus) {
    if (!this.transitions[currentStatus]) {
      logger.warn(`未知的当前状态: ${currentStatus}`);
      return false;
    }

    const allowed = this.transitions[currentStatus].allowedTransitions;
    return allowed.includes(targetStatus);
  }

  canRoleTransition(role, currentStatus, targetStatus) {
    if (!this.permissions[role]) {
      logger.warn(`未知的角色权限: ${role}`);
      return false;
    }

    if (!this.permissions[role][currentStatus]) {
      logger.warn(`角色 ${role} 在状态 ${currentStatus} 下没有权限定义`);
      return false;
    }

    const allowed = this.permissions[role][currentStatus];
    return allowed.includes(targetStatus);
  }

  validateTransition(currentStatus, targetStatus, role) {
    const result = {
      valid: false,
      reason: null,
      allowedTransitions: []
    };

    if (!this.transitions[currentStatus]) {
      result.reason = `未知的当前状态: ${currentStatus}`;
      return result;
    }

    if (!this.canTransition(currentStatus, targetStatus)) {
      result.valid = false;
      result.reason = `状态 ${this.labels[currentStatus]} 不能转换为 ${this.labels[targetStatus]}`;
      result.allowedTransitions = this.transitions[currentStatus].allowedTransitions;
      return result;
    }

    if (!this.canRoleTransition(role, currentStatus, targetStatus)) {
      result.valid = false;
      result.reason = `角色 ${role} 无权将状态从 ${this.labels[currentStatus]} 转换为 ${this.labels[targetStatus]}`;
      result.allowedTransitions = this.permissions[role][currentStatus] || [];
      return result;
    }

    result.valid = true;
    return result;
  }

  getAvailableTransitions(currentStatus, role) {
    if (!this.permissions[role] || !this.permissions[role][currentStatus]) {
      return [];
    }

    return this.permissions[role][currentStatus].map(status => ({
      value: status,
      label: this.labels[status]
    }));
  }

  getStatusLabel(status) {
    return this.labels[status] || status;
  }

  getCancellationReasonByCode(code) {
    const reason = Object.values(this.reasons).find(r => r.code === code);
    return reason || { code, label: code };
  }

  getAllCancellationReasons(role) {
    const reasons = Object.values(this.reasons);
    
    if (role === 'patient') {
      return reasons.filter(r => r.code.startsWith('patient'));
    }
    if (role === 'doctor') {
      return reasons.filter(r => r.code.startsWith('doctor'));
    }
    if (role === 'admin') {
      return reasons;
    }
    
    return reasons;
  }

  isTerminalStatus(status) {
    return this.transitions[status]?.allowedTransitions.length === 0;
  }

  isModifiable(status) {
    return status === AppointmentStatus.PENDING || status === AppointmentStatus.CONFIRMED;
  }

  isCancellable(status, role) {
    if (this.isTerminalStatus(status)) {
      return false;
    }

    if (!this.permissions[role] || !this.permissions[role][status]) {
      return false;
    }

    return this.permissions[role][status].includes(AppointmentStatus.CANCELLED);
  }
}

module.exports = new AppointmentStateMachine();
module.exports.AppointmentStatus = AppointmentStatus;
module.exports.CancellationReasons = CancellationReasons;
