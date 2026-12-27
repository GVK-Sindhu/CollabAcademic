import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import Profile from './pages/Profile';
import Opportunities from './pages/Opportunities';
import TeamFormation from './pages/TeamFormation';
import Mentors from './pages/Mentors';
import Workspace from './pages/Workspace';
import Meetings from './pages/Meetings';
import KnowledgeAssistant from './pages/KnowledgeAssistant';
import Admin from './pages/Admin';
import api, { getAuthToken, setAuthToken } from './services/api';

const PAGE_TITLES = {
  dashboard: 'Academic Collaboration Dashboard',
  profile: 'Student Profile & Skill Analysis',
  opportunities: 'Academic Opportunities & Intelligent Matching',
  teams: 'Intelligent Team Formation Engine',
  mentors: 'Faculty & Industry Mentor Matching',
  workspace: 'Capstone Collaboration Workspace',
  meetings: 'Meeting Intelligence & Action Items',
  knowledge: 'Knowledge Assistant — RAG Document Q&A',
  admin: 'Administrator Console & Governance'
};

export default function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [studentProfile, setStudentProfile] = useState(null);
  const [backendStatus, setBackendStatus] = useState('connecting');

  // Verify backend connectivity and restore authenticated session
  useEffect(() => {
    const initApp = async () => {
      try {
        const health = await api.getHealth();
        setBackendStatus(health && health.status === 'ok' ? 'online' : 'offline');
      } catch {
        setBackendStatus('offline');
      }

      const token = getAuthToken();
      if (token) {
        try {
          const me = await api.getMe();
          if (me && me.success) {
            setCurrentUser(me.user);
            if (me.profile) setStudentProfile(me.profile);
          } else {
            setAuthToken('');
          }
        } catch {
          setAuthToken('');
        }
      }
      setAuthChecked(true);
    };

    initApp();
  }, []);

  const handleAuthenticated = (user) => {
    setCurrentUser(user);
    setActivePage(user.role === 'admin' ? 'admin' : 'dashboard');
    api.getProfile().then((res) => {
      if (res?.success) setStudentProfile(res.data);
    }).catch(() => {});
  };

  const handleLogout = () => {
    setAuthToken('');
    setCurrentUser(null);
    setStudentProfile(null);
    setActivePage('dashboard');
  };

  const handleProfileUpdated = (updated) => {
    setStudentProfile(updated);
    if (updated?.name && currentUser) {
      setCurrentUser({ ...currentUser, name: updated.name });
    }
  };

  if (!authChecked) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-app)' }}>
        <div className="state-box">
          <div className="state-title">Initializing CollabAcademic...</div>
          <div className="state-desc">Connecting to API server and checking session.</div>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <AuthPage onAuthenticated={handleAuthenticated} />;
  }

  const renderActivePage = () => {
    switch (activePage) {
      case 'dashboard':
        return <Dashboard setActivePage={setActivePage} currentUser={currentUser} />;
      case 'profile':
        return <Profile onProfileUpdated={handleProfileUpdated} currentUser={currentUser} />;
      case 'opportunities':
        return <Opportunities currentUser={currentUser} />;
      case 'teams':
        return <TeamFormation setActivePage={setActivePage} currentUser={currentUser} />;
      case 'mentors':
        return <Mentors currentUser={currentUser} />;
      case 'workspace':
        return <Workspace currentUser={currentUser} />;
      case 'meetings':
        return <Meetings setActivePage={setActivePage} currentUser={currentUser} />;
      case 'knowledge':
        return <KnowledgeAssistant currentUser={currentUser} />;
      case 'admin':
        return currentUser.role === 'admin'
          ? <Admin currentUser={currentUser} />
          : <Dashboard setActivePage={setActivePage} currentUser={currentUser} />;
      default:
        return <Dashboard setActivePage={setActivePage} currentUser={currentUser} />;
    }
  };

  return (
    <div className="app-container">
      <Sidebar activePage={activePage} setActivePage={setActivePage} currentUser={currentUser} />
      <div className="app-main">
        <Header
          pageTitle={PAGE_TITLES[activePage] || 'CollabAcademic'}
          currentUser={currentUser}
          studentProfile={studentProfile}
          backendStatus={backendStatus}
          onLogout={handleLogout}
        />
        <main>{renderActivePage()}</main>
      </div>
    </div>
  );
}
