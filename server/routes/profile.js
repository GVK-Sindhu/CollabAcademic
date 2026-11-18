const express = require('express');
const router = express.Router();
const storageService = require('../services/storageService');

// GET /api/profile - Retrieve current student profile
router.get('/', (req, res) => {
  try {
    const profile = storageService.getProfile();
    res.status(200).json({
      success: true,
      data: profile
    });
  } catch (err) {
    console.error('Error fetching profile:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve profile data from storage.'
    });
  }
});

// PUT /api/profile - Update student profile
router.put('/', (req, res) => {
  try {
    const { name, email, academicYear, skills, interests, projects, preferredRole, availability, bio } = req.body;

    // Validation
    const errors = [];
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      errors.push('Student name is required.');
    }
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      errors.push('A valid email address is required.');
    }
    if (!academicYear || typeof academicYear !== 'string') {
      errors.push('Academic year is required.');
    }
    if (!skills || !Array.isArray(skills) || skills.length === 0) {
      errors.push('At least one technical skill is required.');
    }

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors
      });
    }

    // Clean data
    const cleanedProfile = {
      name: name.trim(),
      email: email.trim(),
      academicYear: academicYear.trim(),
      skills: skills.map((s) => (typeof s === 'string' ? s.trim() : '')).filter(Boolean),
      interests: Array.isArray(interests)
        ? interests.map((i) => (typeof i === 'string' ? i.trim() : '')).filter(Boolean)
        : [],
      projects: typeof projects === 'string' ? projects.trim() : '',
      preferredRole: typeof preferredRole === 'string' ? preferredRole.trim() : 'Full-Stack Developer',
      availability: typeof availability === 'string' ? availability.trim() : '15-20 hrs/week',
      bio: typeof bio === 'string' ? bio.trim() : ''
    };

    const saved = storageService.saveProfile(cleanedProfile);

    res.status(200).json({
      success: true,
      message: 'Profile updated and persisted successfully.',
      data: saved
    });
  } catch (err) {
    console.error('Error updating profile:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to persist updated profile data.'
    });
  }
});

module.exports = router;
