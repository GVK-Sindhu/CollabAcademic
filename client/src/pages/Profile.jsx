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
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Form inputs
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [department, setDepartment] = useState('');
  const [skills, setSkills] = useState([]);
  const [newSkillInput, setNewSkillInput] = useState('');
  const [interests, setInterests] = useState([]);
  const [newInterestInput, setNewInterestInput] = useState('');
  const [projects, setProjects] = useState('');
  const [preferredRole, setPreferredRole] = useState('Full-Stack Developer');
  const [availability, setAvailability] = useState('15-20 hrs/week');
  const [bio, setBio] = useState('');

  const loadProfile = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await api.getProfile();
      if (res.success && res.data) {
        const d = res.data;
        setProfile(d);
        setName(d.name || '');
        setEmail(d.email || '');
        setAcademicYear(d.academicYear || '');
        setDepartment(d.department || 'Computer Science & Engineering');
        setSkills(d.skills || []);
        setInterests(d.interests || []);
        setProjects(d.projects || '');
        setPreferredRole(d.preferredRole || 'Full-Stack Developer');
        setAvailability(d.availability || '15-20 hrs/week');
        setBio(d.bio || '');
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to load profile.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleAddSkill = (skillToAdd) => {
    const trimmed = (skillToAdd || newSkillInput).trim();
    if (!trimmed) return;
    if (!skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setSkills([...skills, trimmed]);
    }
    setNewSkillInput('');
  };

  const handleRemoveSkill = (skillToRemove) => {
    setSkills(skills.filter((s) => s !== skillToRemove));
  };

  const handleAddInterest = () => {
    const trimmed = newInterestInput.trim();
    if (!trimmed) return;
    if (!interests.some((i) => i.toLowerCase() === trimmed.toLowerCase())) {
      setInterests([...interests, trimmed]);
    }
    setNewInterestInput('');
  };

  const handleRemoveInterest = (interestToRemove) => {
    setInterests(interests.filter((i) => i !== interestToRemove));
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
    if (!academicYear.trim()) {
      setFeedback({ type: 'error', text: 'Academic Year is required.' });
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
        skills,
        interests,
        projects: projects.trim(),
        preferredRole,
        availability,
        bio: bio.trim()
      };

      const res = await api.updateProfile(payload);
      if (res.success) {
        setProfile(res.data);
        setFeedback({
          type: 'success',
          text: 'Profile updated and saved successfully.'
        });
        if (onProfileUpdated) {
          onProfileUpdated(res.data);
        }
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
          <div className="state-desc">Retrieving student records from storage.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-content">
      <div className="page-header">
        <div>
          <h2 className="page-heading">Student Profile & Skills</h2>
          <p className="page-subheading">
            Manage your academic technical profile and availability.
          </p>
        </div>
        <div>
          <button className="btn btn-outline btn-sm" onClick={loadProfile} title="Reload saved data">
            <RefreshIcon size={13} /> Reload
          </button>
        </div>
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
            <span className="card-title">Edit Details</span>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Full Name *</label>
                <input
                  type="text"
                  className="form-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">College Email *</label>
                <input
                  type="email"
                  className="form-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. student@college.edu"
                  required
                />
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Academic Year *</label>
                <select
                  className="form-select"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  required
                >
                  <option value="1st Year B.Tech CSE">1st Year B.Tech CSE</option>
                  <option value="2nd Year B.Tech CSE">2nd Year B.Tech CSE</option>
                  <option value="3rd Year B.Tech CSE">3rd Year B.Tech CSE</option>
                  <option value="4th Year B.Tech CSE">4th Year B.Tech CSE</option>
                  <option value="Postgraduate M.Tech">Postgraduate M.Tech</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Department</label>
                <input
                  type="text"
                  className="form-input"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Computer Science & Engineering"
                />
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Preferred Role</label>
                <select
                  className="form-select"
                  value={preferredRole}
                  onChange={(e) => setPreferredRole(e.target.value)}
                >
                  <option value="Full-Stack Developer">Full-Stack Developer</option>
                  <option value="ML Engineer">ML Engineer</option>
                  <option value="Backend Engineer">Backend Engineer</option>
                  <option value="Frontend Specialist">Frontend Specialist</option>
                  <option value="Cloud/DevOps Engineer">Cloud/DevOps Engineer</option>
                  <option value="Algorithm Specialist">Algorithm Specialist</option>
                  <option value="Data Analyst">Data Analyst</option>
                  <option value="Embedded Systems Engineer">Embedded Systems Engineer</option>
                  <option value="Security Analyst">Security Analyst</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Weekly Availability</label>
                <select
                  className="form-select"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                >
                  <option value="10-15 hrs/week">10-15 hrs/week (Standard)</option>
                  <option value="15-20 hrs/week">15-20 hrs/week (High)</option>
                  <option value="20+ hrs/week">20+ hrs/week (Dedicated)</option>
                </select>
              </div>
            </div>

            {/* Technical Skills */}
            <div className="form-group" style={{ marginTop: '6px' }}>
              <label className="form-label">Technical Skills (Type & Press Enter) *</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. React, Python, Docker..."
                  value={newSkillInput}
                  onChange={(e) => setNewSkillInput(e.target.value)}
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
                <span>Quick Add: </span>
                {COMMON_SKILLS.slice(0, 6).map((cs) => (
                  <button
                    key={cs}
                    type="button"
                    onClick={() => handleAddSkill(cs)}
                    style={{
                      margin: '1px 2px',
                      padding: '1px 5px',
                      fontSize: '11px',
                      background: skills.includes(cs) ? 'var(--mint-bg)' : '#F1F5F9',
                      color: skills.includes(cs) ? 'var(--mint-dark)' : 'var(--text-body)',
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
                {skills.map((s) => (
                  <SkillBadge
                    key={s}
                    skill={s}
                    status="default"
                    onRemove={handleRemoveSkill}
                  />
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
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddInterest();
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={handleAddInterest}
                >
                  Add
                </button>
              </div>

              <div className="skills-wrap" style={{ marginTop: '6px' }}>
                {interests.map((item) => (
                  <span key={item} className="badge badge-amber" style={{ padding: '2px 7px' }}>
                    {item}
                    <button
                      type="button"
                      onClick={() => handleRemoveInterest(item)}
                      style={{ background: 'none', border: 'none', marginLeft: '5px', cursor: 'pointer', color: 'inherit' }}
                    >
                      &times;
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Experience / Projects */}
            <div className="form-group">
              <label className="form-label">Projects & Past Experience</label>
              <textarea
                className="form-textarea"
                rows="2"
                value={projects}
                onChange={(e) => setProjects(e.target.value)}
                placeholder="Brief summary of projects built..."
              />
            </div>

            <div className="form-group">
              <label className="form-label">Bio</label>
              <textarea
                className="form-textarea"
                rows="2"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Short academic bio..."
              />
            </div>

            <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <CheckIcon size={14} />
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={loadProfile}
                disabled={saving}
              >
                Reset
              </button>
            </div>
          </form>
        </div>

        {/* Live Profile Card */}
        <div>
          <div className="card">
            <div className="card-header">
              <span className="card-title">Profile Preview</span>
              <span className="badge badge-navy">Active Profile</span>
            </div>

            <div style={{ textAlign: 'center', padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                backgroundColor: 'var(--navy)',
                color: '#FFFFFF',
                fontSize: '20px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '8px'
              }}>
                {name ? name.split(' ').map((n) => n[0]).join('').slice(0, 2) : 'AS'}
              </div>
              <h3 style={{ fontSize: '15px', color: 'var(--text-main)', fontWeight: 600 }}>{name || 'Student Name'}</h3>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{email || 'email@college.edu'}</div>
              <div style={{ marginTop: '6px', display: 'flex', justifyContent: 'center', gap: '6px' }}>
                <span className="badge badge-navy">{academicYear}</span>
                <span className="badge badge-mint">{preferredRole}</span>
              </div>
            </div>

            <div style={{ padding: '12px 0' }}>
              <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '4px' }}>
                Skills ({skills.length}):
              </div>
              <div className="skills-wrap">
                {skills.length > 0 ? (
                  skills.map((s) => <SkillBadge key={s} skill={s} status="default" />)
                ) : (
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No skills added.</span>
                )}
              </div>

              <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-main)', marginTop: '12px', marginBottom: '2px' }}>
                Weekly Availability:
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-body)' }}>
                {availability}
              </div>

              {projects && (
                <>
                  <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-main)', marginTop: '12px', marginBottom: '2px' }}>
                    Project Highlights:
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-body)', lineHeight: 1.4 }}>
                    {projects}
                  </div>
                </>
              )}

              {bio && (
                <>
                  <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-main)', marginTop: '12px', marginBottom: '2px' }}>
                    About:
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.4, fontStyle: 'italic' }}>
                    "{bio}"
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
