import React from 'react';
import {
  DashboardIcon,
  ProfileIcon,
  OpportunityIcon,
  TeamIcon,
  MentorIcon,
  WorkspaceIcon,
  MeetingIcon,
  KnowledgeIcon,
  AdminIcon
} from './Icons';

export default function Sidebar({ activePage, setActivePage, currentUser }) {
  const role = currentUser?.role || 'student';

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: DashboardIcon },
    { id: 'profile', label: role === 'mentor' ? 'Student Profiles' : 'Student Profile', icon: ProfileIcon },
    { id: 'opportunities', label: 'Opportunity Matching', icon: OpportunityIcon },
    { id: 'teams', label: 'Team Formation', icon: TeamIcon },
    { id: 'mentors', label: 'Mentor Matching', icon: MentorIcon },
    { id: 'workspace', label: 'Collaboration Workspace', icon: WorkspaceIcon },
    { id: 'meetings', label: 'Meeting Intelligence', icon: MeetingIcon },
    { id: 'knowledge', label: 'Knowledge Assistant', icon: KnowledgeIcon }
  ];

  if (role === 'admin') {
    navItems.push({ id: 'admin', label: 'Admin Console', icon: AdminIcon });
  }

  return (
    <aside className="app-sidebar">
      <div className="sidebar-header">
        <div className="platform-title">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          </svg>
          CollabAcademic
        </div>
        <div className="platform-subtitle">
          Academic Collaboration Platform
        </div>
      </div>

      <nav className="sidebar-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              className={`nav-item ${isActive ? 'active' : ''}`}
              onClick={() => setActivePage(item.id)}
            >
              <Icon size={16} color={isActive ? '#1E3A6C' : '#E2E8F0'} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div style={{ color: '#E2E8F0', fontWeight: 500 }}>Dept. of Computer Science</div>
        <div>Academic Session 2026</div>
      </div>
    </aside>
  );
}
