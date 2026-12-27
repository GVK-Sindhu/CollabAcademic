/**
 * Comprehensive Automated Verification Suite
 * Covers ALL 7 modules, Auth/RBAC, NLP, RAG, and live Express HTTP integration.
 * Always cleans up any test records it creates so runtime storage remains clean.
 */

const assert = require('assert');
const http = require('http');

const app = require('../app');
const storageService = require('../services/storageService');
const authService = require('../services/authService');
const nlpService = require('../services/nlpService');
const { analyzeStudentProfile } = require('../services/skillAnalysisService');
const { matchOpportunitiesWithSkills, checkEligibility, normalizeSkill } = require('../services/matchingService');
const { recommendTeam } = require('../services/teamFormationService');
const { matchMentors } = require('../services/mentorService');
const { analyzeMeetingLocal } = require('../services/meetingService');
const knowledgeService = require('../services/knowledgeService');
const vectorStore = require('../services/vectorStore');

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}: ${err.message}`);
    failed++;
    process.exitCode = 1;
  }
}

async function runAsyncTest(name, fn) {
  try {
    await fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}: ${err.message}`);
    failed++;
    process.exitCode = 1;
  }
}

function httpJson(baseUrl, method, urlPath, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const url = new URL(urlPath, baseUrl);
    const req = http.request({
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    }, (res) => {
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(raw) });
        } catch {
          resolve({ status: res.statusCode, body: raw });
        }
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

(async () => {
  console.log('=== STARTING FULL VERIFICATION SUITE ===\n');

  // ── 1. Auth & Crypto Tests ────────────────────────────────────────────────
  runTest('Auth: scrypt password hashing & verification', () => {
    const hash = authService.hashPassword('SecurePass@123');
    assert(hash.includes(':'), 'Hash must contain salt separator');
    assert.strictEqual(authService.verifyPassword('SecurePass@123', hash), true);
    assert.strictEqual(authService.verifyPassword('WrongPass', hash), false);
  });

  runTest('Auth: JWT sign, verify, and tamper rejection', () => {
    const token = authService.signToken({ sub: 'std_001', role: 'student' }, 60);
    const payload = authService.verifyToken(token);
    assert.strictEqual(payload.sub, 'std_001');
    assert.strictEqual(payload.role, 'student');
    assert.strictEqual(authService.verifyToken(`${token}x`), null, 'Tampered token must fail');
    const expired = authService.signToken({ sub: 'std_001' }, -10);
    assert.strictEqual(authService.verifyToken(expired), null, 'Expired token must fail');
  });

  // ── 2. NLP & Module 1 Skill Analysis ──────────────────────────────────────
  runTest('NLP: Skill normalization and alias mapping', () => {
    assert.strictEqual(normalizeSkill('React.js'), 'react');
    assert.strictEqual(normalizeSkill('  JavaScript  '), 'javascript');
    assert.strictEqual(normalizeSkill('js'), 'javascript');
    assert.strictEqual(normalizeSkill('py'), 'python');
    assert.strictEqual(normalizeSkill('ML'), 'machine learning');
    assert.strictEqual(normalizeSkill('k8s'), 'kubernetes');
  });

  runTest('NLP: TF-IDF cosine similarity ranks relevant text higher', () => {
    const query = 'python machine learning pytorch deep learning neural networks';
    const docs = [
      'frontend react css figma user interface design',
      'deep learning nlp models trained with pytorch and python',
      'docker kubernetes linux server container orchestration'
    ];
    const scores = nlpService.batchTfIdfSimilarity(query, docs);
    assert(scores[1] > scores[0] && scores[1] > scores[2], `Expected ML doc highest, got ${JSON.stringify(scores)}`);
  });

  runTest('Module 1: Profile analysis extracts un-tagged skills & computes gaps', () => {
    const opps = storageService.getOpportunities();
    const analysis = analyzeStudentProfile({
      name: 'Test Student',
      email: 't@college.edu',
      academicYear: '3rd Year B.Tech CSE',
      department: 'CSE',
      skills: ['React', 'JavaScript'],
      bio: 'Experience with Python and Docker containers in lab projects.',
      projects: 'Built a REST API with Node.js.'
    }, opps);
    assert(analysis.profileCompleteness > 0 && analysis.profileCompleteness <= 100);
    assert(analysis.suggestedSkillsFromText.includes('Python'), 'Should extract Python from bio');
    assert(analysis.suggestedSkillsFromText.includes('Docker'), 'Should extract Docker from bio');
    assert(analysis.skillGaps.length > 0, 'Should compute demand-based skill gaps');
  });

  // ── 3. Module 2 Opportunity Matching & Eligibility ────────────────────────
  runTest('Module 2: Exact, partial, zero & empty skill matching', () => {
    assert.strictEqual(matchOpportunitiesWithSkills(['React', 'Node.js'], [{ id: '1', title: 'A', requiredSkills: ['React', 'Node.js'] }])[0].matchScore, 100);
    assert.strictEqual(matchOpportunitiesWithSkills(['React'], [{ id: '2', title: 'B', requiredSkills: ['React', 'Node.js', 'SQL', 'Docker'] }])[0].matchScore, 25);
    assert.strictEqual(matchOpportunitiesWithSkills(['C++'], [{ id: '3', title: 'C', requiredSkills: ['Figma', 'React'] }])[0].matchScore, 0);
    assert.strictEqual(matchOpportunitiesWithSkills(['Python'], [{ id: '4', title: 'D', requiredSkills: [] }])[0].matchScore, 100);
  });

  runTest('Module 2: Rule-based eligibility checks year & CGPA accurately', () => {
    const opp = { minYear: 3, minCgpa: 7.5 };
    assert.strictEqual(checkEligibility({ academicYear: '3rd Year B.Tech CSE', cgpa: '8.2' }, opp).status, 'Eligible');
    assert.strictEqual(checkEligibility({ academicYear: '1st Year B.Tech CSE', cgpa: '9.0' }, opp).status, 'Not Eligible');
    assert.strictEqual(checkEligibility({ academicYear: '4th Year B.Tech CSE', cgpa: '6.8' }, opp).status, 'Not Eligible');
    assert.strictEqual(checkEligibility({ academicYear: '3rd Year B.Tech CSE', cgpa: '' }, opp).status, 'Check Required');
  });

  // ── 4. Module 3 Team Formation ────────────────────────────────────────────
  const candidates = storageService.getStudents();

  runTest('Module 3: Team formation respects size, distinctness, and score breakdown', () => {
    const res = recommendTeam({ requiredSkills: ['React', 'Node.js', 'Python', 'Docker', 'SQL'], teamSize: 4 }, candidates);
    assert.strictEqual(res.success, true);
    assert.strictEqual(res.recommendedTeam.length, 4);
    const ids = res.recommendedTeam.map((m) => m.id);
    assert.strictEqual(ids.length, new Set(ids).size, 'Must select distinct students');
    assert(res.teamScore > 0 && res.teamScore <= 100);
    assert(Array.isArray(res.skillMatrix) && res.skillMatrix.length === 5);
  });

  runTest('Module 3: Domain specialists selected appropriately for IoT vs ML', () => {
    const iot = recommendTeam({ title: 'IoT Grid', requiredSkills: ['IoT', 'Embedded Systems', 'Arduino'], preferredRoles: 'Embedded Systems Engineer', teamSize: 2 }, candidates);
    const ml = recommendTeam({ title: 'NLP Medical', requiredSkills: ['PyTorch', 'Natural Language Processing', 'Machine Learning'], preferredRoles: 'ML Engineer', teamSize: 2 }, candidates);
    assert(iot.recommendedTeam.some((m) => m.id === 'std_007'), 'IoT team must include Gaurav');
    assert(ml.recommendedTeam.some((m) => m.id === 'std_002'), 'ML team must include Bhavna');
    assert(!iot.recommendedTeam.some((m) => m.id === 'std_002'), 'ML specialist should not be in IoT team');
  });

  // ── 5. Module 4 Mentor Matching ───────────────────────────────────────────
  runTest('Module 4: Mentor matching ranks AI specialist first & highlights gaps', () => {
    const mentors = storageService.getMentors();
    const ranked = matchMentors(['PyTorch', 'Machine Learning'], 'Artificial Intelligence', mentors, { skillGaps: ['Natural Language Processing'] });
    assert.strictEqual(ranked[0].name, 'Dr. Arvind Sharma');
    assert(ranked[0].gapExpertise.includes('Natural Language Processing'));
  });

  // ── 6. Module 5 Workspace Persistence (Clean Round-Trip) ──────────────────
  runTest('Module 5: Project, task (incl. Blocked & priority), milestone, note CRUD & progress', () => {
    const created = storageService.createProject({
      title: '__VERIFY_TEMP_PROJECT__',
      description: 'Temp verification project',
      requiredSkills: ['React'],
      ownerId: 'std_001',
      ownerName: 'Aarav Sharma'
    });
    try {
      const t1 = storageService.createTask(created.id, { title: 'Task 1', priority: 'High', status: 'Completed' }, 'Aarav Sharma');
      const t2 = storageService.createTask(created.id, { title: 'Task 2', priority: 'Critical', status: 'Blocked' }, 'Aarav Sharma');
      assert(t1 && t2);
      storageService.addMilestone(created.id, { title: 'MS 1', status: 'Completed' }, 'Aarav Sharma');
      storageService.addProjectNote(created.id, { title: 'Doc 1', content: 'Spec note' }, 'Aarav Sharma');
      const loaded = storageService.getProjectById(created.id);
      assert.strictEqual(loaded.progress.completedTasks, 1);
      assert.strictEqual(loaded.progress.blockedTasks, 1);
      assert.strictEqual(loaded.progress.taskProgress, 50);
      assert.strictEqual(loaded.progress.milestoneProgress, 100);
      assert.strictEqual(loaded.progress.overallProgress, 70); // 0.6*50 + 0.4*100
      assert.strictEqual(loaded.notes.length, 1);
    } finally {
      storageService.deleteProject(created.id);
    }
  });

  // ── 7. Module 6 Meeting Intelligence (Anti-hallucination) ─────────────────
  runTest('Module 6: Meeting analyzer extracts explicit fields & never invents missing owner/deadline', () => {
    const transcript = [
      'Decision: We agreed to use TF-IDF as our fallback retrieval method.',
      'Aarav will fix PDF extraction by Friday.',
      'Please update the deployment notes.'
    ].join('\n');
    const result = analyzeMeetingLocal(transcript, ['Aarav Sharma', 'Bhavna Patel']);
    assert.strictEqual(result.analysisMode, 'local-nlp');
    assert(result.decisions.length >= 1, 'Should detect explicit decision');
    const aaravItem = result.actionItems.find((a) => a.task.includes('PDF'));
    assert(aaravItem, 'Should detect Aarav action item');
    assert.strictEqual(aaravItem.owner, 'Aarav Sharma');
    assert.strictEqual(aaravItem.deadline, 'Friday');
    const genericItem = result.actionItems.find((a) => a.task.includes('deployment'));
    assert(genericItem, 'Should detect generic action item');
    assert.strictEqual(genericItem.owner, 'Unidentified', 'Must not fabricate owner');
    assert.strictEqual(genericItem.deadline, 'Not specified', 'Must not fabricate deadline');
  });

  // ── 8. Module 7 Knowledge Service (Chunking, Pages, Vector Store, Keyword) ─
  runTest('Module 7: Page-aware chunking, cleaning, hashing & cosine similarity', () => {
    const chunks = knowledgeService.chunkPages([
      { pageNumber: 1, text: 'Page one discusses retrieval augmented generation. '.repeat(25) },
      { pageNumber: 2, text: 'Page two explains cosine similarity metrics clearly. '.repeat(20) }
    ], 400, 50);
    assert(chunks.some((c) => c.pageNumber === 1));
    assert(chunks.some((c) => c.pageNumber === 2));
    assert.strictEqual(knowledgeService.hashContent('abc').length, 64);
    assert(Math.abs(knowledgeService.cosineSimilarity([1, 0], [1, 0]) - 1) < 1e-6);
    assert(Math.abs(knowledgeService.cosineSimilarity([1, 0], [0, 1])) < 1e-6);
  });

  runTest('Module 7: Vector store round-trip & keyword retrieval citation', () => {
    const docId = `verify_doc_${Date.now()}`;
    vectorStore.addDocument({ id: docId, originalName: 'rag_test.txt', contentHash: `h_${docId}`, status: 'indexed_keyword', uploadedAt: new Date().toISOString() });
    vectorStore.addDocumentChunks(docId, [{
      chunkId: `${docId}_c1`,
      docName: 'rag_test.txt',
      text: 'Retrieval Augmented Generation improves factual grounding using document embeddings.',
      pageNumber: 3,
      embedding: null,
      termFrequency: knowledgeService.buildTermFrequency('Retrieval Augmented Generation improves factual grounding using document embeddings.')
    }], 'rag_test.txt');
    try {
      const hits = knowledgeService.retrieveChunksByKeyword('factual grounding embeddings', 3, [docId]);
      assert(hits.length === 1);
      assert.strictEqual(hits[0].pageNumber, 3);
      const ans = knowledgeService.buildKeywordAnswer('How does RAG help?', hits, { [docId]: { originalName: 'rag_test.txt' } });
      assert(ans.sources.length === 1 && ans.sources[0].pageNumber === 3);
      assert.strictEqual(ans.mode, 'keyword-extractive');
    } finally {
      vectorStore.removeDocumentChunks(docId);
      vectorStore.removeDocument(docId);
    }
  });

  // ── 9. Live Express HTTP & RBAC Integration Tests ─────────────────────────
  const server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await runAsyncTest('HTTP: Health check returns 200 ok', async () => {
      const res = await httpJson(baseUrl, 'GET', '/api/health');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.status, 'ok');
    });

    await runAsyncTest('HTTP RBAC: Unauthenticated admin & protected mutation routes return 401', async () => {
      const adminRes = await httpJson(baseUrl, 'GET', '/api/admin/overview');
      assert.strictEqual(adminRes.status, 401);
      const createProj = await httpJson(baseUrl, 'POST', '/api/projects', { title: 'Blocked' });
      assert.strictEqual(createProj.status, 401);
    });

    await runAsyncTest('HTTP RBAC: Student can access dashboard/analysis but gets 403 on admin routes', async () => {
      const login = await httpJson(baseUrl, 'POST', '/api/auth/login', {
        email: 'aarav.sharma@college.edu',
        password: process.env.DEMO_SEED_PASSWORD || 'Demo@2026'
      });
      assert.strictEqual(login.status, 200);
      assert(login.body.token);

      const me = await httpJson(baseUrl, 'GET', '/api/auth/me', null, login.body.token);
      assert.strictEqual(me.status, 200);
      assert.strictEqual(me.body.user.role, 'student');

      const analysis = await httpJson(baseUrl, 'GET', '/api/profile/analysis', null, login.body.token);
      assert.strictEqual(analysis.status, 200);
      assert(Array.isArray(analysis.body.data.allDomainStrengths));

      const forbidden = await httpJson(baseUrl, 'GET', '/api/admin/overview', null, login.body.token);
      assert.strictEqual(forbidden.status, 403);
    });

    await runAsyncTest('HTTP RBAC: Admin login unlocks /api/admin/overview and /api/admin/users', async () => {
      const login = await httpJson(baseUrl, 'POST', '/api/auth/login', {
        email: 'admin@college.edu',
        password: process.env.DEMO_SEED_PASSWORD || 'Demo@2026'
      });
      assert.strictEqual(login.status, 200);
      const ov = await httpJson(baseUrl, 'GET', '/api/admin/overview', null, login.body.token);
      assert.strictEqual(ov.status, 200);
      assert(ov.body.data.counts.opportunities >= 16);
      const users = await httpJson(baseUrl, 'GET', '/api/admin/users', null, login.body.token);
      assert.strictEqual(users.status, 200);
      assert(users.body.data.every((u) => !u.passwordHash), 'Passwords must never be leaked');
    });

    await runAsyncTest('HTTP: Opportunities catalog has >= 16 items & supports category filter', async () => {
      const all = await httpJson(baseUrl, 'GET', '/api/opportunities');
      assert.strictEqual(all.status, 200);
      assert(all.body.count >= 16);
      const ws = await httpJson(baseUrl, 'GET', '/api/opportunities?category=Workshop');
      assert.strictEqual(ws.status, 200);
      assert(ws.body.data.every((o) => o.category === 'Workshop'));
    });

    await runAsyncTest('HTTP: Public mentor matching returns ranked results', async () => {
      const res = await httpJson(baseUrl, 'POST', '/api/mentors/match', {
        requiredSkills: ['Python', 'PyTorch', 'Natural Language Processing'],
        domain: 'Artificial Intelligence'
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.data[0].name, 'Dr. Arvind Sharma');
    });

    await runAsyncTest('HTTP: Team recommendation returns score breakdown & skillMatrix', async () => {
      const res = await httpJson(baseUrl, 'POST', '/api/teams/recommend', {
        title: 'AI Web Platform',
        requiredSkills: ['React', 'Node.js', 'Python', 'PyTorch'],
        teamSize: 3
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.coveragePercentage, 100);
      assert(res.body.scoreBreakdown && res.body.skillMatrix);
    });
  } finally {
    server.close();
  }

  console.log(`\n=== SUMMARY: ${passed} PASSED, ${failed} FAILED ===`);
})();
