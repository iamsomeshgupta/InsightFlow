import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { getDashboardStats } from '../services/api';
import { 
  Database, 
  FileText, 
  MessageSquare, 
  Clock, 
  Plus, 
  TrendingUp 
} from 'lucide-react';

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getDashboardStats()
      .then(data => {
        setStats(data);
        setError('');
      })
      .catch(err => {
        console.error('Failed to load dashboard stats:', err);
        setError('Could not connect to the backend server. Make sure MongoDB and Express are running.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  return (
    <Layout title="Dashboard">
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px' }}>
          <div className="badge-rm badge-processing" style={{ padding: '8px 16px' }}>Loading Stats...</div>
        </div>
      ) : error ? (
        <div style={{ 
          padding: '20px', 
          background: 'rgba(239, 68, 68, 0.1)', 
          border: '1px solid rgba(239, 68, 68, 0.2)', 
          borderRadius: 'var(--border-radius)',
          color: '#fca5a5'
        }}>
          <p>{error}</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
          
          {/* Stats Cards Row */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '24px'
          }}>
            <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
              <div style={{ padding: '16px', background: 'rgba(99, 102, 241, 0.1)', borderRadius: '12px' }}>
                <Database size={28} style={{ color: 'var(--primary)' }} />
              </div>
              <div>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Knowledge Bases</span>
                <h2 style={{ fontSize: '2rem', fontWeight: 800, lineHeight: 1.2 }}>{stats?.kbCount}</h2>
              </div>
            </div>

            <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
              <div style={{ padding: '16px', background: 'rgba(20, 184, 166, 0.1)', borderRadius: '12px' }}>
                <FileText size={28} style={{ color: 'var(--secondary)' }} />
              </div>
              <div>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Total Documents</span>
                <h2 style={{ fontSize: '2rem', fontWeight: 800, lineHeight: 1.2 }}>{stats?.docCount}</h2>
              </div>
            </div>

            <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
              <div style={{ padding: '16px', background: 'rgba(236, 72, 153, 0.1)', borderRadius: '12px' }}>
                <MessageSquare size={28} style={{ color: 'var(--accent)' }} />
              </div>
              <div>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Conversations</span>
                <h2 style={{ fontSize: '2rem', fontWeight: 800, lineHeight: 1.2 }}>{stats?.conversationCount}</h2>
              </div>
            </div>
          </div>

          {/* Detailed Lists Row */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(480px, 1fr))',
            gap: '30px',
            marginTop: '10px'
          }}>
            
            {/* Recent Documents Panel */}
            <div className="glass-panel" style={{ padding: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h3 style={{ fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Clock size={18} style={{ color: 'var(--secondary)' }} />
                  Recent Documents
                </h3>
                <Link to="/knowledge-bases" className="btn-rm btn-rm-secondary" style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                  Manage
                </Link>
              </div>

              {stats?.recentDocs?.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-secondary)' }}>
                  <p>No documents uploaded yet.</p>
                  <Link to="/knowledge-bases" className="btn-rm btn-rm-primary" style={{ marginTop: '12px', fontSize: '0.85rem' }}>
                    <Plus size={16} /> Go to Knowledge Bases
                  </Link>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {stats?.recentDocs?.map(doc => (
                    <div key={doc._id} style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center', 
                      padding: '12px 16px',
                      background: 'rgba(255,255,255,0.02)',
                      border: '1px solid var(--border-glass)',
                      borderRadius: '8px'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', overflow: 'hidden' }}>
                        <FileText size={18} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                        <span style={{ fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {doc.name}
                        </span>
                      </div>
                      <span className={`badge-rm badge-${doc.status.toLowerCase()}`}>
                        {doc.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Conversations Panel */}
            <div className="glass-panel" style={{ padding: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h3 style={{ fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <TrendingUp size={18} style={{ color: 'var(--accent)' }} />
                  Recent Conversations
                </h3>
                <Link to="/chat" className="btn-rm btn-rm-primary" style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                  Open Chat
                </Link>
              </div>

              {stats?.recentConversations?.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-secondary)' }}>
                  <p>No chat history available.</p>
                  <Link to="/chat" className="btn-rm btn-rm-secondary" style={{ marginTop: '12px', fontSize: '0.85rem' }}>
                    Start Chatting
                  </Link>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {stats?.recentConversations?.map(conv => (
                    <Link to="/chat" key={conv._id} style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center', 
                      padding: '12px 16px',
                      background: 'rgba(255,255,255,0.02)',
                      border: '1px solid var(--border-glass)',
                      borderRadius: '8px',
                      textDecoration: 'none',
                      color: 'inherit',
                      transition: 'all 0.2s'
                    }}
                    onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                    onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border-glass)'}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', overflow: 'hidden' }}>
                        <MessageSquare size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                        <span style={{ fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {conv.title}
                        </span>
                      </div>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        KB: {conv.kbId?.name || 'Deleted KB'}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

          </div>
        </div>
      )}
    </Layout>
  );
};

export default Dashboard;
