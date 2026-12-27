const express = require('express');
const router = express.Router();
const storageService = require('../services/storageService');
const { analyzeStudentProfile } = require('../services/skillAnalysisService');
const { requireAuth } = require('../middleware/auth');

// GET /api/profile — Retrieve current user's profile (or default profile if unauthenticated)
router.get('/', (req, res) => {
  try {
    const userId = req.user ? req.user.id : null;
    const profile = storageService.getProfile(userId);
    res.status(200).json({ success: true, data: profile });
  } catch (err) {
    console.error('Error fetching profile:', err.message);
    res.status(500).json({ success: false, error: 'Failed to retrieve profile data from storage.' });
  }
});

// GET /api/profile/analysis — Module 1 NLP Skill Analysis
router.get('/analysis', (req, res) => {
  try {
    const userId = req.user ? req.user.id : null;
    const profile = storageService.getProfile(userId);
    const opportunities = storageService.getOpportunities();
    const analysis = analyzeStudentProfile(profile, opportunities);
    res.status(200).json({ success: true, data: analysis });
  } catch (err) {
    console.error('Error analyzing profile:', err.message);
    res.status(500).json({ success: false, error: 'Failed to run skill analysis.' });
  }
});

// PUT /api/profile — Update current student profile
router.put('/', requireAuth, (req, res) => {
  try {
    const {
      name, email, academicYear, department, cgpa,
      skills, softSkills, interests, preferredDomains,
      certifications, careerGoals, projects, preferredRole,
      availability, bio
    } = req.body;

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
      return res.status(400).json({ success: false, error: 'Validation failed', details: errors });
    }

    const cleanArr = (arr) => Array.isArray(arr)
      ? arr.map((x) => (typeof x === 'string' ? x.trim() : '')).filter(Boolean)
      : [];

    const cleanedProfile = {
      name: name.trim(),
      email: email.trim(),
      academicYear: academicYear.trim(),
      department: typeof department === 'string' ? department.trim() : 'Computer Science & Engineering',
      cgpa: cgpa !== undefined ? String(cgpa).trim() : '',
      skills: cleanArr(skills),
      softSkills: cleanArr(softSkills),
      interests: cleanArr(interests),
      preferredDomains: cleanArr(preferredDomains),
      certifications: cleanArr(certifications),
      careerGoals: typeof careerGoals === 'string' ? careerGoals.trim() : '',
      projects: typeof projects === 'string' ? projects.trim() : '',
      preferredRole: typeof preferredRole === 'string' ? preferredRole.trim() : 'Full-Stack Developer',
      availability: typeof availability === 'string' ? availability.trim() : '15-20 hrs/week',
      bio: typeof bio === 'string' ? bio.trim() : ''
    };

    const saved = storageService.saveProfile(cleanedProfile, req.user.id);
    storageService.logActivity('PROFILE_UPDATED', `Updated profile (${cleanedProfile.skills.length} skills)`, req.user);

    res.status(200).json({
      success: true,
      message: 'Profile updated and persisted successfully.',
      data: saved
    });
  } catch (err) {
    console.error('Error updating profile:', err.message);
    res.status(500).json({ success: false, error: 'Failed to persist updated profile data.' });
  }
});

module.exports = router;
