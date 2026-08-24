import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  Database, 
  MessageSquare, 
  BarChart2, 
  Settings, 
  LogOut, 
  Cpu, 
  User 
} from 'lucide-react';

const Layout = ({ children, title }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <Cpu className="text-primary" size={28} style={{ color: 'var(--primary)' }} />
          <div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 700, margin: 0 }}>ResearchMind</h3>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Intelligence Platform</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <NavLink 
            to="/dashboard" 
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
          >
            <Database size={18} />
            <span>Dashboard</span>
          </NavLink>

          <NavLink 
            to="/knowledge-bases" 
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
          >
            <Database size={18} />
            <span>Knowledge Bases</span>
          </NavLink>

          <NavLink 
            to="/chat" 
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
          >
            <MessageSquare size={18} />
            <span>AI Chat Engine</span>
          </NavLink>

          <NavLink 
            to="/evaluation" 
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
          >
            <BarChart2 size={18} />
            <span>RAG Evaluation</span>
          </NavLink>

          <NavLink 
            to="/settings" 
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
          >
            <Settings size={18} />
            <span>Settings</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
            <div className="avatar user" style={{ width: '32px', height: '32px', fontSize: '0.8rem' }}>
              {user?.username?.substring(0, 2).toUpperCase() || 'US'}
            </div>
            <div style={{ overflow: 'hidden' }}>
              <p style={{ fontSize: '0.85rem', fontWeight: 600, margin: 0, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                {user?.username}
              </p>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                {user?.email}
              </p>
            </div>
          </div>
          
          <button onClick={handleLogout} className="btn-rm btn-rm-secondary" style={{ width: '100%', gap: '8px', padding: '8px 12px', fontSize: '0.85rem' }}>
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="main-content">
        <header style={{ 
          padding: '20px 40px', 
          borderBottom: '1px solid var(--border-glass)', 
          background: 'rgba(10, 11, 16, 0.4)', 
          backdropFilter: 'blur(8px)',
          position: 'sticky',
          top: 0,
          zIndex: 10,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700 }}>{title}</h1>
          </div>
        </header>

        <div style={{ padding: '40px', maxWidth: '1400px', width: '100%', margin: '0 auto', flex: 1 }}>
          {children}
        </div>
      </main>
    </div>
  );
};

export default Layout;
