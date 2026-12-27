const express = require('express');
const router = express.Router();
const storageService = require('../services/storageService');
const { recommendTeam } = require('../services/teamFormationService');
const { requireAuth } = require('../middleware/auth');

// GET /api/teams — List persisted teams
router.get('/', (req, res) => {
  try {
    const teams = storageService.getTeams();
    res.json({ success: true, count: teams.length, data: teams });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to retrieve teams.' });
  }
});

// POST /api/teams — Persist a recommended team (optionally create linked Workspace Project)
router.post('/', requireAuth, (req, res) => {
  try {
    const {
      name, projectTitle, description, requiredSkills,
      coveredSkills, uncoveredSkills, coveragePercentage,
      teamScore, members, createWorkspaceProject = true
    } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, error: 'Team name is required.' });
    }

    const memberNames = (members || []).map((m) => (typeof m === 'string' ? m : m.name)).filter(Boolean);
    const memberIds = (members || []).map((m) => (typeof m === 'object' ? m.id : null)).filter(Boolean);

    let projectId = null;
    if (createWorkspaceProject) {
      const proj = storageService.createProject({
        title: projectTitle || name,
        description: description || `Team formed using greedy complementary skill-coverage (${coveragePercentage || 0}% coverage).`,
        category: 'Team Collaboration Project',
        requiredSkills: requiredSkills || [],
        teamMembers: memberNames.length ? memberNames : [req.user.name],
        memberIds: memberIds.length ? memberIds : [req.user.id],
        ownerId: req.user.id,
        ownerName: req.user.name
      });
      projectId = proj.id;
    }

    const team = storageService.createTeam({
      name,
      projectTitle: projectTitle || name,
      description,
      requiredSkills,
      coveredSkills,
      uncoveredSkills,
      coveragePercentage,
      teamScore,
      members,
      ownerId: req.user.id,
      ownerName: req.user.name,
      projectId
    });

    storageService.logActivity('TEAM_CREATED', `Created team "${team.name}" (${memberNames.length} members)`, req.user);
    res.status(201).json({ success: true, message: 'Team saved and linked to workspace.', data: team });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to save team.' });
  }
});

// POST /api/teams/:id/join — Join an existing team
router.post('/:id/join', requireAuth, (req, res) => {
  const member = {
    id: req.user.id,
    name: req.user.name,
    role: req.user.role
  };
  const updated = storageService.joinTeam(req.params.id, member);
  if (!updated) return res.status(404).json({ success: false, error: 'Team not found.' });
  if (updated.projectId) {
    storageService.addProjectMember(updated.projectId, req.user.name, req.user.id, req.user.name);
  }
  storageService.logActivity('TEAM_JOINED', `Joined team "${updated.name}"`, req.user);
  res.json({ success: true, data: updated });
});

// POST /api/teams/recommend — Algorithmic greedy complementary team recommendation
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

    res.status(200).json({ success: true, ...result });
  } catch (err) {
    console.error('Error generating team recommendation:', err.message);
    res.status(500).json({
      success: false,
      error: 'An unexpected error occurred in the team formation recommendation engine.'
    });
  }
});

module.exports = router;
