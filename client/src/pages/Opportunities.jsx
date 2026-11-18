import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Alert from '../components/Alert';
import SkillBadge from '../components/SkillBadge';
import { SearchIcon, RefreshIcon, ExternalLinkIcon } from '../components/Icons';

const CATEGORIES = ['All', 'Internship', 'Hackathon', 'Competition', 'Research Fellowship'];

export default function Opportunities() {
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters & Matching State
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isMatchedMode, setIsMatchedMode] = useState(false);
  const [matchedProfileSkills, setMatchedProfileSkills] = useState([]);

  const loadOpportunities = async (category = selectedCategory, search = searchQuery) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getOpportunities(category, search);
      if (res.success) {
        setOpportunities(res.data);
        setIsMatchedMode(false);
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
      const res = await api.matchOpportunities();
      if (res.success) {
        let list = res.data;
        if (selectedCategory !== 'All') {
          list = list.filter((opp) => opp.category.toLowerCase() === selectedCategory.toLowerCase());
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          list = list.filter((opp) =>
            opp.title.toLowerCase().includes(q) ||
            opp.organization.toLowerCase().includes(q) ||
            (opp.requiredSkills || []).some((s) => s.toLowerCase().includes(q))
          );
        }
        setOpportunities(list);
        setMatchedProfileSkills(res.studentSkillsEvaluated || []);
        setIsMatchedMode(true);
      }
    } catch (err) {
      setError(err.message || 'Failed to compute matches.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOpportunities(selectedCategory, searchQuery);
  }, [selectedCategory]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (isMatchedMode) {
      handleRunMatcher();
    } else {
      loadOpportunities(selectedCategory, searchQuery);
    }
  };

  return (
    <div className="page-content">
      <div className="page-header">
        <div>
          <h2 className="page-heading">Academic Opportunity Matching</h2>
          <p className="page-subheading">
            Filter opportunities by category or match against your profile skills.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            className={`btn ${isMatchedMode ? 'btn-success' : 'btn-primary'}`}
            onClick={isMatchedMode ? () => loadOpportunities('All', '') : handleRunMatcher}
          >
            {isMatchedMode ? 'Show Full Catalog' : 'Find My Matches'}
          </button>
        </div>
      </div>

      {isMatchedMode && (
        <div style={{ backgroundColor: 'var(--mint-bg)', border: '1px solid var(--mint-border)', padding: '8px 12px', borderRadius: '4px', marginBottom: '12px', fontSize: '12px', color: 'var(--mint-dark)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>
            Matched against your skills: <strong>{matchedProfileSkills.join(', ')}</strong>
          </span>
          <button
            className="btn btn-outline btn-sm"
            style={{ backgroundColor: '#FFFFFF', padding: '2px 8px', height: 'auto', fontSize: '11px' }}
            onClick={() => loadOpportunities('All', '')}
          >
            Clear Match View
          </button>
        </div>
      )}

      {error && (
        <Alert type="error" title="Error">
          {error}
        </Alert>
      )}

      {/* Filter and Search Bar */}
      <div className="filter-bar">
        <div className="filter-tabs">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              className={`filter-tab ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '6px', minWidth: '260px' }}>
          <input
            type="text"
            className="form-input"
            style={{ padding: '5px 9px', fontSize: '12px' }}
            placeholder="Search by title, org or skill..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button type="submit" className="btn btn-outline btn-sm">
            <SearchIcon size={13} />
          </button>
          {(searchQuery || selectedCategory !== 'All' || isMatchedMode) && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setSelectedCategory('All');
                setSearchQuery('');
                loadOpportunities('All', '');
              }}
              title="Reset filters"
            >
              <RefreshIcon size={13} />
            </button>
          )}
        </form>
      </div>

      {/* Content Grid */}
      {loading ? (
        <div className="state-box">
          <div className="state-title">Loading Opportunities...</div>
          <div className="state-desc">Retrieving records from catalog.</div>
        </div>
      ) : opportunities.length === 0 ? (
        <div className="state-box">
          <div className="state-title">No Opportunities Found</div>
          <div className="state-desc">Try clearing your search query or selecting a different category.</div>
          <div style={{ marginTop: '10px' }}>
            <button className="btn btn-outline btn-sm" onClick={() => loadOpportunities('All', '')}>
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
                  <div><strong>Deadline:</strong> {opp.deadline} &bull; <strong>Eligibility:</strong> {opp.eligibility}</div>
                  {opp.stipendOrPrize && (
                    <div><strong>Reward:</strong> {opp.stipendOrPrize}</div>
                  )}
                </div>

                {isMatchedMode ? (
                  <div className="match-box">
                    <div className="match-header">
                      <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-main)' }}>
                        Skill Alignment
                      </span>
                      <span className={`badge ${
                        opp.matchScore >= 75 ? 'badge-mint' : opp.matchScore >= 50 ? 'badge-amber' : 'badge-navy'
                      }`} style={{ fontWeight: 600 }}>
                        {opp.matchScore}% Match
                      </span>
                    </div>

                    <div className="progress-bar-bg">
                      <div
                        className={`progress-bar-fill ${opp.matchScore < 50 ? 'low' : opp.matchScore < 75 ? 'medium' : ''}`}
                        style={{ width: `${opp.matchScore}%` }}
                      />
                    </div>

                    <div className="skills-wrap" style={{ marginTop: '6px' }}>
                      {opp.matchedSkills?.map((s) => (
                        <SkillBadge key={s} skill={s} status="matched" />
                      ))}
                      {opp.missingSkills?.map((s) => (
                        <SkillBadge key={s} skill={s} status="missing" />
                      ))}
                    </div>
                  </div>
                ) : (
                  <div>
                    <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '3px' }}>
                      Required Skills:
                    </div>
                    <div className="skills-wrap">
                      {(opp.requiredSkills || []).map((s) => (
                        <SkillBadge key={s} skill={s} status="default" />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px solid #F1F5F9', display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
                <span style={{ fontSize: '11.5px', color: 'var(--navy)', display: 'inline-flex', alignItems: 'center', gap: '4px', textDecoration: 'none' }}>
                  <ExternalLinkIcon size={12} /> {opp.applicationUrl?.split(' ')[0] || 'Application Link'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
