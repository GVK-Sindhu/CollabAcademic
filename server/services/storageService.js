const fs = require('fs');
const path = require('path');

const SEED_DIR = path.join(__dirname, '..', 'data', 'seed');
const STORAGE_DIR = path.join(__dirname, '..', 'data', 'storage');

// File paths
const SEED_PROFILE_FILE = path.join(SEED_DIR, 'defaultProfile.json');
const SEED_OPPORTUNITIES_FILE = path.join(SEED_DIR, 'opportunities.json');
const SEED_STUDENTS_FILE = path.join(SEED_DIR, 'students.json');
const SEED_MENTORS_FILE = path.join(SEED_DIR, 'mentors.json');
const SEED_PROJECTS_FILE = path.join(SEED_DIR, 'projects.json');

const STORAGE_PROFILE_FILE = path.join(STORAGE_DIR, 'profile.json');
const STORAGE_PROJECTS_FILE = path.join(STORAGE_DIR, 'projects.json');

// Ensure storage folder and default writable files exist
function ensureStorage() {
  if (!fs.existsSync(STORAGE_DIR)) {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
  }

  if (!fs.existsSync(STORAGE_PROFILE_FILE)) {
    const defaultProfile = fs.readFileSync(SEED_PROFILE_FILE, 'utf-8');
    fs.writeFileSync(STORAGE_PROFILE_FILE, defaultProfile, 'utf-8');
  }

  if (!fs.existsSync(STORAGE_PROJECTS_FILE)) {
    const seedProjects = fs.readFileSync(SEED_PROJECTS_FILE, 'utf-8');
    fs.writeFileSync(STORAGE_PROJECTS_FILE, seedProjects, 'utf-8');
  }
}

// Safely read JSON file
function readJson(filePath) {
  try {
    ensureStorage();
    const data = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(data);
  } catch (err) {
    console.error(`Error reading JSON from ${filePath}:`, err.message);
    throw err;
  }
}

// Safely write JSON file atomically
function writeJson(filePath, data) {
  try {
    ensureStorage();
    const tempPath = `${filePath}.tmp_${Date.now()}`;
    fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tempPath, filePath);
    return true;
  } catch (err) {
    console.error(`Error writing JSON to ${filePath}:`, err.message);
    throw err;
  }
}

// Profile operations (mutable)
function getProfile() {
  return readJson(STORAGE_PROFILE_FILE);
}

function saveProfile(updatedProfile) {
  const current = getProfile();
  const merged = {
    ...current,
    ...updatedProfile,
    id: current.id || 'std_001',
    updatedAt: new Date().toISOString()
  };
  writeJson(STORAGE_PROFILE_FILE, merged);
  return merged;
}

// Opportunities operations (read from seed)
function getOpportunities() {
  return readJson(SEED_OPPORTUNITIES_FILE);
}

function getOpportunityById(id) {
  const opportunities = getOpportunities();
  return opportunities.find((opp) => opp.id === id) || null;
}

// Students operations (read from seed)
function getStudents() {
  return readJson(SEED_STUDENTS_FILE);
}

// Mentors operations (read from seed)
function getMentors() {
  return readJson(SEED_MENTORS_FILE);
}

// Projects & Tasks operations (mutable in storage)
function getProjects() {
  return readJson(STORAGE_PROJECTS_FILE);
}

function getProjectById(projectId) {
  const projects = getProjects();
  return projects.find((p) => p.id === projectId) || null;
}

function getProjectTasks(projectId) {
  const project = getProjectById(projectId);
  if (!project) return null;
  return project.tasks || [];
}

function createTask(projectId, taskData) {
  const projects = getProjects();
  const projectIndex = projects.findIndex((p) => p.id === projectId);
  if (projectIndex === -1) {
    return null;
  }

  const newTask = {
    id: `task_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    title: taskData.title.trim(),
    description: (taskData.description || '').trim(),
    assignee: (taskData.assignee || 'Unassigned').trim(),
    deadline: taskData.deadline || new Date().toISOString().split('T')[0],
    status: taskData.status || 'Todo',
    createdAt: new Date().toISOString()
  };

  if (!projects[projectIndex].tasks) {
    projects[projectIndex].tasks = [];
  }

  projects[projectIndex].tasks.unshift(newTask);
  writeJson(STORAGE_PROJECTS_FILE, projects);
  return newTask;
}

function updateTask(taskId, updates) {
  const projects = getProjects();
  let updatedTask = null;

  for (let p = 0; p < projects.length; p++) {
    const project = projects[p];
    if (project.tasks) {
      const taskIndex = project.tasks.findIndex((t) => t.id === taskId);
      if (taskIndex !== -1) {
        project.tasks[taskIndex] = {
          ...project.tasks[taskIndex],
          ...updates,
          updatedAt: new Date().toISOString()
        };
        updatedTask = project.tasks[taskIndex];
        break;
      }
    }
  }

  if (updatedTask) {
    writeJson(STORAGE_PROJECTS_FILE, projects);
  }

  return updatedTask;
}

// Initialize on load
ensureStorage();

module.exports = {
  ensureStorage,
  getProfile,
  saveProfile,
  getOpportunities,
  getOpportunityById,
  getStudents,
  getMentors,
  getProjects,
  getProjectById,
  getProjectTasks,
  createTask,
  updateTask
};
