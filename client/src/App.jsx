import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './pages/Dashboard';
import Profile from './pages/Profile';
import Opportunities from './pages/Opportunities';
import TeamFormation from './pages/TeamFormation';
import Mentors from './pages/Mentors';
import Workspace from './pages/Workspace';
import api from './services/api';

const PAGE_TITLES = {
  dashboard: 'Academic Collaboration Dashboard',
  profile: 'Student Profile & Skills Management',
  opportunities: 'Academic Opportunities & Skill Matcher',
  teams: 'Intelligent Team Formation Engine',
  mentors: 'Faculty & Industry Mentor Matching',
  workspace: 'Capstone Collaboration Workspace'
};

export default function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [studentProfile, setStudentProfile] = useState(null);
  const [backendStatus, setBackendStatus] = useState('connecting');

  // Verify backend connectivity and fetch active demo profile
  useEffect(() => {
    const initApp = async () => {
      try {
        const health = await api.getHealth();
        if (health && health.status === 'ok') {
          setBackendStatus('online');
        } else {
          setBackendStatus('offline');
        }
      } catch (err) {
        console.warn('Backend not responding to health check:', err.message);
        setBackendStatus('offline');
      }

      try {
        const profRes = await api.getProfile();
        if (profRes && profRes.success) {
          setStudentProfile(profRes.data);
        }
      } catch (err) {
        console.warn('Could not fetch initial student profile:', err.message);
      }
    };

    initApp();
  }, []);

  const handleProfileUpdated = (updated) => {
    setStudentProfile(updated);
  };

  const renderActivePage = () => {
    switch (activePage) {
      case 'dashboard':
        return <Dashboard setActivePage={setActivePage} />;
      case 'profile':
        return <Profile onProfileUpdated={handleProfileUpdated} />;
      case 'opportunities':
        return <Opportunities />;
      case 'teams':
        return <TeamFormation />;
      case 'mentors':
        return <Mentors />;
      case 'workspace':
        return <Workspace />;
      default:
        return <Dashboard setActivePage={setActivePage} />;
    }
  };

  return (
    <div className="app-container">
      <Sidebar activePage={activePage} setActivePage={setActivePage} />
      <div className="app-main">
        <Header
          pageTitle={PAGE_TITLES[activePage] || 'CollabAcademic'}
          studentProfile={studentProfile}
          backendStatus={backendStatus}
        />
        <main>{renderActivePage()}</main>
      </div>
    </div>
  );
}
