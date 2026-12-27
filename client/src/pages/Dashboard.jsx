import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Alert from '../components/Alert';
import SkillBadge from '../components/SkillBadge';
import {
  OpportunityIcon, TeamIcon, ProfileIcon, WorkspaceIcon,
  MeetingIcon, RefreshIcon, KnowledgeIcon, AdminIcon
} from '../components/Icons';

export default function Dashboard({ setActivePage, currentUser }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dashboardData, setDashboardData] = useState(null);
  const [knowledgeDocs, setKnowledgeDocs] = useState([]);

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
    try {
      const kRes = await api.getDocuments();
      if (kRes.success) setKnowledgeDocs(kRes.data || []);
    } catch { /* non-fatal */ }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="page-content">
        <div className="state-box">
          <div className="state-title">Loading Dashboard...</div>
          <div className="state-desc">Fetching academic opportunities, projects, and profile records.</div>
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

  const { counts, topMatches, recentOpportunities, recentMeetings, activeProjects, welcomeMessage } = dashboardData;

  return (
    <div className="page-content">
      {/* Header */}
      <div className="page-header">
        <div>
          <h2 className="page-heading">{welcomeMessage}</h2>
          <p className="page-subheading">
            Opportunity recommendations, team matching, project milestones, and intelligent assistants.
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
          <div className="stat-caption">Internships, hackathons, grants & more</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Student Candidates</div>
          <div className="stat-value">{counts.studentsCount}</div>
          <div className="stat-caption">{counts.teamsCount || 0} saved project teams</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Faculty Mentors</div>
          <div className="stat-value">{counts.mentorsCount}</div>
          <div className="stat-caption">{counts.pendingRequestsCount || 0} pending mentorship request(s)</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Project Tasks</div>
          <div className="stat-value">{counts.totalTasks}</div>
          <div className="stat-caption">
            {counts.completedTasks} done &bull; {counts.inProgressTasks} active
            {counts.blockedTasks > 0 ? ` • ${counts.blockedTasks} blocked` : ''}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Knowledge Docs</div>
          <div className="stat-value">{knowledgeDocs.length}</div>
          <div className="stat-caption">
            {counts.meetingsCount || 0} meetings analyzed &bull;
            <button
              style={{ background: 'none', border: 'none', color: 'var(--navy)', cursor: 'pointer', fontSize: '11px', fontWeight: 600, padding: '0 2px' }}
              onClick={() => setActivePage('knowledge')}
            > Open RAG</button>
          </div>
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
            <ProfileIcon size={14} /> Profile & Skill Gaps
          </button>
          <button className="btn btn-outline btn-sm" onClick={() => setActivePage('workspace')}>
            <WorkspaceIcon size={14} /> View Workspace
          </button>
          <button className="btn btn-outline btn-sm" onClick={() => setActivePage('meetings')}>
            <MeetingIcon size={14} /> Analyze Meeting
          </button>
          <button className="btn btn-outline btn-sm" onClick={() => setActivePage('knowledge')}>
            <KnowledgeIcon size={14} /> Knowledge Assistant
          </button>
          {currentUser?.role === 'admin' && (
            <button className="btn btn-primary btn-sm" onClick={() => setActivePage('admin')}>
              <AdminIcon size={14} /> Admin Console
            </button>
          )}
        </div>
      </div>

      {/* Two-Column: Top Matches vs Upcoming Deadlines */}
      <div className="layout-split">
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
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '13.5px' }}>{opp.title}</div>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                      {opp.organization} &bull; <span className="badge badge-navy">{opp.category}</span>
                      {opp.eligibilityInfo && (
                        <> <span className={`badge ${opp.eligibilityInfo.status === 'Eligible' ? 'badge-mint' : opp.eligibilityInfo.status === 'Not Eligible' ? 'badge-danger' : 'badge-amber'}`}>{opp.eligibilityInfo.status}</span></>
                      )}
                    </div>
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

        <div className="card">
          <div className="card-header">
            <div>
              <span className="card-title">Upcoming Opportunities</span>
              <div className="card-subtitle">Earliest deadlines in the catalog</div>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => setActivePage('opportunities')}>
              Browse All
            </button>
          </div>

          {recentOpportunities && recentOpportunities.length > 0 ? (
            recentOpportunities.map((opp) => (
              <div key={opp.id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: '10px', marginBottom: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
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

      {/* Active Projects Progress & Recent Meetings */}
      <div className="layout-split">
        <div className="card">
          <div className="card-header">
            <div>
              <span className="card-title">Active Projects Progress</span>
              <div className="card-subtitle">Computed dynamically from tasks & milestones</div>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => setActivePage('workspace')}>
              Open Workspace
            </button>
          </div>
          {activeProjects && activeProjects.length > 0 ? activeProjects.map((p) => (
            <div key={p.id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: '10px', marginBottom: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '13px', color: 'var(--text-main)' }}>{p.title}</strong>
                <span className="badge badge-mint">{p.progress?.overallProgress || 0}%</span>
              </div>
              <div className="progress-bar-bg" style={{ margin: '6px 0' }}>
                <div
                  className={`progress-bar-fill ${(p.progress?.overallProgress || 0) < 40 ? 'low' : (p.progress?.overallProgress || 0) < 75 ? 'medium' : ''}`}
                  style={{ width: `${p.progress?.overallProgress || 0}%` }}
                />
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                Tasks: {p.progress?.completedTasks || 0}/{p.progress?.totalTasks || 0} &bull; Milestones: {p.progress?.completedMilestones || 0}/{p.progress?.totalMilestones || 0}
                {p.mentorName ? ` • Mentor: ${p.mentorName}` : ''}
              </div>
            </div>
          )) : (
            <div className="state-desc">No active projects yet.</div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <span className="card-title">Recent Meeting Summaries</span>
              <div className="card-subtitle">Extracted via Meeting Intelligence</div>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => setActivePage('meetings')}>
              Open Meetings
            </button>
          </div>
          {recentMeetings && recentMeetings.length > 0 ? recentMeetings.map((m) => (
            <div key={m.id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: '10px', marginBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text-main)' }}>{m.title}</div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{m.meetingDate} &bull; {m.actionCount} action item(s)</div>
              </div>
              <span className="badge badge-navy">{m.analysisMode === 'openai-llm' ? 'LLM' : 'Local NLP'}</span>
            </div>
          )) : (
            <div className="state-desc" style={{ padding: '12px 0' }}>
              No meetings analyzed yet. Paste meeting notes or upload a .txt transcript in Meeting Intelligence.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
