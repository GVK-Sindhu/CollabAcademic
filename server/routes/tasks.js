const express = require('express');
const router = express.Router();
const storageService = require('../services/storageService');
const { requireAuth } = require('../middleware/auth');

const VALID_STATUSES = ['Todo', 'In Progress', 'Completed', 'Blocked'];
const VALID_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

// PATCH /api/tasks/:id — Update task status, priority, or details
router.patch('/:id', requireAuth, (req, res) => {
  try {
    const taskId = req.params.id;
    const { status, priority, assignee, title, description, deadline } = req.body;

    const updates = {};

    if (status !== undefined) {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          error: `Invalid status: '${status}'. Allowed values are: ${VALID_STATUSES.join(', ')}`
        });
      }
      updates.status = status;
    }

    if (priority !== undefined) {
      if (!VALID_PRIORITIES.includes(priority)) {
        return res.status(400).json({
          success: false,
          error: `Invalid priority: '${priority}'. Allowed values are: ${VALID_PRIORITIES.join(', ')}`
        });
      }
      updates.priority = priority;
    }

    if (assignee !== undefined) updates.assignee = String(assignee).trim();
    if (title !== undefined) {
      if (!title || String(title).trim().length === 0) {
        return res.status(400).json({ success: false, error: 'Task title cannot be empty.' });
      }
      updates.title = String(title).trim();
    }
    if (description !== undefined) updates.description = String(description).trim();
    if (deadline !== undefined) updates.deadline = String(deadline).trim();

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, error: 'No valid update fields provided.' });
    }

    const updatedTask = storageService.updateTask(taskId, updates, req.user.name);
    if (!updatedTask) {
      return res.status(404).json({ success: false, error: `Task '${taskId}' was not found.` });
    }

    res.status(200).json({ success: true, message: 'Task updated successfully.', data: updatedTask });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to update task.' });
  }
});

// DELETE /api/tasks/:id
router.delete('/:id', requireAuth, (req, res) => {
  const removed = storageService.deleteTask(req.params.id, req.user.name);
  if (!removed) return res.status(404).json({ success: false, error: 'Task not found.' });
  res.json({ success: true, message: 'Task deleted.', data: removed });
});

module.exports = router;
