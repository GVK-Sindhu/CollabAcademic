import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Alert from '../components/Alert';
import SkillBadge from '../components/SkillBadge';
import { OpportunityIcon, TeamIcon, ProfileIcon, WorkspaceIcon, RefreshIcon } from '../components/Icons';

export default function Dashboard({ setActivePage }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dashboardData, setDashboardData] = useState(null);

  const fetchDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.getDashboard();
      if (response.success) {
        setDashboardData(response.data);
      }
    } catch (err) {
      setError(err.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="page-content">
        <div className="state-box">
          <div className="state-title">Loading Dashboard...</div>
          <div className="state-desc">Fetching academic opportunities and student profile records.</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-content">
        <Alert type="error" title="Backend Connection Issue">
          {error}
          <div style={{ marginTop: '8px' }}>
            <button className="btn btn-outline btn-sm" onClick={fetchDashboard}>
              <RefreshIcon size={13} /> Retry Connection
            </button>
          </div>
        </Alert>
      </div>
    );
  }

  const { counts, topMatches, recentOpportunities, welcomeMessage } = dashboardData;

  return (
    <div className="page-content">
      {/* Header */}
      <div className="page-header">
        <div>
          <h2 className="page-heading">{welcomeMessage}</h2>
          <p className="page-subheading">
            Opportunity recommendations, team matching, and workspace deliverables.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button className="btn btn-outline btn-sm" onClick={fetchDashboard} title="Refresh data">
            <RefreshIcon size={13} /> Refresh
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Opportunities</div>
          <div className="stat-value">{counts.opportunitiesCount}</div>
          <div className="stat-caption">Internships, contests & hackathons</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Student Candidates</div>
          <div className="stat-value">{counts.studentsCount}</div>
          <div className="stat-caption">Available peer profiles for teaming</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Faculty Mentors</div>
          <div className="stat-value">{counts.mentorsCount}</div>
          <div className="stat-caption">Domain advisors with open capacity</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Project Tasks</div>
          <div className="stat-value">{counts.totalTasks}</div>
          <div className="stat-caption">{counts.completedTasks} completed &bull; {counts.inProgressTasks} in progress</div>
        </div>
      </div>

      {/* Quick Navigation Action Chips */}
      <div className="card" style={{ padding: '12px 16px' }}>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', marginRight: '4px' }}>
            Quick Actions:
          </span>
          <button className="btn btn-outline btn-sm" onClick={() => setActivePage('opportunities')}>
            <OpportunityIcon size={14} /> Find Opportunity Matches
          </button>
          <button className="btn btn-outline btn-sm" onClick={() => setActivePage('teams')}>
            <TeamIcon size={14} /> Form Project Team
          </button>
          <button className="btn btn-outline btn-sm" onClick={() => setActivePage('profile')}>
            <ProfileIcon size={14} /> Edit Skills & Profile
          </button>
          <button className="btn btn-outline btn-sm" onClick={() => setActivePage('workspace')}>
            <WorkspaceIcon size={14} /> View Workspace Tasks
          </button>
        </div>
      </div>

      {/* Two-Column: Top Matches vs Upcoming Deadlines */}
      <div className="layout-split">
        {/* Top Matches */}
        <div className="card">
          <div className="card-header">
            <div>
              <span className="card-title">Top Opportunity Matches</span>
              <div className="card-subtitle">Matched against your registered profile skills</div>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => setActivePage('opportunities')}>
              View All
            </button>
          </div>

          {topMatches && topMatches.length > 0 ? (
            topMatches.map((opp) => (
              <div key={opp.id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: '12px', marginBottom: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '13.5px' }}>{opp.title}</div>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{opp.organization} &bull; <span className="badge badge-navy">{opp.category}</span></div>
                  </div>
                  <span className={`badge ${opp.matchScore >= 75 ? 'badge-mint' : opp.matchScore >= 50 ? 'badge-amber' : 'badge-navy'}`} style={{ fontWeight: 600 }}>
                    {opp.matchScore}% Match
                  </span>
                </div>

                <div style={{ margin: '6px 0' }}>
                  <div className="progress-bar-bg">
                    <div
                      className={`progress-bar-fill ${opp.matchScore < 50 ? 'low' : opp.matchScore < 75 ? 'medium' : ''}`}
                      style={{ width: `${opp.matchScore}%` }}
                    />
                  </div>
                </div>

                <div className="skills-wrap" style={{ marginTop: '6px' }}>
                  {opp.matchedSkills?.map((s) => (
                    <SkillBadge key={s} skill={s} status="matched" />
                  ))}
                  {opp.missingSkills?.map((s) => (
                    <SkillBadge key={s} skill={s} status="missing" />
                  ))}
                </div>
              </div>
            ))
          ) : (
            <div className="state-box">
              <div className="state-desc">No opportunity matches found yet. Add skills in your profile to view recommendations.</div>
            </div>
          )}
        </div>

        {/* Upcoming Opportunities */}
        <div className="card">
          <div className="card-header">
            <div>
              <span className="card-title">Upcoming Opportunities</span>
              <div className="card-subtitle">Latest deadlines in the catalog</div>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => setActivePage('opportunities')}>
              Browse All
            </button>
          </div>

          {recentOpportunities && recentOpportunities.length > 0 ? (
            recentOpportunities.map((opp) => (
              <div key={opp.id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: '10px', marginBottom: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <span style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '13px' }}>{opp.title}</span>
                  <span className="badge">{opp.category}</span>
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  {opp.organization} &bull; Deadline: <strong>{opp.deadline}</strong>
                </div>
                <div className="skills-wrap" style={{ marginTop: '5px' }}>
                  {(opp.requiredSkills || []).map((s) => (
                    <SkillBadge key={s} skill={s} status="default" />
                  ))}
                </div>
              </div>
            ))
          ) : (
            <div className="state-box">
              <div className="state-desc">Catalog is currently empty.</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
