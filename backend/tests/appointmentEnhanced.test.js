const { expect } = require('chai');
const sinon = require('sinon');

const stateMachine = require('../src/services/appointmentStateMachine');
const conflictService = require('../src/services/conflictDetectionService');
const { Appointment, Schedule, Patient } = require('../src/models');

describe('Appointment State Machine', () => {
  describe('Status Transitions', () => {
    it('should allow pending -> confirmed transition', () => {
      const result = stateMachine.validateTransition('pending', 'confirmed', 'doctor');
      expect(result.valid).to.be.true;
    });

    it('should allow pending -> cancelled transition for patient', () => {
      const result = stateMachine.validateTransition('pending', 'cancelled', 'patient');
      expect(result.valid).to.be.true;
    });

    it('should NOT allow pending -> completed transition', () => {
      const result = stateMachine.validateTransition('pending', 'completed', 'admin');
      expect(result.valid).to.be.false;
    });

    it('should allow confirmed -> completed transition for doctor', () => {
      const result = stateMachine.validateTransition('confirmed', 'completed', 'doctor');
      expect(result.valid).to.be.true;
    });

    it('should NOT allow cancelled -> any transition (terminal state)', () => {
      const result = stateMachine.validateTransition('cancelled', 'confirmed', 'admin');
      expect(result.valid).to.be.false;
    });

    it('should NOT allow patient to confirm appointment', () => {
      const result = stateMachine.validateTransition('pending', 'confirmed', 'patient');
      expect(result.valid).to.be.false;
    });
  });

  describe('Status Labels', () => {
    it('should return correct Chinese label for pending', () => {
      const label = stateMachine.getStatusLabel('pending');
      expect(label).to.equal('待确认');
    });

    it('should return correct Chinese label for completed', () => {
      const label = stateMachine.getStatusLabel('completed');
      expect(label).to.equal('已完成');
    });
  });

  describe('Terminal Status', () => {
    it('should recognize completed as terminal status', () => {
      const isTerminal = stateMachine.isTerminalStatus('completed');
      expect(isTerminal).to.be.true;
    });

    it('should recognize pending as non-terminal status', () => {
      const isTerminal = stateMachine.isTerminalStatus('pending');
      expect(isTerminal).to.be.false;
    });
  });

  describe('Modifiable Status', () => {
    it('should allow modification for pending status', () => {
      const isModifiable = stateMachine.isModifiable('pending');
      expect(isModifiable).to.be.true;
    });

    it('should allow modification for confirmed status', () => {
      const isModifiable = stateMachine.isModifiable('confirmed');
      expect(isModifiable).to.be.true;
    });

    it('should NOT allow modification for cancelled status', () => {
      const isModifiable = stateMachine.isModifiable('cancelled');
      expect(isModifiable).to.be.false;
    });
  });

  describe('Available Transitions', () => {
    it('should return available transitions for patient in pending state', () => {
      const transitions = stateMachine.getAvailableTransitions('pending', 'patient');
      const transitionValues = transitions.map(t => t.value);
      expect(transitionValues).to.include('cancelled');
      expect(transitionValues).to.not.include('confirmed');
    });

    it('should return available transitions for doctor in confirmed state', () => {
      const transitions = stateMachine.getAvailableTransitions('confirmed', 'doctor');
      const transitionValues = transitions.map(t => t.value);
      expect(transitionValues).to.include('completed');
      expect(transitionValues).to.include('cancelled');
      expect(transitionValues).to.include('no_show');
    });
  });

  describe('Cancellation Reasons', () => {
    it('should return patient-specific reasons for patient role', () => {
      const reasons = stateMachine.getAllCancellationReasons('patient');
      const codes = reasons.map(r => r.code);
      expect(codes.every(c => c.startsWith('patient'))).to.be.true;
    });

    it('should return doctor-specific reasons for doctor role', () => {
      const reasons = stateMachine.getAllCancellationReasons('doctor');
      const codes = reasons.map(r => r.code);
      expect(codes.every(c => c.startsWith('doctor'))).to.be.true;
    });
  });
});

describe('Conflict Detection Service', () => {
  let sandbox;

  beforeEach(() => {
    sandbox = sinon.createSandbox();
  });

  afterEach(() => {
    sandbox.restore();
  });

  describe('Time Overlap Detection', () => {
    it('should detect overlapping times with same interval', () => {
      const hasOverlap = conflictService._isTimeOverlapping('09:00', '09:10', 15);
      expect(hasOverlap).to.be.true;
    });

    it('should detect non-overlapping times', () => {
      const hasOverlap = conflictService._isTimeOverlapping('09:00', '09:30', 15);
      expect(hasOverlap).to.be.false;
    });

    it('should detect overlap at exact boundary', () => {
      const hasOverlap = conflictService._isTimeOverlapping('09:00', '09:15', 15);
      expect(hasOverlap).to.be.false;
    });
  });

  describe('Full Conflict Detection', () => {
    it('should detect schedule availability conflict', async () => {
      sandbox.stub(Schedule, 'findByPk').resolves({
        id: 1,
        status: 'cancelled',
        availableSlots: 5
      });

      const result = await conflictService.detectConflicts({
        scheduleId: 1,
        patientId: 1,
        appointmentDate: '2024-01-15',
        appointmentTime: '09:00'
      });

      expect(result.hasConflict).to.be.true;
      expect(result.conflicts[0].type).to.equal('schedule_inactive');
    });

    it('should detect no slots available conflict', async () => {
      sandbox.stub(Schedule, 'findByPk').resolves({
        id: 1,
        status: 'active',
        availableSlots: 0
      });

      const result = await conflictService.detectConflicts({
        scheduleId: 1,
        patientId: 1,
        appointmentDate: '2024-01-15',
        appointmentTime: '09:00'
      });

      expect(result.hasConflict).to.be.true;
      expect(result.conflicts[0].type).to.equal('no_slots');
    });
  });
});

describe('Enhanced Appointment Controller Tests', () => {
  let sandbox;
  let req, res, next;

  beforeEach(() => {
    sandbox = sinon.createSandbox();
    req = {
      body: {},
      params: {},
      query: {},
      user: { id: 1, role: 'patient' }
    };
    res = {
      status: sandbox.stub().returnsThis(),
      json: sandbox.spy()
    };
    next = sandbox.spy();
  });

  afterEach(() => {
    sandbox.restore();
  });

  describe('getCancellationReasons', () => {
    it('should return appropriate reasons based on role', async () => {
      const controller = require('../src/controllers/appointmentEnhancedController');
      req.user.role = 'patient';
      
      await controller.getCancellationReasons(req, res, next);

      expect(res.status.calledWith(200)).to.be.true;
      expect(res.json.calledOnce).to.be.true;
      
      const response = res.json.firstCall.args[0];
      expect(response.success).to.be.true;
      expect(response.data).to.be.an('array');
    });
  });
});
