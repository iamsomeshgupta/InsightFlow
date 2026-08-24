import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { getKBs, runEvaluation, getEvaluationResults } from '../services/api';
import { 
  BarChart2, 
  Cpu, 
  Clock, 
  CheckCircle, 
  Play, 
  AlertTriangle,
  FileText,
  Search,
  MessageSquare
} from 'lucide-react';

// Custom SVG Gauge Component for Metrics (Renders a beautiful glowing circular dial)
const SVGGauge = ({ value, label, color }) => {
  const percentage = Math.round(value * 100);
  const radius = 50;
  const strokeWidth = 8;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (value * circumference);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', width: '100%' }}>
      <div style={{ position: 'relative', width: '130px', height: '130px' }}>
        <svg width="130" height="130" style={{ transform: 'rotate(-90deg)' }}>
          {/* Track circle */}
          <circle
            cx="65"
            cy="65"
            r={radius}
            fill="transparent"
            stroke="rgba(255, 255, 255, 0.05)"
            strokeWidth={strokeWidth}
          />
          {/* Value Circle */}
          <circle
            cx="65"
            cy="65"
            r={radius}
            fill="transparent"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            style={{ 
              transition: 'stroke-dashoffset 0.8s ease-out',
              filter: `drop-shadow(0 0 4px ${color}50)`
            }}
          />
        </svg>
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center'
        }}>
          <span style={{ fontSize: '1.6rem', fontWeight: 800, color: '#ffffff' }}>
            {percentage}%
          </span>
        </div>
      </div>
      <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginTop: '12px' }}>
        {label}
      </span>
    </div>
  );
};

const Evaluation = () => {
  const [kbs, setKbs] = useState([]);
  const [selectedKbId, setSelectedKbId] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  
  // Stats summary state
  const [summary, setSummary] = useState({
    retrievalRelevance: 0,
    contextRelevance: 0,
    faithfulness: 0,
    latencyMs: 0
  });

  // Action states
  const [running, setRunning] = useState(false);
  const [numQuestions, setNumQuestions] = useState(3);
  const [error, setError] = useState('');

  // Load KBs on mount
  useEffect(() => {
    getKBs()
      .then(data => {
        setKbs(data);
        if (data.length > 0) {
          setSelectedKbId(data[0]._id);
        }
      })
      .catch(err => console.error('Failed to load KBs for evaluation:', err));
  }, []);

  // Fetch results when KB selection changes
  const fetchResults = async (kbId) => {
    if (!kbId) return;
    setLoading(true);
    setError('');
    try {
      const data = await getEvaluationResults(kbId);
      setResults(data);
      calculateSummary(data);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch evaluation history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedKbId) {
      fetchResults(selectedKbId);
    }
  }, [selectedKbId]);

  const calculateSummary = (logs) => {
    if (logs.length === 0) {
      setSummary({
        retrievalRelevance: 0,
        contextRelevance: 0,
        faithfulness: 0,
        latencyMs: 0
      });
      return;
    }

    let totalRetrieval = 0;
    let totalContext = 0;
    let totalFaithfulness = 0;
    let totalLatency = 0;

    logs.forEach(log => {
      totalRetrieval += log.metrics.retrievalRelevance;
      totalContext += log.metrics.contextRelevance;
      totalFaithfulness += log.metrics.faithfulness;
      totalLatency += log.metrics.latencyMs;
    });

    const count = logs.length;
    setSummary({
      retrievalRelevance: totalRetrieval / count,
      contextRelevance: totalContext / count,
      faithfulness: totalFaithfulness / count,
      latencyMs: Math.round(totalLatency / count)
    });
  };

  const handleRunEvaluation = async (e) => {
    e.preventDefault();
    if (!selectedKbId || running) return;

    setRunning(true);
    setError('');

    try {
      const report = await runEvaluation(selectedKbId, numQuestions);
      // Prepend newly run evaluation cases
      const updatedResults = [...report.results, ...results];
      setResults(updatedResults);
      calculateSummary(updatedResults);
      alert('RAG pipeline evaluation run completed successfully!');
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || err.message || 'Evaluation run failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <Layout title="RAG Evaluation Dashboard">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
        
        {/* Settings Select Header */}
        <div className="glass-panel" style={{ padding: '20px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Select Knowledge Base:</span>
            <select
              value={selectedKbId}
              onChange={e => setSelectedKbId(e.target.value)}
              className="input-rm"
              style={{ width: '250px', fontSize: '0.85rem', padding: '8px 12px' }}
              disabled={running}
            >
              <option value="" disabled>Choose KB</option>
              {kbs.map(kb => (
                <option key={kb._id} value={kb._id}>{kb.name}</option>
              ))}
            </select>
          </div>

          <form onSubmit={handleRunEvaluation} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Questions:</span>
            <select
              value={numQuestions}
              onChange={e => setNumQuestions(parseInt(e.target.value))}
              className="input-rm"
              style={{ width: '80px', fontSize: '0.85rem', padding: '8px 10px' }}
              disabled={running}
            >
              <option value="1">1</option>
              <option value="3">3</option>
              <option value="5">5</option>
            </select>

            <button type="submit" disabled={!selectedKbId || running} className="btn-rm btn-rm-primary" style={{ padding: '8px 16px', gap: '6px' }}>
              <Play size={16} />
              <span>{running ? 'Running Judge...' : 'Run Pipeline Evaluation'}</span>
            </button>
          </form>
        </div>

        {error && (
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '10px', 
            padding: '16px', 
            background: 'rgba(239, 68, 68, 0.1)', 
            border: '1px solid rgba(239, 68, 68, 0.2)', 
            borderRadius: 'var(--border-radius)',
            color: '#fca5a5',
            fontSize: '0.9rem'
          }}>
            <AlertTriangle size={20} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {running && (
          <div className="glass-panel" style={{ padding: '40px', textAlign: 'center' }}>
            <div className="badge-rm badge-processing" style={{ padding: '10px 20px', fontSize: '0.9rem', marginBottom: '16px' }}>
              RAG Evaluation Pipeline Active
            </div>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', maxWidth: '500px', margin: '0 auto' }}>
              ResearchMind is reading documents, generating synthetic question/answer pairs, retrieving vector context, streaming prompt inferences, and executing LLM-as-a-Judge evaluations. This may take up to a minute...
            </p>
          </div>
        )}

        {!running && (
          <>
            {/* Summary Metrics Row */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '24px'
            }}>
              <div className="glass-panel" style={{ padding: '24px', display: 'flex', justifyContent: 'center' }}>
                <SVGGauge value={summary.retrievalRelevance} label="Retrieval Relevance" color="var(--primary)" />
              </div>
              <div className="glass-panel" style={{ padding: '24px', display: 'flex', justifyContent: 'center' }}>
                <SVGGauge value={summary.contextRelevance} label="Context Relevance" color="var(--secondary)" />
              </div>
              <div className="glass-panel" style={{ padding: '24px', display: 'flex', justifyContent: 'center' }}>
                <SVGGauge value={summary.faithfulness} label="Answer Faithfulness" color="var(--success)" />
              </div>
              
              <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
                <div style={{ padding: '16px', background: 'rgba(245, 158, 11, 0.1)', borderRadius: '50%', marginBottom: '12px' }}>
                  <Clock size={36} style={{ color: 'var(--warning)' }} />
                </div>
                <h3 style={{ fontSize: '2rem', fontWeight: 800, margin: 0 }}>
                  {summary.latencyMs} <span style={{ fontSize: '1rem', fontWeight: 500, color: 'var(--text-secondary)' }}>ms</span>
                </h3>
                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginTop: '8px' }}>
                  Avg Response Latency
                </span>
              </div>
            </div>

            {/* Individual logs log list */}
            <div className="glass-panel" style={{ padding: '24px' }}>
              <h3 style={{ fontSize: '1.2rem', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <BarChart2 size={18} style={{ color: 'var(--primary)' }} />
                Evaluation Logs & Audit Trail ({results.length})
              </h3>

              {results.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-secondary)' }}>
                  <p>No evaluation logs for this knowledge base.</p>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    Click "Run Pipeline Evaluation" above to perform your first audit.
                  </p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  {results.map((item, idx) => (
                    <div key={item._id || idx} style={{ 
                      padding: '20px', 
                      background: 'rgba(255,255,255,0.01)', 
                      border: '1px solid var(--border-glass)', 
                      borderRadius: '8px'
                    }}>
                      {/* Query line */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border-glass)', paddingBottom: '12px', marginBottom: '12px' }}>
                        <div>
                          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase' }}>
                            TEST QUERY
                          </span>
                          <span style={{ fontSize: '0.95rem', fontWeight: 600 }}>{item.query}</span>
                        </div>
                        <div style={{ display: 'flex', gap: '10px' }}>
                          <span className="badge-rm" style={{ background: 'rgba(99, 102, 241, 0.1)', color: 'var(--primary)', border: '1px solid rgba(99, 102, 241, 0.2)' }}>
                            RET: {Math.round(item.metrics.retrievalRelevance * 100)}%
                          </span>
                          <span className="badge-rm" style={{ background: 'rgba(20, 184, 166, 0.1)', color: 'var(--secondary)', border: '1px solid rgba(20, 184, 166, 0.2)' }}>
                            CTX: {Math.round(item.metrics.contextRelevance * 100)}%
                          </span>
                          <span className="badge-rm" style={{ background: 'rgba(16, 185, 129, 0.1)', color: 'var(--success)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                            FAITH: {Math.round(item.metrics.faithfulness * 100)}%
                          </span>
                          <span className="badge-rm" style={{ background: 'rgba(245, 158, 11, 0.1)', color: 'var(--warning)', border: '1px solid rgba(245, 158, 11, 0.2)' }}>
                            {item.metrics.latencyMs} ms
                          </span>
                        </div>
                      </div>

                      {/* Content Q&A block */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '16px' }}>
                        <div>
                          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', marginBottom: '4px' }}>
                            GENERATED ANSWER
                          </span>
                          <p style={{ fontSize: '0.85rem', color: 'var(--text-primary)', lineHeight: 1.5 }}>
                            {item.generatedAnswer}
                          </p>
                        </div>
                        {item.referenceAnswer && (
                          <div>
                            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', marginBottom: '4px' }}>
                              GROUND TRUTH / REFERENCE ANSWER
                            </span>
                            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                              {item.referenceAnswer}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Context chunks */}
                      {item.sources && item.sources.length > 0 && (
                        <div>
                          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', marginBottom: '6px' }}>
                            RETRIEVED CHUNKS AND CITATIONS
                          </span>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {item.sources.map((src, sIdx) => (
                              <div key={sIdx} style={{ padding: '10px 14px', background: 'rgba(0,0,0,0.15)', border: '1px solid rgba(255,255,255,0.03)', borderRadius: '6px', fontSize: '0.8rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                                  <span style={{ fontWeight: 600, color: 'var(--secondary)' }}>{src.documentName}</span>
                                  <span style={{ color: 'var(--text-muted)' }}>Page {src.pageNumber}</span>
                                </div>
                                <p style={{ color: 'var(--text-secondary)', fontStyle: 'italic', lineHeight: 1.4 }}>
                                  "{src.snippet}"
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

      </div>
    </Layout>
  );
};

export default Evaluation;
