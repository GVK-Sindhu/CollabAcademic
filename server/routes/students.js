const express = require('express');
const router = express.Router();
const storageService = require('../services/storageService');

// GET /api/students — List candidate student profiles (omits email for unauthenticated callers)
router.get('/', (req, res) => {
  try {
    const students = storageService.getStudents().map((s) => {
      if (req.user) return s;
      const { email, ...pub } = s;
      return pub;
    });
    res.status(200).json({ success: true, count: students.length, data: students });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to retrieve student roster.' });
  }
});

module.exports = router;
