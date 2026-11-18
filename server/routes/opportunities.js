const express = require('express');
const router = express.Router();
const storageService = require('../services/storageService');
const { matchOpportunitiesWithSkills } = require('../services/matchingService');

// GET /api/opportunities - List opportunities with search & category filtering
router.get('/', (req, res) => {
  try {
    let opportunities = storageService.getOpportunities();
    const { category, search } = req.query;

    if (category && category !== 'All') {
      const catLower = category.toLowerCase();
      opportunities = opportunities.filter(
        (opp) => opp.category.toLowerCase() === catLower
      );
    }

    if (search && search.trim()) {
      const term = search.trim().toLowerCase();
      opportunities = opportunities.filter((opp) => {
        const titleMatch = opp.title.toLowerCase().includes(term);
        const orgMatch = opp.organization.toLowerCase().includes(term);
        const descMatch = opp.description.toLowerCase().includes(term);
        const skillMatch = (opp.requiredSkills || []).some((s) =>
          s.toLowerCase().includes(term)
        );
        return titleMatch || orgMatch || descMatch || skillMatch;
      });
    }

    res.status(200).json({
      success: true,
      count: opportunities.length,
      data: opportunities
    });
  } catch (err) {
    console.error('Error fetching opportunities:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch opportunities from catalog.'
    });
  }
});

// GET /api/opportunities/:id - Single opportunity details
router.get('/:id', (req, res) => {
  try {
    const opp = storageService.getOpportunityById(req.params.id);
    if (!opp) {
      return res.status(404).json({
        success: false,
        error: `Opportunity with ID '${req.params.id}' was not found.`
      });
    }

    res.status(200).json({
      success: true,
      data: opp
    });
  } catch (err) {
    console.error('Error fetching opportunity detail:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve opportunity details.'
    });
  }
});

// POST /api/opportunities/match - Match opportunities against student skills
router.post('/match', (req, res) => {
  try {
    let targetSkills = req.body.skills;

    // If client didn't supply custom skills, fallback to logged-in profile skills
    if (!targetSkills || !Array.isArray(targetSkills)) {
      const profile = storageService.getProfile();
      targetSkills = profile.skills || [];
    }

    const allOpportunities = storageService.getOpportunities();
    const matched = matchOpportunitiesWithSkills(targetSkills, allOpportunities);

    res.status(200).json({
      success: true,
      count: matched.length,
      studentSkillsEvaluated: targetSkills,
      data: matched
    });
  } catch (err) {
    console.error('Error executing opportunity matching:', err.message);
    res.status(500).json({
      success: false,
      error: 'Error executing opportunity matching algorithm.'
    });
  }
});

module.exports = router;
