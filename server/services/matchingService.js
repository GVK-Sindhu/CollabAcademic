/**
 * Opportunity Matching Service
 * 
 * Uses a transparent, deterministic baseline formula:
 * Match Score = (Matched Required Skills / Total Required Skills) * 100
 * 
 * NOTE: This is an honest academic keyword-based baseline designed for the initial
 * prototype milestone. It does NOT claim to use deep semantic embeddings or black-box LLMs.
 */

// Skill alias dictionary to normalize common variations
const SKILL_ALIASES = {
  'js': 'javascript',
  'reactjs': 'react',
  'react.js': 'react',
  'nodejs': 'node.js',
  'node': 'node.js',
  'py': 'python',
  'python3': 'python',
  'cpp': 'c++',
  'cplusplus': 'c++',
  'ml': 'machine learning',
  'ai': 'artificial intelligence',
  'nlp': 'natural language processing',
  'dl': 'deep learning',
  'ui/ux': 'ui/ux design',
  'ui': 'ui/ux design',
  'ux': 'ui/ux design'
};

function normalizeSkill(skill) {
  if (!skill || typeof skill !== 'string') return '';
  const cleaned = skill.trim().toLowerCase();
  return SKILL_ALIASES[cleaned] || cleaned;
}

/**
 * Matches a list of student skills against opportunities
 * @param {Array<string>} studentSkills - Student's current skills
 * @param {Array<Object>} opportunities - List of academic opportunities
 * @returns {Array<Object>} Opportunities augmented with match metrics and explanations
 */
function matchOpportunitiesWithSkills(studentSkills = [], opportunities = []) {
  const normalizedStudentSkills = new Set(
    (studentSkills || []).map(normalizeSkill).filter(Boolean)
  );

  return opportunities.map((opp) => {
    const rawRequired = opp.requiredSkills || [];

    if (rawRequired.length === 0) {
      return {
        ...opp,
        matchScore: 100,
        matchedSkills: [],
        missingSkills: [],
        totalRequired: 0,
        formula: '100% (Open eligibility - no strict technical prerequisite skills)',
        explanation: 'Open eligibility: No specific technical skills are strictly required.'
      };
    }

    const matchedSkills = [];
    const missingSkills = [];

    rawRequired.forEach((reqSkill) => {
      const normalizedReq = normalizeSkill(reqSkill);
      if (normalizedStudentSkills.has(normalizedReq)) {
        matchedSkills.push(reqSkill);
      } else {
        missingSkills.push(reqSkill);
      }
    });

    const matchScore = Math.round((matchedSkills.length / rawRequired.length) * 100);

    let explanation = '';
    if (matchScore === 100) {
      explanation = `Complete match: You meet all ${rawRequired.length} required skill(s) for this opportunity.`;
    } else if (matchScore >= 50) {
      explanation = `Strong partial match: You possess ${matchedSkills.length} of ${rawRequired.length} required skill(s). Recommended to review missing skill(s): ${missingSkills.join(', ')}.`;
    } else if (matchScore > 0) {
      explanation = `Basic alignment: You meet ${matchedSkills.length} of ${rawRequired.length} required skill(s). High skill gap identified in: ${missingSkills.join(', ')}.`;
    } else {
      explanation = `No current skill overlap: Requires skills (${missingSkills.join(', ')}) not found in your current profile.`;
    }

    return {
      ...opp,
      matchScore,
      matchedSkills,
      missingSkills,
      totalRequired: rawRequired.length,
      formula: `Matched ${matchedSkills.length} / ${rawRequired.length} required skills = ${matchScore}%`,
      explanation
    };
  }).sort((a, b) => b.matchScore - a.matchScore || a.title.localeCompare(b.title));
}

module.exports = {
  normalizeSkill,
  matchOpportunitiesWithSkills
};
