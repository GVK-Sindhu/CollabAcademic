const express = require('express');
const router = express.Router();
const storageService = require('../services/storageService');
const { requireAuth } = require('../middleware/auth');

// POST /api/reports — Any authenticated user can report inappropriate/outdated content
router.post('/', requireAuth, (req, res) => {
  const { targetType, targetId, targetTitle, reason } = req.body;
  if (!reason || String(reason).trim().length < 5) {
    return res.status(400).json({ success: false, error: 'Please provide a brief reason (min 5 characters).' });
  }

  const report = storageService.createReport({
    targetType: targetType || 'opportunity',
    targetId: targetId || '',
    targetTitle: targetTitle || '',
    reason: String(reason).trim(),
    reporterId: req.user.id,
    reporterName: req.user.name
  });

  storageService.logActivity('CONTENT_REPORTED', `Reported ${report.targetType}: "${report.targetTitle}"`, req.user);
  res.status(201).json({ success: true, message: 'Report submitted for administrator review.', data: report });
});

module.exports = router;
