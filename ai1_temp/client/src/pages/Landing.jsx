import React from 'react';
import { Link } from 'react-router-dom';
import { Cpu, Database, MessageSquare, BarChart2, Shield, ArrowRight } from 'lucide-react';

const Landing = () => {
  return (
    <div style={{
      minHeight: '100vh',
      background: 'radial-gradient(circle at 50% 30%, #1a1b35 0%, #0a0b10 100%)',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
      overflow: 'hidden'
    }}>
      {/* Background glowing effects */}
      <div style={{
        position: 'absolute',
        top: '-10%',
        left: '15%',
        width: '500px',
        height: '500px',
        background: 'var(--primary-glow)',
        borderRadius: '50%',
        filter: 'blur(120px)',
        zIndex: 0,
        pointerEvents: 'none'
      }} />
      <div style={{
        position: 'absolute',
        bottom: '10%',
        right: '10%',
        width: '400px',
        height: '400px',
        background: 'var(--secondary-glow)',
        borderRadius: '50%',
        filter: 'blur(100px)',
        zIndex: 0,
        pointerEvents: 'none'
      }} />

      {/* Header */}
      <header style={{
        width: '100%',
        maxWidth: '1200px',
        margin: '0 auto',
        padding: '30px 20px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        position: 'relative',
        zIndex: 1
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Cpu className="text-primary" size={32} style={{ color: 'var(--primary)' }} />
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800 }}>ResearchMind</h2>
        </div>
        <div style={{ display: 'flex', gap: '16px' }}>
          <Link to="/login" className="btn-rm btn-rm-secondary">Sign In</Link>
          <Link to="/register" className="btn-rm btn-rm-primary">Create Account</Link>
        </div>
      </header>

      {/* Hero Section */}
      <main style={{
        flex: 1,
        width: '100%',
        maxWidth: '1200px',
        margin: '0 auto',
        padding: '60px 20px 100px 20px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        position: 'relative',
        zIndex: 1
      }}>
        <div style={{
          padding: '6px 16px',
          background: 'rgba(99, 102, 241, 0.1)',
          border: '1px solid rgba(99, 102, 241, 0.2)',
          borderRadius: '9999px',
          color: '#818cf8',
          fontSize: '0.85rem',
          fontWeight: 600,
          letterSpacing: '0.05em',
          textTransform: 'uppercase',
          marginBottom: '24px',
          animation: 'pulse-anim 2s infinite'
        }}>
          Next-Generation Document Intelligence
        </div>

        <h1 style={{
          fontSize: '4rem',
          fontWeight: 800,
          lineHeight: 1.1,
          maxWidth: '850px',
          marginBottom: '24px',
          background: 'linear-gradient(135deg, #ffffff 0%, #a5b4fc 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent'
        }}>
          Transform Research Papers Into Grounded Intelligence
        </h1>

        <p style={{
          fontSize: '1.25rem',
          color: 'var(--text-secondary)',
          maxWidth: '700px',
          marginBottom: '40px',
          lineHeight: 1.6
        }}>
          Upload academic PDFs, company documentation, or technical manuals. Build private, multi-source knowledge bases, query them with state-of-the-art RAG architectures, and trace decisions with verifiable page citations.
        </p>

        <div style={{ display: 'flex', gap: '20px', marginBottom: '80px' }}>
          <Link to="/register" className="btn-rm btn-rm-primary" style={{ padding: '14px 28px', fontSize: '1.1rem' }}>
            Get Started Free <ArrowRight size={20} />
          </Link>
          <Link to="/login" className="btn-rm btn-rm-secondary" style={{ padding: '14px 28px', fontSize: '1.1rem' }}>
            Interactive Demo
          </Link>
        </div>

        {/* Feature Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
          gap: '30px',
          width: '100%',
          textAlign: 'left'
        }}>
          {/* Card 1 */}
          <div className="glass-card">
            <Database size={32} style={{ color: 'var(--primary)', marginBottom: '16px' }} />
            <h3 style={{ fontSize: '1.2rem', marginBottom: '10px' }}>Knowledge Isolation</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              Create multiple separated knowledge bases. Organize papers by project, class, or domain with absolute multi-tenant tenant isolation.
            </p>
          </div>

          {/* Card 2 */}
          <div className="glass-card">
            <Cpu size={32} style={{ color: 'var(--secondary)', marginBottom: '16px' }} />
            <h3 style={{ fontSize: '1.2rem', marginBottom: '10px' }}>Advanced RAG Pipeline</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              Uses hybrid BM25 + Vector semantic indexing with reciprocal rank fusion and keyword density reranking to secure the most relevant nodes.
            </p>
          </div>

          {/* Card 3 */}
          <div className="glass-card">
            <Shield size={32} style={{ color: 'var(--accent)', marginBottom: '16px' }} />
            <h3 style={{ fontSize: '1.2rem', marginBottom: '10px' }}>100% Grounded Citations</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              Verify every response. Our model returns exact page markers and text snippets from source documents to guarantee factual answers.
            </p>
          </div>

          {/* Card 4 */}
          <div className="glass-card">
            <BarChart2 size={32} style={{ color: 'var(--success)', marginBottom: '16px' }} />
            <h3 style={{ fontSize: '1.2rem', marginBottom: '10px' }}>RAG Evaluation Suite</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              Measure pipeline performance. Generate test questions from your documents and evaluate Faithfulness, Context Relevance, and Latency.
            </p>
          </div>
        </div>
      </main>

      <footer style={{
        padding: '30px 20px',
        borderTop: '1px solid var(--border-glass)',
        textAlign: 'center',
        fontSize: '0.85rem',
        color: 'var(--text-muted)',
        position: 'relative',
        zIndex: 1
      }}>
        &copy; {new Date().getFullYear()} ResearchMind. Developed for production-grade document intelligence.
      </footer>
    </div>
  );
};

export default Landing;
