const express = require('express');
const router = express.Router();
const storageService = require('../services/storageService');
const { matchMentors } = require('../services/mentorService');
const { requireAuth, requireRole } = require('../middleware/auth');

// GET /api/mentors — List all mentors
router.get('/', (req, res) => {
  try {
    const mentors = storageService.getMentors();
    res.status(200).json({ success: true, count: mentors.length, data: mentors });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to retrieve mentor profiles.' });
  }
});

// PUT /api/mentors/profile — Mentor updates own expertise/availability
router.put('/profile', requireRole('mentor', 'admin'), (req, res) => {
  try {
    const mentorId = req.body.id && req.user.role === 'admin' ? req.body.id : req.user.id;
    const { designation, department, domains, expertise, availability, guidanceCapacity, bio } = req.body;
    const existing = storageService.getMentorById(mentorId) || { id: mentorId, name: req.user.name, email: req.user.email };
    const cleanArr = (arr) => Array.isArray(arr) ? arr.map((x) => String(x).trim()).filter(Boolean) : [];

    const saved = storageService.upsertMentor({
      ...existing,
      designation: designation !== undefined ? String(designation).trim() : existing.designation,
      department: department !== undefined ? String(department).trim() : existing.department,
      domains: domains !== undefined ? cleanArr(domains) : existing.domains,
      expertise: expertise !== undefined ? cleanArr(expertise) : existing.expertise,
      availability: availability !== undefined ? String(availability).trim() : existing.availability,
      guidanceCapacity: guidanceCapacity !== undefined ? String(guidanceCapacity).trim() : existing.guidanceCapacity,
      bio: bio !== undefined ? String(bio).trim() : existing.bio
    });

    storageService.logActivity('MENTOR_PROFILE_UPDATED', `Updated mentor profile for ${saved.name}`, req.user);
    res.json({ success: true, message: 'Mentor profile updated.', data: saved });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to update mentor profile.' });
  }
});

// POST /api/mentors/match — Rank mentors against project skills, domain, description & gaps
router.post('/match', (req, res) => {
  try {
    const { requiredSkills, domain, description, skillGaps } = req.body;
    const mentors = storageService.getMentors();
    const ranked = matchMentors(requiredSkills || [], domain || '', mentors, {
      projectDescription: description || '',
      skillGaps: skillGaps || []
    });

    res.status(200).json({ success: true, count: ranked.length, data: ranked });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to match mentors against project requirements.' });
  }
});

// GET /api/mentors/requests — List mentorship requests (role-scoped)
router.get('/requests', requireAuth, (req, res) => {
  const all = storageService.getMentorshipRequests();
  let filtered = all;
  if (req.user.role === 'mentor') {
    filtered = all.filter((r) => r.mentorId === req.user.id || r.mentorName === req.user.name);
  } else if (req.user.role === 'student') {
    filtered = all.filter((r) => r.requesterId === req.user.id);
  }
  res.json({ success: true, count: filtered.length, data: filtered });
});

// POST /api/mentors/requests — Student sends mentorship request
router.post('/requests', requireAuth, (req, res) => {
  const { mentorId, projectId, message } = req.body;
  const mentor = storageService.getMentorById(mentorId);
  if (!mentor) return res.status(404).json({ success: false, error: 'Mentor not found.' });

  const project = projectId ? storageService.getProjectById(projectId) : null;
  const created = storageService.createMentorshipRequest({
    mentorId: mentor.id,
    mentorName: mentor.name,
    projectId: project ? project.id : null,
    projectTitle: project ? project.title : (req.body.projectTitle || 'Academic Project'),
    requesterId: req.user.id,
    requesterName: req.user.name,
    message: message || 'We would appreciate your mentorship on our project.'
  });

  storageService.logActivity('MENTORSHIP_REQUESTED', `Requested mentorship from ${mentor.name}`, req.user);
  res.status(201).json({ success: true, message: 'Mentorship request sent.', data: created });
});

// PATCH /api/mentors/requests/:id — Mentor or Admin accepts/declines request
router.patch('/requests/:id', requireRole('mentor', 'admin'), (req, res) => {
  const { status, mentorResponse } = req.body;
  if (!['Accepted', 'Declined', 'Pending'].includes(status)) {
    return res.status(400).json({ success: false, error: 'Invalid status. Use Accepted, Declined, or Pending.' });
  }

  const updated = storageService.updateMentorshipRequest(req.params.id, {
    status,
    mentorResponse: String(mentorResponse || '').trim()
  });
  if (!updated) return res.status(404).json({ success: false, error: 'Mentorship request not found.' });

  // Assign mentor to project automatically when accepted!
  if (status === 'Accepted' && updated.projectId) {
    storageService.updateProject(
      updated.projectId,
      { mentorId: updated.mentorId, mentorName: updated.mentorName },
      req.user.name
    );
  }

  storageService.logActivity('MENTORSHIP_RESPONDED', `${status} mentorship request ${updated.id}`, req.user);
  res.json({ success: true, message: `Request ${status.toLowerCase()}.`, data: updated });
});

module.exports = router;
