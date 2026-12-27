/**
 * Opportunity Matching Service (Module 2)
 *
 * Implements a transparent 3-tier matching architecture:
 *
 * 1. RULE-BASED ELIGIBILITY CHECKER:
 *    Evaluates academic year and CGPA constraints against opportunity criteria.
 *
 * 2. LOCAL NLP BASELINE (always available, zero API cost):
 *    - Skill coverage = (Matched Required Skills / Total Required Skills)
 *    - Local TF-IDF cosine similarity between student profile text & opportunity text
 *    - Interest/domain overlap score
 *    Combined locally when profile context is present.
 *
 * 3. HYBRID SEMANTIC + SKILL MATCHING (when OpenAI API key is configured & healthy):
 *    Hybrid Score = w_sem × Semantic Similarity + w_skill × Skill Coverage
 *    Weights loaded from Admin system settings (default 0.60 / 0.40).
 *    Automatically falls back to Local TF-IDF Hybrid if API is unavailable/fails.
 */

const { normalizeSkill, batchTfIdfSimilarity } = require('./nlpService');
const { computeSemanticSimilarity, isApiAvailable } = require('./knowledgeService');
const storageService = require('./storageService');

function parseAcademicYearNumber(yearStr = '') {
  const text = String(yearStr).toLowerCase();
  if (text.includes('m.tech') || text.includes('postgrad') || text.includes('master')) return 5;
  const match = text.match(/([1-4])/);
  return match ? parseInt(match[1], 10) : 0;
}

/**
 * Rule-based eligibility verification
 */
function checkEligibility(studentProfile = null, opportunity = {}) {
  const checks = [];
  if (!studentProfile) {
    return {
      status: 'Check Required',
      eligible: true,
      summary: opportunity.eligibility || 'Verify eligibility criteria on application portal.',
      checks
    };
  }

  let eligible = true;
  let uncertain = false;

  const minYear = Number(opportunity.minYear || 0);
  if (minYear > 1) {
    const studentYear = parseAcademicYearNumber(studentProfile.academicYear);
    if (studentYear === 0) {
      uncertain = true;
      checks.push({ criterion: `Year >= ${minYear}`, passed: null, note: 'Academic year not specified in profile' });
    } else if (studentYear >= minYear) {
      checks.push({ criterion: `Year >= ${minYear}`, passed: true, note: `Your year (${studentProfile.academicYear}) meets requirement` });
    } else {
      eligible = false;
      checks.push({ criterion: `Year >= ${minYear}`, passed: false, note: `Requires year ${minYear}+; profile lists ${studentProfile.academicYear}` });
    }
  }

  const minCgpa = Number(opportunity.minCgpa || 0);
  if (minCgpa > 0) {
    const cgpa = parseFloat(studentProfile.cgpa);
    if (isNaN(cgpa) || cgpa <= 0) {
      uncertain = true;
      checks.push({ criterion: `CGPA >= ${minCgpa}`, passed: null, note: 'CGPA not provided in profile' });
    } else if (cgpa >= minCgpa) {
      checks.push({ criterion: `CGPA >= ${minCgpa}`, passed: true, note: `Your CGPA (${cgpa}) meets requirement` });
    } else {
      eligible = false;
      checks.push({ criterion: `CGPA >= ${minCgpa}`, passed: false, note: `Requires CGPA ${minCgpa}+; profile lists ${cgpa}` });
    }
  }

  const status = !eligible ? 'Not Eligible' : uncertain ? 'Check Required' : 'Eligible';
  const summary = !eligible
    ? checks.filter((c) => c.passed === false).map((c) => c.note).join('; ')
    : uncertain
    ? checks.filter((c) => c.passed === null).map((c) => c.note).join('; ')
    : 'Meets configured academic eligibility rules.';

  return { status, eligible, summary, checks };
}

function buildProfileText(profile = {}) {
  return [
    profile.bio || '',
    profile.skills?.length ? `Skills: ${profile.skills.join(', ')}` : '',
    profile.interests?.length ? `Interests: ${profile.interests.join(', ')}` : '',
    profile.preferredDomains?.length ? `Domains: ${profile.preferredDomains.join(', ')}` : '',
    profile.projects || '',
    profile.careerGoals || '',
    profile.preferredRole ? `Role: ${profile.preferredRole}` : ''
  ].filter(Boolean).join('. ');
}

function buildOpportunityText(opp = {}) {
  return [
    opp.title || '',
    opp.category || '',
    opp.domain || '',
    opp.organization || '',
    opp.description || '',
    opp.requiredSkills?.length ? `Required skills: ${opp.requiredSkills.join(', ')}` : ''
  ].filter(Boolean).join('. ');
}

/**
 * BASELINE: Matches student skills (and optional profile text via TF-IDF) against opportunities
 */
function matchOpportunitiesWithSkills(studentSkills = [], opportunities = [], studentProfile = null) {
  const normalizedStudentSkills = new Set(
    (studentSkills || []).map(normalizeSkill).filter(Boolean)
  );

  // Compute genuine local TF-IDF cosine similarity when profile context is available
  let tfidfScores = null;
  if (studentProfile) {
    const profileText = buildProfileText({ ...studentProfile, skills: studentSkills });
    const oppTexts = opportunities.map(buildOpportunityText);
    tfidfScores = batchTfIdfSimilarity(profileText, oppTexts);
  }

  return opportunities.map((opp, idx) => {
    const rawRequired = opp.requiredSkills || [];
    const matchedSkills = [];
    const missingSkills = [];

    rawRequired.forEach((reqSkill) => {
      if (normalizedStudentSkills.has(normalizeSkill(reqSkill))) {
        matchedSkills.push(reqSkill);
      } else {
        missingSkills.push(reqSkill);
      }
    });

    const skillScore = rawRequired.length === 0
      ? 100
      : Math.round((matchedSkills.length / rawRequired.length) * 100);

    // Domain / interest alignment bonus for explanation
    const interestTokens = new Set(
      [...(studentProfile?.interests || []), ...(studentProfile?.preferredDomains || [])]
        .map((s) => s.toLowerCase())
    );
    const oppDomainLower = (opp.domain || '').toLowerCase();
    const domainMatched = Array.from(interestTokens).some(
      (i) => oppDomainLower && (oppDomainLower.includes(i) || i.includes(oppDomainLower))
    );

    const tfidfPct = tfidfScores ? Math.round(tfidfScores[idx] * 100) : null;
    const eligibilityInfo = checkEligibility(studentProfile, opp);

    // Primary score: pure skill coverage (preserves exact baseline formula for unit tests)
    // When full studentProfile is passed in hybrid fallback, caller blends TF-IDF explicitly.
    const matchScore = skillScore;

    let explanation = '';
    if (rawRequired.length === 0) {
      explanation = 'Open eligibility: No specific technical skills are strictly required.';
    } else if (matchScore === 100) {
      explanation = `Complete skill match: You meet all ${rawRequired.length} required skill(s).`;
    } else if (matchScore >= 50) {
      explanation = `Strong match: ${matchedSkills.length}/${rawRequired.length} required skills matched. Skill gap: ${missingSkills.join(', ')}.`;
    } else if (matchScore > 0) {
      explanation = `Partial alignment: ${matchedSkills.length}/${rawRequired.length} required skills matched. Consider building: ${missingSkills.join(', ')}.`;
    } else {
      explanation = `No direct skill overlap. Required: ${missingSkills.join(', ')}.`;
    }
    if (domainMatched) explanation += ` Aligns with your domain interest (${opp.domain}).`;

    return {
      ...opp,
      matchScore,
      skillScore,
      tfidfScore: tfidfPct,
      domainMatched,
      eligibilityInfo,
      matchedSkills,
      missingSkills,
      totalRequired: rawRequired.length,
      matchingMode: 'skill-baseline',
      formula: rawRequired.length === 0
        ? '100% (Open eligibility)'
        : `Matched ${matchedSkills.length} / ${rawRequired.length} required skills = ${skillScore}%`,
      explanation
    };
  }).sort((a, b) => b.matchScore - a.matchScore || a.title.localeCompare(b.title));
}

/**
 * HYBRID: Combines semantic similarity (OpenAI embeddings OR local TF-IDF fallback)
 * with skill coverage using configurable admin weights.
 */
async function matchOpportunitiesHybrid(studentProfile = {}, opportunities = []) {
  const settings = storageService.getSettings ? storageService.getSettings() : {};
  const semWeight = Number.isFinite(settings.hybridSemanticWeight) ? settings.hybridSemanticWeight : 0.6;
  const skillWeight = Number.isFinite(settings.hybridSkillWeight) ? settings.hybridSkillWeight : 0.4;

  // Step 1: Always compute local baseline + TF-IDF + eligibility (never fails)
  const baselineResults = matchOpportunitiesWithSkills(
    studentProfile.skills || [],
    opportunities,
    studentProfile
  );

  // Local TF-IDF hybrid helper
  const buildTfIdfHybrid = (reason) => baselineResults.map((opp) => {
    const tfidfNorm = (opp.tfidfScore || 0) / 100;
    const skillNorm = opp.skillScore / 100;
    const domainBoost = opp.domainMatched ? 0.08 : 0;
    const combined = Math.min(1, 0.35 * tfidfNorm + 0.65 * skillNorm + domainBoost);
    const hybridScore = Math.round(combined * 100);
    return {
      ...opp,
      semanticScore: opp.tfidfScore,
      hybridScore,
      matchScore: hybridScore,
      hybridAvailable: false,
      matchingMode: 'tfidf-hybrid',
      hybridNote: reason
    };
  }).sort((a, b) => b.matchScore - a.matchScore || a.title.localeCompare(b.title));

  if (!isApiAvailable()) {
    return buildTfIdfHybrid('Using local TF-IDF cosine similarity + skill coverage (no OpenAI API key).');
  }

  // Step 2: Attempt OpenAI embedding-based semantic scoring
  const profileText = buildProfileText(studentProfile);
  let apiFailedReason = null;

  const hybridResults = [];
  for (const opp of baselineResults) {
    if (apiFailedReason) {
      // Short-circuit remaining calls after auth/quota failure
      const tfidfNorm = (opp.tfidfScore || 0) / 100;
      const skillNorm = opp.skillScore / 100;
      const fallbackScore = Math.min(100, Math.round((0.35 * tfidfNorm + 0.65 * skillNorm + (opp.domainMatched ? 0.08 : 0)) * 100));
      hybridResults.push({
        ...opp,
        semanticScore: opp.tfidfScore,
        hybridScore: fallbackScore,
        matchScore: fallbackScore,
        hybridAvailable: false,
        matchingMode: 'tfidf-hybrid',
        hybridNote: apiFailedReason
      });
      continue;
    }

    try {
      const opportunityText = buildOpportunityText(opp);
      const semanticSimilarity = await computeSemanticSimilarity(profileText, opportunityText);
      const skillCoverageNorm = opp.skillScore / 100;

      const hybridScore = Math.min(
        100,
        Math.round((semWeight * semanticSimilarity + skillWeight * skillCoverageNorm) * 100)
      );

      hybridResults.push({
        ...opp,
        semanticScore: Math.round(semanticSimilarity * 100),
        hybridScore,
        matchScore: hybridScore,
        hybridAvailable: true,
        matchingMode: 'openai-hybrid',
        weightsUsed: { semantic: semWeight, skill: skillWeight }
      });
    } catch (err) {
      apiFailedReason = `OpenAI semantic scoring unavailable (${err.status || 'network/quota'}); fell back to local TF-IDF + skill matching.`;
      console.warn('[Matching]', apiFailedReason);
      const tfidfNorm = (opp.tfidfScore || 0) / 100;
      const skillNorm = opp.skillScore / 100;
      const fallbackScore = Math.min(100, Math.round((0.35 * tfidfNorm + 0.65 * skillNorm + (opp.domainMatched ? 0.08 : 0)) * 100));
      hybridResults.push({
        ...opp,
        semanticScore: opp.tfidfScore,
        hybridScore: fallbackScore,
        matchScore: fallbackScore,
        hybridAvailable: false,
        matchingMode: 'tfidf-hybrid',
        hybridNote: apiFailedReason
      });
    }
  }

  return hybridResults.sort((a, b) => b.matchScore - a.matchScore || a.title.localeCompare(b.title));
}

module.exports = {
  normalizeSkill,
  checkEligibility,
  matchOpportunitiesWithSkills,
  matchOpportunitiesHybrid
};
