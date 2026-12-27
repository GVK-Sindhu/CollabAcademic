import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Alert from '../components/Alert';
import SkillBadge from '../components/SkillBadge';
import { RefreshIcon, CheckIcon } from '../components/Icons';

const COMMON_SKILLS = [
  'React', 'JavaScript', 'Node.js', 'Python', 'Machine Learning',
  'PyTorch', 'SQL', 'Docker', 'Kubernetes', 'Git', 'C++', 'Java',
  'UI/UX Design', 'Cloud Computing', 'IoT', 'Cybersecurity'
];

export default function Profile({ onProfileUpdated }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [analysis, setAnalysis] = useState(null);

  // Form inputs
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [academicYear, setAcademicYear] = useState('3rd Year B.Tech CSE');
  const [department, setDepartment] = useState('Computer Science & Engineering');
  const [cgpa, setCgpa] = useState('');
  const [skills, setSkills] = useState([]);
  const [newSkillInput, setNewSkillInput] = useState('');
  const [softSkills, setSoftSkills] = useState([]);
  const [newSoftSkill, setNewSoftSkill] = useState('');
  const [interests, setInterests] = useState([]);
  const [newInterestInput, setNewInterestInput] = useState('');
  const [preferredDomains, setPreferredDomains] = useState([]);
  const [newDomainInput, setNewDomainInput] = useState('');
  const [certifications, setCertifications] = useState([]);
  const [newCertInput, setNewCertInput] = useState('');
  const [careerGoals, setCareerGoals] = useState('');
  const [projects, setProjects] = useState('');
  const [preferredRole, setPreferredRole] = useState('Full-Stack Developer');
  const [availability, setAvailability] = useState('15-20 hrs/week');
  const [bio, setBio] = useState('');

  const loadAnalysis = async () => {
    try {
      const aRes = await api.getProfileAnalysis();
      if (aRes.success) setAnalysis(aRes.data);
    } catch { /* non-fatal */ }
  };

  const loadProfile = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await api.getProfile();
      if (res.success && res.data) {
        const d = res.data;
        setName(d.name || '');
        setEmail(d.email || '');
        setAcademicYear(d.academicYear || '3rd Year B.Tech CSE');
        setDepartment(d.department || 'Computer Science & Engineering');
        setCgpa(d.cgpa || '');
        setSkills(d.skills || []);
        setSoftSkills(d.softSkills || []);
        setInterests(d.interests || []);
        setPreferredDomains(d.preferredDomains || []);
        setCertifications(d.certifications || []);
        setCareerGoals(d.careerGoals || '');
        setProjects(d.projects || '');
        setPreferredRole(d.preferredRole || 'Full-Stack Developer');
        setAvailability(d.availability || '15-20 hrs/week');
        setBio(d.bio || '');
      }
      await loadAnalysis();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to load profile.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const addUnique = (list, setList, value, clearFn) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    if (!list.some((x) => x.toLowerCase() === trimmed.toLowerCase())) {
      setList([...list, trimmed]);
    }
    if (clearFn) clearFn('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    if (!name.trim()) {
      setFeedback({ type: 'error', text: 'Full Name is required.' });
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setFeedback({ type: 'error', text: 'A valid college email is required.' });
      return;
    }
    if (skills.length === 0) {
      setFeedback({ type: 'error', text: 'Please add at least one technical skill.' });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim(),
        academicYear: academicYear.trim(),
        department: department.trim(),
        cgpa: cgpa.trim(),
        skills,
        softSkills,
        interests,
        preferredDomains,
        certifications,
        careerGoals: careerGoals.trim(),
        projects: projects.trim(),
        preferredRole,
        availability,
        bio: bio.trim()
      };

      const res = await api.updateProfile(payload);
      if (res.success) {
        setFeedback({ type: 'success', text: 'Profile updated and skill analysis refreshed.' });
        if (onProfileUpdated) onProfileUpdated(res.data);
        await loadAnalysis();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to update profile.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="page-content">
        <div className="state-box">
          <div className="state-title">Loading Profile...</div>
          <div className="state-desc">Retrieving student records and running skill analysis.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-content">
      <div className="page-header">
        <div>
          <h2 className="page-heading">Student Profile & Skill Analysis</h2>
          <p className="page-subheading">
            Manage academic details, skills, certifications, and inspect NLP-derived strengths & skill gaps.
          </p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={loadProfile}>
          <RefreshIcon size={13} /> Reload
        </button>
      </div>

      {feedback && (
        <Alert type={feedback.type} title={feedback.type === 'success' ? 'Saved' : 'Error'}>
          {feedback.text}
        </Alert>
      )}

      <div className="layout-split">
        {/* Profile Edit Form */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Edit Profile Details</span>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Full Name *</label>
                <input type="text" className="form-input" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">College Email *</label>
                <input type="email" className="form-input" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Academic Year *</label>
                <select className="form-select" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} required>
                  <option value="1st Year B.Tech CSE">1st Year B.Tech CSE</option>
                  <option value="2nd Year B.Tech CSE">2nd Year B.Tech CSE</option>
                  <option value="3rd Year B.Tech CSE">3rd Year B.Tech CSE</option>
                  <option value="4th Year B.Tech CSE">4th Year B.Tech CSE</option>
                  <option value="Postgraduate M.Tech">Postgraduate M.Tech</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Department</label>
                <input type="text" className="form-input" value={department} onChange={(e) => setDepartment(e.target.value)} />
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">CGPA (out of 10)</label>
                <input type="text" className="form-input" value={cgpa} onChange={(e) => setCgpa(e.target.value)} placeholder="e.g. 8.72" />
              </div>
              <div className="form-group">
                <label className="form-label">Preferred Role</label>
                <select className="form-select" value={preferredRole} onChange={(e) => setPreferredRole(e.target.value)}>
                  <option value="Full-Stack Developer">Full-Stack Developer</option>
                  <option value="ML Engineer">ML Engineer</option>
                  <option value="Backend Engineer">Backend Engineer</option>
                  <option value="Frontend Specialist">Frontend Specialist</option>
                  <option value="Cloud/DevOps Engineer">Cloud/DevOps Engineer</option>
                  <option value="Algorithm Specialist">Algorithm Specialist</option>
                  <option value="Data Analyst">Data Analyst</option>
                  <option value="Embedded Systems Engineer">Embedded Systems Engineer</option>
                  <option value="Security Analyst">Security Analyst</option>
                  <option value="Mobile Developer">Mobile Developer</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Weekly Availability</label>
              <select className="form-select" value={availability} onChange={(e) => setAvailability(e.target.value)}>
                <option value="10-15 hrs/week">10-15 hrs/week (Standard)</option>
                <option value="15-20 hrs/week">15-20 hrs/week (High)</option>
                <option value="20+ hrs/week">20+ hrs/week (Dedicated)</option>
              </select>
            </div>

            {/* Technical Skills */}
            <div className="form-group">
              <label className="form-label">Technical Skills (Languages, Frameworks, Tools) *</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. React, Python, Docker..."
                  value={newSkillInput}
                  onChange={(e) => setNewSkillInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addUnique(skills, setSkills, newSkillInput, setNewSkillInput); } }}
                />
                <button type="button" className="btn btn-outline btn-sm" onClick={() => addUnique(skills, setSkills, newSkillInput, setNewSkillInput)}>Add</button>
              </div>
              <div style={{ marginTop: '6px', fontSize: '11px', color: 'var(--text-muted)' }}>
                Quick Add: {COMMON_SKILLS.slice(0, 8).map((cs) => (
                  <button
                    key={cs}
                    type="button"
                    onClick={() => addUnique(skills, setSkills, cs)}
                    style={{
                      margin: '1px 2px', padding: '1px 5px', fontSize: '11px',
                      background: skills.includes(cs) ? 'var(--mint-bg)' : '#F1F5F9',
                      color: skills.includes(cs) ? 'var(--mint-dark)' : 'var(--text-body)',
                      border: '1px solid #CBD5E1', borderRadius: '3px', cursor: 'pointer'
                    }}
                  >+ {cs}</button>
                ))}
              </div>
              <div className="skills-wrap" style={{ marginTop: '8px' }}>
                {skills.map((s) => <SkillBadge key={s} skill={s} onRemove={(rem) => setSkills(skills.filter((x) => x !== rem))} />)}
              </div>
            </div>

            {/* Soft Skills */}
            <div className="form-group">
              <label className="form-label">Soft Skills</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Leadership, Technical Writing..."
                  value={newSoftSkill}
                  onChange={(e) => setNewSoftSkill(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addUnique(softSkills, setSoftSkills, newSoftSkill, setNewSoftSkill); } }}
                />
                <button type="button" className="btn btn-outline btn-sm" onClick={() => addUnique(softSkills, setSoftSkills, newSoftSkill, setNewSoftSkill)}>Add</button>
              </div>
              <div className="skills-wrap" style={{ marginTop: '6px' }}>
                {softSkills.map((item) => (
                  <span key={item} className="badge badge-navy">{item}<button type="button" onClick={() => setSoftSkills(softSkills.filter((x) => x !== item))} style={{ background: 'none', border: 'none', marginLeft: '5px', cursor: 'pointer', color: 'inherit' }}>&times;</button></span>
                ))}
              </div>
            </div>

            {/* Interests */}
            <div className="form-group">
              <label className="form-label">Areas of Interest</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Distributed Systems, NLP..."
                  value={newInterestInput}
                  onChange={(e) => setNewInterestInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addUnique(interests, setInterests, newInterestInput, setNewInterestInput); } }}
                />
                <button type="button" className="btn btn-outline btn-sm" onClick={() => addUnique(interests, setInterests, newInterestInput, setNewInterestInput)}>Add</button>
              </div>
              <div className="skills-wrap" style={{ marginTop: '6px' }}>
                {interests.map((item) => (
                  <span key={item} className="badge badge-amber">{item}<button type="button" onClick={() => setInterests(interests.filter((x) => x !== item))} style={{ background: 'none', border: 'none', marginLeft: '5px', cursor: 'pointer', color: 'inherit' }}>&times;</button></span>
                ))}
              </div>
            </div>

            {/* Preferred Domains */}
            <div className="form-group">
              <label className="form-label">Preferred Domains</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Artificial Intelligence, Web Systems..."
                  value={newDomainInput}
                  onChange={(e) => setNewDomainInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addUnique(preferredDomains, setPreferredDomains, newDomainInput, setNewDomainInput); } }}
                />
                <button type="button" className="btn btn-outline btn-sm" onClick={() => addUnique(preferredDomains, setPreferredDomains, newDomainInput, setNewDomainInput)}>Add</button>
              </div>
              <div className="skills-wrap" style={{ marginTop: '6px' }}>
                {preferredDomains.map((item) => (
                  <span key={item} className="badge badge-mint">{item}<button type="button" onClick={() => setPreferredDomains(preferredDomains.filter((x) => x !== item))} style={{ background: 'none', border: 'none', marginLeft: '5px', cursor: 'pointer', color: 'inherit' }}>&times;</button></span>
                ))}
              </div>
            </div>

            {/* Certifications */}
            <div className="form-group">
              <label className="form-label">Certifications & Achievements</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. AWS Cloud Practitioner, SIH Finalist..."
                  value={newCertInput}
                  onChange={(e) => setNewCertInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addUnique(certifications, setCertifications, newCertInput, setNewCertInput); } }}
                />
                <button type="button" className="btn btn-outline btn-sm" onClick={() => addUnique(certifications, setCertifications, newCertInput, setNewCertInput)}>Add</button>
              </div>
              <div className="skills-wrap" style={{ marginTop: '6px' }}>
                {certifications.map((item) => (
                  <span key={item} className="badge">{item}<button type="button" onClick={() => setCertifications(certifications.filter((x) => x !== item))} style={{ background: 'none', border: 'none', marginLeft: '5px', cursor: 'pointer', color: 'inherit' }}>&times;</button></span>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Career Goals</label>
              <input type="text" className="form-input" value={careerGoals} onChange={(e) => setCareerGoals(e.target.value)} placeholder="e.g. Applied ML Engineer / Full-Stack Architect" />
            </div>

            <div className="form-group">
              <label className="form-label">Projects & Past Experience</label>
              <textarea className="form-textarea" rows="2" value={projects} onChange={(e) => setProjects(e.target.value)} placeholder="Brief summary of projects built..." />
            </div>

            <div className="form-group">
              <label className="form-label">Bio</label>
              <textarea className="form-textarea" rows="2" value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Short academic bio..." />
            </div>

            <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <CheckIcon size={14} /> {saving ? 'Saving...' : 'Save Profile'}
              </button>
              <button type="button" className="btn btn-outline" onClick={loadProfile} disabled={saving}>Reset</button>
            </div>
          </form>
        </div>

        {/* Right Column: Live Preview + NLP Skill Analysis */}
        <div>
          <div className="card">
            <div className="card-header">
              <span className="card-title">Profile Summary</span>
              <span className="badge badge-navy">Active</span>
            </div>
            <div style={{ textAlign: 'center', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
              <div style={{
                width: '52px', height: '52px', borderRadius: '50%', backgroundColor: 'var(--navy)', color: '#FFFFFF',
                fontSize: '18px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '6px'
              }}>
                {name ? name.split(' ').map((n) => n[0]).join('').slice(0, 2) : 'ST'}
              </div>
              <h3 style={{ fontSize: '15px', color: 'var(--text-main)', fontWeight: 600 }}>{name || 'Student Name'}</h3>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{email}</div>
              <div style={{ marginTop: '6px', display: 'flex', justifyContent: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <span className="badge badge-navy">{academicYear}</span>
                <span className="badge badge-mint">{preferredRole}</span>
                {cgpa && <span className="badge">CGPA {cgpa}</span>}
              </div>
            </div>
            <div style={{ paddingTop: '10px', fontSize: '12px' }}>
              <strong>Availability:</strong> {availability}
              {careerGoals && <div style={{ marginTop: '4px' }}><strong>Goal:</strong> {careerGoals}</div>}
            </div>
          </div>

          {analysis && (
            <div className="card">
              <div className="card-header">
                <div>
                  <span className="card-title">NLP Skill Analysis</span>
                  <div className="card-subtitle">Automated strength, domain & skill-gap analysis</div>
                </div>
                <span className="badge badge-mint">{analysis.profileCompleteness}% Complete</span>
              </div>

              <div className="progress-bar-bg" style={{ marginBottom: '12px' }}>
                <div className="progress-bar-fill" style={{ width: `${analysis.profileCompleteness}%` }} />
              </div>

              <div style={{ fontSize: '12px', color: 'var(--text-body)', marginBottom: '10px' }}>
                {analysis.topStrengths}
              </div>

              {/* NLP-extracted skills from bio/projects not yet tagged */}
              {analysis.suggestedSkillsFromText?.length > 0 && (
                <div style={{ backgroundColor: 'var(--amber-bg)', border: '1px solid var(--amber-border)', borderRadius: '4px', padding: '8px 10px', marginBottom: '12px' }}>
                  <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--amber)', marginBottom: '4px' }}>
                    Detected in your bio/projects (click to add):
                  </div>
                  <div className="skills-wrap">
                    {analysis.suggestedSkillsFromText.map((sk) => (
                      <button
                        key={sk}
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ padding: '1px 7px', fontSize: '11px', backgroundColor: '#FFFFFF' }}
                        onClick={() => addUnique(skills, setSkills, sk)}
                      >+ {sk}</button>
                    ))}
                  </div>
                </div>
              )}

              {/* Domain Affinities */}
              <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '6px' }}>
                Domain Affinity Scores
              </div>
              {analysis.allDomainStrengths.slice(0, 5).map((d) => (
                <div key={d.domain} style={{ marginBottom: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px' }}>
                    <span>{d.domain}</span>
                    <strong>{d.affinityScore}%</strong>
                  </div>
                  <div className="progress-bar-bg" style={{ marginTop: '2px' }}>
                    <div
                      className={`progress-bar-fill ${d.affinityScore < 25 ? 'low' : d.affinityScore < 55 ? 'medium' : ''}`}
                      style={{ width: `${d.affinityScore}%` }}
                    />
                  </div>
                </div>
              ))}

              {/* Market Skill Gaps */}
              <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-main)', marginTop: '14px', marginBottom: '4px' }}>
                Top Skill Gaps (Based on Opportunity Demand)
              </div>
              {analysis.skillGaps.length > 0 ? (
                <div className="skills-wrap">
                  {analysis.skillGaps.map((g) => (
                    <span key={g.skill} className="badge badge-danger" title={`Required in ${g.demandCount} opportunity/ies (e.g. ${g.exampleOpportunity})`}>
                      {g.skill} ({g.demandCount})
                    </span>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: '11.5px', color: 'var(--mint-dark)' }}>No critical gaps identified.</div>
              )}
              <div style={{ fontSize: '10.5px', color: 'var(--text-light)', marginTop: '10px' }}>
                Method: {analysis.technique}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
