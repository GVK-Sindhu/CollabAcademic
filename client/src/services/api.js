/**
 * API Client for AI Academic Collaboration Platform
 * Communicates with Express Backend via Vite proxy on /api
 * Automatically attaches Bearer JWT token from localStorage when present.
 */

const API_BASE = '/api';
const TOKEN_KEY = 'collab_academic_token';

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch { /* ignore storage errors */ }
}

async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const token = getAuthToken();

  const headers = options.isFormData
    ? { ...(options.headers || {}) }
    : { 'Content-Type': 'application/json', ...(options.headers || {}) };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const fetchOptions = { ...options, headers };
  delete fetchOptions.isFormData;

  try {
    const response = await fetch(url, fetchOptions);
    const json = await response.json().catch(() => null);

    if (!response.ok) {
      const errorMsg = (json && (json.error || json.message)) || `HTTP ${response.status} Error`;
      const err = new Error(errorMsg);
      err.status = response.status;
      err.details = json && json.details;
      err.apiKeyMissing = json && json.apiKeyMissing;
      throw err;
    }

    return json;
  } catch (err) {
    if (!err.status) {
      console.warn(`Network error reaching ${url}:`, err.message);
      err.message = 'Unable to connect to backend server. Ensure Express is running on port 5000.';
    }
    throw err;
  }
}

export const api = {
  // Auth
  getDemoAccounts: () => request('/auth/demo-accounts'),
  register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  getMe: () => request('/auth/me'),

  // Health
  getHealth: () => request('/health'),

  // Dashboard
  getDashboard: () => request('/dashboard'),

  // Profile & Skill Analysis
  getProfile: () => request('/profile'),
  getProfileAnalysis: () => request('/profile/analysis'),
  updateProfile: (profileData) => request('/profile', {
    method: 'PUT',
    body: JSON.stringify(profileData)
  }),

  // Opportunities
  getOpportunities: (category = 'All', search = '', workMode = 'All') => {
    const params = new URLSearchParams();
    if (category && category !== 'All') params.append('category', category);
    if (search && search.trim()) params.append('search', search.trim());
    if (workMode && workMode !== 'All') params.append('workMode', workMode);
    const queryStr = params.toString() ? `?${params.toString()}` : '';
    return request(`/opportunities${queryStr}`);
  },
  getOpportunityById: (id) => request(`/opportunities/${id}`),
  matchOpportunities: (skills = null) => request('/opportunities/match', {
    method: 'POST',
    body: JSON.stringify(skills ? { skills } : {})
  }),
  matchOpportunitiesHybrid: (profile = null) => request('/opportunities/match-hybrid', {
    method: 'POST',
    body: JSON.stringify(profile ? { profile } : {})
  }),
  createOpportunity: (payload) => request('/opportunities', { method: 'POST', body: JSON.stringify(payload) }),
  updateOpportunity: (id, payload) => request(`/opportunities/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteOpportunity: (id) => request(`/opportunities/${id}`, { method: 'DELETE' }),

  // Students roster
  getStudents: () => request('/students'),

  // Team Formation Engine & Saved Teams
  getTeams: () => request('/teams'),
  saveTeam: (payload) => request('/teams', { method: 'POST', body: JSON.stringify(payload) }),
  joinTeam: (teamId) => request(`/teams/${teamId}/join`, { method: 'POST' }),
  recommendTeam: (requirements) => request('/teams/recommend', {
    method: 'POST',
    body: JSON.stringify(requirements)
  }),

  // Mentors & Mentorship Requests
  getMentors: () => request('/mentors'),
  updateMentorProfile: (payload) => request('/mentors/profile', { method: 'PUT', body: JSON.stringify(payload) }),
  matchMentors: (requiredSkills = [], domain = '', description = '', skillGaps = []) => request('/mentors/match', {
    method: 'POST',
    body: JSON.stringify({ requiredSkills, domain, description, skillGaps })
  }),
  getMentorshipRequests: () => request('/mentors/requests'),
  sendMentorshipRequest: (payload) => request('/mentors/requests', { method: 'POST', body: JSON.stringify(payload) }),
  respondMentorshipRequest: (id, payload) => request(`/mentors/requests/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  // Projects, Tasks, Milestones & Shared Notes
  getProjects: () => request('/projects'),
  createProject: (payload) => request('/projects', { method: 'POST', body: JSON.stringify(payload) }),
  updateProject: (id, payload) => request(`/projects/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteProject: (id) => request(`/projects/${id}`, { method: 'DELETE' }),
  addProjectMember: (projectId, memberName) => request(`/projects/${projectId}/members`, {
    method: 'POST',
    body: JSON.stringify({ memberName })
  }),
  getProjectTasks: (projectId) => request(`/projects/${projectId}/tasks`),
  createTask: (projectId, taskData) => request(`/projects/${projectId}/tasks`, {
    method: 'POST',
    body: JSON.stringify(taskData)
  }),
  updateTaskStatus: (taskId, status) => request(`/tasks/${taskId}`, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  }),
  updateTask: (taskId, updates) => request(`/tasks/${taskId}`, {
    method: 'PATCH',
    body: JSON.stringify(updates)
  }),
  deleteTask: (taskId) => request(`/tasks/${taskId}`, { method: 'DELETE' }),
  addMilestone: (projectId, payload) => request(`/projects/${projectId}/milestones`, {
    method: 'POST',
    body: JSON.stringify(payload)
  }),
  updateMilestone: (projectId, milestoneId, payload) => request(`/projects/${projectId}/milestones/${milestoneId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  }),
  deleteMilestone: (projectId, milestoneId) => request(`/projects/${projectId}/milestones/${milestoneId}`, { method: 'DELETE' }),
  addProjectNote: (projectId, payload) => request(`/projects/${projectId}/notes`, {
    method: 'POST',
    body: JSON.stringify(payload)
  }),
  deleteProjectNote: (projectId, noteId) => request(`/projects/${projectId}/notes/${noteId}`, { method: 'DELETE' }),

  // Meeting Intelligence
  getMeetings: (projectId = '') => request(`/meetings${projectId ? `?projectId=${encodeURIComponent(projectId)}` : ''}`),
  analyzeMeeting: (payload) => request('/meetings/analyze', { method: 'POST', body: JSON.stringify(payload) }),
  uploadMeetingTranscript: (formData) => request('/meetings/upload', { method: 'POST', body: formData, isFormData: true }),
  convertMeetingAction: (meetingId, payload) => request(`/meetings/${meetingId}/convert-action`, { method: 'POST', body: JSON.stringify(payload) }),
  deleteMeeting: (id) => request(`/meetings/${id}`, { method: 'DELETE' }),

  // Knowledge Assistant (RAG)
  uploadDocument: (formData) => request('/knowledge/upload', {
    method: 'POST',
    body: formData,
    isFormData: true
  }),
  getDocuments: () => request('/knowledge/documents'),
  reindexDocument: (id) => request(`/knowledge/documents/${id}/reindex`, { method: 'POST' }),
  deleteDocument: (id) => request(`/knowledge/documents/${id}`, { method: 'DELETE' }),
  chatWithKnowledge: (question, docIds = []) => request('/knowledge/chat', {
    method: 'POST',
    body: JSON.stringify({ question, docIds })
  }),
  getKnowledgeHealth: () => request('/knowledge/health'),

  // Reports (Content Moderation)
  submitReport: (payload) => request('/reports', { method: 'POST', body: JSON.stringify(payload) }),

  // Admin Console
  getAdminOverview: () => request('/admin/overview'),
  getAdminUsers: () => request('/admin/users'),
  updateAdminUser: (id, payload) => request(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  getAdminOpportunities: () => request('/admin/opportunities'),
  getAdminReports: () => request('/admin/reports'),
  updateAdminReport: (id, payload) => request(`/admin/reports/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  getAdminSettings: () => request('/admin/settings'),
  updateAdminSettings: (payload) => request('/admin/settings', { method: 'PUT', body: JSON.stringify(payload) }),
  getAdminActivity: (limit = 100) => request(`/admin/activity?limit=${limit}`)
};

export default api;
