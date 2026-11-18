/**
 * Greedy Skill-Coverage Team Recommendation Service
 * 
 * Algorithm:
 * 1. Takes project requirements (required skills, desired team size, preferred roles).
 * 2. Iteratively selects distinct candidates from the student pool who maximize
 *    the coverage of currently uncovered project skills.
 * 3. Applies secondary weighting for preferred role alignment and weekly availability.
 * 4. Strictly guarantees distinct students and respects requested team size.
 * 5. Returns selection explanations, covered skills, and remaining skill gaps.
 */

const { normalizeSkill } = require('./matchingService');

function getAvailabilityWeight(availabilityStr = '') {
  const text = availabilityStr.toLowerCase();
  if (text.includes('20+')) return 6;
  if (text.includes('15-20')) return 4;
  if (text.includes('10-15')) return 2;
  return 1;
}

/**
 * Recommends an optimal team for a given project specification
 * @param {Object} requirements - Project requirements
 * @param {Array<string>} requirements.requiredSkills - List of required technical skills
 * @param {number} requirements.teamSize - Desired team size (e.g. 2, 3, 4)
 * @param {Array<string>|string} [requirements.preferredRoles] - Preferred student roles
 * @param {string} [requirements.minAvailability] - Optional availability threshold
 * @param {Array<Object>} candidatesPool - Available student profiles
 * @returns {Object} Recommendation result with team members and coverage details
 */
function recommendTeam(requirements, candidatesPool = []) {
  if (!candidatesPool || candidatesPool.length === 0) {
    return {
      success: false,
      error: 'Candidate pool is empty. No student profiles available.'
    };
  }

  const rawSkills = Array.isArray(requirements.requiredSkills)
    ? requirements.requiredSkills.filter(Boolean)
    : [];

  if (rawSkills.length === 0) {
    return {
      success: false,
      error: 'Please provide at least one required skill for team formation.'
    };
  }

  const targetTeamSize = Math.max(1, Math.min(parseInt(requirements.teamSize, 10) || 3, candidatesPool.length));

  const preferredRoles = Array.isArray(requirements.preferredRoles)
    ? requirements.preferredRoles.map((r) => r.toLowerCase().trim())
    : requirements.preferredRoles
    ? [requirements.preferredRoles.toLowerCase().trim()]
    : [];

  // Map normalized skills back to canonical representation
  const skillDisplayMap = new Map();
  rawSkills.forEach((s) => {
    skillDisplayMap.set(normalizeSkill(s), s.trim());
  });

  const allRequiredNormalized = new Set(Array.from(skillDisplayMap.keys()));
  const uncoveredSkills = new Set(allRequiredNormalized);

  // Deep clone candidates to avoid mutating seed data
  let availableCandidates = candidatesPool.map((candidate) => {
    const studentNormalizedSkills = new Set(
      (candidate.skills || []).map(normalizeSkill).filter(Boolean)
    );
    return {
      ...candidate,
      normalizedSkills: studentNormalizedSkills
    };
  });

  const selectedTeam = [];
  const selectionLogs = [];

  for (let iteration = 1; iteration <= targetTeamSize; iteration++) {
    if (availableCandidates.length === 0) break;

    let bestCandidate = null;
    let bestCandidateIndex = -1;
    let highestScore = -Infinity;
    let bestNewSkillsCovered = [];

    availableCandidates.forEach((candidate, index) => {
      // 1. Calculate how many UNCOVERED skills this candidate provides
      const newSkillsForThisRound = [];
      uncoveredSkills.forEach((skill) => {
        if (candidate.normalizedSkills.has(skill)) {
          newSkillsForThisRound.push(skill);
        }
      });

      // 2. Primary metric: new skill coverage (heavily weighted)
      const primaryCoverageScore = newSkillsForThisRound.length * 100;

      // 3. Secondary metric: overall skill relevance to project
      let totalOverlapCount = 0;
      allRequiredNormalized.forEach((skill) => {
        if (candidate.normalizedSkills.has(skill)) {
          totalOverlapCount++;
        }
      });
      const secondarySkillScore = totalOverlapCount * 10;

      // 4. Role alignment bonus
      let roleBonus = 0;
      if (preferredRoles.length > 0 && candidate.preferredRole) {
        const candidateRole = candidate.preferredRole.toLowerCase();
        if (preferredRoles.some((r) => candidateRole.includes(r) || r.includes(candidateRole))) {
          roleBonus = 35;
        }
      }

      // 5. Project domain synergy (title / description keyword alignment)
      const projectContext = `${requirements.title || ''} ${requirements.description || ''}`.toLowerCase();
      let contextBonus = 0;
      if (projectContext) {
        (candidate.skills || []).forEach((sk) => {
          if (sk && projectContext.includes(sk.toLowerCase())) {
            contextBonus += 15;
          }
        });
        if (candidate.preferredRole && projectContext.includes(candidate.preferredRole.toLowerCase())) {
          contextBonus += 20;
        }
      }

      // 6. Availability weight
      const availScore = getAvailabilityWeight(candidate.availability);

      // Composite score
      const compositeScore = primaryCoverageScore + secondarySkillScore + roleBonus + contextBonus + availScore;

      if (compositeScore > highestScore) {
        highestScore = compositeScore;
        bestCandidate = candidate;
        bestCandidateIndex = index;
        bestNewSkillsCovered = newSkillsForThisRound;
      }
    });

    if (bestCandidate && bestCandidateIndex !== -1) {
      // Remove candidate from available pool to guarantee DISTINCT members
      availableCandidates.splice(bestCandidateIndex, 1);

      // Map covered skills to display names
      const displayNewSkills = bestNewSkillsCovered.map((s) => skillDisplayMap.get(s) || s);

      // Update remaining uncovered skills
      bestNewSkillsCovered.forEach((s) => uncoveredSkills.delete(s));

      // Build specific selection explanation
      let reason = '';
      if (displayNewSkills.length > 0) {
        reason = `Selected in Step ${iteration} for direct coverage of ${displayNewSkills.length} required skill(s): ${displayNewSkills.join(', ')}.`;
      } else {
        reason = `Selected in Step ${iteration} for role synergy (${bestCandidate.preferredRole}) and high availability (${bestCandidate.availability}).`;
      }

      // Calculate skills candidate brings for this specific project
      const matchingSkillsForProject = [];
      allRequiredNormalized.forEach((skill) => {
        if (bestCandidate.normalizedSkills.has(skill)) {
          matchingSkillsForProject.push(skillDisplayMap.get(skill) || skill);
        }
      });

      const { normalizedSkills, ...cleanCandidate } = bestCandidate;

      selectedTeam.push({
        ...cleanCandidate,
        selectionStep: iteration,
        selectionReason: reason,
        matchingSkillsForProject,
        newlyCoveredInThisStep: displayNewSkills
      });

      selectionLogs.push(reason);
    }
  }

  // Calculate final coverage statistics
  const coveredSkillsList = [];
  const remainingUncoveredList = [];

  allRequiredNormalized.forEach((skill) => {
    const displayName = skillDisplayMap.get(skill) || skill;
    if (uncoveredSkills.has(skill)) {
      remainingUncoveredList.push(displayName);
    } else {
      coveredSkillsList.push(displayName);
    }
  });

  const coveragePercentage = Math.round(
    (coveredSkillsList.length / rawSkills.length) * 100
  );

  return {
    success: true,
    teamSize: selectedTeam.length,
    requestedTeamSize: targetTeamSize,
    totalRequiredSkills: rawSkills.length,
    coveredSkills: coveredSkillsList,
    uncoveredSkills: remainingUncoveredList,
    coveragePercentage,
    recommendedTeam: selectedTeam,
    algorithm: 'Greedy Skill-Coverage Heuristic with Role Alignment and Availability Weighting',
    summaryExplanation: `Formed a team of ${selectedTeam.length} distinct students covering ${coveredSkillsList.length} of ${rawSkills.length} project skills (${coveragePercentage}% coverage).`
  };
}

module.exports = {
  recommendTeam
};
