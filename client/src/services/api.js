/**
 * API Client for AI Academic Collaboration Platform
 * Communicates with Express Backend on http://localhost:5000/api
 */

const API_BASE = '/api';

async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  try {
    const response = await fetch(url, { ...options, headers });
    const json = await response.json().catch(() => null);

    if (!response.ok) {
      const errorMsg = (json && (json.error || json.message)) || `HTTP ${response.status} Error`;
      const err = new Error(errorMsg);
      err.status = response.status;
      err.details = json && json.details;
      throw err;
    }

    return json;
  } catch (err) {
    // If network fails (e.g., backend offline)
    if (!err.status) {
      console.warn(`Network error reaching ${url}:`, err.message);
      err.message = 'Unable to connect to backend server. Ensure Express is running on port 5000.';
    }
    throw err;
  }
}

export const api = {
  // Health
  getHealth: () => request('/health'),

  // Dashboard
  getDashboard: () => request('/dashboard'),

  // Profile
  getProfile: () => request('/profile'),
  updateProfile: (profileData) => request('/profile', {
    method: 'PUT',
    body: JSON.stringify(profileData)
  }),

  // Opportunities
  getOpportunities: (category = 'All', search = '') => {
    const params = new URLSearchParams();
    if (category && category !== 'All') params.append('category', category);
    if (search && search.trim()) params.append('search', search.trim());
    const queryStr = params.toString() ? `?${params.toString()}` : '';
    return request(`/opportunities${queryStr}`);
  },
  getOpportunityById: (id) => request(`/opportunities/${id}`),
  matchOpportunities: (skills = null) => request('/opportunities/match', {
    method: 'POST',
    body: JSON.stringify(skills ? { skills } : {})
  }),

  // Students roster
  getStudents: () => request('/students'),

  // Team Formation Engine
  recommendTeam: (requirements) => request('/teams/recommend', {
    method: 'POST',
    body: JSON.stringify(requirements)
  }),

  // Mentors
  getMentors: () => request('/mentors'),
  matchMentors: (requiredSkills = [], domain = '') => request('/mentors/match', {
    method: 'POST',
    body: JSON.stringify({ requiredSkills, domain })
  }),

  // Projects & Tasks Workspace
  getProjects: () => request('/projects'),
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
  })
};

export default api;
