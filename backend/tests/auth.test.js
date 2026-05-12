const { expect } = require('chai');
const sinon = require('sinon');
const jwt = require('jsonwebtoken');

const authController = require('../src/controllers/authController');
const { User, VerificationCode } = require('../src/models');
const smsService = require('../src/services/smsService');
const config = require('../src/config');

describe('Auth Controller', () => {
  let req, res, next;

  beforeEach(() => {
    req = {
      body: {},
      validatedData: {},
      headers: {}
    };
    res = {
      status: sinon.stub().returnsThis(),
      json: sinon.spy()
    };
    next = sinon.spy();
  });

  afterEach(() => {
    sinon.restore();
  });

  describe('sendVerificationCode', () => {
    it('should send verification code successfully', async () => {
      req.validatedData = { phone: '13800138001', type: 'register' };

      sinon.stub(VerificationCode, 'findOne').resolves(null);
      sinon.stub(smsService, 'generateCode').returns('123456');
      sinon.stub(VerificationCode, 'create').resolves({});
      sinon.stub(smsService, 'sendSms').resolves(true);

      await authController.sendVerificationCode(req, res, next);

      expect(res.status.calledWith(200)).to.be.true;
      expect(res.json.calledOnce).to.be.true;
    });

    it('should return 429 if code exists and not expired', async () => {
      req.validatedData = { phone: '13800138001', type: 'register' };

      sinon.stub(VerificationCode, 'findOne').resolves({ used: false });

      await authController.sendVerificationCode(req, res, next);

      expect(res.status.calledWith(429)).to.be.true;
    });
  });

  describe('register', () => {
    it('should register user successfully', async () => {
      req.validatedData = {
        phone: '13800138001',
        password: 'password123',
        name: 'Test User',
        code: '123456'
      };

      sinon.stub(User, 'findOne').resolves(null);
      sinon.stub(VerificationCode, 'findOne').resolves({ update: sinon.stub().resolves() });
      sinon.stub(User, 'create').resolves({
        id: 1,
        phone: '13800138001',
        name: 'Test User',
        role: 'patient'
      });
      sinon.stub(jwt, 'sign').returns('test-token');

      await authController.register(req, res, next);

      expect(res.status.calledWith(201)).to.be.true;
    });

    it('should return 409 if phone already registered', async () => {
      req.validatedData = {
        phone: '13800138001',
        password: 'password123',
        name: 'Test User',
        code: '123456'
      };

      sinon.stub(User, 'findOne').resolves({ id: 1 });

      await authController.register(req, res, next);

      expect(next.calledOnce).to.be.true;
    });

    it('should return 400 if verification code is invalid', async () => {
      req.validatedData = {
        phone: '13800138001',
        password: 'password123',
        name: 'Test User',
        code: '123456'
      };

      sinon.stub(User, 'findOne').resolves(null);
      sinon.stub(VerificationCode, 'findOne').resolves(null);

      await authController.register(req, res, next);

      expect(next.calledOnce).to.be.true;
    });
  });

  describe('login', () => {
    it('should login user successfully', async () => {
      req.validatedData = {
        phone: '13800138001',
        password: 'password123'
      };

      const mockUser = {
        id: 1,
        phone: '13800138001',
        name: 'Test User',
        role: 'patient',
        isActive: true,
        avatar: null,
        comparePassword: sinon.stub().resolves(true),
        update: sinon.stub().resolves()
      };

      sinon.stub(User, 'findOne').resolves(mockUser);
      sinon.stub(jwt, 'sign').returns('test-token');

      await authController.login(req, res, next);

      expect(res.status.calledWith(200)).to.be.true;
      expect(mockUser.update.calledOnce).to.be.true;
    });

    it('should return 401 if user not found', async () => {
      req.validatedData = {
        phone: '13800138001',
        password: 'password123'
      };

      sinon.stub(User, 'findOne').resolves(null);

      await authController.login(req, res, next);

      expect(next.calledOnce).to.be.true;
    });

    it('should return 401 if password is incorrect', async () => {
      req.validatedData = {
        phone: '13800138001',
        password: 'wrongpassword'
      };

      const mockUser = {
        id: 1,
        isActive: true,
        comparePassword: sinon.stub().resolves(false)
      };

      sinon.stub(User, 'findOne').resolves(mockUser);

      await authController.login(req, res, next);

      expect(next.calledOnce).to.be.true;
    });
  });
});
