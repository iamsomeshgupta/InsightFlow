import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { getKBs, createKB, deleteKB } from '../services/api';
import { Plus, Trash2, Database, AlertCircle, ArrowRight } from 'lucide-react';

const KnowledgeBases = () => {
  const [kbs, setKbs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Form states
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [submitLoading, setSubmitLoading] = useState(false);

  const fetchKBs = () => {
    setLoading(true);
    getKBs()
      .then(data => {
        setKbs(data);
        setError('');
      })
      .catch(err => {
        console.error(err);
        setError('Failed to fetch knowledge bases.');
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchKBs();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name) return;
    setSubmitLoading(true);
    setError('');

    try {
      const newKb = await createKB(name, description);
      setKbs([newKb, ...kbs]);
      setName('');
      setDescription('');
      setShowModal(false);
    } catch (err) {
      setError(err.message || 'Failed to create knowledge base');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleDelete = async (id, e) => {
    e.preventDefault(); // prevent navigation
    if (!window.confirm('Are you absolutely sure? This will delete all documents, messages, and vector embeddings in this knowledge base!')) {
      return;
    }

    try {
      await deleteKB(id);
      setKbs(kbs.filter(kb => kb._id !== id));
    } catch (err) {
      alert(err.message || 'Failed to delete knowledge base');
    }
  };

  return (
    <Layout title="Knowledge Bases">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
        
        {/* Header Action Row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
            Manage isolated datasets to scope semantic search and retrieval queries.
          </p>
          <button onClick={() => setShowModal(true)} className="btn-rm btn-rm-primary">
            <Plus size={18} />
            <span>New Knowledge Base</span>
          </button>
        </div>

        {/* Modal Dialog */}
        {showModal && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            background: 'rgba(0, 0, 0, 0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            backdropFilter: 'blur(4px)'
          }}>
            <div className="glass-card" style={{ width: '100%', maxWidth: '500px', transform: 'scale(1)', animation: 'slide-down 0.2s ease-out' }}>
              <h3 style={{ fontSize: '1.4rem', marginBottom: '18px' }}>Create Knowledge Base</h3>
              <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Machine Learning Research"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    className="input-rm"
                    required
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    Description
                  </label>
                  <textarea
                    placeholder="Describe the context of this knowledge base..."
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    className="input-rm"
                    rows="3"
                    style={{ resize: 'none' }}
                  />
                </div>
                
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '8px' }}>
                  <button type="button" onClick={() => setShowModal(false)} className="btn-rm btn-rm-secondary">
                    Cancel
                  </button>
                  <button type="submit" disabled={submitLoading} className="btn-rm btn-rm-primary">
                    {submitLoading ? 'Creating...' : 'Create'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* KBs Grid List */}
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px' }}>
            <div className="badge-rm badge-processing" style={{ padding: '8px 16px' }}>Loading Knowledge Bases...</div>
          </div>
        ) : kbs.length === 0 ? (
          <div className="glass-panel" style={{ padding: '60px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            <Database size={48} style={{ color: 'var(--text-muted)', marginBottom: '16px' }} />
            <h3 style={{ marginBottom: '8px' }}>No Knowledge Bases Found</h3>
            <p style={{ maxWidth: '400px', margin: '0 auto 20px auto', fontSize: '0.9rem' }}>
              Create a knowledge base to hold your document PDFs and start asking questions.
            </p>
            <button onClick={() => setShowModal(true)} className="btn-rm btn-rm-primary">
              <Plus size={18} /> Create Your First KB
            </button>
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
            gap: '24px'
          }}>
            {kbs.map(kb => (
              <Link 
                to={`/knowledge-bases/${kb._id}`} 
                key={kb._id} 
                className="glass-card" 
                style={{ 
                  textDecoration: 'none', 
                  color: 'inherit',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  minHeight: '200px'
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                    <div style={{ padding: '8px', background: 'rgba(99, 102, 241, 0.1)', borderRadius: '8px' }}>
                      <Database size={20} style={{ color: 'var(--primary)' }} />
                    </div>
                    <button 
                      onClick={(e) => handleDelete(kb._id, e)} 
                      className="btn-rm btn-rm-danger" 
                      style={{ padding: '6px', borderRadius: '6px' }}
                      title="Delete Knowledge Base"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <h3 style={{ fontSize: '1.2rem', marginBottom: '8px', fontWeight: 700 }}>{kb.name}</h3>
                  <p style={{ 
                    color: 'var(--text-secondary)', 
                    fontSize: '0.85rem', 
                    lineHeight: 1.5,
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden'
                  }}>
                    {kb.description || 'No description provided.'}
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '20px', color: 'var(--primary)', fontSize: '0.85rem', fontWeight: 600 }}>
                  <span>Open Knowledge Base</span>
                  <ArrowRight size={14} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
};

export default KnowledgeBases;
