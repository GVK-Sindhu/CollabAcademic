const express = require('express');
const router = express.Router();
const storageService = require('../services/storageService');
const authService = require('../services/authService');
const { requireAuth } = require('../middleware/auth');

// GET /api/auth/demo-accounts — Non-sensitive demo account list for evaluator convenience
router.get('/demo-accounts', (req, res) => {
  const accounts = [
    { name: 'Aarav Sharma', email: 'aarav.sharma@college.edu', role: 'student', label: 'Student Demo' },
    { name: 'Dr. Arvind Sharma', email: 'arvind.sharma@college.edu', role: 'mentor', label: 'Faculty Mentor Demo' },
    { name: 'Platform Administrator', email: 'admin@college.edu', role: 'admin', label: 'Administrator Demo' }
  ];
  res.json({ success: true, data: accounts });
});

// POST /api/auth/register — Student or Faculty Mentor registration (admin disallowed)
router.post('/register', (req, res) => {
  try {
    const settings = storageService.getSettings();
    if (settings.allowSelfRegistration === false) {
      return res.status(403).json({
        success: false,
        error: 'Self-registration is currently disabled by administrator.'
      });
    }

    const { name, email, password, role = 'student', department, academicYear, designation } = req.body;
    const errors = [];

    if (!name || String(name).trim().length < 2) errors.push('Full name must be at least 2 characters.');
    if (!email || !String(email).includes('@')) errors.push('A valid email address is required.');
    if (!password || String(password).length < 6) errors.push('Password must be at least 6 characters.');
    const safeRole = role === 'mentor' ? 'mentor' : 'student';

    if (errors.length > 0) {
      return res.status(400).json({ success: false, error: errors[0], details: errors });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (storageService.getUserByEmail(normalizedEmail)) {
      return res.status(409).json({
        success: false,
        error: 'An account with this email already exists.'
      });
    }

    const prefix = safeRole === 'mentor' ? 'mnt' : 'std';
    const userId = `${prefix}_${Date.now()}`;
    const newUser = {
      id: userId,
      name: String(name).trim(),
      email: normalizedEmail,
      role: safeRole,
      department: String(department || 'Computer Science & Engineering').trim(),
      academicYear: safeRole === 'student' ? String(academicYear || '3rd Year B.Tech CSE').trim() : undefined,
      designation: safeRole === 'mentor' ? String(designation || 'Faculty Mentor').trim() : undefined,
      passwordHash: authService.hashPassword(password),
      isActive: true,
      isDemonstration: false,
      createdAt: new Date().toISOString()
    };

    storageService.addUser(newUser);

    // Sync into student roster or mentor roster so newly registered users are immediately matchable
    if (safeRole === 'student') {
      storageService.upsertStudent({
        id: userId,
        name: newUser.name,
        email: newUser.email,
        academicYear: newUser.academicYear,
        department: newUser.department,
        skills: Array.isArray(req.body.skills) ? req.body.skills : [],
        isDemonstration: false
      });
    } else {
      storageService.upsertMentor({
        id: userId,
        name: newUser.name,
        email: newUser.email,
        department: newUser.department,
        designation: newUser.designation,
        expertise: Array.isArray(req.body.expertise) ? req.body.expertise : [],
        domains: Array.isArray(req.body.domains) ? req.body.domains : [],
        isDemonstration: false
      });
    }

    const safeUser = authService.sanitizeUser(newUser);
    const token = authService.signToken({ sub: safeUser.id, role: safeUser.role, email: safeUser.email });
    storageService.logActivity('USER_REGISTERED', `Registered as ${safeUser.role}: ${safeUser.email}`, safeUser);

    res.status(201).json({
      success: true,
      message: 'Account registered successfully.',
      token,
      user: safeUser
    });
  } catch (err) {
    console.error('[Auth] Register error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to register account.' });
  }
});

// POST /api/auth/login
router.post('/login', (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Email and password are required.'
      });
    }

    const user = storageService.getUserByEmail(email);
    if (!user || !authService.verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password.'
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        error: 'This account has been deactivated by an administrator.'
      });
    }

    const safeUser = authService.sanitizeUser(user);
    const token = authService.signToken({ sub: safeUser.id, role: safeUser.role, email: safeUser.email });
    storageService.logActivity('USER_LOGIN', `Signed in as ${safeUser.role}`, safeUser);

    res.status(200).json({
      success: true,
      token,
      user: safeUser
    });
  } catch (err) {
    console.error('[Auth] Login error:', err.message);
    res.status(500).json({ success: false, error: 'Login failed due to server error.' });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  const profile = req.user.role === 'student'
    ? storageService.getStudentById(req.user.id)
    : req.user.role === 'mentor'
    ? storageService.getMentorById(req.user.id)
    : null;

  res.status(200).json({
    success: true,
    user: req.user,
    profile
  });
});

module.exports = router;
