const express = require('express');
const router = express.Router();
const storageService = require('../services/storageService');
const { recommendTeam } = require('../services/teamFormationService');

// POST /api/teams/recommend - Algorithmic greedy team recommendation
router.post('/recommend', (req, res) => {
  try {
    const { title, description, requiredSkills, teamSize, preferredRoles, minAvailability } = req.body;

    if (!requiredSkills || !Array.isArray(requiredSkills) || requiredSkills.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request: "requiredSkills" must be a non-empty array of skills.'
      });
    }

    const requestedSize = parseInt(teamSize, 10);
    if (isNaN(requestedSize) || requestedSize < 1 || requestedSize > 10) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request: "teamSize" must be an integer between 1 and 10.'
      });
    }

    const candidates = storageService.getStudents();
    const result = recommendTeam(
      {
        title: title || 'Academic Capstone Project',
        description: description || '',
        requiredSkills,
        teamSize: requestedSize,
        preferredRoles,
        minAvailability
      },
      candidates
    );

    if (!result.success) {
      return res.status(422).json(result);
    }

    res.status(200).json({
      success: true,
      ...result
    });
  } catch (err) {
    console.error('Error generating team recommendation:', err.message);
    res.status(500).json({
      success: false,
      error: 'An unexpected error occurred in the team formation recommendation engine.'
    });
  }
});

module.exports = router;
