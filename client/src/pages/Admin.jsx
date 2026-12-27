import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Alert from '../components/Alert';
import { RefreshIcon, TrashIcon, CheckIcon } from '../components/Icons';

export default function Admin() {
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [reports, setReports] = useState([]);
  const [settings, setSettings] = useState(null);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // New Opportunity Form
  const [oppTitle, setOppTitle] = useState('');
  const [oppOrg, setOppOrg] = useState('');
  const [oppCategory, setOppCategory] = useState('Internship');
  const [oppDomain, setOppDomain] = useState('');
  const [oppSkills, setOppSkills] = useState('');
  const [oppDeadline, setOppDeadline] = useState('2026-08-01');
  const [oppEligibility, setOppEligibility] = useState('Enrolled undergraduate students');
  const [oppWorkMode, setOppWorkMode] = useState('Remote');
  const [oppUrl, setOppUrl] = useState('');
  const [oppDesc, setOppDesc] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, uRes, oRes, rRes, sRes, aRes] = await Promise.all([
        api.getAdminOverview(),
        api.getAdminUsers(),
        api.getAdminOpportunities(),
        api.getAdminReports(),
        api.getAdminSettings(),
        api.getAdminActivity(50)
      ]);
      if (ovRes.success) setOverview(ovRes.data);
      if (uRes.success) setUsers(uRes.data || []);
      if (oRes.success) setOpportunities(oRes.data || []);
      if (rRes.success) setReports(rRes.data || []);
      if (sRes.success) setSettings(sRes.data);
      if (aRes.success) setActivity(aRes.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load admin console.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const handleToggleUserActive = async (user) => {
    try {
      await api.updateAdminUser(user.id, { isActive: user.isActive === false });
      setNotice(`Updated status for ${user.email}.`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleChangeUserRole = async (user, role) => {
    try {
      await api.updateAdminUser(user.id, { role });
      setNotice(`Changed role for ${user.email} to ${role}.`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateOpp = async (e) => {
    e.preventDefault();
    setError(''); setNotice('');
    try {
      await api.createOpportunity({
        title: oppTitle,
        organization: oppOrg,
        category: oppCategory,
        domain: oppDomain || 'Computer Science',
        requiredSkills: oppSkills.split(',').map((s) => s.trim()).filter(Boolean),
        deadline: oppDeadline,
        eligibility: oppEligibility,
        workMode: oppWorkMode,
        location: oppWorkMode,
        applicationUrl: oppUrl,
        description: oppDesc
      });
      setOppTitle(''); setOppOrg(''); setOppDomain(''); setOppSkills(''); setOppUrl(''); setOppDesc('');
      setNotice('New opportunity added to catalog.');
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleOpp = async (opp) => {
    try {
      await api.updateOpportunity(opp.id, { isActive: opp.isActive === false });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteOpp = async (id, title) => {
    if (!window.confirm(`Delete opportunity "${title}"?`)) return;
    try {
      await api.deleteOpportunity(id);
      setNotice('Opportunity removed.');
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpdateReport = async (id, status) => {
    try {
      await api.updateAdminReport(id, { status });
      setNotice(`Report marked as ${status}.`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      const res = await api.updateAdminSettings(settings);
      if (res.success) {
        setSettings(res.data);
        setNotice('System settings saved.');
      }
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading && !overview) {
    return (
      <div className="page-content">
        <div className="state-box"><div className="state-title">Loading Admin Console...</div></div>
      </div>
    );
  }

  return (
    <div className="page-content">
      <div className="page-header">
        <div>
          <h2 className="page-heading">Administrator Console</h2>
          <p className="page-subheading">Manage platform users, opportunities, moderation reports, settings, and activity logs.</p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={loadAll}><RefreshIcon size={13} /> Refresh</button>
      </div>

      {error && <Alert type="error" title="Error">{error}</Alert>}
      {notice && <Alert type="success" title="Saved">{notice}</Alert>}

      <div className="filter-tabs" style={{ marginBottom: '14px' }}>
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'users', label: `Users (${users.length})` },
          { id: 'opportunities', label: `Opportunities (${opportunities.length})` },
          { id: 'reports', label: `Reports (${reports.filter((r) => r.status === 'Open').length} Open)` },
          { id: 'settings', label: 'Settings' },
          { id: 'activity', label: 'Activity Log' }
        ].map((t) => (
          <button key={t.id} className={`filter-tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && overview && (
        <>
          <div className="stats-grid">
            <div className="stat-card"><div className="stat-label">Registered Users</div><div className="stat-value">{overview.counts.users}</div><div className="stat-caption">{overview.counts.activeUsers} active accounts</div></div>
            <div className="stat-card"><div className="stat-label">Opportunities</div><div className="stat-value">{overview.counts.opportunities}</div><div className="stat-caption">{overview.counts.activeOpportunities} published</div></div>
            <div className="stat-card"><div className="stat-label">Projects / Teams</div><div className="stat-value">{overview.counts.projects}</div><div className="stat-caption">{overview.counts.teams} saved teams</div></div>
            <div className="stat-card"><div className="stat-label">Meetings / Docs</div><div className="stat-value">{overview.counts.meetings + overview.counts.documents}</div><div className="stat-caption">{overview.counts.meetings} meetings • {overview.counts.documents} docs</div></div>
            <div className="stat-card"><div className="stat-label">Open Reports</div><div className="stat-value" style={{ color: overview.counts.openReports > 0 ? 'var(--danger)' : 'var(--mint)' }}>{overview.counts.openReports}</div><div className="stat-caption">Moderation queue</div></div>
          </div>

          <div className="card">
            <div className="card-header"><span className="card-title">AI &amp; Engine Configuration Status</span></div>
            <div style={{ fontSize: '12.5px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div><strong>OpenAI API Key:</strong> <span className={`badge ${overview.aiStatus.openAiKeyConfigured ? 'badge-mint' : 'badge-amber'}`}>{overview.aiStatus.openAiKeyConfigured ? 'Configured' : 'Not Configured'}</span></div>
              <div><strong>Models:</strong> Embeddings <code>{overview.aiStatus.embeddingModel}</code> &bull; Generation <code>{overview.aiStatus.generationModel}</code></div>
              <div><strong>Guaranteed Local Fallback:</strong> {overview.aiStatus.localFallback}</div>
            </div>
          </div>
        </>
      )}

      {/* USERS */}
      {tab === 'users' && (
        <div className="card">
          <div className="card-header"><span className="card-title">Platform Users ({users.length})</span></div>
          <div className="table-container">
            <table className="data-table">
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td><strong>{u.name}</strong>{u.isDemonstration && <span className="badge" style={{ marginLeft: '5px' }}>Demo</span>}</td>
                    <td>{u.email}</td>
                    <td>
                      <select className="form-select" style={{ width: 'auto', padding: '2px 6px', fontSize: '11.5px' }} value={u.role} onChange={(e) => handleChangeUserRole(u, e.target.value)}>
                        <option value="student">student</option>
                        <option value="mentor">mentor</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td><span className={`badge ${u.isActive !== false ? 'badge-mint' : 'badge-danger'}`}>{u.isActive !== false ? 'Active' : 'Disabled'}</span></td>
                    <td>
                      <button className="btn btn-outline btn-sm" onClick={() => handleToggleUserActive(u)}>
                        {u.isActive !== false ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* OPPORTUNITIES */}
      {tab === 'opportunities' && (
        <>
          <div className="card">
            <div className="card-header"><span className="card-title">Add New Opportunity</span></div>
            <form onSubmit={handleCreateOpp}>
              <div className="form-grid">
                <div className="form-group"><label className="form-label">Title *</label><input className="form-input" value={oppTitle} onChange={(e) => setOppTitle(e.target.value)} required /></div>
                <div className="form-group"><label className="form-label">Organization *</label><input className="form-input" value={oppOrg} onChange={(e) => setOppOrg(e.target.value)} required /></div>
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select className="form-select" value={oppCategory} onChange={(e) => setOppCategory(e.target.value)}>
                    <option>Internship</option><option>Hackathon</option><option>Competition</option>
                    <option>Research Fellowship</option><option>Workshop</option><option>Scholarship</option>
                    <option>Academic Program</option><option>Training Program</option><option>Project Opportunity</option>
                  </select>
                </div>
                <div className="form-group"><label className="form-label">Domain</label><input className="form-input" value={oppDomain} onChange={(e) => setOppDomain(e.target.value)} placeholder="e.g. Artificial Intelligence" /></div>
                <div className="form-group"><label className="form-label">Required Skills (comma-separated)</label><input className="form-input" value={oppSkills} onChange={(e) => setOppSkills(e.target.value)} placeholder="Python, React, SQL" /></div>
                <div className="form-group"><label className="form-label">Deadline</label><input type="date" className="form-input" value={oppDeadline} onChange={(e) => setOppDeadline(e.target.value)} /></div>
                <div className="form-group"><label className="form-label">Work Mode</label><select className="form-select" value={oppWorkMode} onChange={(e) => setOppWorkMode(e.target.value)}><option>Remote</option><option>Hybrid</option><option>On-site</option></select></div>
                <div className="form-group"><label className="form-label">Application URL</label><input className="form-input" value={oppUrl} onChange={(e) => setOppUrl(e.target.value)} placeholder="https://..." /></div>
              </div>
              <div className="form-group"><label className="form-label">Eligibility Criteria</label><input className="form-input" value={oppEligibility} onChange={(e) => setOppEligibility(e.target.value)} /></div>
              <div className="form-group"><label className="form-label">Description</label><textarea className="form-textarea" rows="2" value={oppDesc} onChange={(e) => setOppDesc(e.target.value)} /></div>
              <button type="submit" className="btn btn-primary btn-sm"><CheckIcon size={13} /> Publish Opportunity</button>
            </form>
          </div>

          <div className="card">
            <div className="card-header"><span className="card-title">Manage Opportunities ({opportunities.length})</span></div>
            <div className="table-container">
              <table className="data-table">
                <thead><tr><th>Title</th><th>Category</th><th>Deadline</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {opportunities.map((o) => (
                    <tr key={o.id}>
                      <td><strong>{o.title}</strong><div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{o.organization}</div></td>
                      <td><span className="badge badge-navy">{o.category}</span></td>
                      <td>{o.deadline}</td>
                      <td><span className={`badge ${o.isActive !== false ? 'badge-mint' : 'badge-danger'}`}>{o.isActive !== false ? 'Active' : 'Hidden'}</span></td>
                      <td style={{ display: 'flex', gap: '4px' }}>
                        <button className="btn btn-outline btn-sm" onClick={() => handleToggleOpp(o)}>{o.isActive !== false ? 'Hide' : 'Show'}</button>
                        <button className="btn btn-sm doc-delete-btn" onClick={() => handleDeleteOpp(o.id, o.title)}><TrashIcon size={12} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* REPORTS */}
      {tab === 'reports' && (
        <div className="card">
          <div className="card-header"><span className="card-title">Reported Content Queue ({reports.length})</span></div>
          {reports.length === 0 ? <div className="state-desc">No reports submitted yet.</div> : (
            <div className="table-container">
              <table className="data-table">
                <thead><tr><th>Target</th><th>Reason</th><th>Reporter</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {reports.map((r) => (
                    <tr key={r.id}>
                      <td><strong>{r.targetTitle || r.targetId}</strong><div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{r.targetType}</div></td>
                      <td>{r.reason}</td>
                      <td>{r.reporterName}</td>
                      <td><span className={`badge ${r.status === 'Open' ? 'badge-amber' : r.status === 'Resolved' ? 'badge-mint' : ''}`}>{r.status}</span></td>
                      <td>
                        {r.status === 'Open' ? (
                          <div style={{ display: 'flex', gap: '4px' }}>
                            <button className="btn btn-success btn-sm" onClick={() => handleUpdateReport(r.id, 'Resolved')}>Resolve</button>
                            <button className="btn btn-outline btn-sm" onClick={() => handleUpdateReport(r.id, 'Dismissed')}>Dismiss</button>
                          </div>
                        ) : <span style={{ fontSize: '11px', color: 'var(--text-light)' }}>Closed</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SETTINGS */}
      {tab === 'settings' && settings && (
        <div className="card">
          <div className="card-header"><span className="card-title">System Settings</span></div>
          <form onSubmit={handleSaveSettings}>
            <div className="form-grid">
              <div className="form-group"><label className="form-label">Platform Name</label><input className="form-input" value={settings.platformName} onChange={(e) => setSettings({ ...settings, platformName: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Academic Session</label><input className="form-input" value={settings.academicSession} onChange={(e) => setSettings({ ...settings, academicSession: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Hybrid Semantic Weight</label><input type="number" step="0.05" min="0" max="1" className="form-input" value={settings.hybridSemanticWeight} onChange={(e) => setSettings({ ...settings, hybridSemanticWeight: parseFloat(e.target.value) })} /></div>
              <div className="form-group"><label className="form-label">Hybrid Skill Weight</label><input type="number" step="0.05" min="0" max="1" className="form-input" value={settings.hybridSkillWeight} onChange={(e) => setSettings({ ...settings, hybridSkillWeight: parseFloat(e.target.value) })} /></div>
              <div className="form-group"><label className="form-label">Max Document Upload (MB)</label><input type="number" min="1" max="25" className="form-input" value={settings.maxUploadSizeMb} onChange={(e) => setSettings({ ...settings, maxUploadSizeMb: parseInt(e.target.value, 10) })} /></div>
            </div>
            <div style={{ display: 'flex', gap: '16px', marginBottom: '14px', fontSize: '12.5px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                <input type="checkbox" checked={settings.allowSelfRegistration !== false} onChange={(e) => setSettings({ ...settings, allowSelfRegistration: e.target.checked })} />
                Allow Self-Registration
              </label>
            </div>
            <button type="submit" className="btn btn-primary btn-sm"><CheckIcon size={13} /> Save Settings</button>
          </form>
        </div>
      )}

      {/* ACTIVITY LOG */}
      {tab === 'activity' && (
        <div className="card">
          <div className="card-header"><span className="card-title">Platform Activity Log ({activity.length})</span></div>
          {activity.length === 0 ? <div className="state-desc">No activity recorded yet.</div> : (
            <div className="table-container">
              <table className="data-table">
                <thead><tr><th>Timestamp</th><th>Actor</th><th>Action</th><th>Details</th></tr></thead>
                <tbody>
                  {activity.map((log) => (
                    <tr key={log.id}>
                      <td style={{ whiteSpace: 'nowrap', fontSize: '11px' }}>{new Date(log.timestamp).toLocaleString()}</td>
                      <td>{log.actorName} <span className="badge">{log.actorRole}</span></td>
                      <td><code>{log.action}</code></td>
                      <td style={{ fontSize: '12px' }}>{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
