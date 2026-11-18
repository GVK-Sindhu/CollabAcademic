import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Alert from '../components/Alert';
import SkillBadge from '../components/SkillBadge';
import { MentorIcon, RefreshIcon } from '../components/Icons';

const DOMAIN_OPTIONS = [
  'All Domains',
  'Artificial Intelligence',
  'Cloud Computing',
  'Cybersecurity',
  'Full-Stack Web Systems'
];

export default function Mentors() {
  const [mentors, setMentors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Matching filters
  const [selectedDomain, setSelectedDomain] = useState('All Domains');
  const [filterSkill, setFilterSkill] = useState('');
  const [isMatched, setIsMatched] = useState(false);

  const loadMentors = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getMentors();
      if (res.success) {
        setMentors(res.data);
        setIsMatched(false);
      }
    } catch (err) {
      setError(err.message || 'Failed to load mentors.');
    } finally {
      setLoading(false);
    }
  };

  const handleMatchMentors = async () => {
    setLoading(true);
    setError(null);
    try {
      const skills = filterSkill
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const domain = selectedDomain === 'All Domains' ? '' : selectedDomain;

      const res = await api.matchMentors(skills, domain);
      if (res.success) {
        setMentors(res.data);
        setIsMatched(true);
      }
    } catch (err) {
      setError(err.message || 'Failed to rank mentors.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMentors();
  }, []);

  return (
    <div className="page-content">
      <div className="page-header">
        <div>
          <h2 className="page-heading">Faculty & Industry Mentors</h2>
          <p className="page-subheading">
            Connect project teams with specialized faculty advisors and industry mentors based on technical domain.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button className="btn btn-outline btn-sm" onClick={loadMentors}>
            <RefreshIcon size={13} /> Reset
          </button>
        </div>
      </div>

      {error && (
        <Alert type="error" title="Error">
          {error}
        </Alert>
      )}

      {/* Filter Bar */}
      <div className="filter-bar">
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div>
            <label style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-main)', marginRight: '5px' }}>
              Domain:
            </label>
            <select
              className="form-select"
              style={{ display: 'inline-block', width: 'auto', padding: '4px 8px', fontSize: '12px' }}
              value={selectedDomain}
              onChange={(e) => setSelectedDomain(e.target.value)}
            >
              {DOMAIN_OPTIONS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-main)', marginRight: '5px' }}>
              Skills:
            </label>
            <input
              type="text"
              className="form-input"
              style={{ display: 'inline-block', width: '180px', padding: '4px 8px', fontSize: '12px' }}
              placeholder="e.g. Python, PyTorch..."
              value={filterSkill}
              onChange={(e) => setFilterSkill(e.target.value)}
            />
          </div>

          <button className="btn btn-primary btn-sm" onClick={handleMatchMentors}>
            <MentorIcon size={13} /> Filter Mentors
          </button>
        </div>
      </div>

      {loading ? (
        <div className="state-box">
          <div className="state-title">Loading Mentors...</div>
          <div className="state-desc">Retrieving faculty and industry profiles.</div>
        </div>
      ) : (
        <div className="layout-split">
          {mentors.map((mentor) => (
            <div key={mentor.id} className="card">
              <div className="card-header">
                <div>
                  <h3 style={{ fontSize: '14.5px', fontWeight: 600, color: 'var(--text-main)' }}>{mentor.name}</h3>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{mentor.designation}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-light)' }}>{mentor.department}</div>
                </div>
                {isMatched && (
                  <span className={`badge ${mentor.matchScore >= 70 ? 'badge-mint' : 'badge-navy'}`} style={{ fontWeight: 600 }}>
                    {mentor.matchScore}% Match
                  </span>
                )}
              </div>

              <div style={{ fontSize: '12px', color: 'var(--text-body)', marginBottom: '8px', lineHeight: 1.4 }}>
                {mentor.bio}
              </div>

              <div style={{ marginBottom: '8px' }}>
                <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '3px' }}>
                  Domains:
                </div>
                <div className="skills-wrap">
                  {(mentor.domains || []).map((dom) => (
                    <span key={dom} className="badge badge-navy">{dom}</span>
                  ))}
                </div>
              </div>

              <div style={{ marginBottom: '8px' }}>
                <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '3px' }}>
                  Expertise:
                </div>
                <div className="skills-wrap">
                  {(mentor.expertise || []).map((exp) => (
                    <SkillBadge
                      key={exp}
                      skill={exp}
                      status={mentor.matchedExpertise && mentor.matchedExpertise.includes(exp) ? 'matched' : 'default'}
                    />
                  ))}
                </div>
              </div>

              <div style={{ fontSize: '11px', color: 'var(--text-muted)', borderTop: '1px solid #F1F5F9', paddingTop: '6px', marginTop: '6px', display: 'flex', justifyContent: 'space-between' }}>
                <span><strong>Hours:</strong> {mentor.availability}</span>
                <span>{mentor.email}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
