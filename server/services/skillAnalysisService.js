/**
 * Student Profile & NLP Skill Analysis Service (Module 1)
 *
 * Analyzes a student's structured profile + free-text fields (bio, projects, careerGoals)
 * to compute:
 * - Domain affinity strengths across core CS/engineering areas
 * - Implicit skills extracted via NLP from bio/project text not yet tagged
 * - High-demand skill gaps relative to active opportunities
 * - Profile completeness score
 */

const { normalizeSkill, extractSkillsFromText } = require('./nlpService');

const DOMAIN_TAXONOMY = [
  {
    domain: 'Full-Stack Web Systems',
    skills: ['React', 'JavaScript', 'TypeScript', 'Node.js', 'Express', 'SQL', 'HTML', 'CSS', 'REST APIs', 'MongoDB', 'PostgreSQL', 'Git']
  },
  {
    domain: 'Artificial Intelligence & ML',
    skills: ['Python', 'Machine Learning', 'Deep Learning', 'PyTorch', 'TensorFlow', 'Natural Language Processing', 'Scikit-Learn', 'Image Processing', 'Computer Vision', 'OpenCV']
  },
  {
    domain: 'Data Science & Analytics',
    skills: ['Python', 'SQL', 'Data Analysis', 'Pandas', 'Tableau', 'Statistics', 'Scikit-Learn', 'Mathematics']
  },
  {
    domain: 'Cloud & DevOps',
    skills: ['Docker', 'Kubernetes', 'Linux', 'Cloud Computing', 'AWS', 'Go', 'Microservices', 'Git']
  },
  {
    domain: 'Cybersecurity & Networks',
    skills: ['Cybersecurity', 'Linux', 'Networking', 'Cryptography', 'Penetration Testing', 'Python']
  },
  {
    domain: 'IoT & Embedded Systems',
    skills: ['IoT', 'Embedded Systems', 'C', 'C++', 'Arduino', 'Raspberry Pi', 'Sensors', 'MQTT']
  },
  {
    domain: 'Mobile Development',
    skills: ['Flutter', 'Dart', 'Firebase', 'JavaScript', 'UI/UX Design', 'REST APIs']
  },
  {
    domain: 'Algorithms & Backend Engineering',
    skills: ['C++', 'Java', 'Algorithms', 'Data Structures', 'Spring Boot', 'Redis', 'Kafka', 'SQL', 'Mathematics']
  }
];

function analyzeStudentProfile(profile = {}, opportunities = []) {
  const explicitSkills = Array.isArray(profile.skills) ? profile.skills : [];
  const normalizedExplicit = new Set(explicitSkills.map(normalizeSkill).filter(Boolean));

  // NLP extraction from free-text fields
  const freeText = [
    profile.bio || '',
    profile.projects || '',
    profile.careerGoals || '',
    (profile.certifications || []).join(' ')
  ].join(' ');

  const detectedInText = extractSkillsFromText(freeText);
  const suggestedSkillsFromText = detectedInText.filter(
    (s) => !normalizedExplicit.has(normalizeSkill(s))
  );

  // Domain affinity strengths
  const domainStrengths = DOMAIN_TAXONOMY.map((entry) => {
    const matched = entry.skills.filter((s) => normalizedExplicit.has(normalizeSkill(s)));
    const missing = entry.skills.filter((s) => !normalizedExplicit.has(normalizeSkill(s)));
    const affinity = Math.round((matched.length / entry.skills.length) * 100);
    return {
      domain: entry.domain,
      affinityScore: affinity,
      matchedSkills: matched,
      missingSkills: missing.slice(0, 4)
    };
  }).sort((a, b) => b.affinityScore - a.affinityScore);

  const primaryDomains = domainStrengths.filter((d) => d.affinityScore > 0).slice(0, 3);

  // Opportunity-market skill gap analysis (frequency of missing skills across catalog)
  const demandCounts = {};
  opportunities.forEach((opp) => {
    (opp.requiredSkills || []).forEach((reqSkill) => {
      const norm = normalizeSkill(reqSkill);
      if (!normalizedExplicit.has(norm)) {
        if (!demandCounts[norm]) {
          demandCounts[norm] = { skill: reqSkill, count: 0, opportunities: [] };
        }
        demandCounts[norm].count += 1;
        demandCounts[norm].opportunities.push(opp.title);
      }
    });
  });

  const skillGaps = Object.values(demandCounts)
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((item) => ({
      skill: item.skill,
      demandCount: item.count,
      exampleOpportunity: item.opportunities[0] || ''
    }));

  // Profile completeness calculation
  const checks = [
    { field: 'Name & Email', complete: Boolean(profile.name && profile.email) },
    { field: 'Academic Details', complete: Boolean(profile.academicYear && profile.department) },
    { field: 'Technical Skills (3+)', complete: explicitSkills.length >= 3 },
    { field: 'Interests', complete: (profile.interests || []).length > 0 },
    { field: 'Projects / Experience', complete: Boolean(profile.projects && profile.projects.trim().length > 10) },
    { field: 'Soft Skills', complete: (profile.softSkills || []).length > 0 },
    { field: 'Career Goals', complete: Boolean(profile.careerGoals && profile.careerGoals.trim().length > 5) },
    { field: 'Bio', complete: Boolean(profile.bio && profile.bio.trim().length > 10) }
  ];
  const completedCount = checks.filter((c) => c.complete).length;
  const profileCompleteness = Math.round((completedCount / checks.length) * 100);

  return {
    technique: 'NLP Keyword/Alias Extraction + Taxonomy Mapping + Opportunity Demand Frequency',
    totalSkills: explicitSkills.length,
    softSkillsCount: (profile.softSkills || []).length,
    profileCompleteness,
    completenessChecks: checks,
    primaryDomains,
    allDomainStrengths: domainStrengths,
    suggestedSkillsFromText,
    skillGaps,
    topStrengths: primaryDomains.length > 0
      ? `Strongest alignment in ${primaryDomains.map((d) => `${d.domain} (${d.affinityScore}%)`).join(', ')}.`
      : 'Add technical skills to identify your domain strengths.'
  };
}

module.exports = {
  DOMAIN_TAXONOMY,
  analyzeStudentProfile
};
