/**
 * Intelligent Complementary-Skill Team Formation Service (Module 3)
 *
 * Optimization heuristic:
 * 1. Iteratively selects DISTINCT candidates maximizing uncovered project skills.
 * 2. Applies a redundancy penalty for overlapping already-covered skills when uncovered
 *    skills still remain, promoting true skill complementarity.
 * 3. Integrates local TF-IDF domain alignment between project description and candidate profile.
 * 4. Factors in preferred role alignment and weekly availability.
 * 5. Returns composite Team Score, skill coverage matrix, diversity score, and clear explanations.
 */

const { normalizeSkill, batchTfIdfSimilarity } = require('./nlpService');

function getAvailabilityWeight(availabilityStr = '') {
  const text = String(availabilityStr).toLowerCase();
  if (text.includes('20+')) return 6;
  if (text.includes('15-20')) return 4;
  if (text.includes('10-15')) return 2;
  return 1;
}

function getAvailabilityScoreNorm(availabilityStr = '') {
  return getAvailabilityWeight(availabilityStr) / 6;
}

function recommendTeam(requirements, candidatesPool = []) {
  if (!candidatesPool || candidatesPool.length === 0) {
    return {
      success: false,
      error: 'Candidate pool is empty. No student profiles available.'
    };
  }

  const rawSkills = Array.isArray(requirements.requiredSkills)
    ? requirements.requiredSkills.map((s) => String(s).trim()).filter(Boolean)
    : [];

  if (rawSkills.length === 0) {
    return {
      success: false,
      error: 'Please provide at least one required skill for team formation.'
    };
  }

  const targetTeamSize = Math.max(
    1,
    Math.min(parseInt(requirements.teamSize, 10) || 3, candidatesPool.length)
  );

  const preferredRoles = Array.isArray(requirements.preferredRoles)
    ? requirements.preferredRoles.map((r) => String(r).toLowerCase().trim()).filter(Boolean)
    : requirements.preferredRoles
    ? [String(requirements.preferredRoles).toLowerCase().trim()]
    : [];

  // Map normalized skills back to display names
  const skillDisplayMap = new Map();
  rawSkills.forEach((s) => {
    skillDisplayMap.set(normalizeSkill(s), s);
  });

  const allRequiredNormalized = new Set(Array.from(skillDisplayMap.keys()));
  const uncoveredSkills = new Set(allRequiredNormalized);

  // Precompute local TF-IDF domain alignment for each candidate vs project context
  const projectText = `${requirements.title || ''} ${requirements.description || ''} ${rawSkills.join(' ')}`;
  const candidateTexts = candidatesPool.map((c) => [
    c.preferredRole || '',
    c.bio || '',
    (c.skills || []).join(' '),
    (c.interests || []).join(' ')
  ].join(' '));
  const tfidfAlignments = batchTfIdfSimilarity(projectText, candidateTexts);

  // Clone candidates with normalized skills and domain alignment
  let availableCandidates = candidatesPool.map((candidate, idx) => ({
    ...candidate,
    normalizedSkills: new Set((candidate.skills || []).map(normalizeSkill).filter(Boolean)),
    domainAlignment: tfidfAlignments[idx] || 0
  }));

  const selectedTeam = [];
  const selectionLogs = [];

  for (let iteration = 1; iteration <= targetTeamSize; iteration++) {
    if (availableCandidates.length === 0) break;

    let bestCandidate = null;
    let bestCandidateIndex = -1;
    let highestScore = -Infinity;
    let bestNewSkills = [];
    let bestRedundantSkills = [];

    availableCandidates.forEach((candidate, index) => {
      const newSkills = [];
      const alreadyCoveredOverlap = [];

      allRequiredNormalized.forEach((skill) => {
        if (candidate.normalizedSkills.has(skill)) {
          if (uncoveredSkills.has(skill)) {
            newSkills.push(skill);
          } else {
            alreadyCoveredOverlap.push(skill);
          }
        }
      });

      // 1. Primary metric: newly uncovered required skills
      const primaryCoverageScore = newSkills.length * 100;

      // 2. Redundancy penalty when uncovered skills remain (encourages complementarity)
      const redundancyPenalty = uncoveredSkills.size > 0 ? alreadyCoveredOverlap.length * 18 : 0;

      // 3. Individual skill relevance
      const totalOverlapCount = newSkills.length + alreadyCoveredOverlap.length;
      const relevanceScore = totalOverlapCount * 10;

      // 4. Role alignment bonus
      let roleBonus = 0;
      if (preferredRoles.length > 0 && candidate.preferredRole) {
        const candidateRole = candidate.preferredRole.toLowerCase();
        if (preferredRoles.some((r) => candidateRole.includes(r) || r.includes(candidateRole))) {
          roleBonus = 35;
        }
      }

      // 5. TF-IDF project-domain alignment bonus
      const domainScore = candidate.domainAlignment * 40;

      // 6. Availability weight
      const availScore = getAvailabilityWeight(candidate.availability);

      const compositeScore = primaryCoverageScore + relevanceScore + roleBonus + domainScore + availScore - redundancyPenalty;

      if (compositeScore > highestScore) {
        highestScore = compositeScore;
        bestCandidate = candidate;
        bestCandidateIndex = index;
        bestNewSkills = newSkills;
        bestRedundantSkills = alreadyCoveredOverlap;
      }
    });

    if (bestCandidate && bestCandidateIndex !== -1) {
      availableCandidates.splice(bestCandidateIndex, 1);

      const displayNewSkills = bestNewSkills.map((s) => skillDisplayMap.get(s) || s);
      const displayRedundant = bestRedundantSkills.map((s) => skillDisplayMap.get(s) || s);
      bestNewSkills.forEach((s) => uncoveredSkills.delete(s));

      const matchingSkillsForProject = [];
      allRequiredNormalized.forEach((skill) => {
        if (bestCandidate.normalizedSkills.has(skill)) {
          matchingSkillsForProject.push(skillDisplayMap.get(skill) || skill);
        }
      });

      let reason = '';
      if (displayNewSkills.length > 0) {
        reason = `Step ${iteration}: Covers ${displayNewSkills.length} uncovered skill(s) — ${displayNewSkills.join(', ')}.`;
        if (displayRedundant.length > 0) {
          reason += ` (Also overlaps on: ${displayRedundant.join(', ')}.)`;
        }
      } else {
        reason = `Step ${iteration}: Selected for complementary role (${bestCandidate.preferredRole}), ${Math.round(bestCandidate.domainAlignment * 100)}% domain alignment, and ${bestCandidate.availability} availability.`;
      }

      const { normalizedSkills, domainAlignment, ...cleanCandidate } = bestCandidate;

      selectedTeam.push({
        ...cleanCandidate,
        selectionStep: iteration,
        selectionReason: reason,
        matchingSkillsForProject,
        newlyCoveredInThisStep: displayNewSkills,
        redundantSkills: displayRedundant,
        domainAlignmentScore: Math.round(domainAlignment * 100)
      });

      selectionLogs.push(reason);
    }
  }

  // Final coverage statistics & skill matrix
  const coveredSkillsList = [];
  const remainingUncoveredList = [];
  const skillMatrix = [];

  allRequiredNormalized.forEach((skill) => {
    const displayName = skillDisplayMap.get(skill) || skill;
    const coveredBy = selectedTeam
      .filter((m) => (m.skills || []).map(normalizeSkill).includes(skill))
      .map((m) => m.name);

    skillMatrix.push({
      skill: displayName,
      covered: coveredBy.length > 0,
      coveredBy
    });

    if (uncoveredSkills.has(skill)) {
      remainingUncoveredList.push(displayName);
    } else {
      coveredSkillsList.push(displayName);
    }
  });

  const coverageRatio = allRequiredNormalized.size > 0
    ? coveredSkillsList.length / allRequiredNormalized.size
    : 0;
  const coveragePercentage = Math.round(coverageRatio * 100);

  // Diversity score = unique skills across team / total skill instances
  const allTeamSkills = selectedTeam.flatMap((m) => (m.skills || []).map(normalizeSkill));
  const uniqueTeamSkills = new Set(allTeamSkills);
  const diversityRatio = allTeamSkills.length > 0 ? uniqueTeamSkills.size / allTeamSkills.length : 0;
  const diversityScore = Math.round(diversityRatio * 100);

  // Average individual relevance & domain alignment
  const avgRelevance = selectedTeam.length > 0
    ? selectedTeam.reduce((sum, m) => sum + (m.matchingSkillsForProject.length / allRequiredNormalized.size), 0) / selectedTeam.length
    : 0;
  const avgDomain = selectedTeam.length > 0
    ? selectedTeam.reduce((sum, m) => sum + (m.domainAlignmentScore / 100), 0) / selectedTeam.length
    : 0;
  const avgAvail = selectedTeam.length > 0
    ? selectedTeam.reduce((sum, m) => sum + getAvailabilityScoreNorm(m.availability), 0) / selectedTeam.length
    : 0;

  // Composite weighted Team Score (0 - 100)
  const teamScore = Math.min(
    100,
    Math.round(
      (0.45 * coverageRatio +
       0.20 * diversityRatio +
       0.15 * Math.min(1, avgRelevance * 1.5) +
       0.10 * avgDomain +
       0.10 * avgAvail) * 100
    )
  );

  return {
    success: true,
    teamSize: selectedTeam.length,
    requestedTeamSize: targetTeamSize,
    totalRequiredSkills: allRequiredNormalized.size,
    coveredSkills: coveredSkillsList,
    uncoveredSkills: remainingUncoveredList,
    coveragePercentage,
    diversityScore,
    teamScore,
    scoreBreakdown: {
      coverage: coveragePercentage,
      diversity: diversityScore,
      relevance: Math.round(Math.min(1, avgRelevance * 1.5) * 100),
      domainAlignment: Math.round(avgDomain * 100),
      availability: Math.round(avgAvail * 100),
      formula: '0.45*Coverage + 0.20*Diversity + 0.15*Relevance + 0.10*Domain + 0.10*Availability'
    },
    skillMatrix,
    recommendedTeam: selectedTeam,
    algorithm: 'Greedy Complementary Skill-Coverage Optimization with Redundancy Penalty & TF-IDF Domain Alignment',
    summaryExplanation: `Formed a team of ${selectedTeam.length} distinct student(s) achieving ${coveragePercentage}% skill coverage (${coveredSkillsList.length}/${allRequiredNormalized.size} skills), ${diversityScore}% skill diversity, and overall Team Score of ${teamScore}/100.`
  };
}

module.exports = {
  recommendTeam
};
