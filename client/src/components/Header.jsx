import React from 'react';

export default function Header({ pageTitle, studentProfile, backendStatus }) {
  return (
    <header className="app-header">
      <div className="header-left">
        <h1 className="header-title">{pageTitle}</h1>
      </div>

      <div className="header-right">
        <div className="system-status" title="Express API Server Status">
          <span className={`status-dot ${backendStatus === 'online' ? '' : 'offline'}`} />
          <span>{backendStatus === 'online' ? 'API Online :5000' : 'API Connecting...'}</span>
        </div>

        {studentProfile && (
          <div className="user-pill" title="Current Active Demonstration Student">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <span>{studentProfile.name}</span>
            <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>({studentProfile.academicYear?.split(' ')[0] || '3rd Year'})</span>
          </div>
        )}
      </div>
    </header>
  );
}
