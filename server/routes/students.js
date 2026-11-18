const express = require('express');
const router = express.Router();
const storageService = require('../services/storageService');

// GET /api/students - List available demonstration student profiles
router.get('/', (req, res) => {
  try {
    const students = storageService.getStudents();
    res.status(200).json({
      success: true,
      count: students.length,
      data: students
    });
  } catch (err) {
    console.error('Error fetching student list:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve demonstration student roster.'
    });
  }
});

module.exports = router;
