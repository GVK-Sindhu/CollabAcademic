/**
 * Authentication & Password Service
 *
 * Uses Node.js built-in crypto module (zero external native dependencies):
 * - Password hashing: scrypt with 16-byte random salt + timingSafeEqual verification
 * - Tokens: RFC 7519 HS256 JWT with expiration
 * - Secret management: process.env.JWT_SECRET or auto-generated local file (.jwt_secret)
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const storageService = require('./storageService');

const SECRET_FILE = path.join(__dirname, '..', '.jwt_secret');
const TOKEN_TTL_SECONDS = 60 * 60 * 24; // 24 hours

function getJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16) {
    return process.env.JWT_SECRET.trim();
  }
  if (fs.existsSync(SECRET_FILE)) {
    const existing = fs.readFileSync(SECRET_FILE, 'utf-8').trim();
    if (existing.length >= 32) return existing;
  }
  const generated = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(SECRET_FILE, generated, { mode: 0o600 });
  return generated;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function base64UrlEncode(input) {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input) {
  return Buffer.from(input, 'base64url').toString('utf-8');
}

function signToken(payload, expiresInSeconds = TOKEN_TTL_SECONDS) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, iat: now, exp: now + expiresInSeconds };

  const headerPart = base64UrlEncode(JSON.stringify(header));
  const payloadPart = base64UrlEncode(JSON.stringify(body));
  const data = `${headerPart}.${payloadPart}`;
  const sig = crypto
    .createHmac('sha256', getJwtSecret())
    .update(data)
    .digest('base64url');

  return `${data}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerPart, payloadPart, sigPart] = parts;
  const data = `${headerPart}.${payloadPart}`;
  const expectedSig = crypto
    .createHmac('sha256', getJwtSecret())
    .update(data)
    .digest('base64url');

  const sigBuf = Buffer.from(sigPart);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(base64UrlDecode(payloadPart));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

// Seed default demonstration accounts (Student, Mentor, Admin) once
function ensureSeedUsers() {
  const users = storageService.getUsers();
  if (users.length > 0) return;

  const defaultPass = process.env.DEMO_SEED_PASSWORD || 'Demo@2026';
  const seedUsers = [
    {
      id: 'std_001',
      name: 'Aarav Sharma',
      email: 'aarav.sharma@college.edu',
      role: 'student',
      department: 'Computer Science & Engineering',
      academicYear: '3rd Year B.Tech CSE',
      passwordHash: hashPassword(defaultPass),
      isActive: true,
      isDemonstration: true,
      createdAt: new Date().toISOString()
    },
    {
      id: 'mnt_001',
      name: 'Dr. Arvind Sharma',
      email: 'arvind.sharma@college.edu',
      role: 'mentor',
      department: 'Department of Computer Science & Engineering',
      designation: 'Associate Professor & Head of AI Research',
      passwordHash: hashPassword(defaultPass),
      isActive: true,
      isDemonstration: true,
      createdAt: new Date().toISOString()
    },
    {
      id: 'adm_001',
      name: 'Platform Administrator',
      email: 'admin@college.edu',
      role: 'admin',
      department: 'Academic Administration',
      passwordHash: hashPassword(defaultPass),
      isActive: true,
      isDemonstration: true,
      createdAt: new Date().toISOString()
    }
  ];

  storageService.saveUsers(seedUsers);
}

// Ensure seed users exist on load
ensureSeedUsers();

module.exports = {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  sanitizeUser,
  ensureSeedUsers
};
