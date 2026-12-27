const express = require('express');
const router = express.Router();
const storageService = require('../services/storageService');
const { requireAuth } = require('../middleware/auth');

function isAuthorizedOnProject(project, user) {
  if (!user) return false;
  if (user.role === 'admin' || user.role === 'mentor') return true;
  if (project.ownerId === user.id) return true;
  if ((project.memberIds || []).includes(user.id)) return true;
  if ((project.teamMembers || []).some((m) => m.toLowerCase() === user.name.toLowerCase())) return true;
  // Backward compatibility for seeded projects where logged-in student is Aarav
  if (user.role === 'student' && project.id === 'proj_001' && user.id === 'std_001') return true;
  return false;
}

// GET /api/projects
router.get('/', (req, res) => {
  try {
    const projects = storageService.getProjects();
    res.status(200).json({ success: true, count: projects.length, data: projects });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to retrieve collaboration projects.' });
  }
});

// POST /api/projects — Create new project workspace
router.post('/', requireAuth, (req, res) => {
  try {
    const { title, description, category, requiredSkills, teamMembers } = req.body;
    if (!title || String(title).trim().length < 2) {
      return res.status(400).json({ success: false, error: 'Project title is required.' });
    }

    const members = Array.isArray(teamMembers) && teamMembers.length > 0
      ? teamMembers.map((m) => String(m).trim()).filter(Boolean)
      : [req.user.name];
    if (!members.includes(req.user.name)) members.unshift(req.user.name);

    const created = storageService.createProject({
      title,
      description,
      category,
      requiredSkills: Array.isArray(requiredSkills) ? requiredSkills : [],
      teamMembers: members,
      memberIds: [req.user.id],
      ownerId: req.user.id,
      ownerName: req.user.name
    });

    storageService.logActivity('PROJECT_CREATED', `Created project "${created.title}"`, req.user);
    res.status(201).json({ success: true, message: 'Project created.', data: created });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to create project.' });
  }
});

// GET /api/projects/:id
router.get('/:id', (req, res) => {
  const project = storageService.getProjectById(req.params.id);
  if (!project) return res.status(404).json({ success: false, error: `Project '${req.params.id}' not found.` });
  res.status(200).json({ success: true, data: project });
});

// PATCH /api/projects/:id
router.patch('/:id', requireAuth, (req, res) => {
  const project = storageService.getProjectById(req.params.id);
  if (!project) return res.status(404).json({ success: false, error: 'Project not found.' });
  if (!isAuthorizedOnProject(project, req.user)) {
    return res.status(403).json({ success: false, error: 'Only project members, mentors, or admins can edit this project.' });
  }

  const allowed = {};
  ['title', 'description', 'category', 'requiredSkills', 'mentorId', 'mentorName'].forEach((k) => {
    if (req.body[k] !== undefined) allowed[k] = req.body[k];
  });
  const updated = storageService.updateProject(req.params.id, allowed, req.user.name);
  res.json({ success: true, data: updated });
});

// DELETE /api/projects/:id
router.delete('/:id', requireAuth, (req, res) => {
  const project = storageService.getProjectById(req.params.id);
  if (!project) return res.status(404).json({ success: false, error: 'Project not found.' });
  if (req.user.role !== 'admin' && project.ownerId !== req.user.id) {
    return res.status(403).json({ success: false, error: 'Only the project owner or an admin can delete this project.' });
  }
  storageService.deleteProject(req.params.id);
  storageService.logActivity('PROJECT_DELETED', `Deleted project "${project.title}"`, req.user);
  res.json({ success: true, message: 'Project deleted.' });
});

// POST /api/projects/:id/members — Join or add member
router.post('/:id/members', requireAuth, (req, res) => {
  const memberName = (req.body.memberName || req.user.name).trim();
  const memberId = req.body.memberId || (memberName === req.user.name ? req.user.id : null);
  const updated = storageService.addProjectMember(req.params.id, memberName, memberId, req.user.name);
  if (!updated) return res.status(404).json({ success: false, error: 'Project not found.' });
  res.json({ success: true, message: `${memberName} added to project.`, data: updated });
});

// GET /api/projects/:id/tasks
router.get('/:id/tasks', (req, res) => {
  const tasks = storageService.getProjectTasks(req.params.id);
  if (tasks === null) return res.status(404).json({ success: false, error: `Project '${req.params.id}' not found.` });
  res.status(200).json({ success: true, count: tasks.length, data: tasks });
});

// POST /api/projects/:id/tasks
router.post('/:id/tasks', requireAuth, (req, res) => {
  const project = storageService.getProjectById(req.params.id);
  if (!project) return res.status(404).json({ success: false, error: `Project '${req.params.id}' not found.` });
  if (!isAuthorizedOnProject(project, req.user)) {
    return res.status(403).json({ success: false, error: 'Not authorized to add tasks to this project.' });
  }

  const { title, description, assignee, priority, deadline, status } = req.body;
  if (!title || typeof title !== 'string' || title.trim().length === 0) {
    return res.status(400).json({ success: false, error: 'Task title is required.' });
  }

  const newTask = storageService.createTask(
    req.params.id,
    { title, description, assignee, priority: priority || 'Medium', deadline, status: status || 'Todo' },
    req.user.name
  );
  res.status(201).json({ success: true, message: 'Task created successfully.', data: newTask });
});

// Milestones CRUD
router.post('/:id/milestones', requireAuth, (req, res) => {
  const project = storageService.getProjectById(req.params.id);
  if (!project) return res.status(404).json({ success: false, error: 'Project not found.' });
  if (!isAuthorizedOnProject(project, req.user)) {
    return res.status(403).json({ success: false, error: 'Not authorized to edit milestones.' });
  }
  const { title, description, dueDate, status } = req.body;
  if (!title || !String(title).trim()) {
    return res.status(400).json({ success: false, error: 'Milestone title is required.' });
  }
  const ms = storageService.addMilestone(req.params.id, { title, description, dueDate, status }, req.user.name);
  res.status(201).json({ success: true, data: ms });
});

router.patch('/:id/milestones/:milestoneId', requireAuth, (req, res) => {
  const project = storageService.getProjectById(req.params.id);
  if (!project) return res.status(404).json({ success: false, error: 'Project not found.' });
  if (!isAuthorizedOnProject(project, req.user)) {
    return res.status(403).json({ success: false, error: 'Not authorized to edit milestones.' });
  }
  const updated = storageService.updateMilestone(req.params.id, req.params.milestoneId, req.body, req.user.name);
  if (!updated) return res.status(404).json({ success: false, error: 'Milestone not found.' });
  res.json({ success: true, data: updated });
});

router.delete('/:id/milestones/:milestoneId', requireAuth, (req, res) => {
  const project = storageService.getProjectById(req.params.id);
  if (!project) return res.status(404).json({ success: false, error: 'Project not found.' });
  if (!isAuthorizedOnProject(project, req.user)) {
    return res.status(403).json({ success: false, error: 'Not authorized to delete milestones.' });
  }
  const removed = storageService.deleteMilestone(req.params.id, req.params.milestoneId, req.user.name);
  if (!removed) return res.status(404).json({ success: false, error: 'Milestone not found.' });
  res.json({ success: true, message: 'Milestone deleted.' });
});

// Shared Project Notes / Documentation
router.post('/:id/notes', requireAuth, (req, res) => {
  const project = storageService.getProjectById(req.params.id);
  if (!project) return res.status(404).json({ success: false, error: 'Project not found.' });
  if (!isAuthorizedOnProject(project, req.user)) {
    return res.status(403).json({ success: false, error: 'Not authorized to add project notes.' });
  }
  const { title, content } = req.body;
  if (!title || !String(title).trim()) {
    return res.status(400).json({ success: false, error: 'Note title is required.' });
  }
  const note = storageService.addProjectNote(req.params.id, { title, content }, req.user.name);
  res.status(201).json({ success: true, data: note });
});

router.delete('/:id/notes/:noteId', requireAuth, (req, res) => {
  const project = storageService.getProjectById(req.params.id);
  if (!project) return res.status(404).json({ success: false, error: 'Project not found.' });
  if (!isAuthorizedOnProject(project, req.user)) {
    return res.status(403).json({ success: false, error: 'Not authorized to delete project notes.' });
  }
  const removed = storageService.deleteProjectNote(req.params.id, req.params.noteId, req.user.name);
  if (!removed) return res.status(404).json({ success: false, error: 'Note not found.' });
  res.json({ success: true, message: 'Note deleted.' });
});

module.exports = router;
