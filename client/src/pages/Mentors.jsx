import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Alert from '../components/Alert';
import SkillBadge from '../components/SkillBadge';
import { MentorIcon, RefreshIcon, CheckIcon } from '../components/Icons';

const DOMAIN_OPTIONS = [
  'All Domains',
  'Artificial Intelligence',
  'Cloud Computing',
  'Cybersecurity',
  'Full-Stack Web Systems',
  'Natural Language Processing',
  'IoT Security'
];

export default function Mentors({ currentUser }) {
  const [mentors, setMentors] = useState([]);
  const [projects, setProjects] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState('');

  // Matching filters
  const [selectedDomain, setSelectedDomain] = useState('All Domains');
  const [filterSkill, setFilterSkill] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [isMatched, setIsMatched] = useState(false);

  // Mentor profile edit (only visible for logged-in mentors)
  const [showMentorEdit, setShowMentorEdit] = useState(false);
  const [mentorExpertise, setMentorExpertise] = useState('');
  const [mentorDomains, setMentorDomains] = useState('');
  const [mentorAvail, setMentorAvail] = useState('');
  const [mentorCapacity, setMentorCapacity] = useState('');
  const [mentorBio, setMentorBio] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [mRes, pRes, rRes] = await Promise.all([
        api.getMentors(),
        api.getProjects(),
        api.getMentorshipRequests().catch(() => ({ success: false, data: [] }))
      ]);
      if (mRes.success) {
        setMentors(mRes.data);
        setIsMatched(false);
        if (currentUser?.role === 'mentor') {
          const mine = mRes.data.find((m) => m.id === currentUser.id || m.email === currentUser.email);
          if (mine) {
            setMentorExpertise((mine.expertise || []).join(', '));
            setMentorDomains((mine.domains || []).join(', '));
            setMentorAvail(mine.availability || '');
            setMentorCapacity(mine.guidanceCapacity || '');
            setMentorBio(mine.bio || '');
          }
        }
      }
      if (pRes.success) {
        setProjects(pRes.data || []);
        if (!selectedProjectId && pRes.data.length > 0) setSelectedProjectId(pRes.data[0].id);
      }
      if (rRes.success) setRequests(rRes.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load mentors.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleMatchMentors = async () => {
    setLoading(true);
    setError(null);
    try {
      const proj = projects.find((p) => p.id === selectedProjectId);
      const skills = filterSkill
        ? filterSkill.split(',').map((s) => s.trim()).filter(Boolean)
        : (proj?.requiredSkills || []);
      const domain = selectedDomain === 'All Domains' ? '' : selectedDomain;
      const res = await api.matchMentors(skills, domain, proj?.description || '');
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

  const handleSendRequest = async (mentor) => {
    const message = window.prompt(
      `Send mentorship request to ${mentor.name}:`,
      `Hello ${mentor.name}, our team would appreciate your guidance on our project.`
    );
    if (!message) return;
    try {
      const res = await api.sendMentorshipRequest({
        mentorId: mentor.id,
        projectId: selectedProjectId || null,
        message
      });
      if (res.success) {
        setNotice(`Mentorship request sent to ${mentor.name}.`);
        const rRes = await api.getMentorshipRequests();
        if (rRes.success) setRequests(rRes.data || []);
      }
    } catch (err) {
      setError(err.message || 'Could not send request.');
    }
  };

  const handleRespondRequest = async (reqId, status) => {
    const note = window.prompt(`Optional response note (${status}):`, status === 'Accepted' ? 'Happy to mentor your team.' : 'Currently at full capacity.');
    try {
      const res = await api.respondMentorshipRequest(reqId, { status, mentorResponse: note || '' });
      if (res.success) {
        setNotice(`Request marked as ${status}.${status === 'Accepted' ? ' Mentor automatically assigned to project.' : ''}`);
        const rRes = await api.getMentorshipRequests();
        if (rRes.success) setRequests(rRes.data || []);
      }
    } catch (err) {
      setError(err.message || 'Failed to update request.');
    }
  };

  const handleSaveMentorProfile = async (e) => {
    e.preventDefault();
    try {
      const res = await api.updateMentorProfile({
        expertise: mentorExpertise.split(',').map((s) => s.trim()).filter(Boolean),
        domains: mentorDomains.split(',').map((s) => s.trim()).filter(Boolean),
        availability: mentorAvail,
        guidanceCapacity: mentorCapacity,
        bio: mentorBio
      });
      if (res.success) {
        setNotice('Mentor profile updated.');
        setShowMentorEdit(false);
        loadAll();
      }
    } catch (err) {
      setError(err.message || 'Failed to update mentor profile.');
    }
  };

  return (
    <div className="page-content">
      <div className="page-header">
        <div>
          <h2 className="page-heading">Faculty & Industry Mentors</h2>
          <p className="page-subheading">
            Match project teams with advisors using expertise overlap, TF-IDF semantic alignment, and mentorship requests.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          {currentUser?.role === 'mentor' && (
            <button className="btn btn-primary btn-sm" onClick={() => setShowMentorEdit(!showMentorEdit)}>
              {showMentorEdit ? 'Close Editor' : 'Edit My Mentor Profile'}
            </button>
          )}
          <button className="btn btn-outline btn-sm" onClick={loadAll}>
            <RefreshIcon size={13} /> Reset
          </button>
        </div>
      </div>

      {error && <Alert type="error" title="Error">{error}</Alert>}
      {notice && <Alert type="success" title="Updated">{notice}</Alert>}

      {/* Mentor Self-Profile Editor */}
      {showMentorEdit && currentUser?.role === 'mentor' && (
        <div className="card">
          <div className="card-header"><span className="card-title">Update My Mentor Profile</span></div>
          <form onSubmit={handleSaveMentorProfile}>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Expertise Skills (comma-separated)</label>
                <input className="form-input" value={mentorExpertise} onChange={(e) => setMentorExpertise(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Research Domains (comma-separated)</label>
                <input className="form-input" value={mentorDomains} onChange={(e) => setMentorDomains(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Availability</label>
                <input className="form-input" value={mentorAvail} onChange={(e) => setMentorAvail(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Guidance Capacity</label>
                <input className="form-input" value={mentorCapacity} onChange={(e) => setMentorCapacity(e.target.value)} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Bio</label>
              <textarea className="form-textarea" rows="2" value={mentorBio} onChange={(e) => setMentorBio(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary btn-sm"><CheckIcon size={13} /> Save Mentor Profile</button>
          </form>
        </div>
      )}

      {/* Filter Bar */}
      <div className="filter-bar">
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div>
            <label style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-main)', marginRight: '5px' }}>Project:</label>
            <select className="form-select" style={{ display: 'inline-block', width: 'auto', padding: '4px 8px', fontSize: '12px' }} value={selectedProjectId} onChange={(e) => setSelectedProjectId(e.target.value)}>
              <option value="">Manual Skills Only</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-main)', marginRight: '5px' }}>Domain:</label>
            <select className="form-select" style={{ display: 'inline-block', width: 'auto', padding: '4px 8px', fontSize: '12px' }} value={selectedDomain} onChange={(e) => setSelectedDomain(e.target.value)}>
              {DOMAIN_OPTIONS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-main)', marginRight: '5px' }}>Skills:</label>
            <input type="text" className="form-input" style={{ display: 'inline-block', width: '170px', padding: '4px 8px', fontSize: '12px' }} placeholder="e.g. Python, PyTorch" value={filterSkill} onChange={(e) => setFilterSkill(e.target.value)} />
          </div>
          <button className="btn btn-primary btn-sm" onClick={handleMatchMentors}>
            <MentorIcon size={13} /> Rank Mentors
          </button>
        </div>
      </div>

      {/* Mentor Cards */}
      {loading ? (
        <div className="state-box">
          <div className="state-title">Loading Mentors...</div>
          <div className="state-desc">Evaluating faculty and industry profiles.</div>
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

              <div style={{ fontSize: '12px', color: 'var(--text-body)', marginBottom: '8px', lineHeight: 1.4 }}>{mentor.bio}</div>

              {isMatched && mentor.explanation && (
                <div style={{ fontSize: '11.5px', color: 'var(--navy)', backgroundColor: 'var(--navy-subtle)', border: '1px solid var(--navy-border)', borderRadius: '4px', padding: '6px 8px', marginBottom: '8px' }}>
                  {mentor.explanation} (TF-IDF {mentor.tfidfScore}%)
                </div>
              )}

              <div style={{ marginBottom: '8px' }}>
                <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '3px' }}>Domains:</div>
                <div className="skills-wrap">{(mentor.domains || []).map((dom) => <span key={dom} className="badge badge-navy">{dom}</span>)}</div>
              </div>

              <div style={{ marginBottom: '8px' }}>
                <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '3px' }}>Expertise:</div>
                <div className="skills-wrap">
                  {(mentor.expertise || []).map((exp) => (
                    <SkillBadge key={exp} skill={exp} status={mentor.matchedExpertise?.includes(exp) ? 'matched' : 'default'} />
                  ))}
                </div>
              </div>

              <div style={{ fontSize: '11px', color: 'var(--text-muted)', borderTop: '1px solid #F1F5F9', paddingTop: '8px', marginTop: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span><strong>Hours:</strong> {mentor.availability} &bull; {mentor.guidanceCapacity}</span>
                {currentUser?.role === 'student' && (
                  <button className="btn btn-outline btn-sm" onClick={() => handleSendRequest(mentor)}>
                    Request Mentorship
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Mentorship Requests Table */}
      {requests.length > 0 && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">Mentorship Requests ({requests.length})</span>
            <span className="card-subtitle">
              {currentUser?.role === 'mentor' ? 'Review incoming requests from student teams' : 'Track your sent mentorship requests'}
            </span>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr><th>Project</th><th>Mentor</th><th>Student</th><th>Message</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.projectTitle}</strong></td>
                    <td>{r.mentorName}</td>
                    <td>{r.requesterName}</td>
                    <td style={{ fontSize: '12px' }}>
                      {r.message}
                      {r.mentorResponse && <div style={{ color: 'var(--navy)', marginTop: '2px', fontSize: '11px' }}>Reply: {r.mentorResponse}</div>}
                    </td>
                    <td>
                      <span className={`badge ${r.status === 'Accepted' ? 'badge-mint' : r.status === 'Declined' ? 'badge-danger' : 'badge-amber'}`}>
                        {r.status}
                      </span>
                    </td>
                    <td>
                      {(currentUser?.role === 'mentor' || currentUser?.role === 'admin') && r.status === 'Pending' ? (
                        <div style={{ display: 'flex', gap: '4px' }}>
                          <button className="btn btn-success btn-sm" onClick={() => handleRespondRequest(r.id, 'Accepted')}>Accept</button>
                          <button className="btn btn-outline btn-sm" onClick={() => handleRespondRequest(r.id, 'Declined')}>Decline</button>
                        </div>
                      ) : (
                        <span style={{ fontSize: '11px', color: 'var(--text-light)' }}>{r.status}</span>
                      )}
                    </td>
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
