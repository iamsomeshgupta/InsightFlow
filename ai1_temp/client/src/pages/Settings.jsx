import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { Settings2, Save, RotateCcw, AlertCircle } from 'lucide-react';

const Settings = () => {
  const defaultSettings = {
    topK: 4,
    mode: 'hybrid',
    rerank: true,
    similarityThreshold: 0.0,
    chunkSize: 500,
    chunkOverlap: 50
  };

  const [settings, setSettings] = useState(defaultSettings);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const savedSettings = localStorage.getItem('rag_settings');
    if (savedSettings) {
      try {
        setSettings({
          ...defaultSettings,
          ...JSON.parse(savedSettings)
        });
      } catch (e) {
        console.error('Failed to load settings:', e);
      }
    }
  }, []);

  const handleChange = (key, value) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }));
    setSaved(false);
  };

  const handleSave = (e) => {
    e.preventDefault();
    localStorage.setItem('rag_settings', JSON.stringify(settings));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleReset = () => {
    if (window.confirm('Reset retrieval settings to defaults?')) {
      setSettings(defaultSettings);
      localStorage.setItem('rag_settings', JSON.stringify(defaultSettings));
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
  };

  return (
    <Layout title="Pipeline Settings">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '30px', maxWidth: '800px' }}>
        
        <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
          Customize the indexing and retrieval hyperparameters. These settings directly affect RAG answer precision and context grounding.
        </p>

        <form onSubmit={handleSave} className="glass-panel" style={{ padding: '30px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          <h3 style={{ fontSize: '1.2rem', borderBottom: '1px solid var(--border-glass)', paddingBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Settings2 size={18} style={{ color: 'var(--primary)' }} />
            RAG Retrieval & Generation Parameters
          </h3>

          {/* Grid settings */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            
            {/* Retrieval Mode */}
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '8px', fontWeight: 500 }}>
                Retrieval Strategy
              </label>
              <select
                value={settings.mode}
                onChange={e => handleChange('mode', e.target.value)}
                className="input-rm"
              >
                <option value="vector">Semantic Vector Search Only</option>
                <option value="keyword">BM25 Lexical Keyword Search Only</option>
                <option value="hybrid">Hybrid (Vector + BM25 Fusion)</option>
              </select>
            </div>

            {/* Top K */}
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '8px', fontWeight: 500 }}>
                Top K Chunks Retrieved ({settings.topK})
              </label>
              <input
                type="range"
                min="1"
                max="10"
                step="1"
                value={settings.topK}
                onChange={e => handleChange('topK', parseInt(e.target.value))}
                style={{ width: '100%', height: '6px', background: 'var(--border-glass)', outline: 'none', cursor: 'pointer' }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                <span>1 chunk</span>
                <span>10 chunks</span>
              </div>
            </div>

            {/* Similarity Threshold */}
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '8px', fontWeight: 500 }}>
                Similarity Threshold ({settings.similarityThreshold})
              </label>
              <input
                type="range"
                min="0.0"
                max="0.9"
                step="0.05"
                value={settings.similarityThreshold}
                onChange={e => handleChange('similarityThreshold', parseFloat(e.target.value))}
                style={{ width: '100%', height: '6px', background: 'var(--border-glass)', outline: 'none', cursor: 'pointer' }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                <span>0.0 (No filter)</span>
                <span>0.9 (Strict matching)</span>
              </div>
            </div>

            {/* Reranking toggle */}
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '8px', fontWeight: 500 }}>
                Heuristic Reranker Node Scoring
              </label>
              <select
                value={settings.rerank ? 'yes' : 'no'}
                onChange={e => handleChange('rerank', e.target.value === 'yes')}
                className="input-rm"
              >
                <option value="yes">Enabled (Optimize context density)</option>
                <option value="no">Disabled (Raw retrieval rank)</option>
              </select>
            </div>

          </div>

          <h3 style={{ fontSize: '1.2rem', borderBottom: '1px solid var(--border-glass)', paddingBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px', marginTop: '12px' }}>
            <Settings2 size={18} style={{ color: 'var(--secondary)' }} />
            Ingestion & Chunking Defaults
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            {/* Chunk Size */}
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '8px', fontWeight: 500 }}>
                Target Chunk Size (Characters)
              </label>
              <input
                type="number"
                value={settings.chunkSize}
                onChange={e => handleChange('chunkSize', parseInt(e.target.value))}
                className="input-rm"
                min="200"
                max="2000"
              />
            </div>

            {/* Chunk Overlap */}
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '8px', fontWeight: 500 }}>
                Chunk Overlap (Characters)
              </label>
              <input
                type="number"
                value={settings.chunkOverlap}
                onChange={e => handleChange('chunkOverlap', parseInt(e.target.value))}
                className="input-rm"
                min="10"
                max="500"
              />
            </div>
          </div>

          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '8px', 
            background: 'rgba(245, 158, 11, 0.05)', 
            border: '1px solid rgba(245, 158, 11, 0.1)', 
            padding: '12px 16px', 
            borderRadius: '8px',
            color: 'var(--warning)',
            fontSize: '0.8rem',
            marginTop: '10px'
          }}>
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>Note: Ingestion chunk configurations will only apply to NEWLY uploaded files. Existing indexed chunks are not modified.</span>
          </div>

          {/* Form Actions */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '16px' }}>
            <button type="button" onClick={handleReset} className="btn-rm btn-rm-secondary" style={{ gap: '6px' }}>
              <RotateCcw size={16} />
              <span>Reset Defaults</span>
            </button>
            <button type="submit" className="btn-rm btn-rm-primary" style={{ gap: '6px' }}>
              <Save size={16} />
              <span>{saved ? 'Saved!' : 'Save Configuration'}</span>
            </button>
          </div>

        </form>

      </div>
    </Layout>
  );
};

export default Settings;
