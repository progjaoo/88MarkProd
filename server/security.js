import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { userCapabilities, clientScope } from '../shared/permissions.js';
export const digest = value => createHash('sha256').update(value).digest('hex');
export const token = () => randomBytes(32).toString('base64url');
export const localToday = () => new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}
export function verifyPassword(password, hash) {
  const [salt, encoded] = hash.split(':');
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(encoded, 'hex');
  return expected.length === actual.length && timingSafeEqual(actual, expected);
}
export function fail(status, message) { throw Object.assign(new Error(message), { status }); }
export function cookie(req) {
  const match = (req.headers.cookie || '').match(/(?:^|;\s*)m88_session=([^;]+)/);
  return match ? match[1] : '';
}
export const publicUser = u => ({ id: u.id, name: u.name, email: u.email, phone:u.profile?.phone||'', jobTitle:u.profile?.jobTitle||'',document:u.profile?.document||'',department:u.profile?.department||'',birthday:u.profile?.birthday||'',hiredAt:u.profile?.hiredAt||'',avatarDataUrl:u.profile?.avatarDataUrl||'',signatureStyle:u.profile?.signatureStyle||'Elegante',financeEmails:u.profile?.financeEmails!==false, role: u.role, active: u.active, permissions: userCapabilities(u), clientScope: clientScope(u) });

// The signature artwork is personal and never part of team projections.
export const currentUser=u=>({...publicUser(u),signatureDataUrl:u.profile?.signatureDataUrl||''});
