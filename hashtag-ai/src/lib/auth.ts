import { cookies } from 'next/headers';
import { q, one } from './db';
import { randomToken } from './crypto';
import { ApiError } from './http';

export const SESSION_COOKIE = 'hs_session';

export type SessionUser = {
  id: number;
  email: string;
  role: 'entrepreneur' | 'customer' | 'admin';
  account_type: string;
  full_name: string;
  company_name: string | null;
  sector: string | null;
  region_id: number | null;
  region_name: string | null;
  verification_status: string;
  plan: string;
  lat: number | null;
  lng: number | null;
};

export async function createSession(userId: number) {
  const token = randomToken();
  await q(`INSERT INTO sessions(token,user_id,expires_at) VALUES ($1,$2, now() + interval '14 days')`, [token, userId]);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 14, secure: process.env.COOKIE_SECURE === '1' });
  return token;
}

export async function destroySession() {
  const jar = await cookies();
  const t = jar.get(SESSION_COOKIE)?.value;
  if (t) await q('DELETE FROM sessions WHERE token=$1', [t]);
  jar.delete(SESSION_COOKIE);
}

export async function getUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const t = jar.get(SESSION_COOKIE)?.value;
  if (!t) return null;
  return one<SessionUser>(
    `SELECT u.id,u.email,u.role,u.account_type,u.full_name,u.company_name,u.sector,u.region_id,r.name AS region_name,u.verification_status,u.plan,u.lat,u.lng
     FROM sessions s JOIN users u ON u.id=s.user_id LEFT JOIN regions r ON r.id=u.region_id
     WHERE s.token=$1 AND s.expires_at > now() AND NOT u.is_blocked`,
    [t],
  );
}

export async function requireUser(...roles: SessionUser['role'][]) {
  const u = await getUser();
  if (!u) throw new ApiError(401, 'Daxil olmaq tələb olunur');
  if (roles.length && !roles.includes(u.role)) throw new ApiError(403, 'Bu əməliyyat üçün icazəniz yoxdur');
  return u;
}

export async function audit(userId: number | null, action: string, entity?: string, entityId?: number, details?: unknown) {
  await q('INSERT INTO audit_log(user_id,action,entity,entity_id,details) VALUES ($1,$2,$3,$4,$5)', [userId, action, entity ?? null, entityId ?? null, details ? JSON.stringify(details) : null]);
}
