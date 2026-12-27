const express = require('express');
const router = express.Router();
const storageService = require('../services/storageService');
const vectorStore = require('../services/vectorStore');
const { matchOpportunitiesWithSkills } = require('../services/matchingService');

// GET /api/dashboard — Role-aware summary metrics, top matches, and recent opportunities
router.get('/', (req, res) => {
  try {
    const userId = req.user ? req.user.id : null;
    const role = req.user ? req.user.role : 'student';
    const profile = storageService.getProfile(userId);
    const opportunities = storageService.getOpportunities();
    const students = storageService.getStudents();
    const mentors = storageService.getMentors();
    const projects = storageService.getProjects();
    const teams = storageService.getTeams();
    const meetings = storageService.getMeetings();
    const docs = vectorStore.loadDocuments();
    const requests = storageService.getMentorshipRequests();

    const matchedOpportunities = matchOpportunitiesWithSkills(profile.skills || [], opportunities, profile);
    const topMatches = matchedOpportunities.slice(0, 3);

    const recentOpportunities = [...opportunities]
      .sort((a, b) => (a.deadline > b.deadline ? 1 : -1))
      .slice(0, 4);

    let totalTasks = 0;
    let completedTasks = 0;
    let inProgressTasks = 0;
    let blockedTasks = 0;

    projects.forEach((proj) => {
      (proj.tasks || []).forEach((t) => {
        totalTasks++;
        if (t.status === 'Completed') completedTasks++;
        if (t.status === 'In Progress') inProgressTasks++;
        if (t.status === 'Blocked') blockedTasks++;
      });
    });

    const displayName = req.user ? req.user.name : (profile.name || 'Student');

    res.status(200).json({
      success: true,
      data: {
        role,
        welcomeMessage: `Welcome back, ${displayName}!`,
        systemOverview: 'Academic Opportunity Matching, Team Formation and Collaboration Platform',
        counts: {
          opportunitiesCount: opportunities.length,
          studentsCount: students.length,
          mentorsCount: mentors.length,
          projectsCount: projects.length,
          teamsCount: teams.length,
          meetingsCount: meetings.length,
          documentsCount: docs.length,
          pendingRequestsCount: requests.filter((r) => r.status === 'Pending').length,
          studentSkillsCount: (profile.skills || []).length,
          totalTasks,
          completedTasks,
          inProgressTasks,
          blockedTasks
        },
        profileSummary: {
          name: displayName,
          email: req.user?.email || profile.email,
          role,
          academicYear: profile.academicYear,
          preferredRole: profile.preferredRole,
          skills: profile.skills || []
        },
        topMatches,
        recentOpportunities,
        recentMeetings: meetings.slice(0, 3).map((m) => ({
          id: m.id,
          title: m.title,
          meetingDate: m.meetingDate,
          actionCount: (m.actionItems || []).length,
          analysisMode: m.analysisMode
        })),
        activeProjects: projects.slice(0, 3).map((p) => ({
          id: p.id,
          title: p.title,
          mentorName: p.mentorName || null,
          progress: p.progress
        }))
      }
    });
  } catch (err) {
    console.error('Error generating dashboard data:', err.message);
    res.status(500).json({ success: false, error: 'Failed to compile dashboard summary metrics.' });
  }
});

module.exports = router;
