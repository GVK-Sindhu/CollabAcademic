import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Alert from '../components/Alert';
import { WorkspaceIcon, RefreshIcon, CheckIcon } from '../components/Icons';

export default function Workspace() {
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [selectedProject, setSelectedProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  // New Task Form State
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newAssignee, setNewAssignee] = useState('');
  const [newDeadline, setNewDeadline] = useState(new Date().toISOString().split('T')[0]);
  const [newStatus, setNewStatus] = useState('Todo');
  const [savingTask, setSavingTask] = useState(false);

  const loadProjects = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getProjects();
      if (res.success && res.data.length > 0) {
        setProjects(res.data);
        const currentId = selectedProjectId || res.data[0].id;
        setSelectedProjectId(currentId);
        loadProjectDetails(currentId, res.data);
      }
    } catch (err) {
      setError(err.message || 'Failed to load projects.');
    } finally {
      setLoading(false);
    }
  };

  const loadProjectDetails = (projId, projectList = projects) => {
    const proj = projectList.find((p) => p.id === projId);
    if (proj) {
      setSelectedProject(proj);
      setTasks(proj.tasks || []);
      if (proj.teamMembers && proj.teamMembers.length > 0 && !newAssignee) {
        setNewAssignee(proj.teamMembers[0]);
      }
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const handleSelectProject = (id) => {
    setSelectedProjectId(id);
    loadProjectDetails(id);
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      setFeedback({ type: 'error', text: 'Task title is required.' });
      return;
    }

    setSavingTask(true);
    setFeedback(null);

    try {
      const payload = {
        title: newTitle.trim(),
        description: newDescription.trim(),
        assignee: newAssignee.trim() || 'Unassigned',
        deadline: newDeadline,
        status: newStatus
      };

      const res = await api.createTask(selectedProjectId, payload);
      if (res.success) {
        setTasks([res.data, ...tasks]);
        setNewTitle('');
        setNewDescription('');
        setShowAddForm(false);
        setFeedback({
          type: 'success',
          text: `Task "${res.data.title}" created successfully.`
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to create task.' });
    } finally {
      setSavingTask(false);
    }
  };

  const handleUpdateStatus = async (taskId, nextStatus) => {
    try {
      const res = await api.updateTaskStatus(taskId, nextStatus);
      if (res.success) {
        setTasks(
          tasks.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t))
        );
        setFeedback({
          type: 'success',
          text: `Task status updated to "${nextStatus}".`
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to update task status.' });
    }
  };

  const totalCount = tasks.length;
  const todoCount = tasks.filter((t) => t.status === 'Todo').length;
  const inProgressCount = tasks.filter((t) => t.status === 'In Progress').length;
  const completedCount = tasks.filter((t) => t.status === 'Completed').length;

  return (
    <div className="page-content">
      <div className="page-header">
        <div>
          <h2 className="page-heading">Collaboration Workspace</h2>
          <p className="page-subheading">
            Track milestones, deliverables, and team task progression.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => setShowAddForm(!showAddForm)}
          >
            {showAddForm ? 'Cancel' : '+ New Task'}
          </button>
          <button className="btn btn-outline btn-sm" onClick={loadProjects}>
            <RefreshIcon size={13} /> Refresh
          </button>
        </div>
      </div>

      {feedback && (
        <Alert type={feedback.type} title={feedback.type === 'success' ? 'Updated' : 'Notice'}>
          {feedback.text}
        </Alert>
      )}

      {error && (
        <Alert type="error" title="Error">
          {error}
        </Alert>
      )}

      {/* Project Selector Bar */}
      <div className="filter-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <label style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-main)' }}>
            Project:
          </label>
          <select
            className="form-select"
            style={{ width: 'auto', minWidth: '300px', padding: '4px 8px', fontSize: '12px' }}
            value={selectedProjectId}
            onChange={(e) => handleSelectProject(e.target.value)}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>

        {selectedProject && (
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
            Team: <strong>{(selectedProject.teamMembers || []).join(', ')}</strong>
          </div>
        )}
      </div>

      {/* Task Metric Stats */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        <div className="stat-card">
          <div className="stat-label">Total</div>
          <div className="stat-value">{totalCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Todo</div>
          <div className="stat-value" style={{ color: 'var(--text-muted)' }}>{todoCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">In Progress</div>
          <div className="stat-value" style={{ color: 'var(--amber)' }}>{inProgressCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Completed</div>
          <div className="stat-value" style={{ color: 'var(--mint)' }}>{completedCount}</div>
        </div>
      </div>

      {/* Add Task Modal/Form */}
      {showAddForm && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">Add Project Task</span>
          </div>

          <form onSubmit={handleCreateTask}>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Task Title *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Integrate REST API endpoint with React view"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Assignee</label>
                <select
                  className="form-select"
                  value={newAssignee}
                  onChange={(e) => setNewAssignee(e.target.value)}
                >
                  {(selectedProject?.teamMembers || ['Aarav Sharma', 'Bhavna Patel', 'Divya Sundaram']).map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                  <option value="Unassigned">Unassigned</option>
                </select>
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Deadline</label>
                <input
                  type="date"
                  className="form-input"
                  value={newDeadline}
                  onChange={(e) => setNewDeadline(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Status</label>
                <select
                  className="form-select"
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                >
                  <option value="Todo">Todo</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea
                className="form-textarea"
                rows="2"
                placeholder="Technical acceptance criteria or notes..."
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              <button type="submit" className="btn btn-primary" disabled={savingTask}>
                <CheckIcon size={14} /> {savingTask ? 'Saving...' : 'Save Task'}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setShowAddForm(false)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Task List Table */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Project Deliverables ({tasks.length})</span>
          <span className="card-subtitle">Select status dropdown to update state</span>
        </div>

        {tasks.length === 0 ? (
          <div className="state-box">
            <div className="state-title">No Tasks Yet</div>
            <div className="state-desc">Create your first deliverable using the "+ New Task" button.</div>
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '42%' }}>Task & Description</th>
                  <th>Assignee</th>
                  <th>Deadline</th>
                  <th>Status</th>
                  <th>Update</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((task) => (
                  <tr key={task.id}>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '13px' }}>
                        {task.title}
                      </div>
                      {task.description && (
                        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px', lineHeight: 1.35 }}>
                          {task.description}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="badge badge-navy">{task.assignee}</span>
                    </td>
                    <td>
                      <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{task.deadline}</span>
                    </td>
                    <td>
                      <span className={`badge ${
                        task.status === 'Completed'
                          ? 'badge-mint'
                          : task.status === 'In Progress'
                          ? 'badge-amber'
                          : ''
                      }`}>
                        {task.status}
                      </span>
                    </td>
                    <td>
                      <select
                        className="form-select"
                        style={{ padding: '2px 6px', fontSize: '11.5px', width: 'auto' }}
                        value={task.status}
                        onChange={(e) => handleUpdateStatus(task.id, e.target.value)}
                        title="Update status"
                      >
                        <option value="Todo">Todo</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
