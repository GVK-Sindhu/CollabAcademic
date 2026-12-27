/**
 * Intelligent Mentor Matching Service (Module 4)
 *
 * Ranks faculty and industry mentors against project requirements, team interests,
 * and identified skill gaps using:
 * - Direct expertise skill overlap
 * - Skill-gap coverage bonus (for skills missing from the student team)
 * - Local TF-IDF cosine similarity between project context and mentor profile
 * - Research domain alignment
 */

const { normalizeSkill, batchTfIdfSimilarity } = require('./nlpService');

function matchMentors(projectSkills = [], projectDomain = '', mentorsPool = [], options = {}) {
  const { projectDescription = '', skillGaps = [] } = options;

  const normalizedProjectSkills = new Set(
    (projectSkills || []).map(normalizeSkill).filter(Boolean)
  );
  const normalizedGaps = new Set(
    (skillGaps || []).map(normalizeSkill).filter(Boolean)
  );
  const normalizedDomain = (projectDomain || '').toLowerCase().trim();

  const queryText = [projectDomain, projectDescription, (projectSkills || []).join(' '), (skillGaps || []).join(' ')].filter(Boolean).join('. ');
  const mentorTexts = mentorsPool.map((m) => [
    m.designation || '',
    m.department || '',
    (m.domains || []).join(' '),
    (m.expertise || []).join(' '),
    (m.researchInterests || []).join(' '),
    m.bio || ''
  ].join('. '));
  const tfidfScores = queryText.trim() ? batchTfIdfSimilarity(queryText, mentorTexts) : mentorsPool.map(() => 0);

  return mentorsPool.map((mentor, idx) => {
    const mentorExpertise = mentor.expertise || [];
    const matchedExpertise = [];
    const gapExpertise = [];

    mentorExpertise.forEach((skill) => {
      const norm = normalizeSkill(skill);
      if (normalizedProjectSkills.has(norm)) {
        matchedExpertise.push(skill);
      }
      if (normalizedGaps.has(norm)) {
        gapExpertise.push(skill);
      }
    });

    const matchingDomains = (mentor.domains || []).filter((d) => {
      const lowerD = d.toLowerCase();
      return normalizedDomain && (lowerD.includes(normalizedDomain) || normalizedDomain.includes(lowerD));
    });

    const skillScore = normalizedProjectSkills.size > 0
      ? Math.round((matchedExpertise.length / normalizedProjectSkills.size) * 100)
      : 50;
    const domainBonus = matchingDomains.length > 0 ? 20 : 0;
    const gapBonus = gapExpertise.length > 0 ? Math.min(20, gapExpertise.length * 10) : 0;
    const tfidfScore = Math.round((tfidfScores[idx] || 0) * 100);

    // Composite score preserving strong ranking for direct expertise + domain match
    const compositeScore = Math.min(100, Math.round(
      normalizedProjectSkills.size > 0
        ? (0.65 * skillScore + 0.35 * tfidfScore + domainBonus + gapBonus)
        : (0.60 * tfidfScore + domainBonus + 30)
    ));

    const reasons = [];
    if (matchedExpertise.length > 0) {
      reasons.push(`Direct expertise in: ${matchedExpertise.join(', ')}.`);
    }
    if (gapExpertise.length > 0) {
      reasons.push(`Covers team skill gap(s): ${gapExpertise.join(', ')}.`);
    }
    if (matchingDomains.length > 0) {
      reasons.push(`Domain alignment: ${matchingDomains.join(', ')}.`);
    }
    if (reasons.length === 0) {
      reasons.push('General engineering and capstone architecture mentorship capacity.');
    }

    return {
      ...mentor,
      matchScore: compositeScore,
      skillScore,
      tfidfScore,
      matchedExpertise,
      gapExpertise,
      matchingDomains,
      explanation: reasons.join(' ')
    };
  }).sort((a, b) => b.matchScore - a.matchScore || a.name.localeCompare(b.name));
}

module.exports = {
  matchMentors
};
