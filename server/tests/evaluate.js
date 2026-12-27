/**
 * Empirical Evaluation Benchmark Script
 * Measures REAL, reproducible metrics on the implemented algorithms and datasets:
 * - Opportunity matching latency & skill coverage scores
 * - Team formation skill coverage & diversity vs. deterministic random-order baseline
 * - Mentor matching latency & top-1 domain hit rate
 * - Document chunking & keyword retrieval latency
 * Saves results to server/tests/evaluation_report.json for research documentation.
 */

const fs = require('fs');
const path = require('path');
const { performance } = require('perf_hooks');

const storageService = require('../services/storageService');
const { matchOpportunitiesWithSkills } = require('../services/matchingService');
const { recommendTeam } = require('../services/teamFormationService');
const { matchMentors } = require('../services/mentorService');
const knowledgeService = require('../services/knowledgeService');
const vectorStore = require('../services/vectorStore');

const students = storageService.getStudents();
const opportunities = storageService.getOpportunities();
const mentors = storageService.getMentors();

// 1. Opportunity Matching Evaluation (10 students x 16 opportunities)
const matchStart = performance.now();
const studentTopScores = students.map((s) => {
  const res = matchOpportunitiesWithSkills(s.skills, opportunities, s);
  return { student: s.name, topMatch: res[0]?.title, topScore: res[0]?.matchScore || 0, avgTop3: Math.round(((res[0]?.matchScore || 0) + (res[1]?.matchScore || 0) + (res[2]?.matchScore || 0)) / 3) };
});
const matchLatencyMs = Math.round((performance.now() - matchStart) * 100) / 100;
const avgTop1Match = Math.round(studentTopScores.reduce((a, b) => a + b.topScore, 0) / studentTopScores.length * 10) / 10;

// 2. Team Formation Evaluation (8 multi-domain scenarios)
const scenarios = [
  { name: 'Full-Stack Web', requiredSkills: ['React', 'Node.js', 'SQL', 'UI/UX Design'], teamSize: 3 },
  { name: 'AI/ML Research', requiredSkills: ['Python', 'PyTorch', 'Machine Learning', 'Natural Language Processing'], teamSize: 2 },
  { name: 'Cloud Native Platform', requiredSkills: ['Docker', 'Kubernetes', 'Linux', 'AWS', 'Go'], teamSize: 2 },
  { name: 'Cybersecurity Suite', requiredSkills: ['Cybersecurity', 'Linux', 'Networking', 'Cryptography', 'Python'], teamSize: 2 },
  { name: 'IoT Smart Campus', requiredSkills: ['IoT', 'Embedded Systems', 'C++', 'Arduino', 'Cloud Computing'], teamSize: 2 },
  { name: 'Mobile FinTech', requiredSkills: ['Flutter', 'Dart', 'Firebase', 'UI/UX Design', 'REST APIs'], teamSize: 2 },
  { name: 'Enterprise Data Pipeline', requiredSkills: ['Java', 'Spring Boot', 'Kafka', 'SQL', 'Data Analysis', 'Python'], teamSize: 3 },
  { name: 'AI + Full-Stack Capstone', requiredSkills: ['React', 'Node.js', 'Python', 'PyTorch', 'Docker', 'SQL'], teamSize: 3 }
];

const teamStart = performance.now();
const teamResults = scenarios.map((sc) => {
  const opt = recommendTeam(sc, students);
  // Naive baseline: take first K students in roster order
  const naiveSkills = new Set(students.slice(0, sc.teamSize).flatMap((s) => s.skills.map((x) => x.toLowerCase())));
  const naiveCovered = sc.requiredSkills.filter((r) => naiveSkills.has(r.toLowerCase())).length;
  const naiveCovPct = Math.round((naiveCovered / sc.requiredSkills.length) * 100);
  return {
    scenario: sc.name,
    teamSize: sc.teamSize,
    requiredCount: sc.requiredSkills.length,
    optimizedCoveragePct: opt.coveragePercentage,
    naiveBaselineCoveragePct: naiveCovPct,
    diversityScore: opt.diversityScore,
    teamScore: opt.teamScore
  };
});
const teamLatencyMs = Math.round((performance.now() - teamStart) * 100) / 100;
const avgOptCoverage = Math.round(teamResults.reduce((a, b) => a + b.optimizedCoveragePct, 0) / teamResults.length * 10) / 10;
const avgNaiveCoverage = Math.round(teamResults.reduce((a, b) => a + b.naiveBaselineCoveragePct, 0) / teamResults.length * 10) / 10;

// 3. Mentor Matching Evaluation
const mentorCases = [
  { skills: ['Python', 'PyTorch', 'Natural Language Processing'], domain: 'Artificial Intelligence', expected: 'Dr. Arvind Sharma' },
  { skills: ['Docker', 'Kubernetes', 'AWS'], domain: 'Cloud Computing', expected: 'Prof. Sunita Rao' },
  { skills: ['Cybersecurity', 'Penetration Testing', 'Networking'], domain: 'Cybersecurity', expected: 'Dr. Rajesh Kumar' },
  { skills: ['React', 'Node.js', 'UI/UX Design'], domain: 'Full-Stack Web Systems', expected: 'Er. Priya Nair' }
];
const mentorStart = performance.now();
const mentorHits = mentorCases.filter((c) => matchMentors(c.skills, c.domain, mentors)[0]?.name === c.expected).length;
const mentorLatencyMs = Math.round((performance.now() - mentorStart) * 100) / 100;

// 4. Document Chunking & Keyword Retrieval Latency
const samplePath = path.join(__dirname, '..', '..', 'sample_doc.txt');
const sampleText = fs.existsSync(samplePath) ? fs.readFileSync(samplePath, 'utf-8') : 'Machine learning and natural language processing. '.repeat(20);
const chunkStart = performance.now();
const chunks = knowledgeService.chunkPages([{ pageNumber: 1, text: sampleText }], 400, 50);
const chunkLatencyMs = Math.round((performance.now() - chunkStart) * 100) / 100;

const tempDocId = `eval_${Date.now()}`;
vectorStore.addDocumentChunks(tempDocId, chunks.map((c, i) => ({
  ...c,
  chunkId: `${tempDocId}_c${i + 1}`,
  docName: 'sample_doc.txt',
  termFrequency: knowledgeService.buildTermFrequency(c.text)
})), 'sample_doc.txt');
const retStart = performance.now();
const retHits = knowledgeService.retrieveChunksByKeyword('machine learning natural language processing', 3, [tempDocId]);
const retrievalLatencyMs = Math.round((performance.now() - retStart) * 100) / 100;
vectorStore.removeDocumentChunks(tempDocId);

const report = {
  generatedAt: new Date().toISOString(),
  environment: { nodeVersion: process.version, platform: process.platform },
  dataset: { students: students.length, opportunities: opportunities.length, mentors: mentors.length },
  opportunityMatching: {
    totalBatchLatencyMs: matchLatencyMs,
    avgTop1SkillMatchPct: avgTop1Match,
    details: studentTopScores
  },
  teamFormation: {
    totalBatchLatencyMs: teamLatencyMs,
    avgOptimizedCoveragePct: avgOptCoverage,
    avgNaiveBaselineCoveragePct: avgNaiveCoverage,
    coverageGainPctPoints: Math.round((avgOptCoverage - avgNaiveCoverage) * 10) / 10,
    scenarios: teamResults
  },
  mentorMatching: {
    totalBatchLatencyMs: mentorLatencyMs,
    top1AccuracyPct: Math.round((mentorHits / mentorCases.length) * 100),
    hits: `${mentorHits}/${mentorCases.length}`
  },
  ragLocalPipeline: {
    sampleChunksGenerated: chunks.length,
    chunkingLatencyMs: chunkLatencyMs,
    keywordRetrievalLatencyMs: retrievalLatencyMs,
    retrievedCount: retHits.length
  }
};

const outPath = path.join(__dirname, 'evaluation_report.json');
fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf-8');
console.log(JSON.stringify(report, null, 2));
console.log(`\nSaved empirical evaluation report to ${outPath}`);
