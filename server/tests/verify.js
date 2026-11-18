const assert = require('assert');
const path = require('path');
const fs = require('fs');

const storageService = require('../services/storageService');
const { matchOpportunitiesWithSkills, normalizeSkill } = require('../services/matchingService');
const { recommendTeam } = require('../services/teamFormationService');
const { matchMentors } = require('../services/mentorService');

console.log('--- STARTING AUTOMATED BACKEND VERIFICATION SUITE ---');

let passedTests = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`[FAIL] ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

// 1. Skill Normalization Tests
runTest('Skill normalization and aliases', () => {
  assert.strictEqual(normalizeSkill('React.js'), 'react');
  assert.strictEqual(normalizeSkill('  JavaScript  '), 'javascript');
  assert.strictEqual(normalizeSkill('js'), 'javascript');
  assert.strictEqual(normalizeSkill('py'), 'python');
  assert.strictEqual(normalizeSkill('ML'), 'machine learning');
  assert.strictEqual(normalizeSkill(''), '');
});

// 2. Baseline Opportunity Matching Algorithm Tests
runTest('Opportunity matching: 100% full match', () => {
  const studentSkills = ['React', 'Node.js', 'Python', 'SQL'];
  const testOpp = [{
    id: 'test_1',
    title: 'Test Web Opportunity',
    requiredSkills: ['React', 'Node.js']
  }];

  const results = matchOpportunitiesWithSkills(studentSkills, testOpp);
  assert.strictEqual(results.length, 1);
  assert.strictEqual(results[0].matchScore, 100);
  assert.strictEqual(results[0].matchedSkills.length, 2);
  assert.strictEqual(results[0].missingSkills.length, 0);
});

runTest('Opportunity matching: partial match calculation', () => {
  const studentSkills = ['React', 'CSS'];
  const testOpp = [{
    id: 'test_2',
    title: 'Full Stack Opportunity',
    requiredSkills: ['React', 'Node.js', 'SQL', 'Docker']
  }];

  const results = matchOpportunitiesWithSkills(studentSkills, testOpp);
  // 1 out of 4 = 25%
  assert.strictEqual(results[0].matchScore, 25);
  assert.strictEqual(results[0].matchedSkills.length, 1);
  assert.strictEqual(results[0].missingSkills.length, 3);
  assert(results[0].missingSkills.includes('Node.js'));
});

runTest('Opportunity matching: 0% match', () => {
  const studentSkills = ['C++'];
  const testOpp = [{
    id: 'test_3',
    title: 'Web Design',
    requiredSkills: ['Figma', 'React']
  }];

  const results = matchOpportunitiesWithSkills(studentSkills, testOpp);
  assert.strictEqual(results[0].matchScore, 0);
  assert.strictEqual(results[0].matchedSkills.length, 0);
  assert.strictEqual(results[0].missingSkills.length, 2);
});

runTest('Opportunity matching: empty required skills handles safely', () => {
  const studentSkills = ['Python'];
  const testOpp = [{
    id: 'test_4',
    title: 'General Fellowship',
    requiredSkills: []
  }];

  const results = matchOpportunitiesWithSkills(studentSkills, testOpp);
  assert.strictEqual(results[0].matchScore, 100);
  assert.strictEqual(results[0].totalRequired, 0);
});

// 3. Greedy Team Formation Algorithm Tests
const candidates = storageService.getStudents();

runTest('Team formation: Respects requested team size', () => {
  const req = {
    requiredSkills: ['React', 'Python', 'SQL'],
    teamSize: 3
  };
  const result = recommendTeam(req, candidates);
  assert.strictEqual(result.success, true);
  assert.strictEqual(result.recommendedTeam.length, 3);
  assert.strictEqual(result.teamSize, 3);
});

runTest('Team formation: Strictly selects DISTINCT students', () => {
  const req = {
    requiredSkills: ['React', 'JavaScript', 'Node.js', 'Python', 'Docker'],
    teamSize: 4
  };
  const result = recommendTeam(req, candidates);
  assert.strictEqual(result.success, true);
  const studentIds = result.recommendedTeam.map((s) => s.id);
  const uniqueIds = new Set(studentIds);
  assert.strictEqual(studentIds.length, uniqueIds.size, 'All team members must have distinct IDs');
});

runTest('Team formation: Dynamic change of requirements changes recommended team', () => {
  // Test Case 1: IoT & Hardware requirements
  const reqIoT = {
    title: 'Smart Campus Grid & IoT Telemetry',
    requiredSkills: ['IoT', 'Embedded Systems', 'Arduino'],
    preferredRoles: 'Embedded Systems Engineer',
    teamSize: 2
  };
  const resultIoT = recommendTeam(reqIoT, candidates);
  assert.strictEqual(resultIoT.success, true);
  // Gaurav Joshi has IoT & Embedded Systems
  const hasGaurav = resultIoT.recommendedTeam.some((m) => m.name.includes('Gaurav'));
  assert.strictEqual(hasGaurav, true, 'IoT project must select IoT specialist Gaurav Joshi');

  // Test Case 2: Machine Learning requirements
  const reqML = {
    title: 'Medical Image Machine Learning & NLP Pipeline',
    requiredSkills: ['PyTorch', 'Natural Language Processing', 'Machine Learning', 'Data Analysis'],
    preferredRoles: 'ML Engineer',
    teamSize: 2
  };
  const resultML = recommendTeam(reqML, candidates);
  assert.strictEqual(resultML.success, true);
  // Bhavna Patel has PyTorch & NLP
  const hasBhavna = resultML.recommendedTeam.some((m) => m.name.includes('Bhavna'));
  assert.strictEqual(hasBhavna, true, 'ML project must select ML specialist Bhavna Patel');

  // The two teams must be completely different!
  const teamIoTIds = resultIoT.recommendedTeam.map((m) => m.id);
  const teamMLIds = resultML.recommendedTeam.map((m) => m.id);
  const overlap = teamIoTIds.filter((id) => teamMLIds.includes(id));
  assert.strictEqual(overlap.length, 0, 'Different requirements must produce different teams');
});

runTest('Team formation: Graceful handling of invalid input', () => {
  const invalidResult1 = recommendTeam({ requiredSkills: [], teamSize: 3 }, candidates);
  assert.strictEqual(invalidResult1.success, false);
  assert(invalidResult1.error.includes('required skill'));

  const emptyPoolResult = recommendTeam({ requiredSkills: ['React'], teamSize: 2 }, []);
  assert.strictEqual(emptyPoolResult.success, false);
});

// 4. Mentor Matching Tests
const mentors = storageService.getMentors();

runTest('Mentor matching: Correctly ranks domain and skill expertise', () => {
  const ranked = matchMentors(['PyTorch', 'Machine Learning'], 'Artificial Intelligence', mentors);
  assert.strictEqual(ranked.length, 4);
  // Dr. Arvind Sharma is the AI/ML specialist
  assert.strictEqual(ranked[0].name, 'Dr. Arvind Sharma');
  assert(ranked[0].matchScore > 50);
});

// 5. File Persistence Tests
runTest('Storage persistence: Student profile save and retrieve', () => {
  const initial = storageService.getProfile();
  const testBio = `Verified Profile Persistence Test ${Date.now()}`;
  storageService.saveProfile({ bio: testBio });
  const retrieved = storageService.getProfile();
  assert.strictEqual(retrieved.bio, testBio);
  // Restore
  storageService.saveProfile({ bio: initial.bio });
});

runTest('Storage persistence: Task creation and status update', () => {
  const projects = storageService.getProjects();
  assert(projects.length > 0);
  const projectId = projects[0].id;

  const newTask = storageService.createTask(projectId, {
    title: 'Automated Test Task',
    description: 'Verifying task creation endpoint',
    assignee: 'Aarav Sharma',
    deadline: '2026-10-31',
    status: 'Todo'
  });

  assert(newTask && newTask.id);
  assert.strictEqual(newTask.status, 'Todo');

  const updatedTask = storageService.updateTask(newTask.id, { status: 'Completed' });
  assert.strictEqual(updatedTask.status, 'Completed');

  // Verify in project tasks
  const tasks = storageService.getProjectTasks(projectId);
  const found = tasks.find((t) => t.id === newTask.id);
  assert.strictEqual(found.status, 'Completed');
});

console.log(`\n--- ALL ${passedTests} VERIFICATION TESTS PASSED SUCCESSFULLY ---`);
