import React, { useState, useEffect } from 'react';
import api, { setAuthToken } from '../services/api';
import Alert from '../components/Alert';

export default function AuthPage({ onAuthenticated }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('student');
  const [department, setDepartment] = useState('Computer Science & Engineering');
  const [academicYear, setAcademicYear] = useState('3rd Year B.Tech CSE');
  const [designation, setDesignation] = useState('Faculty Mentor');
  const [demoAccounts, setDemoAccounts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getDemoAccounts()
      .then((res) => {
        if (res.success) setDemoAccounts(res.data || []);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      let res;
      if (mode === 'login') {
        res = await api.login({ email, password });
      } else {
        res = await api.register({
          name,
          email,
          password,
          role,
          department,
          academicYear: role === 'student' ? academicYear : undefined,
          designation: role === 'mentor' ? designation : undefined
        });
      }

      if (res.success && res.token) {
        setAuthToken(res.token);
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = async (acc) => {
    setError('');
    setLoading(true);
    setEmail(acc.email);
    setPassword('Demo@2026');
    setMode('login');
    try {
      const res = await api.login({ email: acc.email, password: 'Demo@2026' });
      if (res.success && res.token) {
        setAuthToken(res.token);
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err.message || 'Demo sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg-app)', display: 'flex', flexDirection: 'column' }}>
      {/* Top Bar matching app header */}
      <header className="app-header" style={{ padding: '0 32px' }}>
        <div className="header-left">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1E3A6C" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          </svg>
          <span style={{ fontWeight: 700, fontSize: '15px', color: 'var(--navy)' }}>CollabAcademic</span>
          <span className="badge badge-navy" style={{ marginLeft: '6px' }}>B.Tech CSE Final Year Project</span>
        </div>
        <div className="header-right">
          <button
            className={`btn btn-sm ${mode === 'login' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => { setMode('login'); setError(''); }}
          >
            Sign In
          </button>
          <button
            className={`btn btn-sm ${mode === 'register' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => { setMode('register'); setError(''); }}
          >
            Register
          </button>
        </div>
      </header>

      {/* Main Split Landing + Auth Card */}
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '28px 24px' }}>
        <div className="layout-split" style={{ maxWidth: '1060px', width: '100%', alignItems: 'stretch', gap: '24px' }}>
          {/* Platform Overview Panel (Navy Brand) */}
          <div style={{
            backgroundColor: 'var(--navy)',
            color: '#FFFFFF',
            borderRadius: 'var(--radius-md)',
            padding: '28px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between'
          }}>
            <div>
              <span className="badge" style={{ backgroundColor: 'rgba(255,255,255,0.12)', color: '#FFFFFF', borderColor: 'rgba(255,255,255,0.2)', marginBottom: '12px' }}>
                Academic Session 2026
              </span>
              <h1 style={{ fontSize: '21px', fontWeight: 700, lineHeight: 1.3, marginBottom: '10px' }}>
                AI-Powered Academic Opportunity Matching, Team Formation & Collaboration Platform
              </h1>
              <p style={{ fontSize: '12.5px', color: '#CBD5E1', lineHeight: 1.6, marginBottom: '18px' }}>
                A unified environment connecting students, faculty mentors, and administrators across the full academic project lifecycle.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '9px', fontSize: '12px', color: '#E2E8F0' }}>
                <div>&#10003; NLP Student Profile & Skill Gap Analysis</div>
                <div>&#10003; Opportunity Matching (Eligibility + TF-IDF / Hybrid AI)</div>
                <div>&#10003; Complementary Skill-Based Team Formation</div>
                <div>&#10003; Intelligent Faculty & Industry Mentor Matching</div>
                <div>&#10003; Collaborative Workspace (Tasks, Milestones & Notes)</div>
                <div>&#10003; Meeting Intelligence (Decisions & Action Extraction)</div>
                <div>&#10003; RAG Knowledge Assistant (PDF/TXT Source Citations)</div>
              </div>
            </div>

            <div style={{ marginTop: '24px', paddingTop: '14px', borderTop: '1px solid rgba(255,255,255,0.14)', fontSize: '11px', color: '#CBD5E1' }}>
              Dept. of Computer Science & Engineering &bull; Role-Based Access Control (Student, Mentor, Admin)
            </div>
          </div>

          {/* Auth Form Card */}
          <div className="card" style={{ marginBottom: 0, padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div className="card-header">
                <div>
                  <h2 className="card-title" style={{ fontSize: '16px' }}>
                    {mode === 'login' ? 'Sign In to Platform' : 'Create Account'}
                  </h2>
                  <div className="card-subtitle">
                    {mode === 'login'
                      ? 'Access your personalized dashboard and workspace'
                      : 'Register as a Student or Faculty Mentor'}
                  </div>
                </div>
              </div>

              {error && <Alert type="error" title="Authentication Error">{error}</Alert>}

              <form onSubmit={handleSubmit}>
                {mode === 'register' && (
                  <>
                    <div className="form-group">
                      <label className="form-label">Full Name *</label>
                      <input
                        type="text"
                        className="form-input"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Rohan Verma"
                        required
                      />
                    </div>
                    <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                      <div className="form-group">
                        <label className="form-label">Account Role *</label>
                        <select className="form-select" value={role} onChange={(e) => setRole(e.target.value)}>
                          <option value="student">Student</option>
                          <option value="mentor">Faculty Mentor</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">{role === 'student' ? 'Academic Year' : 'Designation'}</label>
                        {role === 'student' ? (
                          <select className="form-select" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)}>
                            <option value="1st Year B.Tech CSE">1st Year B.Tech CSE</option>
                            <option value="2nd Year B.Tech CSE">2nd Year B.Tech CSE</option>
                            <option value="3rd Year B.Tech CSE">3rd Year B.Tech CSE</option>
                            <option value="4th Year B.Tech CSE">4th Year B.Tech CSE</option>
                            <option value="Postgraduate M.Tech">Postgraduate M.Tech</option>
                          </select>
                        ) : (
                          <input
                            type="text"
                            className="form-input"
                            value={designation}
                            onChange={(e) => setDesignation(e.target.value)}
                          />
                        )}
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Department</label>
                      <input
                        type="text"
                        className="form-input"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                      />
                    </div>
                  </>
                )}

                <div className="form-group">
                  <label className="form-label">Email Address *</label>
                  <input
                    type="email"
                    className="form-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@college.edu"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Password *</label>
                  <input
                    type="password"
                    className="form-input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter password'}
                    required
                  />
                </div>

                <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', padding: '8px' }}>
                  {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
                </button>
              </form>

              <div style={{ textAlign: 'center', marginTop: '12px', fontSize: '12px', color: 'var(--text-muted)' }}>
                {mode === 'login' ? (
                  <>New to CollabAcademic? <button type="button" style={{ background: 'none', border: 'none', color: 'var(--navy)', fontWeight: 600, cursor: 'pointer' }} onClick={() => { setMode('register'); setError(''); }}>Register here</button></>
                ) : (
                  <>Already have an account? <button type="button" style={{ background: 'none', border: 'none', color: 'var(--navy)', fontWeight: 600, cursor: 'pointer' }} onClick={() => { setMode('login'); setError(''); }}>Sign in</button></>
                )}
              </div>
            </div>

            {/* One-Click Demo Role Access */}
            {demoAccounts.length > 0 && (
              <div style={{ marginTop: '18px', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
                <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase' }}>
                  Demonstration Accounts (One-Click Sign In)
                </div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {demoAccounts.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={loading}
                      onClick={() => handleQuickDemo(acc)}
                      title={`${acc.email}`}
                    >
                      {acc.label}
                    </button>
                  ))}
                </div>
                <div style={{ fontSize: '10.5px', color: 'var(--text-light)', marginTop: '5px' }}>
                  Demo password: <code>Demo@2026</code> (local seed accounts only)
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
