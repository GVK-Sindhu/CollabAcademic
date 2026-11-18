const express = require('express');
const router = express.Router();
const storageService = require('../services/storageService');

const VALID_STATUSES = ['Todo', 'In Progress', 'Completed'];

// PATCH /api/tasks/:id - Update task status or details
router.patch('/:id', (req, res) => {
  try {
    const taskId = req.params.id;
    const { status, assignee, title, description, deadline } = req.body;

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

    if (assignee !== undefined) updates.assignee = String(assignee).trim();
    if (title !== undefined) {
      if (!title || String(title).trim().length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Task title cannot be empty.'
        });
      }
      updates.title = String(title).trim();
    }
    if (description !== undefined) updates.description = String(description).trim();
    if (deadline !== undefined) updates.deadline = String(deadline).trim();

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No valid update fields provided.'
      });
    }

    const updatedTask = storageService.updateTask(taskId, updates);

    if (!updatedTask) {
      return res.status(404).json({
        success: false,
        error: `Task with ID '${taskId}' was not found.`
      });
    }

    res.status(200).json({
      success: true,
      message: 'Task updated successfully.',
      data: updatedTask
    });
  } catch (err) {
    console.error('Error updating task:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to update task.'
    });
  }
});

module.exports = router;
