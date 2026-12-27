import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Alert from '../components/Alert';
import SkillBadge from '../components/SkillBadge';
import { SearchIcon, RefreshIcon, ExternalLinkIcon } from '../components/Icons';

const CATEGORIES = [
  'All', 'Internship', 'Hackathon', 'Competition', 'Research Fellowship',
  'Workshop', 'Scholarship', 'Academic Program', 'Training Program', 'Project Opportunity'
];

const WORK_MODES = ['All', 'Remote', 'Hybrid', 'On-site'];

export default function Opportunities() {
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState('');

  // Filters & Matching State
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedWorkMode, setSelectedWorkMode] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isMatchedMode, setIsMatchedMode] = useState(false);
  const [semanticMatchingActive, setSemanticMatchingActive] = useState(false);
  const [matchingNote, setMatchingNote] = useState('');

  const loadOpportunities = async (category = selectedCategory, search = searchQuery, workMode = selectedWorkMode) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getOpportunities(category, search, workMode);
      if (res.success) {
        setOpportunities(res.data);
        setIsMatchedMode(false);
        setMatchingNote('');
      }
    } catch (err) {
      setError(err.message || 'Failed to fetch opportunities.');
    } finally {
      setLoading(false);
    }
  };

  const handleRunMatcher = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.matchOpportunitiesHybrid();
      if (res.success) {
        let list = res.data;
        if (selectedCategory !== 'All') {
          list = list.filter((opp) => opp.category.toLowerCase() === selectedCategory.toLowerCase());
        }
        if (selectedWorkMode !== 'All') {
          list = list.filter((opp) => (opp.workMode || opp.location || '').toLowerCase().includes(selectedWorkMode.toLowerCase()));
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          list = list.filter((opp) =>
            opp.title.toLowerCase().includes(q) ||
            opp.organization.toLowerCase().includes(q) ||
            (opp.domain || '').toLowerCase().includes(q) ||
            (opp.requiredSkills || []).some((s) => s.toLowerCase().includes(q))
          );
        }
        setOpportunities(list);
        setSemanticMatchingActive(res.semanticMatchingActive || false);
        setMatchingNote(res.note || '');
        setIsMatchedMode(true);
      }
    } catch (err) {
      setError(err.message || 'Failed to compute matches.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isMatchedMode) {
      handleRunMatcher();
    } else {
      loadOpportunities(selectedCategory, searchQuery, selectedWorkMode);
    }
  }, [selectedCategory, selectedWorkMode]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (isMatchedMode) {
      handleRunMatcher();
    } else {
      loadOpportunities(selectedCategory, searchQuery, selectedWorkMode);
    }
  };

  const handleReport = async (opp) => {
    const reason = window.prompt(`Report "${opp.title}" — enter brief reason (e.g., expired deadline, broken link):`);
    if (!reason || reason.trim().length < 5) return;
    try {
      await api.submitReport({
        targetType: 'opportunity',
        targetId: opp.id,
        targetTitle: opp.title,
        reason: reason.trim()
      });
      setNotice(`Report submitted for "${opp.title}". Administrators will review it.`);
    } catch (err) {
      setError(err.message || 'Could not submit report.');
    }
  };

  return (
    <div className="page-content">
      <div className="page-header">
        <div>
          <h2 className="page-heading">Academic Opportunity Matching</h2>
          <p className="page-subheading">
            Discover opportunities across categories and rank them with skill coverage, TF-IDF / semantic similarity, and eligibility rules.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            className={`btn ${isMatchedMode ? 'btn-success' : 'btn-primary'}`}
            onClick={isMatchedMode ? () => loadOpportunities('All', '', 'All') : handleRunMatcher}
          >
            {isMatchedMode ? 'Show Full Catalog' : 'Find My Matches'}
          </button>
        </div>
      </div>

      {notice && <Alert type="success" title="Reported">{notice}</Alert>}

      {isMatchedMode && (
        <div style={{ backgroundColor: semanticMatchingActive ? 'var(--mint-bg)' : 'var(--navy-subtle)', border: `1px solid ${semanticMatchingActive ? 'var(--mint-border)' : 'var(--navy-border)'}`, padding: '8px 12px', borderRadius: '4px', marginBottom: '12px', fontSize: '12px', color: semanticMatchingActive ? 'var(--mint-dark)' : 'var(--navy)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span>
            {semanticMatchingActive
              ? <><strong>Hybrid AI Matching Active:</strong> OpenAI semantic embeddings + skill coverage + rule-based eligibility.</>
              : <><strong>Local TF-IDF Hybrid Mode:</strong> {matchingNote || 'TF-IDF cosine similarity + skill coverage + rule-based eligibility.'}</>}
          </span>
          <button
            className="btn btn-outline btn-sm"
            style={{ backgroundColor: '#FFFFFF', padding: '2px 8px', height: 'auto', fontSize: '11px' }}
            onClick={() => loadOpportunities('All', '', 'All')}
          >Clear Match View</button>
        </div>
      )}

      {error && <Alert type="error" title="Error">{error}</Alert>}

      {/* Filter & Search Bar */}
      <div className="filter-bar">
        <div className="filter-tabs">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              className={`filter-tab ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >{cat}</button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            className="form-select"
            style={{ width: 'auto', padding: '4px 8px', fontSize: '12px' }}
            value={selectedWorkMode}
            onChange={(e) => setSelectedWorkMode(e.target.value)}
            title="Filter by work mode"
          >
            {WORK_MODES.map((wm) => <option key={wm} value={wm}>{wm === 'All' ? 'Any Mode' : wm}</option>)}
          </select>
          <input
            type="text"
            className="form-input"
            style={{ padding: '5px 9px', fontSize: '12px', width: '210px' }}
            placeholder="Search title, org, skill..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button type="submit" className="btn btn-outline btn-sm"><SearchIcon size={13} /></button>
          {(searchQuery || selectedCategory !== 'All' || selectedWorkMode !== 'All' || isMatchedMode) && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setSelectedCategory('All');
                setSelectedWorkMode('All');
                setSearchQuery('');
                loadOpportunities('All', '', 'All');
              }}
              title="Reset filters"
            ><RefreshIcon size={13} /></button>
          )}
        </form>
      </div>

      {/* Content Grid */}
      {loading ? (
        <div className="state-box">
          <div className="state-title">Loading Opportunities...</div>
          <div className="state-desc">Evaluating catalog and scoring recommendations.</div>
        </div>
      ) : opportunities.length === 0 ? (
        <div className="state-box">
          <div className="state-title">No Opportunities Found</div>
          <div className="state-desc">Try clearing your search query or choosing a different category.</div>
          <div style={{ marginTop: '10px' }}>
            <button className="btn btn-outline btn-sm" onClick={() => { setSelectedCategory('All'); setSelectedWorkMode('All'); setSearchQuery(''); loadOpportunities('All', '', 'All'); }}>
              Reset Filters
            </button>
          </div>
        </div>
      ) : (
        <div className="opportunity-grid">
          {opportunities.map((opp) => (
            <div key={opp.id} className="opportunity-card">
              <div>
                <div className="opportunity-header">
                  <div>
                    <h3 className="opportunity-title">{opp.title}</h3>
                    <div className="opportunity-org">{opp.organization}</div>
                  </div>
                  <span className="badge badge-navy">{opp.category}</span>
                </div>

                <p className="opportunity-desc">{opp.description}</p>

                <div className="opportunity-meta">
                  <div><strong>Deadline:</strong> {opp.deadline} &bull; <strong>Mode:</strong> {opp.workMode || opp.location}</div>
                  <div><strong>Eligibility:</strong> {opp.eligibility}</div>
                  {opp.stipendOrPrize && <div><strong>Reward:</strong> {opp.stipendOrPrize}</div>}
                </div>

                {isMatchedMode ? (
                  <div className="match-box">
                    <div className="match-header">
                      <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-main)' }}>
                        {opp.hybridAvailable ? 'OpenAI Hybrid Match' : 'TF-IDF + Skill Match'}
                      </span>
                      <span className={`badge ${opp.matchScore >= 75 ? 'badge-mint' : opp.matchScore >= 50 ? 'badge-amber' : 'badge-navy'}`} style={{ fontWeight: 600 }}>
                        {opp.matchScore}%
                      </span>
                    </div>

                    <div className="progress-bar-bg">
                      <div className={`progress-bar-fill ${opp.matchScore < 50 ? 'low' : opp.matchScore < 75 ? 'medium' : ''}`} style={{ width: `${opp.matchScore}%` }} />
                    </div>

                    <div style={{ display: 'flex', gap: '5px', marginTop: '6px', flexWrap: 'wrap' }}>
                      <span className="badge badge-navy">
                        {opp.hybridAvailable ? 'Semantic' : 'TF-IDF'} {opp.semanticScore ?? opp.tfidfScore ?? 0}%
                      </span>
                      <span className="badge">Skills {opp.skillScore}%</span>
                      {opp.eligibilityInfo && (
                        <span
                          className={`badge ${opp.eligibilityInfo.status === 'Eligible' ? 'badge-mint' : opp.eligibilityInfo.status === 'Not Eligible' ? 'badge-danger' : 'badge-amber'}`}
                          title={opp.eligibilityInfo.summary}
                        >
                          {opp.eligibilityInfo.status}
                        </span>
                      )}
                    </div>

                    <div className="skills-wrap" style={{ marginTop: '6px' }}>
                      {opp.matchedSkills?.map((s) => <SkillBadge key={s} skill={s} status="matched" />)}
                      {opp.missingSkills?.map((s) => <SkillBadge key={s} skill={s} status="missing" />)}
                    </div>
                    <div className="match-explanation">{opp.explanation}</div>
                  </div>
                ) : (
                  <div>
                    <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '3px' }}>
                      Required Skills:
                    </div>
                    <div className="skills-wrap">
                      {(opp.requiredSkills || []).map((s) => <SkillBadge key={s} skill={s} />)}
                    </div>
                  </div>
                )}
              </div>

              <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', fontSize: '11px', color: 'var(--text-light)', cursor: 'pointer' }}
                  onClick={() => handleReport(opp)}
                >Report issue</button>
                {opp.applicationUrl && opp.applicationUrl.startsWith('http') ? (
                  <a
                    href={opp.applicationUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontSize: '11.5px', color: 'var(--navy)', display: 'inline-flex', alignItems: 'center', gap: '4px', textDecoration: 'none', fontWeight: 500 }}
                  >
                    <ExternalLinkIcon size={12} /> Apply / Details
                  </a>
                ) : (
                  <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>No external link</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
