import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Alert from '../components/Alert';
import SkillBadge from '../components/SkillBadge';
import { TeamIcon, CheckIcon } from '../components/Icons';

const PROJECT_PRESETS = [
  {
    name: 'Full-Stack Web',
    title: 'Collaborative Project Management Platform',
    description: 'React frontend, Express REST APIs, and database persistence.',
    skills: ['React', 'Node.js', 'SQL', 'UI/UX Design'],
    teamSize: 3,
    preferredRole: 'Full-Stack Developer'
  },
  {
    name: 'AI/ML Vision',
    title: 'Medical Image Classification Pipeline',
    description: 'PyTorch models, data preprocessing, and model inference API.',
    skills: ['Python', 'PyTorch', 'Machine Learning', 'Data Analysis'],
    teamSize: 2,
    preferredRole: 'ML Engineer'
  },
  {
    name: 'IoT Telemetry',
    title: 'Smart Campus Power Grid & Sensor Telemetry',
    description: 'Microcontroller sensor node interfacing and MQTT telemetry.',
    skills: ['IoT', 'Embedded Systems', 'C++', 'Cloud Computing'],
    teamSize: 2,
    preferredRole: 'Embedded Systems Engineer'
  },
  {
    name: 'Cybersecurity',
    title: 'Vulnerability Assessment & Network Penetration Tool',
    description: 'Port scanners, cryptographic handshake validation, and log audits.',
    skills: ['Cybersecurity', 'Linux', 'Networking', 'Python'],
    teamSize: 2,
    preferredRole: 'Security Analyst'
  }
];

const COMMON_SKILLS = [
  'React', 'Node.js', 'Python', 'Machine Learning', 'PyTorch', 'SQL',
  'Docker', 'Kubernetes', 'Linux', 'UI/UX Design', 'C++', 'Java',
  'IoT', 'Embedded Systems', 'Cybersecurity', 'Networking', 'Flutter', 'Data Analysis'
];

export default function TeamFormation({ setActivePage }) {
  const [title, setTitle] = useState(PROJECT_PRESETS[0].title);
  const [description, setDescription] = useState(PROJECT_PRESETS[0].description);
  const [requiredSkills, setRequiredSkills] = useState(PROJECT_PRESETS[0].skills);
  const [newSkill, setNewSkill] = useState('');
  const [teamSize, setTeamSize] = useState(PROJECT_PRESETS[0].teamSize);
  const [preferredRole, setPreferredRole] = useState(PROJECT_PRESETS[0].preferredRole);

  const [recommendation, setRecommendation] = useState(null);
  const [savedTeams, setSavedTeams] = useState([]);
  const [teamName, setTeamName] = useState('');
  const [savingTeam, setSavingTeam] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState('');

  const [candidates, setCandidates] = useState([]);
  const [showCandidatePool, setShowCandidatePool] = useState(false);

  const loadInitialData = () => {
    api.getStudents().then((res) => { if (res.success) setCandidates(res.data); }).catch(() => {});
    api.getTeams().then((res) => { if (res.success) setSavedTeams(res.data || []); }).catch(() => {});
  };

  useEffect(() => {
    loadInitialData();
    handleRunRecommendation();
  }, []);

  const handleApplyPreset = (preset) => {
    setTitle(preset.title);
    setDescription(preset.description);
    setRequiredSkills([...preset.skills]);
    setTeamSize(preset.teamSize);
    setPreferredRole(preset.preferredRole || '');
  };

  const handleAddSkill = (skill) => {
    const val = (skill || newSkill).trim();
    if (!val) return;
    if (!requiredSkills.some((s) => s.toLowerCase() === val.toLowerCase())) {
      setRequiredSkills([...requiredSkills, val]);
    }
    setNewSkill('');
  };

  const handleRunRecommendation = async (e) => {
    if (e) e.preventDefault();
    if (requiredSkills.length === 0) {
      setError('Please add at least one required skill.');
      return;
    }

    setLoading(true);
    setError(null);
    setNotice('');
    try {
      const res = await api.recommendTeam({
        title,
        description,
        requiredSkills,
        teamSize: parseInt(teamSize, 10),
        preferredRoles: preferredRole ? [preferredRole] : []
      });
      if (res.success) {
        setRecommendation(res);
        setTeamName(`${title.split(' ').slice(0, 3).join(' ')} Team`);
      } else {
        setError(res.error || 'Failed to generate recommendation.');
      }
    } catch (err) {
      setError(err.message || 'Error executing team recommendation.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveTeam = async () => {
    if (!recommendation) return;
    setSavingTeam(true);
    setError(null);
    setNotice('');
    try {
      const res = await api.saveTeam({
        name: teamName.trim() || `${title} Team`,
        projectTitle: title,
        description,
        requiredSkills,
        coveredSkills: recommendation.coveredSkills,
        uncoveredSkills: recommendation.uncoveredSkills,
        coveragePercentage: recommendation.coveragePercentage,
        teamScore: recommendation.teamScore,
        members: recommendation.recommendedTeam.map((m) => ({ id: m.id, name: m.name, role: m.preferredRole })),
        createWorkspaceProject: true
      });
      if (res.success) {
        setNotice(`Team "${res.data.name}" saved and linked to a new Collaboration Workspace project.`);
        const teamsRes = await api.getTeams();
        if (teamsRes.success) setSavedTeams(teamsRes.data || []);
      }
    } catch (err) {
      setError(err.message || 'Failed to save team.');
    } finally {
      setSavingTeam(false);
    }
  };

  const handleJoinTeam = async (teamId) => {
    try {
      const res = await api.joinTeam(teamId);
      if (res.success) {
        setNotice(`Joined team "${res.data.name}".`);
        const teamsRes = await api.getTeams();
        if (teamsRes.success) setSavedTeams(teamsRes.data || []);
      }
    } catch (err) {
      setError(err.message || 'Could not join team.');
    }
  };

  return (
    <div className="page-content">
      <div className="page-header">
        <div>
          <h2 className="page-heading">Intelligent Team Formation Engine</h2>
          <p className="page-subheading">
            Greedy complementary skill-coverage optimization with redundancy penalty and TF-IDF domain alignment.
          </p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={() => setShowCandidatePool(!showCandidatePool)}>
          {showCandidatePool ? 'Hide Candidate Pool' : `Candidate Pool (${candidates.length})`}
        </button>
      </div>

      {/* Presets */}
      <div className="card" style={{ padding: '10px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-muted)' }}>Project Presets:</span>
          {PROJECT_PRESETS.map((p) => (
            <button key={p.name} type="button" className="btn btn-outline btn-sm" style={{ padding: '3px 9px', fontSize: '11px' }} onClick={() => handleApplyPreset(p)}>
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {error && <Alert type="error" title="Notice">{error}</Alert>}
      {notice && (
        <Alert type="success" title="Success">
          {notice}
          {setActivePage && (
            <button className="btn btn-outline btn-sm" style={{ marginLeft: '10px', backgroundColor: '#FFFFFF' }} onClick={() => setActivePage('workspace')}>
              Open Workspace
            </button>
          )}
        </Alert>
      )}

      {showCandidatePool && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">Candidate Pool ({candidates.length} Profiles)</span>
            <span className="badge badge-navy">Registered Students</span>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr><th>Student</th><th>Year</th><th>Role</th><th>Availability</th><th>Skills</th></tr>
              </thead>
              <tbody>
                {candidates.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.name}</strong></td>
                    <td>{c.academicYear}</td>
                    <td><span className="badge badge-navy">{c.preferredRole}</span></td>
                    <td>{c.availability}</td>
                    <td><div className="skills-wrap">{(c.skills || []).map((s) => <SkillBadge key={s} skill={s} />)}</div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="layout-split">
        {/* Form */}
        <div className="card">
          <div className="card-header"><span className="card-title">Project Requirements</span></div>
          <form onSubmit={handleRunRecommendation}>
            <div className="form-group">
              <label className="form-label">Project Title *</label>
              <input type="text" className="form-input" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Project Description</label>
              <textarea className="form-textarea" rows="2" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe project goals for TF-IDF domain alignment..." />
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Team Size *</label>
                <select className="form-select" value={teamSize} onChange={(e) => setTeamSize(e.target.value)}>
                  <option value="2">2 Members</option>
                  <option value="3">3 Members</option>
                  <option value="4">4 Members</option>
                  <option value="5">5 Members</option>
                  <option value="6">6 Members</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Preferred Role (Optional)</label>
                <select className="form-select" value={preferredRole} onChange={(e) => setPreferredRole(e.target.value)}>
                  <option value="">Any Available Role</option>
                  <option value="Full-Stack Developer">Full-Stack Developer</option>
                  <option value="ML Engineer">ML Engineer</option>
                  <option value="Backend Engineer">Backend Engineer</option>
                  <option value="Frontend Specialist">Frontend Specialist</option>
                  <option value="Cloud/DevOps Engineer">Cloud/DevOps Engineer</option>
                  <option value="Algorithm Specialist">Algorithm Specialist</option>
                  <option value="Embedded Systems Engineer">Embedded Systems Engineer</option>
                  <option value="Security Analyst">Security Analyst</option>
                  <option value="Data Analyst">Data Analyst</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Required Skills *</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Type a skill..."
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddSkill(); } }}
                />
                <button type="button" className="btn btn-outline btn-sm" onClick={() => handleAddSkill()}>Add</button>
              </div>
              <div style={{ marginTop: '6px', fontSize: '11px', color: 'var(--text-muted)' }}>
                Common: {COMMON_SKILLS.slice(0, 6).map((cs) => (
                  <button
                    key={cs}
                    type="button"
                    onClick={() => handleAddSkill(cs)}
                    style={{
                      margin: '1px 2px', padding: '1px 5px', fontSize: '11px',
                      background: requiredSkills.includes(cs) ? 'var(--navy-subtle)' : '#F1F5F9',
                      color: requiredSkills.includes(cs) ? 'var(--navy)' : 'var(--text-body)',
                      border: '1px solid #CBD5E1', borderRadius: '3px', cursor: 'pointer'
                    }}
                  >+ {cs}</button>
                ))}
              </div>
              <div className="skills-wrap" style={{ marginTop: '8px' }}>
                {requiredSkills.map((s) => <SkillBadge key={s} skill={s} onRemove={(r) => setRequiredSkills(requiredSkills.filter((x) => x !== r))} />)}
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', marginTop: '8px' }}>
              <TeamIcon size={14} /> {loading ? 'Optimizing Team...' : 'Generate Recommended Team'}
            </button>
          </form>
        </div>

        {/* Output */}
        <div>
          {loading ? (
            <div className="card">
              <div className="state-box">
                <div className="state-title">Evaluating Candidate Pool...</div>
                <div className="state-desc">Running greedy complementary skill-coverage optimization.</div>
              </div>
            </div>
          ) : recommendation ? (
            <div className="card">
              <div className="card-header">
                <div>
                  <span className="card-title">Recommended Team</span>
                  <div className="card-subtitle">Overall Team Score: <strong>{recommendation.teamScore}/100</strong></div>
                </div>
                <span className={`badge ${recommendation.coveragePercentage === 100 ? 'badge-mint' : 'badge-amber'}`} style={{ fontWeight: 600 }}>
                  {recommendation.coveragePercentage}% Coverage
                </span>
              </div>

              {/* Score Breakdown */}
              {recommendation.scoreBreakdown && (
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
                  <span className="badge badge-mint">Coverage {recommendation.scoreBreakdown.coverage}%</span>
                  <span className="badge badge-navy">Diversity {recommendation.scoreBreakdown.diversity}%</span>
                  <span className="badge">Relevance {recommendation.scoreBreakdown.relevance}%</span>
                  <span className="badge">Domain {recommendation.scoreBreakdown.domainAlignment}%</span>
                  <span className="badge">Availability {recommendation.scoreBreakdown.availability}%</span>
                </div>
              )}

              {/* Skill Matrix */}
              {recommendation.skillMatrix && (
                <div className="table-container" style={{ marginBottom: '12px' }}>
                  <table className="data-table">
                    <thead>
                      <tr><th>Required Skill</th><th>Status</th><th>Covered By</th></tr>
                    </thead>
                    <tbody>
                      {recommendation.skillMatrix.map((row) => (
                        <tr key={row.skill}>
                          <td><strong>{row.skill}</strong></td>
                          <td><span className={`badge ${row.covered ? 'badge-mint' : 'badge-danger'}`}>{row.covered ? 'Covered' : 'Gap'}</span></td>
                          <td style={{ fontSize: '12px' }}>{row.coveredBy.length > 0 ? row.coveredBy.join(', ') : 'Unassigned'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Member cards with explanations */}
              <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '6px' }}>
                Selected Members ({recommendation.recommendedTeam.length}):
              </div>
              {recommendation.recommendedTeam.map((member) => (
                <div key={member.id} className="member-card">
                  <div className="member-header">
                    <div>
                      <div className="member-name">{member.name}</div>
                      <div className="member-role">{member.academicYear} &bull; <span className="badge badge-navy">{member.preferredRole}</span></div>
                    </div>
                    <span className="step-indicator">Step #{member.selectionStep}</span>
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-body)', marginTop: '4px' }}>
                    {member.selectionReason}
                  </div>
                  <div className="skills-wrap" style={{ marginTop: '5px' }}>
                    {member.matchingSkillsForProject.map((s) => <SkillBadge key={s} skill={s} status="matched" />)}
                  </div>
                </div>
              ))}

              {/* Save Team as Workspace Project */}
              <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--border)' }}>
                <label className="form-label">Save as Persistent Team & Create Workspace Project</label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input type="text" className="form-input" value={teamName} onChange={(e) => setTeamName(e.target.value)} placeholder="Enter team name..." />
                  <button type="button" className="btn btn-success btn-sm" onClick={handleSaveTeam} disabled={savingTeam}>
                    <CheckIcon size={13} /> {savingTeam ? 'Saving...' : 'Save Team'}
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Saved Teams Directory */}
      {savedTeams.length > 0 && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">Saved Teams ({savedTeams.length})</span>
            <span className="card-subtitle">Formed teams linked with collaboration projects</span>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr><th>Team Name</th><th>Project</th><th>Members</th><th>Coverage</th><th>Score</th><th>Action</th></tr>
              </thead>
              <tbody>
                {savedTeams.map((t) => (
                  <tr key={t.id}>
                    <td><strong>{t.name}</strong></td>
                    <td>{t.projectTitle}</td>
                    <td>{(t.members || []).map((m) => m.name || m).join(', ')}</td>
                    <td><span className="badge badge-mint">{t.coveragePercentage}%</span></td>
                    <td><span className="badge badge-navy">{t.teamScore}/100</span></td>
                    <td><button className="btn btn-outline btn-sm" onClick={() => handleJoinTeam(t.id)}>Join</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
