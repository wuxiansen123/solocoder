import crypto from 'crypto';
import { config } from '../config';

const ALGORITHM = 'aes-256-gcm';
const KEY = Buffer.from(config.encryption.key.padEnd(32, '0').slice(0, 32));
const IV = Buffer.from(config.encryption.iv.padEnd(16, '0').slice(0, 16));

export const encrypt = (text: string): string => {
  const cipher = crypto.createCipheriv(ALGORITHM, KEY, IV);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([IV, authTag, encrypted]).toString('base64');
};

export const decrypt = (encryptedText: string): string => {
  const buffer = Buffer.from(encryptedText, 'base64');
  const iv = buffer.slice(0, 16);
  const authTag = buffer.slice(16, 32);
  const encrypted = buffer.slice(32);
  
  const decipher = crypto.createDecipheriv(ALGORITHM, KEY, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString('utf8');
};

export const encryptPasswordsInConfig = (config: any): any => {
  if (!config) return config;
  const result = { ...config };
  if (result.password) {
    result.password = encrypt(result.password);
  }
  return result;
};

export const decryptPasswordsInConfig = (config: any): any => {
  if (!config) return config;
  const result = { ...config };
  if (result.password) {
    try {
      result.password = decrypt(result.password);
    } catch (e) {
    }
  }
  return result;
};
