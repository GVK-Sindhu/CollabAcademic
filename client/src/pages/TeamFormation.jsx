import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Alert from '../components/Alert';
import SkillBadge from '../components/SkillBadge';
import { TeamIcon } from '../components/Icons';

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

export default function TeamFormation() {
  const [title, setTitle] = useState(PROJECT_PRESETS[0].title);
  const [description, setDescription] = useState(PROJECT_PRESETS[0].description);
  const [requiredSkills, setRequiredSkills] = useState(PROJECT_PRESETS[0].skills);
  const [newSkill, setNewSkill] = useState('');
  const [teamSize, setTeamSize] = useState(PROJECT_PRESETS[0].teamSize);
  const [preferredRole, setPreferredRole] = useState(PROJECT_PRESETS[0].preferredRole);
  const [minAvailability, setMinAvailability] = useState('10-15 hrs/week');

  const [recommendation, setRecommendation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [candidates, setCandidates] = useState([]);
  const [showCandidatePool, setShowCandidatePool] = useState(false);

  useEffect(() => {
    api.getStudents()
      .then((res) => {
        if (res.success) setCandidates(res.data);
      })
      .catch((err) => console.error('Failed to load candidate roster:', err));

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

  const handleRemoveSkill = (skill) => {
    setRequiredSkills(requiredSkills.filter((s) => s !== skill));
  };

  const handleRunRecommendation = async (e) => {
    if (e) e.preventDefault();
    if (requiredSkills.length === 0) {
      setError('Please add at least one required skill.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const payload = {
        title,
        description,
        requiredSkills,
        teamSize: parseInt(teamSize, 10),
        preferredRoles: preferredRole ? [preferredRole] : [],
        minAvailability
      };

      const res = await api.recommendTeam(payload);
      if (res.success) {
        setRecommendation(res);
      } else {
        setError(res.error || 'Failed to generate recommendation.');
      }
    } catch (err) {
      setError(err.message || 'Error executing team recommendation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-content">
      <div className="page-header">
        <div>
          <h2 className="page-heading">Team Formation Engine</h2>
          <p className="page-subheading">
            Greedy skill-coverage algorithm that selects distinct candidates to maximize project skill coverage.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            className="btn btn-outline btn-sm"
            onClick={() => setShowCandidatePool(!showCandidatePool)}
          >
            {showCandidatePool ? 'Hide Candidate Pool' : `Candidate Pool (${candidates.length})`}
          </button>
        </div>
      </div>

      {/* Preset Buttons */}
      <div className="card" style={{ padding: '10px 14px', backgroundColor: 'var(--surface)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-muted)' }}>
            Project Presets:
          </span>
          {PROJECT_PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              className="btn btn-outline btn-sm"
              style={{ padding: '3px 9px', fontSize: '11px' }}
              onClick={() => handleApplyPreset(p)}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <Alert type="error" title="Notice">
          {error}
        </Alert>
      )}

      {/* Candidate Pool Table */}
      {showCandidatePool && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">Candidate Pool ({candidates.length} Profiles)</span>
            <span className="badge badge-navy">Registered Students</span>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>Academic Year</th>
                  <th>Preferred Role</th>
                  <th>Availability</th>
                  <th>Technical Skills</th>
                </tr>
              </thead>
              <tbody>
                {candidates.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.name}</strong></td>
                    <td>{c.academicYear}</td>
                    <td><span className="badge badge-navy">{c.preferredRole}</span></td>
                    <td>{c.availability}</td>
                    <td>
                      <div className="skills-wrap">
                        {(c.skills || []).map((s) => (
                          <SkillBadge key={s} skill={s} status="default" />
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="layout-split">
        {/* Project Form */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Project Requirements</span>
          </div>

          <form onSubmit={handleRunRecommendation}>
            <div className="form-group">
              <label className="form-label">Project Title *</label>
              <input
                type="text"
                className="form-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. AI-Powered Healthcare Diagnostics"
                required
              />
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Team Size *</label>
                <select
                  className="form-select"
                  value={teamSize}
                  onChange={(e) => setTeamSize(e.target.value)}
                >
                  <option value="2">2 Members</option>
                  <option value="3">3 Members</option>
                  <option value="4">4 Members</option>
                  <option value="5">5 Members</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Preferred Role (Optional)</label>
                <select
                  className="form-select"
                  value={preferredRole}
                  onChange={(e) => setPreferredRole(e.target.value)}
                >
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

            {/* Required Skills */}
            <div className="form-group">
              <label className="form-label">Required Skills *</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Type a skill..."
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSkill();
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => handleAddSkill()}
                >
                  Add
                </button>
              </div>

              <div style={{ marginTop: '6px', fontSize: '11px', color: 'var(--text-muted)' }}>
                <span>Common: </span>
                {COMMON_SKILLS.slice(0, 6).map((cs) => (
                  <button
                    key={cs}
                    type="button"
                    onClick={() => handleAddSkill(cs)}
                    style={{
                      margin: '1px 2px',
                      padding: '1px 5px',
                      fontSize: '11px',
                      background: requiredSkills.includes(cs) ? 'var(--navy-subtle)' : '#F1F5F9',
                      color: requiredSkills.includes(cs) ? 'var(--navy)' : 'var(--text-body)',
                      border: '1px solid #CBD5E1',
                      borderRadius: '3px',
                      cursor: 'pointer'
                    }}
                  >
                    + {cs}
                  </button>
                ))}
              </div>

              <div className="skills-wrap" style={{ marginTop: '8px' }}>
                {requiredSkills.map((s) => (
                  <SkillBadge
                    key={s}
                    skill={s}
                    status="default"
                    onRemove={handleRemoveSkill}
                  />
                ))}
              </div>
            </div>

            <div style={{ marginTop: '14px' }}>
              <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%' }}>
                <TeamIcon size={14} />
                {loading ? 'Evaluating Coverage...' : 'Generate Recommended Team'}
              </button>
            </div>
          </form>
        </div>

        {/* Algorithm Recommendation Output */}
        <div>
          {loading ? (
            <div className="card">
              <div className="state-box">
                <div className="state-title">Evaluating Candidate Pool...</div>
                <div className="state-desc">Selecting distinct students maximizing skill coverage.</div>
              </div>
            </div>
          ) : recommendation ? (
            <div className="card">
              <div className="card-header">
                <div>
                  <span className="card-title">Recommended Team</span>
                  <div className="card-subtitle">Distinct student selection</div>
                </div>
                <span className={`badge ${recommendation.coveragePercentage === 100 ? 'badge-mint' : 'badge-amber'}`} style={{ fontWeight: 600 }}>
                  {recommendation.coveragePercentage}% Skill Coverage
                </span>
              </div>

              {/* Skills summary */}
              <div style={{ backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border)', borderRadius: '4px', padding: '8px 10px', marginBottom: '12px' }}>
                <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-main)' }}>
                  Covered Skills ({recommendation.coveredSkills.length} / {recommendation.totalRequiredSkills}):
                </div>
                <div className="skills-wrap" style={{ marginTop: '3px' }}>
                  {recommendation.coveredSkills.map((s) => (
                    <SkillBadge key={s} skill={s} status="matched" />
                  ))}
                </div>

                {recommendation.uncoveredSkills.length > 0 && (
                  <div style={{ marginTop: '6px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--danger)' }}>
                      Uncovered Skills ({recommendation.uncoveredSkills.length}):
                    </div>
                    <div className="skills-wrap" style={{ marginTop: '2px' }}>
                      {recommendation.uncoveredSkills.map((s) => (
                        <SkillBadge key={s} skill={s} status="missing" />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Member cards */}
              <div>
                <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '6px' }}>
                  Team Members ({recommendation.recommendedTeam.length}):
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

                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      Availability: {member.availability}
                    </div>

                    <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--navy)', marginTop: '5px' }}>
                      Skills brought to project:
                    </div>
                    <div className="skills-wrap">
                      {member.matchingSkillsForProject.map((s) => (
                        <SkillBadge key={s} skill={s} status="matched" />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="card">
              <div className="state-box">
                <div className="state-title">No Recommendation Generated</div>
                <div className="state-desc">Configure project skills and click "Generate Recommended Team".</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
