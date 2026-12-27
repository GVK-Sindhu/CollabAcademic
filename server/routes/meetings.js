/**
 * Meeting Intelligence Routes (Module 6)
 *   GET    /api/meetings                     — List analyzed meeting records
 *   POST   /api/meetings/analyze             — Analyze pasted meeting transcript/notes
 *   POST   /api/meetings/upload              — Upload .txt transcript file & analyze
 *   POST   /api/meetings/:id/convert-action  — Convert an action item into a Workspace task
 *   DELETE /api/meetings/:id                 — Delete meeting record
 */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const storageService = require('../services/storageService');
const meetingService = require('../services/meetingService');
const { requireAuth } = require('../middleware/auth');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const upload = multer({
  dest: UPLOAD_DIR,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 MB max for text transcripts
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext === '.txt' || file.mimetype === 'text/plain') {
      cb(null, true);
    } else {
      cb(new Error('Only .txt meeting transcript files are supported.'));
    }
  }
});

// GET /api/meetings
router.get('/', (req, res) => {
  try {
    const projectId = req.query.projectId || null;
    const meetings = storageService.getMeetings(projectId);
    res.json({ success: true, count: meetings.length, data: meetings });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to retrieve meeting records.' });
  }
});

// POST /api/meetings/analyze
router.post('/analyze', requireAuth, async (req, res) => {
  try {
    const { title, transcript, projectId, meetingDate } = req.body;
    if (!transcript || typeof transcript !== 'string' || transcript.trim().length < 20) {
      return res.status(400).json({
        success: false,
        error: 'Please enter at least 20 characters of meeting notes or transcript.'
      });
    }

    const project = projectId ? storageService.getProjectById(projectId) : null;
    const teamMembers = project ? (project.teamMembers || []) : [];

    const analysis = await meetingService.analyzeMeeting(transcript.trim(), teamMembers);

    const record = {
      id: `mtg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      title: String(title || 'Project Sync Meeting').trim(),
      projectId: project ? project.id : null,
      projectTitle: project ? project.title : null,
      meetingDate: meetingDate || new Date().toISOString().split('T')[0],
      transcript: transcript.trim(),
      ...analysis,
      createdBy: req.user.name,
      createdById: req.user.id,
      createdAt: new Date().toISOString()
    };

    storageService.saveMeeting(record);
    storageService.logActivity('MEETING_ANALYZED', `Analyzed "${record.title}" (${record.analysisMode})`, req.user);

    res.status(201).json({ success: true, data: record });
  } catch (err) {
    console.error('[Meetings] Analysis error:', err.message);
    res.status(500).json({ success: false, error: err.message || 'Failed to analyze meeting.' });
  }
});

// POST /api/meetings/upload
router.post('/upload', requireAuth, (req, res) => {
  upload.single('transcriptFile')(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ success: false, error: uploadErr.message });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'Please attach a .txt transcript file.' });
    }

    const filePath = req.file.path;
    try {
      const content = fs.readFileSync(filePath, 'utf-8').trim();
      const projectId = req.body.projectId || null;
      const project = projectId ? storageService.getProjectById(projectId) : null;
      const teamMembers = project ? (project.teamMembers || []) : [];

      const analysis = await meetingService.analyzeMeeting(content, teamMembers);
      const record = {
        id: `mtg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        title: String(req.body.title || path.basename(req.file.originalname, '.txt')).trim(),
        sourceFileName: req.file.originalname,
        projectId: project ? project.id : null,
        projectTitle: project ? project.title : null,
        meetingDate: req.body.meetingDate || new Date().toISOString().split('T')[0],
        transcript: content,
        ...analysis,
        createdBy: req.user.name,
        createdById: req.user.id,
        createdAt: new Date().toISOString()
      };

      storageService.saveMeeting(record);
      storageService.logActivity('MEETING_UPLOADED', `Uploaded & analyzed "${req.file.originalname}"`, req.user);
      res.status(201).json({ success: true, data: record });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message || 'Failed to process transcript file.' });
    } finally {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
  });
});

// POST /api/meetings/:id/convert-action — Push an extracted action item straight into Project Workspace
router.post('/:id/convert-action', requireAuth, (req, res) => {
  try {
    const meeting = storageService.getMeetingById(req.params.id);
    if (!meeting) {
      return res.status(404).json({ success: false, error: 'Meeting record not found.' });
    }

    const targetProjectId = req.body.projectId || meeting.projectId;
    if (!targetProjectId) {
      return res.status(400).json({ success: false, error: 'Please select a target project.' });
    }

    const { task, owner, deadline } = req.body;
    if (!task || !String(task).trim()) {
      return res.status(400).json({ success: false, error: 'Action item task text is required.' });
    }

    const validIsoDate = /^\d{4}-\d{2}-\d{2}$/.test(String(deadline || '').trim())
      ? String(deadline).trim()
      : new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];

    const created = storageService.createTask(
      targetProjectId,
      {
        title: String(task).trim().slice(0, 120),
        description: `Extracted from meeting "${meeting.title}" (${meeting.meetingDate}).${deadline && deadline !== 'Not specified' ? ` Mentioned deadline: ${deadline}.` : ''}`,
        assignee: owner && owner !== 'Unidentified' ? owner : 'Unassigned',
        priority: 'Medium',
        deadline: validIsoDate,
        status: 'Todo',
        source: 'meeting_intelligence'
      },
      req.user.name
    );

    if (!created) {
      return res.status(404).json({ success: false, error: 'Target project not found.' });
    }

    res.status(201).json({ success: true, message: 'Action item converted to workspace task.', data: created });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to convert action item.' });
  }
});

// DELETE /api/meetings/:id
router.delete('/:id', requireAuth, (req, res) => {
  const removed = storageService.deleteMeeting(req.params.id);
  if (!removed) return res.status(404).json({ success: false, error: 'Meeting not found.' });
  res.json({ success: true, message: 'Meeting record deleted.' });
});

module.exports = router;
