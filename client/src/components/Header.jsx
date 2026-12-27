import React from 'react';
import { LogoutIcon } from './Icons';

const ROLE_LABELS = {
  student: 'Student',
  mentor: 'Faculty Mentor',
  admin: 'Admin'
};

export default function Header({ pageTitle, currentUser, studentProfile, backendStatus, onLogout }) {
  const displayName = currentUser?.name || studentProfile?.name || 'User';
  const roleLabel = ROLE_LABELS[currentUser?.role] || 'Student';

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

        <div className="user-pill" title={`Signed in as ${currentUser?.email || displayName}`}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
          <span>{displayName}</span>
          <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>({roleLabel})</span>
        </div>

        {onLogout && (
          <button
            className="btn btn-outline btn-sm"
            onClick={onLogout}
            title="Sign out"
            style={{ padding: '4px 8px' }}
          >
            <LogoutIcon size={13} /> Sign Out
          </button>
        )}
      </div>
    </header>
  );
}
