const express = require('express');
const router = express.Router();
const storageService = require('../services/storageService');

// GET /api/projects - List workspace projects
router.get('/', (req, res) => {
  try {
    const projects = storageService.getProjects();
    res.status(200).json({
      success: true,
      count: projects.length,
      data: projects
    });
  } catch (err) {
    console.error('Error fetching projects:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve collaboration projects.'
    });
  }
});

// GET /api/projects/:id - Single project details
router.get('/:id', (req, res) => {
  try {
    const project = storageService.getProjectById(req.params.id);
    if (!project) {
      return res.status(404).json({
        success: false,
        error: `Project with ID '${req.params.id}' was not found.`
      });
    }

    res.status(200).json({
      success: true,
      data: project
    });
  } catch (err) {
    console.error('Error fetching project detail:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve project detail.'
    });
  }
});

// GET /api/projects/:id/tasks - Get tasks for specific project
router.get('/:id/tasks', (req, res) => {
  try {
    const tasks = storageService.getProjectTasks(req.params.id);
    if (tasks === null) {
      return res.status(404).json({
        success: false,
        error: `Project with ID '${req.params.id}' was not found.`
      });
    }

    res.status(200).json({
      success: true,
      count: tasks.length,
      data: tasks
    });
  } catch (err) {
    console.error('Error fetching project tasks:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve tasks for project.'
    });
  }
});

// POST /api/projects/:id/tasks - Add new task to project
router.post('/:id/tasks', (req, res) => {
  try {
    const { title, description, assignee, deadline, status } = req.body;

    if (!title || typeof title !== 'string' || title.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Task title is required.'
      });
    }

    const newTask = storageService.createTask(req.params.id, {
      title,
      description,
      assignee,
      deadline,
      status: status || 'Todo'
    });

    if (!newTask) {
      return res.status(404).json({
        success: false,
        error: `Project with ID '${req.params.id}' was not found.`
      });
    }

    res.status(201).json({
      success: true,
      message: 'Task created successfully.',
      data: newTask
    });
  } catch (err) {
    console.error('Error creating task:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to create task.'
    });
  }
});

module.exports = router;
