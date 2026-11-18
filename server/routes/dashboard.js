const express = require('express');
const router = express.Router();
const storageService = require('../services/storageService');
const { matchOpportunitiesWithSkills } = require('../services/matchingService');

// GET /api/dashboard - Summary metrics, top matches, and recent opportunities
router.get('/', (req, res) => {
  try {
    const profile = storageService.getProfile();
    const opportunities = storageService.getOpportunities();
    const students = storageService.getStudents();
    const mentors = storageService.getMentors();
    const projects = storageService.getProjects();

    // Calculate match recommendations based on active profile skills
    const matchedOpportunities = matchOpportunitiesWithSkills(profile.skills || [], opportunities);
    const topMatches = matchedOpportunities.slice(0, 3);

    // Recent opportunities (e.g. sorted by earliest deadline or latest added)
    const recentOpportunities = [...opportunities]
      .sort((a, b) => (a.deadline > b.deadline ? 1 : -1))
      .slice(0, 4);

    // Calculate task counts across projects
    let totalTasks = 0;
    let completedTasks = 0;
    let inProgressTasks = 0;

    projects.forEach((proj) => {
      (proj.tasks || []).forEach((t) => {
        totalTasks++;
        if (t.status === 'Completed') completedTasks++;
        if (t.status === 'In Progress') inProgressTasks++;
      });
    });

    res.status(200).json({
      success: true,
      data: {
        welcomeMessage: `Welcome back, ${profile.name}!`,
        systemOverview: 'Academic Opportunity Matching, Team Formation and Collaboration Platform',
        counts: {
          opportunitiesCount: opportunities.length,
          studentsCount: students.length,
          mentorsCount: mentors.length,
          projectsCount: projects.length,
          studentSkillsCount: (profile.skills || []).length,
          totalTasks,
          completedTasks,
          inProgressTasks
        },
        profileSummary: {
          name: profile.name,
          email: profile.email,
          academicYear: profile.academicYear,
          preferredRole: profile.preferredRole,
          skills: profile.skills || []
        },
        topMatches,
        recentOpportunities
      }
    });
  } catch (err) {
    console.error('Error generating dashboard data:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to compile dashboard summary metrics.'
    });
  }
});

module.exports = router;
