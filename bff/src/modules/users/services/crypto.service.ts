import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';

@Injectable()
export class CryptoService {
  /**
   * Create HMAC signature
   */
  createHmac(algorithm: string, secret: string, data: string): string {
    return crypto
      .createHmac(algorithm, secret)
      .update(data, 'utf8')
      .digest('hex');
  }

  /**
   * Verify HMAC signature
   */
  verifyHmac(algorithm: string, secret: string, data: string, signature: string): boolean {
    const expectedSignature = this.createHmac(algorithm, secret, data);
    return crypto.timingSafeEqual(
      Buffer.from(signature, 'hex'),
      Buffer.from(expectedSignature, 'hex')
    );
  }

  /**
   * Generate random string
   */
  generateRandomString(length: number): string {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Hash string
   */
  hash(algorithm: string, data: string): string {
    return crypto
      .createHash(algorithm)
      .update(data, 'utf8')
      .digest('hex');
  }

  /**
   * Generate UUID
   */
  generateUUID(): string {
    return crypto.randomUUID();
  }

  /**
   * Encrypt data (AES-256-GCM)
   */
  encrypt(data: string, key: string): { encrypted: string; iv: string; tag: string } {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipher('aes-256-gcm', Buffer.from(key, 'hex'));
    cipher.setAAD(Buffer.from('additional-data'));
    
    let encrypted = cipher.update(data, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const tag = cipher.getAuthTag();
    
    return {
      encrypted,
      iv: iv.toString('hex'),
      tag: tag.toString('hex')
    };
  }

  /**
   * Decrypt data (AES-256-GCM)
   */
  decrypt(encryptedData: string, key: string, iv: string, tag: string): string {
    const decipher = crypto.createDecipher('aes-256-gcm', Buffer.from(key, 'hex'));
    decipher.setAAD(Buffer.from('additional-data'));
    decipher.setAuthTag(Buffer.from(tag, 'hex'));
    
    let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }
}
