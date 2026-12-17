import crypto from 'crypto';

export function hashPassword(pw: string) {
  const salt = crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(pw, salt, 32).toString('hex');
  return `${salt}:${h}`;
}

export function verifyPassword(pw: string, stored: string) {
  const [salt, h] = stored.split(':');
  if (!salt || !h) return false;
  const calc = crypto.scryptSync(pw, salt, 32);
  return crypto.timingSafeEqual(calc, Buffer.from(h, 'hex'));
}

export const randomToken = () => crypto.randomBytes(32).toString('hex');
export const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
export const otpCode = () => String(crypto.randomInt(100000, 999999));
