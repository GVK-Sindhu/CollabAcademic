/**
 * Administrator Routes (Strictly RBAC protected: role === 'admin')
 */

const express = require('express');
const router = express.Router();
const storageService = require('../services/storageService');
const authService = require('../services/authService');
const vectorStore = require('../services/vectorStore');
const { isApiAvailable } = require('../services/knowledgeService');
const { requireRole } = require('../middleware/auth');

router.use(requireRole('admin'));

// GET /api/admin/overview — Platform health, metrics, and AI status
router.get('/overview', (req, res) => {
  const users = storageService.getUsers();
  const opps = storageService.getOpportunities(true);
  const students = storageService.getStudents();
  const mentors = storageService.getMentors();
  const projects = storageService.getProjects();
  const teams = storageService.getTeams();
  const meetings = storageService.getMeetings();
  const docs = vectorStore.loadDocuments();
  const reports = storageService.getReports();
  const logs = storageService.getActivityLogs(25);

  res.json({
    success: true,
    data: {
      counts: {
        users: users.length,
        activeUsers: users.filter((u) => u.isActive !== false).length,
        students: students.length,
        mentors: mentors.length,
        opportunities: opps.length,
        activeOpportunities: opps.filter((o) => o.isActive !== false).length,
        projects: projects.length,
        teams: teams.length,
        meetings: meetings.length,
        documents: docs.length,
        openReports: reports.filter((r) => r.status === 'Open').length
      },
      aiStatus: {
        openAiKeyConfigured: isApiAvailable(),
        embeddingModel: 'text-embedding-3-small',
        generationModel: 'gpt-4o-mini',
        localFallback: 'TF-IDF Cosine Similarity + BM25 Keyword Retrieval + Rule-Based NLP'
      },
      recentActivity: logs
    }
  });
});

// GET /api/admin/users
router.get('/users', (req, res) => {
  const users = storageService.getUsers().map(authService.sanitizeUser);
  res.json({ success: true, count: users.length, data: users });
});

// PATCH /api/admin/users/:id — Toggle active status or role
router.patch('/users/:id', (req, res) => {
  const { role, isActive } = req.body;
  const target = storageService.getUserById(req.params.id);
  if (!target) {
    return res.status(404).json({ success: false, error: 'User not found.' });
  }
  if (target.id === req.user.id && isActive === false) {
    return res.status(400).json({ success: false, error: 'Administrators cannot deactivate their own account.' });
  }

  const updates = {};
  if (role && ['student', 'mentor', 'admin'].includes(role)) updates.role = role;
  if (typeof isActive === 'boolean') updates.isActive = isActive;

  const updated = storageService.updateUser(req.params.id, updates);
  storageService.logActivity('ADMIN_USER_UPDATED', `Updated user ${target.email}: ${JSON.stringify(updates)}`, req.user);
  res.json({ success: true, data: authService.sanitizeUser(updated) });
});

// GET /api/admin/opportunities — Includes inactive opportunities
router.get('/opportunities', (req, res) => {
  const opps = storageService.getOpportunities(true);
  res.json({ success: true, count: opps.length, data: opps });
});

// GET /api/admin/reports
router.get('/reports', (req, res) => {
  const reports = storageService.getReports();
  res.json({ success: true, count: reports.length, data: reports });
});

// PATCH /api/admin/reports/:id
router.patch('/reports/:id', (req, res) => {
  const { status, adminNote } = req.body;
  if (status && !['Open', 'Resolved', 'Dismissed'].includes(status)) {
    return res.status(400).json({ success: false, error: 'Invalid report status.' });
  }
  const updated = storageService.updateReport(req.params.id, {
    ...(status ? { status } : {}),
    ...(adminNote !== undefined ? { adminNote: String(adminNote).trim() } : {})
  });
  if (!updated) return res.status(404).json({ success: false, error: 'Report not found.' });
  storageService.logActivity('ADMIN_REPORT_UPDATED', `Report ${req.params.id} -> ${updated.status}`, req.user);
  res.json({ success: true, data: updated });
});

// GET/PUT /api/admin/settings
router.get('/settings', (req, res) => {
  res.json({ success: true, data: storageService.getSettings() });
});

router.put('/settings', (req, res) => {
  const {
    platformName,
    academicSession,
    hybridSemanticWeight,
    hybridSkillWeight,
    maxUploadSizeMb,
    allowSelfRegistration,
    maintenanceMode
  } = req.body;

  const updates = {};
  if (platformName !== undefined) updates.platformName = String(platformName).trim().slice(0, 60);
  if (academicSession !== undefined) updates.academicSession = String(academicSession).trim().slice(0, 20);

  if (hybridSemanticWeight !== undefined && hybridSkillWeight !== undefined) {
    const sw = parseFloat(hybridSemanticWeight);
    const sk = parseFloat(hybridSkillWeight);
    if (!isNaN(sw) && !isNaN(sk) && sw >= 0 && sk >= 0 && sw + sk > 0) {
      const total = sw + sk;
      updates.hybridSemanticWeight = Math.round((sw / total) * 100) / 100;
      updates.hybridSkillWeight = Math.round((sk / total) * 100) / 100;
    }
  }

  if (maxUploadSizeMb !== undefined) {
    const mb = parseInt(maxUploadSizeMb, 10);
    if (!isNaN(mb) && mb >= 1 && mb <= 25) updates.maxUploadSizeMb = mb;
  }

  if (typeof allowSelfRegistration === 'boolean') updates.allowSelfRegistration = allowSelfRegistration;
  if (typeof maintenanceMode === 'boolean') updates.maintenanceMode = maintenanceMode;

  const saved = storageService.saveSettings(updates);
  storageService.logActivity('ADMIN_SETTINGS_UPDATED', `Updated system settings`, req.user);
  res.json({ success: true, message: 'Settings updated.', data: saved });
});

// GET /api/admin/activity
router.get('/activity', (req, res) => {
  const limit = Math.min(200, parseInt(req.query.limit, 10) || 100);
  res.json({ success: true, data: storageService.getActivityLogs(limit) });
});

module.exports = router;
