import React, { useState, useEffect, useRef } from 'react';
import api from '../services/api';
import Alert from '../components/Alert';
import { MeetingIcon, UploadIcon, TrashIcon, RefreshIcon } from '../components/Icons';

const SAMPLE_TRANSCRIPT = `Capstone Weekly Sync - Oct 14, 2026
Aarav: Today we reviewed the backend API integration and the RAG pipeline status.
Divya: The React dashboard and profile form are almost ready, just need final responsive checks.
Decision: We agreed to use local TF-IDF cosine similarity as our reliable baseline fallback when OpenAI API credits are unavailable.
Decision: Confirmed we will stick with the Navy and White academic design theme across all modules.
Aarav will complete the pdf-parse v2 text extraction fix and test multi-page PDF chunking by Friday.
Bhavna will evaluate opportunity matching precision against 10 student test scenarios by 2026-10-22.
Please prepare the architecture diagram for the review presentation.
We also need to verify CORS and JWT authentication headers before final submission.`;

export default function Meetings({ setActivePage }) {
  const [meetings, setMeetings] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectedMeeting, setSelectedMeeting] = useState(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Form
  const [title, setTitle] = useState('Weekly Capstone Sync');
  const [projectId, setProjectId] = useState('');
  const [meetingDate, setMeetingDate] = useState(new Date().toISOString().split('T')[0]);
  const [transcript, setTranscript] = useState('');
  const fileInputRef = useRef(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [mRes, pRes] = await Promise.all([api.getMeetings(), api.getProjects()]);
      if (mRes.success) {
        setMeetings(mRes.data || []);
        if (!selectedMeeting && mRes.data?.length > 0) setSelectedMeeting(mRes.data[0]);
      }
      if (pRes.success) {
        setProjects(pRes.data || []);
        if (!projectId && pRes.data?.length > 0) setProjectId(pRes.data[0].id);
      }
    } catch (err) {
      setError(err.message || 'Failed to load meetings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAnalyze = async (e) => {
    e.preventDefault();
    setError(''); setNotice('');
    if (transcript.trim().length < 20) {
      setError('Please enter at least 20 characters of meeting notes or transcript.');
      return;
    }
    setAnalyzing(true);
    try {
      const res = await api.analyzeMeeting({ title, projectId: projectId || null, meetingDate, transcript });
      if (res.success) {
        setNotice(`Meeting analyzed using ${res.data.modeLabel}.`);
        setMeetings((prev) => [res.data, ...prev]);
        setSelectedMeeting(res.data);
        setTranscript('');
      }
    } catch (err) {
      setError(err.message || 'Meeting analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(''); setNotice('');
    setAnalyzing(true);
    try {
      const formData = new FormData();
      formData.append('transcriptFile', file);
      formData.append('title', title || file.name.replace(/\.txt$/i, ''));
      if (projectId) formData.append('projectId', projectId);
      formData.append('meetingDate', meetingDate);
      const res = await api.uploadMeetingTranscript(formData);
      if (res.success) {
        setNotice(`Uploaded & analyzed "${file.name}".`);
        setMeetings((prev) => [res.data, ...prev]);
        setSelectedMeeting(res.data);
      }
    } catch (err) {
      setError(err.message || 'Transcript upload failed.');
    } finally {
      setAnalyzing(false);
      fileInputRef.current.value = '';
    }
  };

  const handleConvertAction = async (meeting, item) => {
    const targetProj = meeting.projectId || projectId;
    if (!targetProj) {
      setError('Please select a target project before converting an action item.');
      return;
    }
    try {
      const res = await api.convertMeetingAction(meeting.id, {
        projectId: targetProj,
        task: item.task,
        owner: item.owner,
        deadline: item.deadline
      });
      if (res.success) {
        setNotice(`Action item added as task "${res.data.title}" in Workspace.`);
      }
    } catch (err) {
      setError(err.message || 'Could not convert action item.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this meeting analysis record?')) return;
    try {
      await api.deleteMeeting(id);
      const remaining = meetings.filter((m) => m.id !== id);
      setMeetings(remaining);
      if (selectedMeeting?.id === id) setSelectedMeeting(remaining[0] || null);
    } catch (err) {
      setError(err.message || 'Failed to delete meeting.');
    }
  };

  return (
    <div className="page-content">
      <div className="page-header">
        <div>
          <h2 className="page-heading">Meeting Intelligence</h2>
          <p className="page-subheading">
            Extract factual summaries, decisions, and action items from meeting notes or .txt transcripts — never fabricating owners or deadlines.
          </p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={loadData}>
          <RefreshIcon size={13} /> Refresh
        </button>
      </div>

      {error && <Alert type="error" title="Error">{error}</Alert>}
      {notice && (
        <Alert type="success" title="Done">
          {notice}
          {setActivePage && notice.includes('Workspace') && (
            <button className="btn btn-outline btn-sm" style={{ marginLeft: '10px', backgroundColor: '#FFFFFF' }} onClick={() => setActivePage('workspace')}>
              View Workspace
            </button>
          )}
        </Alert>
      )}

      <div className="layout-split">
        {/* Input Form */}
        <div className="card">
          <div className="card-header">
            <span className="card-title"><MeetingIcon size={14} color="var(--navy)" /> Analyze Meeting Content</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setTranscript(SAMPLE_TRANSCRIPT)}>
              Load Sample Notes
            </button>
          </div>
          <form onSubmit={handleAnalyze}>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Meeting Title *</label>
                <input className="form-input" value={title} onChange={(e) => setTitle(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Meeting Date</label>
                <input type="date" className="form-input" value={meetingDate} onChange={(e) => setMeetingDate(e.target.value)} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Linked Project (for team member name matching & task export)</label>
              <select className="form-select" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                <option value="">None (standalone notes)</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Transcript / Discussion Notes *</label>
              <textarea
                className="form-textarea"
                rows="8"
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder="Paste meeting transcript, bullet notes, decisions, and tasks here..."
              />
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="submit" className="btn btn-primary" disabled={analyzing}>
                {analyzing ? 'Analyzing...' : 'Extract Summary & Actions'}
              </button>
              <input ref={fileInputRef} type="file" accept=".txt" style={{ display: 'none' }} onChange={handleFileUpload} />
              <button type="button" className="btn btn-outline" disabled={analyzing} onClick={() => fileInputRef.current?.click()}>
                <UploadIcon size={14} /> Upload .txt Transcript
              </button>
            </div>
          </form>
        </div>

        {/* History List */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Meeting Records ({meetings.length})</span>
          </div>
          {loading ? (
            <div className="state-desc">Loading meeting history...</div>
          ) : meetings.length === 0 ? (
            <div className="state-box">
              <div className="state-title">No Meetings Analyzed Yet</div>
              <div className="state-desc">Paste discussion notes or click "Load Sample Notes" to test extraction.</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '380px', overflowY: 'auto' }}>
              {meetings.map((m) => (
                <div
                  key={m.id}
                  className="member-card"
                  style={{
                    marginBottom: 0,
                    cursor: 'pointer',
                    borderColor: selectedMeeting?.id === m.id ? 'var(--navy)' : 'var(--border)',
                    backgroundColor: selectedMeeting?.id === m.id ? 'var(--navy-subtle)' : 'var(--surface)'
                  }}
                  onClick={() => setSelectedMeeting(m)}
                >
                  <div className="member-header">
                    <div>
                      <div className="member-name">{m.title}</div>
                      <div className="member-role">{m.meetingDate}{m.projectTitle ? ` • ${m.projectTitle}` : ''}</div>
                    </div>
                    <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
                      <span className={`badge ${m.analysisMode === 'openai-llm' ? 'badge-mint' : 'badge-navy'}`}>
                        {m.analysisMode === 'openai-llm' ? 'LLM' : 'Local NLP'}
                      </span>
                      <button className="btn btn-sm doc-delete-btn" onClick={(e) => { e.stopPropagation(); handleDelete(m.id); }}>
                        <TrashIcon size={12} />
                      </button>
                    </div>
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                    {(m.decisions || []).length} decision(s) &bull; {(m.actionItems || []).length} action item(s)
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Selected Meeting Structured Report */}
      {selectedMeeting && (
        <div className="card">
          <div className="card-header">
            <div>
              <span className="card-title">{selectedMeeting.title}</span>
              <div className="card-subtitle">
                {selectedMeeting.modeLabel}
                {selectedMeeting.fallbackReason && ` — ${selectedMeeting.fallbackReason}`}
              </div>
            </div>
            <span className={`badge ${selectedMeeting.analysisMode === 'openai-llm' ? 'badge-mint' : 'badge-amber'}`}>
              {selectedMeeting.analysisMode === 'openai-llm' ? 'OpenAI LLM Mode' : 'Local NLP Fallback'}
            </span>
          </div>

          <div style={{ marginBottom: '14px' }}>
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--navy)', marginBottom: '4px' }}>Concise Summary</div>
            <div style={{ fontSize: '13px', color: 'var(--text-body)', backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border)', borderRadius: '4px', padding: '10px 12px' }}>
              {selectedMeeting.summary}
            </div>
          </div>

          <div className="layout-split" style={{ marginBottom: '14px' }}>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--navy)', marginBottom: '4px' }}>
                Key Discussion Points ({(selectedMeeting.discussionPoints || []).length})
              </div>
              <ul style={{ paddingLeft: '18px', fontSize: '12.5px', lineHeight: 1.6 }}>
                {(selectedMeeting.discussionPoints || []).map((pt, i) => <li key={i}>{pt}</li>)}
              </ul>
            </div>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--navy)', marginBottom: '4px' }}>
                Decisions Made ({(selectedMeeting.decisions || []).length})
              </div>
              {(selectedMeeting.decisions || []).length === 0 ? (
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No explicit decisions identified in transcript.</div>
              ) : (
                <ul style={{ paddingLeft: '18px', fontSize: '12.5px', lineHeight: 1.6 }}>
                  {selectedMeeting.decisions.map((d, i) => <li key={i}>{d}</li>)}
                </ul>
              )}
            </div>
          </div>

          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--navy)', marginBottom: '6px' }}>
            Action Items ({(selectedMeeting.actionItems || []).length})
          </div>
          {(selectedMeeting.actionItems || []).length === 0 ? (
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No explicit action items detected.</div>
          ) : (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr><th style={{ width: '48%' }}>Action Item</th><th>Owner</th><th>Deadline</th><th>Workspace</th></tr>
                </thead>
                <tbody>
                  {selectedMeeting.actionItems.map((item, i) => (
                    <tr key={i}>
                      <td>{item.task}</td>
                      <td>
                        <span className={`badge ${item.owner === 'Unidentified' ? 'badge-amber' : 'badge-navy'}`}>
                          {item.owner}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${item.deadline === 'Not specified' ? '' : 'badge-mint'}`}>
                          {item.deadline}
                        </span>
                      </td>
                      <td>
                        <button className="btn btn-outline btn-sm" onClick={() => handleConvertAction(selectedMeeting, item)}>
                          + Add Task
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {selectedMeeting.uncertainties?.length > 0 && (
            <div className="alert alert-info" style={{ marginTop: '12px', marginBottom: 0 }}>
              <div>
                <strong>Transparency Notes:</strong> {selectedMeeting.uncertainties.join(' ')}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
