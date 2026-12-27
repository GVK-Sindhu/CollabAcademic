const fs = require('fs');
const path = require('path');

const SEED_DIR = path.join(__dirname, '..', 'data', 'seed');
const STORAGE_DIR = path.join(__dirname, '..', 'data', 'storage');

// Seed file paths (read-only templates)
const SEED_FILES = {
  profile: path.join(SEED_DIR, 'defaultProfile.json'),
  opportunities: path.join(SEED_DIR, 'opportunities.json'),
  students: path.join(SEED_DIR, 'students.json'),
  mentors: path.join(SEED_DIR, 'mentors.json'),
  projects: path.join(SEED_DIR, 'projects.json')
};

// Mutable runtime storage file paths
const STORAGE_FILES = {
  profile: path.join(STORAGE_DIR, 'profile.json'),
  opportunities: path.join(STORAGE_DIR, 'opportunities.json'),
  students: path.join(STORAGE_DIR, 'students.json'),
  mentors: path.join(STORAGE_DIR, 'mentors.json'),
  projects: path.join(STORAGE_DIR, 'projects.json'),
  users: path.join(STORAGE_DIR, 'users.json'),
  teams: path.join(STORAGE_DIR, 'teams.json'),
  mentorshipRequests: path.join(STORAGE_DIR, 'mentorship_requests.json'),
  meetings: path.join(STORAGE_DIR, 'meetings.json'),
  reports: path.join(STORAGE_DIR, 'reports.json'),
  settings: path.join(STORAGE_DIR, 'settings.json'),
  activityLog: path.join(STORAGE_DIR, 'activity_log.json')
};

const DEFAULT_SETTINGS = {
  platformName: 'CollabAcademic',
  academicSession: '2026',
  hybridSemanticWeight: 0.6,
  hybridSkillWeight: 0.4,
  maxUploadSizeMb: 10,
  allowSelfRegistration: true,
  maintenanceMode: false,
  updatedAt: new Date().toISOString()
};

// Ensure storage folder and default writable files exist
function ensureStorage() {
  if (!fs.existsSync(STORAGE_DIR)) {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
  }

  // Copy seed templates if runtime file missing
  Object.keys(SEED_FILES).forEach((key) => {
    if (!fs.existsSync(STORAGE_FILES[key]) && fs.existsSync(SEED_FILES[key])) {
      fs.writeFileSync(STORAGE_FILES[key], fs.readFileSync(SEED_FILES[key], 'utf-8'), 'utf-8');
    }
  });

  // Initialize array collections
  ['users', 'teams', 'mentorshipRequests', 'meetings', 'reports', 'activityLog'].forEach((key) => {
    if (!fs.existsSync(STORAGE_FILES[key])) {
      fs.writeFileSync(STORAGE_FILES[key], '[]', 'utf-8');
    }
  });

  if (!fs.existsSync(STORAGE_FILES.settings)) {
    fs.writeFileSync(STORAGE_FILES.settings, JSON.stringify(DEFAULT_SETTINGS, null, 2), 'utf-8');
  }
}

// Safely read JSON file
function readJson(filePath, fallback = null) {
  try {
    ensureStorage();
    if (!fs.existsSync(filePath)) return fallback;
    const data = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(data);
  } catch (err) {
    console.error(`Error reading JSON from ${filePath}:`, err.message);
    if (fallback !== null) return fallback;
    throw err;
  }
}

// Safely write JSON file atomically
function writeJson(filePath, data) {
  try {
    ensureStorage();
    const tempPath = `${filePath}.tmp_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tempPath, filePath);
    return true;
  } catch (err) {
    console.error(`Error writing JSON to ${filePath}:`, err.message);
    throw err;
  }
}

// ── Activity Log ──────────────────────────────────────────────────────────────

function logActivity(action, details = '', actor = null) {
  const logs = readJson(STORAGE_FILES.activityLog, []);
  const entry = {
    id: `act_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    action,
    details,
    actorId: actor?.id || 'system',
    actorName: actor?.name || 'System',
    actorRole: actor?.role || 'system',
    timestamp: new Date().toISOString()
  };
  logs.unshift(entry);
  // Keep latest 300 entries
  writeJson(STORAGE_FILES.activityLog, logs.slice(0, 300));
  return entry;
}

function getActivityLogs(limit = 100) {
  return readJson(STORAGE_FILES.activityLog, []).slice(0, limit);
}

// ── Users ─────────────────────────────────────────────────────────────────────

function getUsers() {
  return readJson(STORAGE_FILES.users, []);
}

function saveUsers(users) {
  writeJson(STORAGE_FILES.users, users);
  return users;
}

function getUserById(id) {
  return getUsers().find((u) => u.id === id) || null;
}

function getUserByEmail(email) {
  const lower = String(email || '').trim().toLowerCase();
  return getUsers().find((u) => u.email.toLowerCase() === lower) || null;
}

function addUser(user) {
  const users = getUsers();
  users.push(user);
  saveUsers(users);
  return user;
}

function updateUser(id, updates) {
  const users = getUsers();
  const idx = users.findIndex((u) => u.id === id);
  if (idx === -1) return null;
  users[idx] = { ...users[idx], ...updates, id: users[idx].id, updatedAt: new Date().toISOString() };
  saveUsers(users);
  return users[idx];
}

// ── Profile Operations (per-user or default) ──────────────────────────────────

function getProfile(userId = null) {
  if (userId) {
    const student = getStudentById(userId);
    if (student) return student;
    const mentor = getMentorById(userId);
    if (mentor) return mentor;
  }
  return readJson(STORAGE_FILES.profile, {});
}

function saveProfile(updatedProfile, userId = null) {
  const targetId = userId || updatedProfile.id || 'std_001';

  // Keep default profile.json synchronized for std_001 / legacy compatibility
  if (targetId === 'std_001' || !userId) {
    const current = readJson(STORAGE_FILES.profile, {});
    const mergedDefault = {
      ...current,
      ...updatedProfile,
      id: targetId,
      updatedAt: new Date().toISOString()
    };
    writeJson(STORAGE_FILES.profile, mergedDefault);
  }

  // Also synchronize students roster record if present
  const students = getStudents();
  const idx = students.findIndex((s) => s.id === targetId);
  if (idx !== -1) {
    students[idx] = {
      ...students[idx],
      ...updatedProfile,
      id: targetId,
      updatedAt: new Date().toISOString()
    };
    writeJson(STORAGE_FILES.students, students);
    return students[idx];
  }

  return {
    ...updatedProfile,
    id: targetId,
    updatedAt: new Date().toISOString()
  };
}

// ── Opportunities Operations (mutable for Admin CRUD) ─────────────────────────

function getOpportunities(includeInactive = false) {
  const list = readJson(STORAGE_FILES.opportunities, []);
  if (includeInactive) return list;
  return list.filter((o) => o.isActive !== false);
}

function getOpportunityById(id) {
  return getOpportunities(true).find((opp) => opp.id === id) || null;
}

function createOpportunity(data) {
  const opps = getOpportunities(true);
  const newOpp = {
    id: `opp_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    title: data.title.trim(),
    organization: (data.organization || 'Academic Partner').trim(),
    category: (data.category || 'Internship').trim(),
    domain: (data.domain || 'Computer Science').trim(),
    description: (data.description || '').trim(),
    requiredSkills: Array.isArray(data.requiredSkills) ? data.requiredSkills.filter(Boolean) : [],
    eligibility: (data.eligibility || 'Open to all enrolled students').trim(),
    minYear: data.minYear ? Number(data.minYear) : 1,
    minCgpa: data.minCgpa ? Number(data.minCgpa) : 0,
    deadline: data.deadline || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
    location: (data.location || 'Remote').trim(),
    workMode: (data.workMode || 'Remote').trim(),
    stipendOrPrize: (data.stipendOrPrize || '').trim(),
    applicationUrl: (data.applicationUrl || '').trim(),
    isActive: data.isActive !== false,
    isDemonstration: false,
    createdAt: new Date().toISOString()
  };
  opps.unshift(newOpp);
  writeJson(STORAGE_FILES.opportunities, opps);
  return newOpp;
}

function updateOpportunity(id, updates) {
  const opps = getOpportunities(true);
  const idx = opps.findIndex((o) => o.id === id);
  if (idx === -1) return null;
  opps[idx] = { ...opps[idx], ...updates, id, updatedAt: new Date().toISOString() };
  writeJson(STORAGE_FILES.opportunities, opps);
  return opps[idx];
}

function deleteOpportunity(id) {
  const opps = getOpportunities(true);
  const filtered = opps.filter((o) => o.id !== id);
  if (filtered.length === opps.length) return false;
  writeJson(STORAGE_FILES.opportunities, filtered);
  return true;
}

// ── Students Operations ───────────────────────────────────────────────────────

function getStudents() {
  return readJson(STORAGE_FILES.students, []);
}

function getStudentById(id) {
  return getStudents().find((s) => s.id === id) || null;
}

function upsertStudent(studentData) {
  const students = getStudents();
  const idx = students.findIndex((s) => s.id === studentData.id || s.email.toLowerCase() === studentData.email.toLowerCase());
  if (idx !== -1) {
    students[idx] = { ...students[idx], ...studentData, updatedAt: new Date().toISOString() };
    writeJson(STORAGE_FILES.students, students);
    return students[idx];
  }
  const newStudent = {
    skills: [],
    softSkills: [],
    interests: [],
    preferredDomains: [],
    certifications: [],
    careerGoals: '',
    academicYear: '3rd Year B.Tech CSE',
    department: 'Computer Science & Engineering',
    preferredRole: 'Full-Stack Developer',
    availability: '10-15 hrs/week',
    cgpa: '0.0',
    bio: '',
    ...studentData,
    createdAt: new Date().toISOString()
  };
  students.push(newStudent);
  writeJson(STORAGE_FILES.students, students);
  return newStudent;
}

// ── Mentors Operations ────────────────────────────────────────────────────────

function getMentors() {
  return readJson(STORAGE_FILES.mentors, []);
}

function getMentorById(id) {
  return getMentors().find((m) => m.id === id) || null;
}

function upsertMentor(mentorData) {
  const mentors = getMentors();
  const idx = mentors.findIndex((m) => m.id === mentorData.id || m.email.toLowerCase() === mentorData.email.toLowerCase());
  if (idx !== -1) {
    mentors[idx] = { ...mentors[idx], ...mentorData, updatedAt: new Date().toISOString() };
    writeJson(STORAGE_FILES.mentors, mentors);
    return mentors[idx];
  }
  const newMentor = {
    designation: 'Faculty Mentor',
    department: 'Computer Science & Engineering',
    domains: [],
    expertise: [],
    researchInterests: [],
    guidanceAreas: [],
    availability: '3 hrs/week',
    officeLocation: 'Academic Block',
    guidanceCapacity: '2 Project Batches Available',
    bio: '',
    ...mentorData,
    createdAt: new Date().toISOString()
  };
  mentors.push(newMentor);
  writeJson(STORAGE_FILES.mentors, mentors);
  return newMentor;
}

// ── Teams Operations ──────────────────────────────────────────────────────────

function getTeams() {
  return readJson(STORAGE_FILES.teams, []);
}

function getTeamById(id) {
  return getTeams().find((t) => t.id === id) || null;
}

function createTeam(teamData) {
  const teams = getTeams();
  const newTeam = {
    id: `team_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name: teamData.name.trim(),
    projectTitle: (teamData.projectTitle || teamData.name).trim(),
    description: (teamData.description || '').trim(),
    requiredSkills: teamData.requiredSkills || [],
    coveredSkills: teamData.coveredSkills || [],
    uncoveredSkills: teamData.uncoveredSkills || [],
    coveragePercentage: teamData.coveragePercentage || 0,
    teamScore: teamData.teamScore || 0,
    members: teamData.members || [],
    ownerId: teamData.ownerId || 'std_001',
    ownerName: teamData.ownerName || 'Aarav Sharma',
    projectId: teamData.projectId || null,
    createdAt: new Date().toISOString()
  };
  teams.unshift(newTeam);
  writeJson(STORAGE_FILES.teams, teams);
  return newTeam;
}

function joinTeam(teamId, member) {
  const teams = getTeams();
  const idx = teams.findIndex((t) => t.id === teamId);
  if (idx === -1) return null;
  if (!teams[idx].members.some((m) => (m.id && m.id === member.id) || (m.name && m.name === member.name))) {
    teams[idx].members.push(member);
    writeJson(STORAGE_FILES.teams, teams);
  }
  return teams[idx];
}

// ── Mentorship Requests ───────────────────────────────────────────────────────

function getMentorshipRequests() {
  return readJson(STORAGE_FILES.mentorshipRequests, []);
}

function createMentorshipRequest(data) {
  const reqs = getMentorshipRequests();
  const newReq = {
    id: `mreq_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    mentorId: data.mentorId,
    mentorName: data.mentorName,
    projectId: data.projectId || null,
    projectTitle: data.projectTitle || 'Academic Project',
    requesterId: data.requesterId,
    requesterName: data.requesterName,
    message: (data.message || '').trim(),
    status: 'Pending',
    mentorResponse: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  reqs.unshift(newReq);
  writeJson(STORAGE_FILES.mentorshipRequests, reqs);
  return newReq;
}

function updateMentorshipRequest(id, updates) {
  const reqs = getMentorshipRequests();
  const idx = reqs.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  reqs[idx] = { ...reqs[idx], ...updates, id, updatedAt: new Date().toISOString() };
  writeJson(STORAGE_FILES.mentorshipRequests, reqs);
  return reqs[idx];
}

// ── Projects, Tasks, Milestones, Notes Operations ─────────────────────────────

function computeProjectProgress(project) {
  const tasks = project.tasks || [];
  const milestones = project.milestones || [];

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
  const inProgressTasks = tasks.filter((t) => t.status === 'In Progress').length;
  const blockedTasks = tasks.filter((t) => t.status === 'Blocked').length;
  const todoTasks = tasks.filter((t) => t.status === 'Todo').length;

  const taskProgress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const totalMilestones = milestones.length;
  const completedMilestones = milestones.filter((m) => m.status === 'Completed').length;
  const milestoneProgress = totalMilestones > 0 ? Math.round((completedMilestones / totalMilestones) * 100) : 0;

  let overallProgress = taskProgress;
  if (totalTasks > 0 && totalMilestones > 0) {
    overallProgress = Math.round(taskProgress * 0.6 + milestoneProgress * 0.4);
  } else if (totalMilestones > 0) {
    overallProgress = milestoneProgress;
  }

  return {
    totalTasks,
    completedTasks,
    inProgressTasks,
    blockedTasks,
    todoTasks,
    taskProgress,
    totalMilestones,
    completedMilestones,
    milestoneProgress,
    overallProgress
  };
}

function hydrateProject(project) {
  if (!project) return null;
  return {
    ...project,
    milestones: project.milestones || [],
    notes: project.notes || [],
    activityLog: project.activityLog || [],
    tasks: project.tasks || [],
    progress: computeProjectProgress(project)
  };
}

function appendProjectActivity(project, message, actorName = 'Team') {
  if (!project.activityLog) project.activityLog = [];
  project.activityLog.unshift({
    id: `pa_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    message,
    actorName,
    timestamp: new Date().toISOString()
  });
  project.activityLog = project.activityLog.slice(0, 50);
}

function getProjects() {
  return readJson(STORAGE_FILES.projects, []).map(hydrateProject);
}

function getProjectById(projectId) {
  const projects = readJson(STORAGE_FILES.projects, []);
  const proj = projects.find((p) => p.id === projectId);
  return proj ? hydrateProject(proj) : null;
}

function createProject(data) {
  const projects = readJson(STORAGE_FILES.projects, []);
  const newProject = {
    id: `proj_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    title: data.title.trim(),
    description: (data.description || '').trim(),
    category: (data.category || 'Academic Project').trim(),
    requiredSkills: Array.isArray(data.requiredSkills) ? data.requiredSkills.filter(Boolean) : [],
    teamMembers: Array.isArray(data.teamMembers) && data.teamMembers.length > 0
      ? data.teamMembers
      : [data.ownerName || 'Aarav Sharma'],
    memberIds: Array.isArray(data.memberIds) ? data.memberIds : (data.ownerId ? [data.ownerId] : []),
    ownerId: data.ownerId || 'std_001',
    ownerName: data.ownerName || 'Aarav Sharma',
    mentorId: data.mentorId || null,
    mentorName: data.mentorName || null,
    tasks: [],
    milestones: Array.isArray(data.milestones) ? data.milestones : [],
    notes: [],
    activityLog: [{
      id: `pa_${Date.now()}`,
      message: `Project created by ${data.ownerName || 'Student'}.`,
      actorName: data.ownerName || 'Student',
      timestamp: new Date().toISOString()
    }],
    createdAt: new Date().toISOString()
  };
  projects.unshift(newProject);
  writeJson(STORAGE_FILES.projects, projects);
  return hydrateProject(newProject);
}

function updateProject(projectId, updates, actorName = 'Team') {
  const projects = readJson(STORAGE_FILES.projects, []);
  const idx = projects.findIndex((p) => p.id === projectId);
  if (idx === -1) return null;
  projects[idx] = { ...projects[idx], ...updates, id: projectId, updatedAt: new Date().toISOString() };
  appendProjectActivity(projects[idx], 'Project details updated.', actorName);
  writeJson(STORAGE_FILES.projects, projects);
  return hydrateProject(projects[idx]);
}

function deleteProject(projectId) {
  const projects = readJson(STORAGE_FILES.projects, []);
  const filtered = projects.filter((p) => p.id !== projectId);
  if (filtered.length === projects.length) return false;
  writeJson(STORAGE_FILES.projects, filtered);
  return true;
}

function addProjectMember(projectId, memberName, memberId = null, actorName = 'Team') {
  const projects = readJson(STORAGE_FILES.projects, []);
  const idx = projects.findIndex((p) => p.id === projectId);
  if (idx === -1) return null;
  if (!projects[idx].teamMembers) projects[idx].teamMembers = [];
  if (!projects[idx].memberIds) projects[idx].memberIds = [];
  if (!projects[idx].teamMembers.includes(memberName)) {
    projects[idx].teamMembers.push(memberName);
    appendProjectActivity(projects[idx], `${memberName} joined the project team.`, actorName);
  }
  if (memberId && !projects[idx].memberIds.includes(memberId)) {
    projects[idx].memberIds.push(memberId);
  }
  writeJson(STORAGE_FILES.projects, projects);
  return hydrateProject(projects[idx]);
}

function getProjectTasks(projectId) {
  const project = getProjectById(projectId);
  if (!project) return null;
  return project.tasks || [];
}

function createTask(projectId, taskData, actorName = 'Team') {
  const projects = readJson(STORAGE_FILES.projects, []);
  const projectIndex = projects.findIndex((p) => p.id === projectId);
  if (projectIndex === -1) return null;

  const newTask = {
    id: `task_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    title: taskData.title.trim(),
    description: (taskData.description || '').trim(),
    assignee: (taskData.assignee || 'Unassigned').trim(),
    priority: taskData.priority || 'Medium',
    deadline: taskData.deadline || new Date().toISOString().split('T')[0],
    status: taskData.status || 'Todo',
    source: taskData.source || 'manual',
    createdAt: new Date().toISOString()
  };

  if (!projects[projectIndex].tasks) projects[projectIndex].tasks = [];
  projects[projectIndex].tasks.unshift(newTask);
  appendProjectActivity(projects[projectIndex], `Task created: "${newTask.title}" (${newTask.priority}).`, actorName);
  writeJson(STORAGE_FILES.projects, projects);
  return newTask;
}

function updateTask(taskId, updates, actorName = 'Team') {
  const projects = readJson(STORAGE_FILES.projects, []);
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
        appendProjectActivity(
          project,
          `Task updated: "${updatedTask.title}"${updates.status ? ` -> ${updates.status}` : ''}.`,
          actorName
        );
        break;
      }
    }
  }

  if (updatedTask) {
    writeJson(STORAGE_FILES.projects, projects);
  }
  return updatedTask;
}

function deleteTask(taskId, actorName = 'Team') {
  const projects = readJson(STORAGE_FILES.projects, []);
  let removed = null;
  for (let p = 0; p < projects.length; p++) {
    const tasks = projects[p].tasks || [];
    const idx = tasks.findIndex((t) => t.id === taskId);
    if (idx !== -1) {
      [removed] = tasks.splice(idx, 1);
      appendProjectActivity(projects[p], `Task removed: "${removed.title}".`, actorName);
      writeJson(STORAGE_FILES.projects, projects);
      break;
    }
  }
  return removed;
}

// Milestones
function addMilestone(projectId, data, actorName = 'Team') {
  const projects = readJson(STORAGE_FILES.projects, []);
  const idx = projects.findIndex((p) => p.id === projectId);
  if (idx === -1) return null;
  if (!projects[idx].milestones) projects[idx].milestones = [];
  const milestone = {
    id: `ms_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    title: data.title.trim(),
    description: (data.description || '').trim(),
    dueDate: data.dueDate || new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
    status: data.status || 'Planned',
    createdAt: new Date().toISOString()
  };
  projects[idx].milestones.push(milestone);
  appendProjectActivity(projects[idx], `Milestone added: "${milestone.title}".`, actorName);
  writeJson(STORAGE_FILES.projects, projects);
  return milestone;
}

function updateMilestone(projectId, milestoneId, updates, actorName = 'Team') {
  const projects = readJson(STORAGE_FILES.projects, []);
  const pIdx = projects.findIndex((p) => p.id === projectId);
  if (pIdx === -1) return null;
  const list = projects[pIdx].milestones || [];
  const mIdx = list.findIndex((m) => m.id === milestoneId);
  if (mIdx === -1) return null;
  list[mIdx] = { ...list[mIdx], ...updates, id: milestoneId, updatedAt: new Date().toISOString() };
  appendProjectActivity(projects[pIdx], `Milestone "${list[mIdx].title}" -> ${list[mIdx].status}.`, actorName);
  writeJson(STORAGE_FILES.projects, projects);
  return list[mIdx];
}

function deleteMilestone(projectId, milestoneId, actorName = 'Team') {
  const projects = readJson(STORAGE_FILES.projects, []);
  const pIdx = projects.findIndex((p) => p.id === projectId);
  if (pIdx === -1) return null;
  const list = projects[pIdx].milestones || [];
  const mIdx = list.findIndex((m) => m.id === milestoneId);
  if (mIdx === -1) return null;
  const [removed] = list.splice(mIdx, 1);
  appendProjectActivity(projects[pIdx], `Milestone removed: "${removed.title}".`, actorName);
  writeJson(STORAGE_FILES.projects, projects);
  return removed;
}

// Shared Project Notes / Documentation
function addProjectNote(projectId, data, actorName = 'Team') {
  const projects = readJson(STORAGE_FILES.projects, []);
  const pIdx = projects.findIndex((p) => p.id === projectId);
  if (pIdx === -1) return null;
  if (!projects[pIdx].notes) projects[pIdx].notes = [];
  const note = {
    id: `note_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    title: data.title.trim(),
    content: (data.content || '').trim(),
    author: actorName,
    createdAt: new Date().toISOString()
  };
  projects[pIdx].notes.unshift(note);
  appendProjectActivity(projects[pIdx], `Shared document note added: "${note.title}".`, actorName);
  writeJson(STORAGE_FILES.projects, projects);
  return note;
}

function deleteProjectNote(projectId, noteId, actorName = 'Team') {
  const projects = readJson(STORAGE_FILES.projects, []);
  const pIdx = projects.findIndex((p) => p.id === projectId);
  if (pIdx === -1) return null;
  const list = projects[pIdx].notes || [];
  const nIdx = list.findIndex((n) => n.id === noteId);
  if (nIdx === -1) return null;
  const [removed] = list.splice(nIdx, 1);
  appendProjectActivity(projects[pIdx], `Document note deleted: "${removed.title}".`, actorName);
  writeJson(STORAGE_FILES.projects, projects);
  return removed;
}

// ── Meetings Operations ───────────────────────────────────────────────────────

function getMeetings(projectId = null) {
  const list = readJson(STORAGE_FILES.meetings, []);
  if (projectId) return list.filter((m) => m.projectId === projectId);
  return list;
}

function getMeetingById(id) {
  return readJson(STORAGE_FILES.meetings, []).find((m) => m.id === id) || null;
}

function saveMeeting(meetingRecord) {
  const list = readJson(STORAGE_FILES.meetings, []);
  list.unshift(meetingRecord);
  writeJson(STORAGE_FILES.meetings, list);
  return meetingRecord;
}

function deleteMeeting(id) {
  const list = readJson(STORAGE_FILES.meetings, []);
  const filtered = list.filter((m) => m.id !== id);
  if (filtered.length === list.length) return false;
  writeJson(STORAGE_FILES.meetings, filtered);
  return true;
}

// ── Content Moderation Reports ────────────────────────────────────────────────

function getReports() {
  return readJson(STORAGE_FILES.reports, []);
}

function createReport(data) {
  const reports = getReports();
  const report = {
    id: `rpt_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    targetType: data.targetType || 'opportunity',
    targetId: data.targetId || '',
    targetTitle: data.targetTitle || '',
    reason: (data.reason || '').trim(),
    reporterId: data.reporterId || 'anonymous',
    reporterName: data.reporterName || 'User',
    status: 'Open',
    adminNote: '',
    createdAt: new Date().toISOString()
  };
  reports.unshift(report);
  writeJson(STORAGE_FILES.reports, reports);
  return report;
}

function updateReport(id, updates) {
  const reports = getReports();
  const idx = reports.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  reports[idx] = { ...reports[idx], ...updates, id, updatedAt: new Date().toISOString() };
  writeJson(STORAGE_FILES.reports, reports);
  return reports[idx];
}

// ── System Settings ───────────────────────────────────────────────────────────

function getSettings() {
  return { ...DEFAULT_SETTINGS, ...readJson(STORAGE_FILES.settings, {}) };
}

function saveSettings(updates) {
  const current = getSettings();
  const merged = {
    ...current,
    ...updates,
    updatedAt: new Date().toISOString()
  };
  writeJson(STORAGE_FILES.settings, merged);
  return merged;
}

// Initialize on load
ensureStorage();

module.exports = {
  ensureStorage,
  logActivity,
  getActivityLogs,
  // Users
  getUsers,
  saveUsers,
  getUserById,
  getUserByEmail,
  addUser,
  updateUser,
  // Profile
  getProfile,
  saveProfile,
  // Opportunities
  getOpportunities,
  getOpportunityById,
  createOpportunity,
  updateOpportunity,
  deleteOpportunity,
  // Students
  getStudents,
  getStudentById,
  upsertStudent,
  // Mentors
  getMentors,
  getMentorById,
  upsertMentor,
  // Teams
  getTeams,
  getTeamById,
  createTeam,
  joinTeam,
  // Mentorship requests
  getMentorshipRequests,
  createMentorshipRequest,
  updateMentorshipRequest,
  // Projects / Tasks / Milestones / Notes
  computeProjectProgress,
  getProjects,
  getProjectById,
  createProject,
  updateProject,
  deleteProject,
  addProjectMember,
  getProjectTasks,
  createTask,
  updateTask,
  deleteTask,
  addMilestone,
  updateMilestone,
  deleteMilestone,
  addProjectNote,
  deleteProjectNote,
  // Meetings
  getMeetings,
  getMeetingById,
  saveMeeting,
  deleteMeeting,
  // Reports
  getReports,
  createReport,
  updateReport,
  // Settings
  getSettings,
  saveSettings
};
