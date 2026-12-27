import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Alert from '../components/Alert';
import SkillBadge from '../components/SkillBadge';
import { RefreshIcon, CheckIcon, TrashIcon } from '../components/Icons';

const STATUS_BADGE = {
  Completed: 'badge-mint',
  'In Progress': 'badge-amber',
  Blocked: 'badge-danger',
  Todo: ''
};

const PRIORITY_BADGE = {
  Critical: 'badge-danger',
  High: 'badge-amber',
  Medium: 'badge-navy',
  Low: ''
};

export default function Workspace({ currentUser }) {
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [activeTab, setActiveTab] = useState('tasks');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  // Create Project Form
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [projTitle, setProjTitle] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projCategory, setProjCategory] = useState('Academic Project');
  const [projSkills, setProjSkills] = useState('');

  // New Task Form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newAssignee, setNewAssignee] = useState('');
  const [newPriority, setNewPriority] = useState('Medium');
  const [newDeadline, setNewDeadline] = useState(new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]);
  const [newStatus, setNewStatus] = useState('Todo');
  const [savingTask, setSavingTask] = useState(false);

  // Milestones Form
  const [msTitle, setMsTitle] = useState('');
  const [msDueDate, setMsDueDate] = useState(new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]);
  const [msDesc, setMsDesc] = useState('');

  // Shared Note Form
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  // Add Member
  const [newMemberName, setNewMemberName] = useState('');

  const loadProjects = async (keepId = null) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getProjects();
      if (res.success) {
        const list = res.data || [];
        setProjects(list);
        const targetId = keepId || selectedProjectId || (list[0] && list[0].id) || '';
        const exists = list.some((p) => p.id === targetId);
        const resolvedId = exists ? targetId : (list[0] ? list[0].id : '');
        setSelectedProjectId(resolvedId);
        const proj = list.find((p) => p.id === resolvedId);
        if (proj?.teamMembers?.length && !newAssignee) {
          setNewAssignee(proj.teamMembers[0]);
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to load projects.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const selectedProject = projects.find((p) => p.id === selectedProjectId) || null;
  const tasks = selectedProject?.tasks || [];
  const milestones = selectedProject?.milestones || [];
  const notes = selectedProject?.notes || [];
  const activityLog = selectedProject?.activityLog || [];
  const progress = selectedProject?.progress || {
    totalTasks: tasks.length,
    completedTasks: tasks.filter((t) => t.status === 'Completed').length,
    inProgressTasks: tasks.filter((t) => t.status === 'In Progress').length,
    blockedTasks: tasks.filter((t) => t.status === 'Blocked').length,
    todoTasks: tasks.filter((t) => t.status === 'Todo').length,
    taskProgress: 0,
    milestoneProgress: 0,
    overallProgress: 0
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!projTitle.trim()) return;
    try {
      const res = await api.createProject({
        title: projTitle.trim(),
        description: projDesc.trim(),
        category: projCategory,
        requiredSkills: projSkills.split(',').map((s) => s.trim()).filter(Boolean),
        teamMembers: [currentUser?.name || 'Student']
      });
      if (res.success) {
        setFeedback({ type: 'success', text: `Project "${res.data.title}" created.` });
        setProjTitle(''); setProjDesc(''); setProjSkills('');
        setShowProjectForm(false);
        await loadProjects(res.data.id);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !selectedProjectId) return;
    setSavingTask(true);
    setFeedback(null);
    try {
      const res = await api.createTask(selectedProjectId, {
        title: newTitle.trim(),
        description: newDescription.trim(),
        assignee: newAssignee.trim() || 'Unassigned',
        priority: newPriority,
        deadline: newDeadline,
        status: newStatus
      });
      if (res.success) {
        setNewTitle(''); setNewDescription(''); setShowAddForm(false);
        setFeedback({ type: 'success', text: `Task "${res.data.title}" created.` });
        await loadProjects(selectedProjectId);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSavingTask(false);
    }
  };

  const handleUpdateStatus = async (taskId, nextStatus) => {
    try {
      await api.updateTaskStatus(taskId, nextStatus);
      setFeedback({ type: 'success', text: `Task status updated to "${nextStatus}".` });
      await loadProjects(selectedProjectId);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handleDeleteTask = async (taskId, title) => {
    if (!window.confirm(`Delete task "${title}"?`)) return;
    try {
      await api.deleteTask(taskId);
      setFeedback({ type: 'success', text: 'Task deleted.' });
      await loadProjects(selectedProjectId);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handleAddMilestone = async (e) => {
    e.preventDefault();
    if (!msTitle.trim() || !selectedProjectId) return;
    try {
      await api.addMilestone(selectedProjectId, { title: msTitle.trim(), description: msDesc.trim(), dueDate: msDueDate, status: 'Planned' });
      setMsTitle(''); setMsDesc('');
      setFeedback({ type: 'success', text: 'Milestone added.' });
      await loadProjects(selectedProjectId);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handleMilestoneStatus = async (msId, status) => {
    try {
      await api.updateMilestone(selectedProjectId, msId, { status });
      await loadProjects(selectedProjectId);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handleDeleteMilestone = async (msId) => {
    try {
      await api.deleteMilestone(selectedProjectId, msId);
      await loadProjects(selectedProjectId);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim() || !selectedProjectId) return;
    try {
      await api.addProjectNote(selectedProjectId, { title: noteTitle.trim(), content: noteContent.trim() });
      setNoteTitle(''); setNoteContent('');
      setFeedback({ type: 'success', text: 'Shared documentation note added.' });
      await loadProjects(selectedProjectId);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handleDeleteNote = async (noteId) => {
    try {
      await api.deleteProjectNote(selectedProjectId, noteId);
      await loadProjects(selectedProjectId);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!newMemberName.trim() || !selectedProjectId) return;
    try {
      await api.addProjectMember(selectedProjectId, newMemberName.trim());
      setNewMemberName('');
      setFeedback({ type: 'success', text: 'Team member added.' });
      await loadProjects(selectedProjectId);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  if (loading && projects.length === 0) {
    return (
      <div className="page-content">
        <div className="state-box">
          <div className="state-title">Loading Workspace...</div>
          <div className="state-desc">Fetching projects, tasks, and milestones.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-content">
      <div className="page-header">
        <div>
          <h2 className="page-heading">Collaboration Workspace</h2>
          <p className="page-subheading">
            Manage projects, prioritized tasks, milestones, shared documentation, and real-time progress.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button className="btn btn-outline btn-sm" onClick={() => setShowProjectForm(!showProjectForm)}>
            {showProjectForm ? 'Close' : '+ New Project'}
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => { setActiveTab('tasks'); setShowAddForm(!showAddForm); }}>
            {showAddForm ? 'Cancel Task' : '+ New Task'}
          </button>
          <button className="btn btn-outline btn-sm" onClick={() => loadProjects(selectedProjectId)}>
            <RefreshIcon size={13} /> Refresh
          </button>
        </div>
      </div>

      {feedback && <Alert type={feedback.type} title={feedback.type === 'success' ? 'Updated' : 'Notice'}>{feedback.text}</Alert>}
      {error && <Alert type="error" title="Error">{error}</Alert>}

      {/* Create Project Form */}
      {showProjectForm && (
        <div className="card">
          <div className="card-header"><span className="card-title">Create New Project</span></div>
          <form onSubmit={handleCreateProject}>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Project Title *</label>
                <input className="form-input" value={projTitle} onChange={(e) => setProjTitle(e.target.value)} placeholder="e.g. AI Resume Screener" required />
              </div>
              <div className="form-group">
                <label className="form-label">Category</label>
                <input className="form-input" value={projCategory} onChange={(e) => setProjCategory(e.target.value)} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Required Skills (comma-separated)</label>
              <input className="form-input" value={projSkills} onChange={(e) => setProjSkills(e.target.value)} placeholder="React, Node.js, Python, SQL" />
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea className="form-textarea" rows="2" value={projDesc} onChange={(e) => setProjDesc(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary btn-sm"><CheckIcon size={13} /> Create Project</button>
          </form>
        </div>
      )}

      {/* Project Selector */}
      <div className="filter-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <label style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-main)' }}>Project:</label>
          <select
            className="form-select"
            style={{ width: 'auto', minWidth: '280px', padding: '4px 8px', fontSize: '12px' }}
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
          >
            {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
          {selectedProject?.mentorName && (
            <span className="badge badge-navy">Mentor: {selectedProject.mentorName}</span>
          )}
        </div>
        {selectedProject && (
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
            Team: <strong>{(selectedProject.teamMembers || []).join(', ')}</strong>
          </div>
        )}
      </div>

      {/* Progress & Metrics */}
      {selectedProject && (
        <>
          <div className="card" style={{ padding: '12px 16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-main)' }}>Overall Project Progress</span>
              <span className="badge badge-mint" style={{ fontWeight: 600 }}>{progress.overallProgress}% Complete</span>
            </div>
            <div className="progress-bar-bg">
              <div className={`progress-bar-fill ${progress.overallProgress < 40 ? 'low' : progress.overallProgress < 75 ? 'medium' : ''}`} style={{ width: `${progress.overallProgress}%` }} />
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '5px' }}>
              Computed from real completion: Tasks {progress.taskProgress}% ({progress.completedTasks}/{progress.totalTasks})
              {progress.totalMilestones > 0 && <> &bull; Milestones {progress.milestoneProgress}% ({progress.completedMilestones}/{progress.totalMilestones})</>}
            </div>
          </div>

          <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
            <div className="stat-card"><div className="stat-label">Total Tasks</div><div className="stat-value">{progress.totalTasks}</div></div>
            <div className="stat-card"><div className="stat-label">Todo</div><div className="stat-value" style={{ color: 'var(--text-muted)' }}>{progress.todoTasks}</div></div>
            <div className="stat-card"><div className="stat-label">In Progress</div><div className="stat-value" style={{ color: 'var(--amber)' }}>{progress.inProgressTasks}</div></div>
            <div className="stat-card"><div className="stat-label">Blocked</div><div className="stat-value" style={{ color: 'var(--danger)' }}>{progress.blockedTasks}</div></div>
            <div className="stat-card"><div className="stat-label">Completed</div><div className="stat-value" style={{ color: 'var(--mint)' }}>{progress.completedTasks}</div></div>
          </div>

          {/* Workspace Tabs */}
          <div className="filter-tabs" style={{ marginBottom: '12px' }}>
            {[
              { id: 'tasks', label: `Tasks (${tasks.length})` },
              { id: 'milestones', label: `Milestones (${milestones.length})` },
              { id: 'docs', label: `Shared Docs (${notes.length})` },
              { id: 'team', label: `Team & Activity (${activityLog.length})` }
            ].map((t) => (
              <button key={t.id} className={`filter-tab ${activeTab === t.id ? 'active' : ''}`} onClick={() => setActiveTab(t.id)}>{t.label}</button>
            ))}
          </div>

          {/* TASKS TAB */}
          {activeTab === 'tasks' && (
            <>
              {showAddForm && (
                <div className="card">
                  <div className="card-header"><span className="card-title">Add Project Task</span></div>
                  <form onSubmit={handleCreateTask}>
                    <div className="form-grid">
                      <div className="form-group">
                        <label className="form-label">Task Title *</label>
                        <input className="form-input" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} required />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Assignee</label>
                        <select className="form-select" value={newAssignee} onChange={(e) => setNewAssignee(e.target.value)}>
                          {(selectedProject.teamMembers || []).map((m) => <option key={m} value={m}>{m}</option>)}
                          <option value="Unassigned">Unassigned</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Priority</label>
                        <select className="form-select" value={newPriority} onChange={(e) => setNewPriority(e.target.value)}>
                          <option value="Low">Low</option>
                          <option value="Medium">Medium</option>
                          <option value="High">High</option>
                          <option value="Critical">Critical</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Deadline</label>
                        <input type="date" className="form-input" value={newDeadline} onChange={(e) => setNewDeadline(e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Status</label>
                        <select className="form-select" value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
                          <option value="Todo">Todo</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Blocked">Blocked</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Description</label>
                      <textarea className="form-textarea" rows="2" value={newDescription} onChange={(e) => setNewDescription(e.target.value)} />
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button type="submit" className="btn btn-primary btn-sm" disabled={savingTask}><CheckIcon size={13} /> {savingTask ? 'Saving...' : 'Save Task'}</button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowAddForm(false)}>Cancel</button>
                    </div>
                  </form>
                </div>
              )}

              <div className="card">
                <div className="card-header"><span className="card-title">Project Deliverables ({tasks.length})</span></div>
                {tasks.length === 0 ? (
                  <div className="state-box"><div className="state-title">No Tasks Yet</div><div className="state-desc">Add a task or convert an action item from Meeting Intelligence.</div></div>
                ) : (
                  <div className="table-container">
                    <table className="data-table">
                      <thead>
                        <tr><th>Task</th><th>Priority</th><th>Assignee</th><th>Deadline</th><th>Status</th><th>Update</th><th></th></tr>
                      </thead>
                      <tbody>
                        {tasks.map((task) => (
                          <tr key={task.id}>
                            <td>
                              <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                                {task.title}
                                {task.source === 'meeting_intelligence' && <span className="badge badge-navy" style={{ marginLeft: '6px' }}>Meeting</span>}
                              </div>
                              {task.description && <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>{task.description}</div>}
                            </td>
                            <td><span className={`badge ${PRIORITY_BADGE[task.priority || 'Medium'] || ''}`}>{task.priority || 'Medium'}</span></td>
                            <td><span className="badge badge-navy">{task.assignee}</span></td>
                            <td style={{ fontSize: '11.5px', whiteSpace: 'nowrap' }}>{task.deadline}</td>
                            <td><span className={`badge ${STATUS_BADGE[task.status] || ''}`}>{task.status}</span></td>
                            <td>
                              <select className="form-select" style={{ padding: '2px 6px', fontSize: '11.5px', width: 'auto' }} value={task.status} onChange={(e) => handleUpdateStatus(task.id, e.target.value)}>
                                <option value="Todo">Todo</option>
                                <option value="In Progress">In Progress</option>
                                <option value="Blocked">Blocked</option>
                                <option value="Completed">Completed</option>
                              </select>
                            </td>
                            <td>
                              <button className="btn btn-sm doc-delete-btn" onClick={() => handleDeleteTask(task.id, task.title)} title="Delete task">
                                <TrashIcon size={13} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {/* MILESTONES TAB */}
          {activeTab === 'milestones' && (
            <div className="layout-split">
              <div className="card">
                <div className="card-header"><span className="card-title">Add Milestone</span></div>
                <form onSubmit={handleAddMilestone}>
                  <div className="form-group">
                    <label className="form-label">Milestone Title *</label>
                    <input className="form-input" value={msTitle} onChange={(e) => setMsTitle(e.target.value)} placeholder="e.g. Final Demo & Viva Submission" required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Due Date</label>
                    <input type="date" className="form-input" value={msDueDate} onChange={(e) => setMsDueDate(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Description</label>
                    <textarea className="form-textarea" rows="2" value={msDesc} onChange={(e) => setMsDesc(e.target.value)} />
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm">Add Milestone</button>
                </form>
              </div>
              <div className="card">
                <div className="card-header"><span className="card-title">Project Milestones ({milestones.length})</span></div>
                {milestones.length === 0 ? <div className="state-desc">No milestones yet.</div> : milestones.map((m) => (
                  <div key={m.id} className="member-card">
                    <div className="member-header">
                      <div>
                        <div className="member-name">{m.title}</div>
                        <div className="member-role">Due: {m.dueDate}</div>
                      </div>
                      <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                        <select className="form-select" style={{ width: 'auto', padding: '2px 6px', fontSize: '11px' }} value={m.status} onChange={(e) => handleMilestoneStatus(m.id, e.target.value)}>
                          <option value="Planned">Planned</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                        </select>
                        <button className="btn btn-sm doc-delete-btn" onClick={() => handleDeleteMilestone(m.id)}><TrashIcon size={12} /></button>
                      </div>
                    </div>
                    {m.description && <div style={{ fontSize: '12px', color: 'var(--text-body)', marginTop: '4px' }}>{m.description}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SHARED DOCS TAB */}
          {activeTab === 'docs' && (
            <div className="layout-split">
              <div className="card">
                <div className="card-header"><span className="card-title">Add Shared Note / Documentation</span></div>
                <form onSubmit={handleAddNote}>
                  <div className="form-group">
                    <label className="form-label">Title *</label>
                    <input className="form-input" value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} placeholder="e.g. API Endpoint Notes" required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Content *</label>
                    <textarea className="form-textarea" rows="5" value={noteContent} onChange={(e) => setNoteContent(e.target.value)} placeholder="Shared architecture notes, decisions, links..." required />
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm">Save Note</button>
                </form>
              </div>
              <div className="card">
                <div className="card-header"><span className="card-title">Project Notes ({notes.length})</span></div>
                {notes.length === 0 ? <div className="state-desc">No shared documentation notes yet.</div> : notes.map((n) => (
                  <div key={n.id} className="member-card">
                    <div className="member-header">
                      <div>
                        <div className="member-name">{n.title}</div>
                        <div className="member-role">By {n.author} &bull; {new Date(n.createdAt).toLocaleDateString()}</div>
                      </div>
                      <button className="btn btn-sm doc-delete-btn" onClick={() => handleDeleteNote(n.id)}><TrashIcon size={12} /></button>
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-body)', whiteSpace: 'pre-wrap', marginTop: '6px' }}>{n.content}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TEAM & ACTIVITY TAB */}
          {activeTab === 'team' && (
            <div className="layout-split">
              <div className="card">
                <div className="card-header"><span className="card-title">Team Members & Skills</span></div>
                <div className="skills-wrap" style={{ marginBottom: '12px' }}>
                  {(selectedProject.teamMembers || []).map((m) => <span key={m} className="badge badge-navy" style={{ padding: '4px 10px' }}>{m}</span>)}
                </div>
                <div style={{ fontSize: '11.5px', fontWeight: 600, marginBottom: '4px' }}>Required Skills:</div>
                <div className="skills-wrap" style={{ marginBottom: '14px' }}>
                  {(selectedProject.requiredSkills || []).map((s) => <SkillBadge key={s} skill={s} />)}
                </div>
                <form onSubmit={handleAddMember} style={{ display: 'flex', gap: '6px' }}>
                  <input className="form-input" value={newMemberName} onChange={(e) => setNewMemberName(e.target.value)} placeholder="Add member name..." />
                  <button type="submit" className="btn btn-primary btn-sm">Add Member</button>
                </form>
              </div>
              <div className="card">
                <div className="card-header"><span className="card-title">Team Activity Log</span></div>
                {activityLog.length === 0 ? <div className="state-desc">No recorded activity yet.</div> : activityLog.map((entry) => (
                  <div key={entry.id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: '7px', marginBottom: '7px', fontSize: '12px' }}>
                    <div><strong>{entry.actorName}:</strong> {entry.message}</div>
                    <div style={{ fontSize: '10.5px', color: 'var(--text-light)' }}>{new Date(entry.timestamp).toLocaleString()}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
