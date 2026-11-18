/**
 * Mentor Matching Service
 * 
 * Ranks demonstration faculty & industry mentors against a project's
 * required skills and academic domains.
 */

const { normalizeSkill } = require('./matchingService');

/**
 * Matches and ranks mentors against required project skills and domain
 * @param {Array<string>} projectSkills - Technical skills required by the project
 * @param {string} [projectDomain] - Optional project domain (e.g. AI, Cloud, Security)
 * @param {Array<Object>} mentorsPool - List of demonstration mentor profiles
 * @returns {Array<Object>} Ranked mentors with matching expertise and explanation
 */
function matchMentors(projectSkills = [], projectDomain = '', mentorsPool = []) {
  const normalizedProjectSkills = new Set(
    (projectSkills || []).map(normalizeSkill).filter(Boolean)
  );
  const normalizedDomain = (projectDomain || '').toLowerCase();

  return mentorsPool.map((mentor) => {
    const mentorExpertise = mentor.expertise || [];
    const matchedExpertise = [];

    mentorExpertise.forEach((skill) => {
      const normalizedSkill = normalizeSkill(skill);
      if (normalizedProjectSkills.has(normalizedSkill)) {
        matchedExpertise.push(skill);
      }
    });

    // Domain overlap
    let domainBonus = 0;
    const matchingDomains = (mentor.domains || []).filter((d) => {
      const lowerD = d.toLowerCase();
      return (
        normalizedDomain &&
        (lowerD.includes(normalizedDomain) || normalizedDomain.includes(lowerD))
      );
    });

    if (matchingDomains.length > 0) {
      domainBonus = 20;
    }

    const skillScore = normalizedProjectSkills.size > 0
      ? Math.round((matchedExpertise.length / normalizedProjectSkills.size) * 100)
      : 50;

    const compositeScore = Math.min(100, skillScore + domainBonus);

    let explanation = '';
    if (matchedExpertise.length > 0) {
      explanation = `Demonstrates direct research & engineering expertise in: ${matchedExpertise.join(', ')}.`;
    } else if (matchingDomains.length > 0) {
      explanation = `Domain alignment with project theme: ${matchingDomains.join(', ')}.`;
    } else {
      explanation = 'General engineering and capstone architecture mentorship capacity.';
    }

    return {
      ...mentor,
      matchScore: compositeScore,
      matchedExpertise,
      matchingDomains,
      explanation
    };
  }).sort((a, b) => b.matchScore - a.matchScore || a.name.localeCompare(b.name));
}

module.exports = {
  matchMentors
};
