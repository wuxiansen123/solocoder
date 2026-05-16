import crypto from 'crypto';
import { config } from '../config';

const ALGORITHM = 'aes-256-cbc';

export const encrypt = (text: string): string => {
  const key = Buffer.from(config.encryption.key.padEnd(32, '0').slice(0, 32));
  const iv = Buffer.from(config.encryption.iv.padEnd(16, '0').slice(0, 16));
  
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return encrypted;
};

export const decrypt = (encryptedText: string): string => {
  const key = Buffer.from(config.encryption.key.padEnd(32, '0').slice(0, 32));
  const iv = Buffer.from(config.encryption.iv.padEnd(16, '0').slice(0, 16));
  
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
};

export const encryptObject = (obj: any): string => {
  return encrypt(JSON.stringify(obj));
};

export const decryptObject = (encrypted: string): any => {
  return JSON.parse(decrypt(encrypted));
};

export default {
  encrypt,
  decrypt,
  encryptObject,
  decryptObject
};