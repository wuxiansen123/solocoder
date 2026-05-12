const { expect } = require('chai');
const sinon = require('sinon');

const appointmentController = require('../src/controllers/appointmentController');
const { Appointment, Patient, Schedule } = require('../src/models');
const reminderService = require('../src/services/reminderService');

describe('Appointment Controller', () => {
  let req, res, next, transaction;

  beforeEach(() => {
    req = {
      body: {},
      validatedData: {},
      params: {},
      user: { id: 1 }
    };
    res = {
      status: sinon.stub().returnsThis(),
      json: sinon.spy()
    };
    next = sinon.spy();
    transaction = {
      commit: sinon.stub().resolves(),
      rollback: sinon.stub().resolves()
    };
  });

  afterEach(() => {
    sinon.restore();
  });

  describe('createAppointment', () => {
    it('should create appointment successfully', async () => {
      req.validatedData = {
        scheduleId: 1,
        symptoms: '头痛',
        remark: ''
      };

      const mockPatient = { id: 1, userId: 1 };
      const mockSchedule = {
        id: 1,
        scheduleDate: '2024-01-15',
        startTime: '09:00',
        slotInterval: 15,
        availableSlots: 5,
        decrement: sinon.stub().resolves()
      };
      const mockAppointment = { id: 1 };

      sinon.stub(require('../src/config/database'), 'sequelize').value({
        transaction: sinon.stub().resolves(transaction)
      });
      
      sinon.stub(Patient, 'findOne').resolves(mockPatient);
      sinon.stub(Schedule, 'findOne').resolves(mockSchedule);
      sinon.stub(Appointment, 'findOne').resolves(null);
      
      const originalFindAll = Appointment.findAll;
      Appointment.findAll = sinon.stub().resolves([]);
      
      sinon.stub(Appointment, 'create').resolves(mockAppointment);
      sinon.stub(reminderService, 'sendSuccessReminder').resolves();

      await appointmentController.createAppointment(req, res, next);

      Appointment.findAll = originalFindAll;

      expect(transaction.commit.calledOnce).to.be.true;
      expect(res.status.calledWith(201)).to.be.true;
    });

    it('should return 404 if patient profile not found', async () => {
      req.validatedData = { scheduleId: 1 };

      sinon.stub(require('../src/config/database'), 'sequelize').value({
        transaction: sinon.stub().resolves(transaction)
      });
      sinon.stub(Patient, 'findOne').resolves(null);

      await appointmentController.createAppointment(req, res, next);

      expect(transaction.rollback.calledOnce).to.be.true;
      expect(next.calledOnce).to.be.true;
    });

    it('should return 404 if schedule not found or fully booked', async () => {
      req.validatedData = { scheduleId: 1 };

      sinon.stub(require('../src/config/database'), 'sequelize').value({
        transaction: sinon.stub().resolves(transaction)
      });
      sinon.stub(Patient, 'findOne').resolves({ id: 1 });
      sinon.stub(Schedule, 'findOne').resolves(null);

      await appointmentController.createAppointment(req, res, next);

      expect(transaction.rollback.calledOnce).to.be.true;
      expect(next.calledOnce).to.be.true;
    });

    it('should return 409 if patient already has appointment on same date', async () => {
      req.validatedData = { scheduleId: 1 };

      const mockSchedule = {
        id: 1,
        scheduleDate: '2024-01-15',
        availableSlots: 5
      };

      sinon.stub(require('../src/config/database'), 'sequelize').value({
        transaction: sinon.stub().resolves(transaction)
      });
      sinon.stub(Patient, 'findOne').resolves({ id: 1 });
      sinon.stub(Schedule, 'findOne').resolves(mockSchedule);
      sinon.stub(Appointment, 'findOne').resolves({ id: 1 });

      await appointmentController.createAppointment(req, res, next);

      expect(transaction.rollback.calledOnce).to.be.true;
      expect(next.calledOnce).to.be.true;
    });
  });

  describe('cancelAppointment', () => {
    it('should cancel appointment successfully', async () => {
      req.params.id = 1;

      const mockPatient = { id: 1, userId: 1 };
      const mockSchedule = {
        increment: sinon.stub().resolves()
      };
      const mockAppointment = {
        id: 1,
        patientId: 1,
        status: 'pending',
        appointmentDate: '2024-12-31',
        appointmentTime: '10:00',
        schedule: mockSchedule,
        update: sinon.stub().resolves()
      };

      sinon.stub(require('../src/config/database'), 'sequelize').value({
        transaction: sinon.stub().resolves(transaction)
      });
      sinon.stub(Patient, 'findOne').resolves(mockPatient);
      sinon.stub(Appointment, 'findOne').resolves(mockAppointment);

      await appointmentController.cancelAppointment(req, res, next);

      expect(mockAppointment.update.calledWith({ status: 'cancelled' })).to.be.true;
      expect(mockSchedule.increment.calledWith('availableSlots', { by: 1 })).to.be.true;
      expect(res.status.calledWith(200)).to.be.true;
    });

    it('should return 400 if appointment already cancelled', async () => {
      req.params.id = 1;

      const mockAppointment = {
        id: 1,
        patientId: 1,
        status: 'cancelled'
      };

      sinon.stub(require('../src/config/database'), 'sequelize').value({
        transaction: sinon.stub().resolves(transaction)
      });
      sinon.stub(Patient, 'findOne').resolves({ id: 1, userId: 1 });
      sinon.stub(Appointment, 'findOne').resolves(mockAppointment);

      await appointmentController.cancelAppointment(req, res, next);

      expect(transaction.rollback.calledOnce).to.be.true;
      expect(next.calledOnce).to.be.true;
    });
  });
});
