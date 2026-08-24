import React, { useState, useEffect, useRef } from 'react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { 
  getKBs, 
  getConversations, 
  getConversationHistory, 
  deleteConversation, 
  renameConversation 
} from '../services/api';
import { 
  MessageSquare, 
  Plus, 
  Trash2, 
  Edit3, 
  Check, 
  Send, 
  Copy, 
  FileText, 
  AlertTriangle,
  StopCircle,
  Database,
  ExternalLink
} from 'lucide-react';

// Custom lightweight markdown & citation parser
const GroundedMarkdown = ({ content, onCitationClick }) => {
  if (!content) return null;

  // Split content by code blocks first
  const parts = content.split(/(```[\s\S]*?```)/g);

  return (
    <div>
      {parts.map((part, index) => {
        // If it's a code block
        if (part.startsWith('```') && part.endsWith('```')) {
          const code = part.slice(3, -3).replace(/^[a-zA-Z]+\n/, ''); // remove language marker
          return (
            <pre key={index} style={{ 
              background: '#111322', 
              padding: '16px', 
              borderRadius: '8px', 
              margin: '12px 0', 
              overflowX: 'auto',
              border: '1px solid var(--border-glass)',
              fontFamily: 'monospace',
              fontSize: '0.85rem'
            }}>
              <code>{code}</code>
            </pre>
          );
        }

        // If it's normal text, parse bold, newlines, and citations [Source N]
        const lines = part.split('\n');
        return lines.map((line, lineIdx) => {
          if (!line.trim() && lineIdx > 0) return <div key={`empty-${lineIdx}`} style={{ height: '1em' }} />;
          
          // Parse Bold text: **text**
          // Parse citations: [Source N]
          const elements = [];
          let currentText = line;
          let elementKey = 0;

          const regex = /(\*\*.*?\*\*|\[Source \d+\])/g;
          const tokens = currentText.split(regex);

          tokens.forEach((token) => {
            if (token.startsWith('**') && token.endsWith('**')) {
              elements.push(<strong key={elementKey++}>{token.slice(2, -2)}</strong>);
            } else if (token.startsWith('[Source ') && token.endsWith(']')) {
              const srcNum = parseInt(token.match(/\d+/)[0]);
              elements.push(
                <button
                  key={elementKey++}
                  onClick={() => onCitationClick(srcNum)}
                  style={{
                    background: 'rgba(20, 184, 166, 0.15)',
                    border: '1px solid rgba(20, 184, 166, 0.3)',
                    color: 'var(--secondary)',
                    borderRadius: '4px',
                    padding: '1px 6px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    margin: '0 3px',
                    cursor: 'pointer'
                  }}
                >
                  {token}
                </button>
              );
            } else {
              elements.push(token);
            }
          });

          return (
            <p key={lineIdx} style={{ marginBottom: '6px', fontSize: '0.95rem', lineHeight: '1.6' }}>
              {elements}
            </p>
          );
        });
      })}
    </div>
  );
};

const Chat = () => {
  const { token } = useAuth();

  // Selected contexts
  const [kbs, setKbs] = useState([]);
  const [selectedKbId, setSelectedKbId] = useState('');
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);

  // States
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamingSources, setStreamingSources] = useState([]);
  
  // Abort Controller for stopping generation
  const abortControllerRef = useRef(null);

  // Edit/Rename States
  const [renamingId, setRenamingId] = useState(null);
  const [renameTitle, setRenameTitle] = useState('');

  // Refs
  const chatBottomRef = useRef(null);
  const sourceSectionsRef = useRef({});

  // Local storage retrieval parameters
  const [retrievalSettings, setRetrievalSettings] = useState({
    topK: 4,
    mode: 'hybrid',
    rerank: true,
    similarityThreshold: 0.0
  });

  // Load KBs and settings on mount
  useEffect(() => {
    getKBs()
      .then(data => {
        setKbs(data);
        if (data.length > 0) {
          setSelectedKbId(data[0]._id);
        }
      })
      .catch(err => console.error('Failed to load KBs:', err));

    const savedSettings = localStorage.getItem('rag_settings');
    if (savedSettings) {
      try {
        setRetrievalSettings(JSON.parse(savedSettings));
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  // Load conversations when KB selection changes
  useEffect(() => {
    if (!selectedKbId) return;
    getConversations(selectedKbId)
      .then(data => {
        setConversations(data);
        // Reset chat
        setActiveConvId(null);
        setMessages([]);
        setStreamingText('');
        setStreamingSources([]);
      })
      .catch(err => console.error('Failed to load conversations:', err));
  }, [selectedKbId]);

  // Load history when conversation changes
  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }
    getConversationHistory(activeConvId)
      .then(data => {
        setMessages(data.messages);
        setStreamingText('');
        setStreamingSources([]);
        scrollToBottom();
      })
      .catch(err => console.error('Failed to load messages:', err));
  }, [activeConvId]);

  const scrollToBottom = () => {
    setTimeout(() => {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleStartNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setStreamingText('');
    setStreamingSources([]);
  };

  const handleRename = async (id) => {
    if (!renameTitle.trim()) return;
    try {
      const updated = await renameConversation(id, renameTitle);
      setConversations(conversations.map(c => c._id === id ? updated : c));
      setRenamingId(null);
    } catch (err) {
      alert(err.message || 'Rename failed');
    }
  };

  const handleDeleteConversation = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Delete this conversation history?')) return;
    try {
      await deleteConversation(id);
      setConversations(conversations.filter(c => c._id !== id));
      if (activeConvId === id) {
        handleStartNewChat();
      }
    } catch (err) {
      alert(err.message || 'Delete failed');
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!query.trim() || !selectedKbId || loading) return;

    const userMessage = query;
    setQuery('');
    setLoading(true);
    setStreamingText('');
    setStreamingSources([]);

    // Optimistically add user message to list
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    scrollToBottom();

    // Setup AbortController to support stopping generation
    abortControllerRef.current = new AbortController();

    try {
      const response = await fetch('http://127.0.0.1:5000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          conversationId: activeConvId,
          kbId: selectedKbId,
          message: userMessage,
          retrievalSettings
        }),
        signal: abortControllerRef.current.signal
      });

      if (!response.ok) {
        throw new Error('Failed to retrieve chat response');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let finished = false;
      let buffer = '';

      let textAggregator = '';

      while (!finished) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        
        // Save the last partial line back to the buffer
        buffer = lines.pop();

        for (const line of lines) {
          if (!line.trim()) continue;

          if (line.startsWith('event: conversationId')) {
            const newId = line.slice(22).trim();
            if (newId && newId !== activeConvId) {
              setActiveConvId(newId);
              // Fetch conversations list to display the new chat name in the list
              getConversations(selectedKbId).then(setConversations);
            }
          } else if (line.startsWith('event: token')) {
            const tokenText = line.slice(13);
            textAggregator += tokenText;
            setStreamingText(textAggregator);
            scrollToBottom();
          } else if (line.startsWith('event: sources')) {
            try {
              const srcData = JSON.parse(line.slice(15));
              setStreamingSources(srcData);
              scrollToBottom();
            } catch (e) {
              console.error('Failed to parse streaming sources:', e);
            }
          } else if (line.startsWith('event: error')) {
            const errText = line.slice(13);
            setMessages(prev => [...prev, { role: 'assistant', content: `⚠️ Error: ${errText}`, sources: [] }]);
            setLoading(false);
            finished = true;
          } else if (line.startsWith('event: done') || line.includes('[DONE]')) {
            finished = true;
          }
        }
      }

      // Finish streaming, commit to messages array
      if (textAggregator.trim()) {
        setMessages(prev => [...prev, { 
          role: 'assistant', 
          content: textAggregator, 
          sources: streamingSources 
        }]);
      }
      
      setStreamingText('');
      setStreamingSources([]);
      setLoading(false);
      scrollToBottom();

    } catch (err) {
      if (err.name === 'AbortError') {
        // Generation stopped by user
        console.log('RAG stream aborted by user');
        if (textAggregator.trim()) {
          setMessages(prev => [...prev, { 
            role: 'assistant', 
            content: textAggregator + '\n\n*(Generation stopped by user)*', 
            sources: streamingSources 
          }]);
        }
      } else {
        setMessages(prev => [...prev, { role: 'assistant', content: `⚠️ Service Error: ${err.message}`, sources: [] }]);
      }
      setLoading(false);
      setStreamingText('');
      setStreamingSources([]);
    } finally {
      abortControllerRef.current = null;
    }
  };

  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  const handleCopyText = (text) => {
    navigator.clipboard.writeText(text);
    alert('Answer copied to clipboard!');
  };

  const handleCitationClick = (sourceIndex) => {
    const element = sourceSectionsRef.current[sourceIndex];
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      // add a brief highlight glow animation
      element.style.borderColor = 'var(--secondary)';
      element.style.boxShadow = '0 0 15px var(--secondary-glow)';
      setTimeout(() => {
        element.style.borderColor = 'var(--border-glass)';
        element.style.boxShadow = 'none';
      }, 1500);
    }
  };

  return (
    <Layout title="AI Chat Engine">
      <div style={{
        display: 'grid',
        gridTemplateColumns: '260px 1fr',
        gap: '30px',
        height: 'calc(100vh - 160px)',
        alignItems: 'stretch'
      }}>
        {/* Left Chat Sidebar */}
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          {/* Select Knowledge Base */}
          <div style={{ padding: '16px', borderBottom: '1px solid var(--border-glass)' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', marginBottom: '8px' }}>
              Select Knowledge Base
            </label>
            <div style={{ position: 'relative' }}>
              <select 
                value={selectedKbId} 
                onChange={e => setSelectedKbId(e.target.value)}
                className="input-rm"
                style={{ fontSize: '0.85rem', padding: '10px' }}
              >
                <option value="" disabled>-- Choose KB --</option>
                {kbs.map(kb => (
                  <option key={kb._id} value={kb._id}>{kb.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* New Chat Button */}
          <div style={{ padding: '16px', borderBottom: '1px solid var(--border-glass)' }}>
            <button 
              onClick={handleStartNewChat} 
              className="btn-rm btn-rm-primary" 
              style={{ width: '100%', fontSize: '0.85rem', gap: '6px', padding: '10px' }}
              disabled={!selectedKbId}
            >
              <Plus size={16} /> New Chat Session
            </button>
          </div>

          {/* Conversation History List */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '12px' }}>
            <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', marginBottom: '8px', paddingLeft: '8px' }}>
              Recent Chats
            </span>
            {conversations.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '20px 10px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                No active conversations.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {conversations.map(c => (
                  <div 
                    key={c._id}
                    onClick={() => renamingId !== c._id && setActiveConvId(c._id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      background: activeConvId === c._id ? 'rgba(99, 102, 241, 0.1)' : 'transparent',
                      border: activeConvId === c._id ? '1px solid rgba(99, 102, 241, 0.2)' : '1px solid transparent',
                      transition: 'all 0.2s'
                    }}
                    onMouseEnter={e => {
                      if (activeConvId !== c._id) e.currentTarget.style.background = 'rgba(255,255,255,0.02)';
                    }}
                    onMouseLeave={e => {
                      if (activeConvId !== c._id) e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    {renamingId === c._id ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', width: '100%' }}>
                        <input
                          type="text"
                          value={renameTitle}
                          onChange={e => setRenameTitle(e.target.value)}
                          className="input-rm"
                          style={{ padding: '4px 8px', fontSize: '0.8rem' }}
                          autoFocus
                          onKeyDown={e => e.key === 'Enter' && handleRename(c._id)}
                        />
                        <button onClick={() => handleRename(c._id)} style={{ background: 'none', border: 'none', color: 'var(--success)', cursor: 'pointer' }}>
                          <Check size={14} />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden', width: '80%' }}>
                          <MessageSquare size={14} style={{ color: activeConvId === c._id ? 'var(--primary)' : 'var(--text-muted)', flexShrink: 0 }} />
                          <span style={{ fontSize: '0.825rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {c.title}
                          </span>
                        </div>
                        
                        <div className="action-buttons" style={{ display: 'flex', gap: '4px' }}>
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              setRenamingId(c._id);
                              setRenameTitle(c.title);
                            }}
                            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                            title="Rename"
                          >
                            <Edit3 size={12} />
                          </button>
                          <button 
                            onClick={(e) => handleDeleteConversation(c._id, e)}
                            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                            title="Delete"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Active Chat Window */}
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
          
          {/* Active Chat Header */}
          <div style={{ padding: '16px 24px', borderBottom: '1px solid var(--border-glass)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Database size={16} style={{ color: 'var(--primary)' }} />
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Target KB: {kbs.find(k => k._id === selectedKbId)?.name || 'None selected'}
              </span>
            </div>
            
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Mode: <span style={{ textTransform: 'capitalize', color: 'var(--secondary)' }}>{retrievalSettings.mode} Retrieval</span>
            </div>
          </div>

          {/* Messages Log area */}
          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
            {messages.length === 0 && !streamingText ? (
              <div style={{ 
                flex: 1, 
                display: 'flex', 
                flexDirection: 'column', 
                alignItems: 'center', 
                justifyContent: 'center',
                color: 'var(--text-muted)',
                padding: '40px',
                textAlign: 'center'
              }}>
                <MessageSquare size={48} style={{ color: 'var(--border-glass-hover)', marginBottom: '16px' }} />
                <h3 style={{ fontSize: '1.2rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>Ready to Research</h3>
                <p style={{ fontSize: '0.85rem', maxWidth: '380px' }}>
                  Ask questions grounded in the uploaded documents. Ensure you have files uploaded and processed.
                </p>
              </div>
            ) : (
              <div>
                {/* Loop Messages */}
                {messages.map((msg, index) => (
                  <div key={index} className={`chat-msg ${msg.role}`}>
                    <div className={`avatar ${msg.role}`}>
                      {msg.role === 'user' ? 'U' : 'AI'}
                    </div>
                    <div className="msg-content">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                          {msg.role === 'user' ? 'YOUR QUESTION' : 'RESEARCHMIND ENGINE'}
                        </span>
                        {msg.role === 'assistant' && (
                          <button 
                            onClick={() => handleCopyText(msg.content)} 
                            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem' }}
                            title="Copy Answer"
                          >
                            <Copy size={12} /> Copy
                          </button>
                        )}
                      </div>
                      
                      <GroundedMarkdown content={msg.content} onCitationClick={handleCitationClick} />

                      {/* Expandable Citations */}
                      {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                        <div className="citations-wrapper">
                          <span style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', margin: '14px 0 8px 0' }}>
                            GROUNDED REFERENCES ({msg.sources.length})
                          </span>
                          <div className="citations-container">
                            {msg.sources.map((src, srcIdx) => (
                              <div 
                                key={srcIdx} 
                                ref={el => sourceSectionsRef.current[srcIdx + 1] = el}
                                className="citation-card"
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                  <span style={{ fontWeight: 600, color: 'var(--secondary)' }}>
                                    [{srcIdx + 1}] {src.documentName}
                                  </span>
                                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                                    Page {src.pageNumber}
                                  </span>
                                </div>
                                <p style={{ color: 'var(--text-secondary)', fontStyle: 'italic', fontSize: '0.78rem', lineHeight: 1.4 }}>
                                  "{src.snippet.length > 120 ? src.snippet.substring(0, 120) + '...' : src.snippet}"
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {/* Streaming Assistant bubble */}
                {streamingText && (
                  <div className="chat-msg assistant">
                    <div className="avatar assistant">AI</div>
                    <div className="msg-content">
                      <span style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '8px' }}>
                        RESEARCHMIND STREAMING
                      </span>
                      <GroundedMarkdown content={streamingText} onCitationClick={handleCitationClick} />
                      
                      {streamingSources.length > 0 && (
                        <div className="citations-wrapper">
                          <span style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', margin: '14px 0 8px 0' }}>
                            COMPILE REFERENCES ({streamingSources.length})
                          </span>
                          <div className="citations-container">
                            {streamingSources.map((src, srcIdx) => (
                              <div key={srcIdx} className="citation-card">
                                <span style={{ fontWeight: 600, color: 'var(--secondary)', display: 'block', marginBottom: '4px' }}>
                                  [{srcIdx + 1}] {src.documentName} (Page {src.pageNumber})
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Target scroll anchor */}
                <div ref={chatBottomRef} />
              </div>
            )}
          </div>

          {/* Query Sending Input Area */}
          <div style={{ padding: '20px 24px', borderTop: '1px solid var(--border-glass)', background: 'rgba(10, 11, 16, 0.4)' }}>
            <form onSubmit={handleSend} style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              <div style={{ flex: 1, position: 'relative' }}>
                <input
                  type="text"
                  placeholder={
                    !selectedKbId 
                      ? "Please select a Knowledge Base to start..." 
                      : "Ask research question grounded in documentation..."
                  }
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  disabled={!selectedKbId || loading}
                  className="input-rm"
                  style={{ paddingRight: '50px' }}
                />
              </div>

              {loading ? (
                <button 
                  type="button"
                  onClick={handleStopGeneration}
                  className="btn-rm btn-rm-danger"
                  style={{ padding: '12px 18px', gap: '6px' }}
                >
                  <StopCircle size={18} /> Stop
                </button>
              ) : (
                <button 
                  type="submit" 
                  disabled={!query.trim() || !selectedKbId}
                  className="btn-rm btn-rm-primary"
                  style={{ padding: '12px 24px' }}
                >
                  <Send size={18} /> Send
                </button>
              )}
            </form>
          </div>

        </div>
      </div>
    </Layout>
  );
};

export default Chat;
