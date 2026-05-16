import crypto from 'crypto';
import { config } from '../config';

const ALGORITHM = 'aes-256-cbc';
const KEY = Buffer.from(config.encryption.key.padEnd(32).slice(0, 32));
const IV = Buffer.from(config.encryption.iv.padEnd(16).slice(0, 16));

export function encrypt(text: string): string {
  const cipher = crypto.createCipheriv(ALGORITHM, KEY, IV);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return encrypted;
}

export function decrypt(encryptedText: string): string {
  const decipher = crypto.createDecipheriv(ALGORITHM, KEY, IV);
  let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

export function maskSensitiveValue(): string {
  return '******';
}

export function signHmacSHA256(data: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(data).digest('hex');
}
