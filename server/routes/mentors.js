const express = require('express');
const router = express.Router();
const storageService = require('../services/storageService');
const { matchMentors } = require('../services/mentorService');

// GET /api/mentors - List all demonstration mentors
router.get('/', (req, res) => {
  try {
    const mentors = storageService.getMentors();
    res.status(200).json({
      success: true,
      count: mentors.length,
      data: mentors
    });
  } catch (err) {
    console.error('Error fetching mentors:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve demonstration mentor profiles.'
    });
  }
});

// POST /api/mentors/match - Rank mentors against project skills and domain
router.post('/match', (req, res) => {
  try {
    const { requiredSkills, domain } = req.body;
    const mentors = storageService.getMentors();
    const ranked = matchMentors(requiredSkills || [], domain || '', mentors);

    res.status(200).json({
      success: true,
      count: ranked.length,
      data: ranked
    });
  } catch (err) {
    console.error('Error matching mentors:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to match mentors against project requirements.'
    });
  }
});

module.exports = router;
