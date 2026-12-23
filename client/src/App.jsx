import React, { useState } from 'react';
import { clearSession, getStoredToken, getStoredUser } from './api.js';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import PatientsPage from './pages/PatientsPage.jsx';
import BedsPage from './pages/BedsPage.jsx';
import AdmissionsPage from './pages/AdmissionsPage.jsx';
import RecordsPage from './pages/RecordsPage.jsx';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'patients', label: 'Patients' },
  { id: 'beds', label: 'Wards & Beds' },
  { id: 'admissions', label: 'Admissions' },
  { id: 'records', label: 'Medical Records' },
];

export default function App() {
  const [user, setUser] = useState(() => (getStoredToken() ? getStoredUser() : null));
  const [tab, setTab] = useState('dashboard');
  const [recordPatientId, setRecordPatientId] = useState('');
  const [banner, setBanner] = useState(null);

  const notify = (type, message) => {
    setBanner({ type, message });
    window.clearTimeout(notify._t);
    notify._t = window.setTimeout(() => setBanner(null), 5000);
  };

  const handleLogout = () => {
    clearSession();
    setUser(null);
    setTab('dashboard');
    setBanner(null);
  };

  if (!user) {
    return <LoginPage onLogin={(u) => setUser(u)} />;
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === tab);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-icon" style={{ width: 34, height: 34, fontSize: 15 }}>
            M+
          </div>
          <div>
            <div className="sidebar-brand-name">MediTrack</div>
            <div className="sidebar-brand-tag">Hospital Portal</div>
          </div>
        </div>

        <nav className="nav-list">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${tab === item.id ? 'active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-user">
          <div className="sidebar-user-name">{user.name}</div>
          <div className="sidebar-user-email">{user.email}</div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span className="badge badge-teal">{user.role}</span>
            <button className="btn btn-secondary btn-sm" onClick={handleLogout}>
              Log out
            </button>
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div>
            <h1>{activeNav?.label}</h1>
            <div className="topbar-sub">Connected to MediTrack API on localhost:5000</div>
          </div>
          <span className="badge badge-green">Live</span>
        </header>

        <main className="content">
          {banner && (
            <div className={`alert alert-${banner.type}`} role="alert">
              {banner.message}
            </div>
          )}

          {tab === 'dashboard' && <DashboardPage notify={notify} />}
          {tab === 'patients' && (
            <PatientsPage
              user={user}
              notify={notify}
              onOpenRecords={(pid) => {
                setRecordPatientId(pid);
                setTab('records');
              }}
            />
          )}
          {tab === 'beds' && <BedsPage user={user} notify={notify} />}
          {tab === 'admissions' && <AdmissionsPage user={user} notify={notify} />}
          {tab === 'records' && (
            <RecordsPage
              user={user}
              initialPatientId={recordPatientId}
              notify={notify}
            />
          )}
        </main>
      </div>
    </div>
  );
}
