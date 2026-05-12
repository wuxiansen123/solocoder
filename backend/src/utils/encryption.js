const crypto = require('crypto');
const config = require('../config');

class EncryptionService {
  constructor() {
    this.algorithm = 'aes-256-cbc';
    this.secretKey = process.env.ENCRYPTION_KEY || config.security?.encryptionKey || 'medical_appointment_32_character_key_123';
    this.iv = Buffer.from(process.env.ENCRYPTION_IV || '1234567890123456', 'utf8');
    
    if (this.secretKey.length !== 32) {
      this.secretKey = crypto.createHash('sha256').update(this.secretKey).digest('base64').substring(0, 32);
    }
  }

  encrypt(text) {
    if (!text) return text;
    
    try {
      const iv = crypto.randomBytes(16);
      const cipher = crypto.createCipheriv(this.algorithm, Buffer.from(this.secretKey), iv);
      
      let encrypted = cipher.update(text, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      return iv.toString('hex') + ':' + encrypted;
    } catch (error) {
      console.error('Encryption error:', error.message);
      return text;
    }
  }

  decrypt(encryptedText) {
    if (!encryptedText) return encryptedText;
    if (!encryptedText.includes(':')) return encryptedText;
    
    try {
      const [ivHex, encrypted] = encryptedText.split(':');
      const iv = Buffer.from(ivHex, 'hex');
      
      const decipher = crypto.createDecipheriv(this.algorithm, Buffer.from(this.secretKey), iv);
      
      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch (error) {
      console.error('Decryption error:', error.message);
      return encryptedText;
    }
  }

  maskPhone(phone) {
    if (!phone) return phone;
    const phoneStr = String(phone);
    if (phoneStr.length < 11) return phoneStr;
    return phoneStr.substring(0, 3) + '****' + phoneStr.substring(7);
  }

  maskIdCard(idCard) {
    if (!idCard) return idCard;
    const idStr = String(idCard);
    if (idStr.length < 15) return idStr;
    if (idStr.length === 15) {
      return idStr.substring(0, 6) + '********' + idStr.substring(14);
    }
    return idStr.substring(0, 6) + '**********' + idStr.substring(16);
  }

  maskEmail(email) {
    if (!email) return email;
    const [name, domain] = email.split('@');
    if (!name || !domain) return email;
    const maskLength = Math.max(1, name.length - 2);
    const maskedName = name.substring(0, 1) + '*'.repeat(maskLength) + name.substring(name.length - 1);
    return maskedName + '@' + domain;
  }

  hash(data) {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  generateRandomString(length = 32) {
    return crypto.randomBytes(length).toString('hex');
  }

  compareHash(data, hash) {
    return this.hash(data) === hash;
  }
}

module.exports = new EncryptionService();
