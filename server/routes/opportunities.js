const express = require('express');
const router = express.Router();
const storageService = require('../services/storageService');
const { matchOpportunitiesWithSkills, matchOpportunitiesHybrid } = require('../services/matchingService');
const { requireRole } = require('../middleware/auth');

// GET /api/opportunities — List opportunities with search & category filtering
router.get('/', (req, res) => {
  try {
    let opportunities = storageService.getOpportunities();
    const { category, search, workMode } = req.query;

    if (category && category !== 'All') {
      const catLower = category.toLowerCase();
      opportunities = opportunities.filter((opp) => opp.category.toLowerCase() === catLower);
    }

    if (workMode && workMode !== 'All') {
      opportunities = opportunities.filter((opp) => (opp.workMode || opp.location || '').toLowerCase().includes(workMode.toLowerCase()));
    }

    if (search && search.trim()) {
      const term = search.trim().toLowerCase();
      opportunities = opportunities.filter((opp) =>
        opp.title.toLowerCase().includes(term) ||
        opp.organization.toLowerCase().includes(term) ||
        (opp.domain || '').toLowerCase().includes(term) ||
        opp.description.toLowerCase().includes(term) ||
        (opp.requiredSkills || []).some((s) => s.toLowerCase().includes(term))
      );
    }

    res.status(200).json({ success: true, count: opportunities.length, data: opportunities });
  } catch (err) {
    console.error('Error fetching opportunities:', err.message);
    res.status(500).json({ success: false, error: 'Failed to fetch opportunities from catalog.' });
  }
});

// GET /api/opportunities/:id
router.get('/:id', (req, res) => {
  try {
    const opp = storageService.getOpportunityById(req.params.id);
    if (!opp) {
      return res.status(404).json({ success: false, error: `Opportunity with ID '${req.params.id}' was not found.` });
    }
    res.status(200).json({ success: true, data: opp });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to retrieve opportunity details.' });
  }
});

// POST /api/opportunities/match — Local skill + eligibility matching
router.post('/match', (req, res) => {
  try {
    const userId = req.user ? req.user.id : null;
    const profile = storageService.getProfile(userId);
    let targetSkills = req.body.skills;
    if (!targetSkills || !Array.isArray(targetSkills)) {
      targetSkills = profile.skills || [];
    }

    const allOpportunities = storageService.getOpportunities();
    const matched = matchOpportunitiesWithSkills(targetSkills, allOpportunities, profile);

    res.status(200).json({
      success: true,
      count: matched.length,
      studentSkillsEvaluated: targetSkills,
      data: matched
    });
  } catch (err) {
    console.error('Error executing opportunity matching:', err.message);
    res.status(500).json({ success: false, error: 'Error executing opportunity matching algorithm.' });
  }
});

// POST /api/opportunities/match-hybrid — OpenAI semantic + skill hybrid (auto-falls back to local TF-IDF hybrid)
router.post('/match-hybrid', async (req, res) => {
  try {
    const userId = req.user ? req.user.id : null;
    const studentProfile = req.body.profile || storageService.getProfile(userId);
    const allOpportunities = storageService.getOpportunities();
    const matched = await matchOpportunitiesHybrid(studentProfile, allOpportunities);

    const semanticActive = matched.length > 0 && matched[0].hybridAvailable === true;
    const mode = matched.length > 0 ? matched[0].matchingMode : 'tfidf-hybrid';
    const note = matched.length > 0 ? matched[0].hybridNote || null : null;

    res.status(200).json({
      success: true,
      count: matched.length,
      semanticMatchingActive: semanticActive,
      matchingMode: mode,
      note,
      data: matched
    });
  } catch (err) {
    console.error('Error executing hybrid opportunity matching:', err.message);
    res.status(500).json({ success: false, error: 'Error executing hybrid matching algorithm.' });
  }
});

// Admin CRUD endpoints
router.post('/', requireRole('admin'), (req, res) => {
  const { title, organization, category } = req.body;
  if (!title || !String(title).trim()) {
    return res.status(400).json({ success: false, error: 'Opportunity title is required.' });
  }
  const created = storageService.createOpportunity(req.body);
  storageService.logActivity('OPPORTUNITY_CREATED', `Added "${created.title}" (${organization || ''}, ${category || ''})`, req.user);
  res.status(201).json({ success: true, data: created });
});

router.put('/:id', requireRole('admin'), (req, res) => {
  const updated = storageService.updateOpportunity(req.params.id, req.body);
  if (!updated) return res.status(404).json({ success: false, error: 'Opportunity not found.' });
  storageService.logActivity('OPPORTUNITY_UPDATED', `Updated "${updated.title}"`, req.user);
  res.json({ success: true, data: updated });
});

router.delete('/:id', requireRole('admin'), (req, res) => {
  const removed = storageService.deleteOpportunity(req.params.id);
  if (!removed) return res.status(404).json({ success: false, error: 'Opportunity not found.' });
  storageService.logActivity('OPPORTUNITY_DELETED', `Deleted opportunity ${req.params.id}`, req.user);
  res.json({ success: true, message: 'Opportunity deleted.' });
});

module.exports = router;
