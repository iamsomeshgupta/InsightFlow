import React, { useState, useEffect, useRef } from "react";
import { useParams, Link } from "react-router-dom";
import { datasetsAPI, chatAPI } from "../services/api";
import ChartRenderer from "../components/ChartRenderer";
import TraceView from "../components/TraceView";
import { 
  ArrowLeft, Send, Sparkles, Database, Plus, Trash2, Edit2, 
  ChevronRight, BarChart3, ListFilter, Terminal, FileText, Play 
} from "lucide-react";

const ChatPage = () => {
  const { id: datasetId } = useParams();
  const messagesEndRef = useRef(null);
  
  const [dataset, setDataset] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [activeConvoId, setActiveConvoId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  
  // Loading states
  const [loadingDataset, setLoadingDataset] = useState(true);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [agentProgressStep, setAgentProgressStep] = useState(0);

  // Observability Right Panel States
  const [selectedMessageId, setSelectedMessageId] = useState(null);
  const [activeTab, setActiveTab] = useState("trace"); // 'trace', 'charts', 'sql'
  
  // Rename helpers
  const [editingConvoId, setEditingConvoId] = useState(null);
  const [convoRenameTitle, setConvoRenameTitle] = useState("");

  const agentStepsDescriptions = [
    "Understanding schema & parameters...",
    "Planning required analysis steps...",
    "Generating and validating DuckDB SQL queries...",
    "Running operations inside Python sandbox...",
    "Inspecting results for discrepancies...",
    "Compiling interactive visualizations...",
    "Drafting final explanation summary..."
  ];

  // Auto-scroll chat
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, sendingMessage]);

  // Fetch Dataset
  useEffect(() => {
    const fetchDataset = async () => {
      try {
        const response = await datasetsAPI.getOne(datasetId);
        setDataset(response.data);
      } catch (err) {
        console.error("Failed to load dataset details:", err);
      } finally {
        setLoadingDataset(false);
      }
    };
    fetchDataset();
  }, [datasetId]);

  // Fetch Conversations list
  const fetchConversations = async (selectFirst = false) => {
    try {
      const response = await chatAPI.getConversations(datasetId);
      setConversations(response.data);
      if (response.data.length > 0) {
        if (selectFirst || !activeConvoId) {
          setActiveConvoId(response.data[0].id);
        }
      } else {
        setActiveConvoId(null);
        setMessages([]);
      }
    } catch (err) {
      console.error("Failed to load conversations:", err);
    }
  };

  useEffect(() => {
    fetchConversations(true);
  }, [datasetId]);

  // Fetch Messages for active Conversation
  useEffect(() => {
    const fetchMessages = async () => {
      if (!activeConvoId) return;
      try {
        const response = await chatAPI.getConversation(activeConvoId);
        setMessages(response.data.messages);
        
        // Default select last assistant message for details panel
        const assistantMsgs = response.data.messages.filter((m) => m.role === "assistant");
        if (assistantMsgs.length > 0) {
          setSelectedMessageId(assistantMsgs[assistantMsgs.length - 1].id);
        } else {
          setSelectedMessageId(null);
        }
      } catch (err) {
        console.error("Failed to load messages:", err);
      }
    };
    fetchMessages();
  }, [activeConvoId]);

  // Progress steps micro-animations while loading
  useEffect(() => {
    let interval;
    if (sendingMessage) {
      setAgentProgressStep(0);
      interval = setInterval(() => {
        setAgentProgressStep((prev) => {
          if (prev < agentStepsDescriptions.length - 1) {
            return prev + 1;
          }
          return prev;
        });
      }, 3500);
    }
    return () => clearInterval(interval);
  }, [sendingMessage]);

  const handleCreateConversation = async () => {
    const title = `Analysis Session - ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    try {
      const response = await chatAPI.createConversation(datasetId, title);
      await fetchConversations();
      setActiveConvoId(response.data.id);
    } catch (err) {
      console.error("Failed to create conversation:", err);
    }
  };

  const handleRenameConversation = async (convoId) => {
    if (!convoRenameTitle.trim()) return;
    try {
      await chatAPI.renameConversation(convoId, convoRenameTitle.trim());
      setEditingConvoId(null);
      fetchConversations();
    } catch (err) {
      console.error("Failed to rename conversation:", err);
    }
  };

  const handleDeleteConversation = async (convoId) => {
    if (!window.confirm("Are you sure you want to delete this chat session?")) return;
    try {
      await chatAPI.deleteConversation(convoId);
      await fetchConversations(true);
    } catch (err) {
      console.error("Failed to delete conversation:", err);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputText.trim() || sendingMessage || !activeConvoId) return;

    const query = inputText.trim();
    setInputText("");
    setSendingMessage(true);

    // Optimistic user message render
    setMessages((prev) => [
      ...prev,
      {
        id: "temp-user-msg",
        role: "user",
        content: query,
        created_at: new Date().toISOString()
      }
    ]);

    try {
      const response = await chatAPI.sendMessage(activeConvoId, query);
      setMessages((prev) => {
        // filter out temp and append
        const filtered = prev.filter((m) => m.id !== "temp-user-msg");
        return [...filtered, response.data];
      });
      setSelectedMessageId(response.data.id);
      
      // Auto switch tabs depending on response
      if (response.data.charts && response.data.charts.length > 0) {
        setActiveTab("charts");
      } else {
        setActiveTab("trace");
      }
    } catch (err) {
      console.error("Failed to run agent analysis:", err);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== "temp-user-msg"),
        {
          id: "error-msg",
          role: "assistant",
          content: "I apologize, but I encountered an error attempting to plan or execute your analysis request. Please review your query.",
          created_at: new Date().toISOString()
        }
      ]);
    } finally {
      setSendingMessage(false);
    }
  };

  // Find active message content for the right panel details
  const activeMessage = messages.find((m) => m.id === selectedMessageId);
  const chartConfigs = activeMessage?.charts || [];
  
  // Extract all executed SQL queries for display
  const sqlQueries = activeMessage?.trace
    ?.filter((step) => step.tool === "execute_sql" && step.args?.query)
    ?.map((step) => step.args.query) || [];

  return (
    <div className="chat-layout">
      {/* Sidebar - Sessions list */}
      <aside className="chat-sidebar">
        <div style={{ padding: "1rem", borderBottom: "1px solid var(--border)" }}>
          <Link to="/datasets" className="btn btn-secondary btn-sm" style={{ width: "100%", justifyContent: "flex-start", marginBottom: "0.75rem" }}>
            <ArrowLeft size={14} />
            <span>Back to Dashboard</span>
          </Link>
          <button className="btn btn-accent btn-sm" style={{ width: "100%" }} onClick={handleCreateConversation}>
            <Plus size={14} />
            <span>New Chat Session</span>
          </button>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: "0.5rem" }}>
          <div className="form-label" style={{ padding: "0.5rem", fontSize: "0.7rem" }}>Chat History Sessions</div>
          {conversations.length === 0 ? (
            <p style={{ padding: "1rem", fontSize: "0.85rem", textAlign: "center" }}>No sessions yet.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
              {conversations.map((convo) => (
                <div 
                  key={convo.id} 
                  className={`navbar-link ${activeConvoId === convo.id ? "active" : ""}`}
                  style={{ 
                    cursor: "pointer", 
                    justifyContent: "space-between", 
                    display: "flex", 
                    alignItems: "center", 
                    padding: "0.5rem 0.75rem",
                    width: "100%"
                  }}
                  onClick={() => {
                    if (editingConvoId !== convo.id) setActiveConvoId(convo.id);
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flex: 1, minWidth: 0 }}>
                    <Database size={14} style={{ flexShrink: 0 }} />
                    {editingConvoId === convo.id ? (
                      <input
                        type="text"
                        className="form-input"
                        style={{ padding: "0.15rem 0.4rem", fontSize: "0.8rem", height: "24px" }}
                        value={convoRenameTitle}
                        onChange={(e) => setConvoRenameTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleRenameConversation(convo.id);
                          if (e.key === "Escape") setEditingConvoId(null);
                        }}
                        autoFocus
                      />
                    ) : (
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {convo.title}
                      </span>
                    )}
                  </div>

                  <div style={{ display: "flex", gap: "0.25rem", marginLeft: "0.5rem" }}>
                    {editingConvoId !== convo.id && (
                      <>
                        <button 
                          style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", padding: "2px" }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingConvoId(convo.id);
                            setConvoRenameTitle(convo.title);
                          }}
                        >
                          <Edit2 size={12} />
                        </button>
                        <button 
                          style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", padding: "2px" }}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteConversation(convo.id);
                          }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* Main Chat section */}
      <div className="chat-container">
        {/* Left Chat Area */}
        <section className="chat-main-section">
          {/* Active Dataset Brief Header */}
          <div style={{ padding: "0.75rem 1.5rem", borderBottom: "1px solid var(--border)", backgroundColor: "var(--surface)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "0.85rem", fontWeight: 600, display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <Database size={16} className="text-muted" />
              <span>Analyzing: {dataset?.filename || "Loading..."}</span>
            </span>
            {dataset && (
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                {dataset.row_count.toLocaleString()} rows • {dataset.col_count} cols
              </span>
            )}
          </div>

          {/* Messages lists */}
          <div className="chat-messages-area">
            {messages.length === 0 && !sendingMessage ? (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", opacity: 0.8, textAlign: "center", padding: "2rem" }}>
                <Sparkles size={48} style={{ color: "var(--accent)", marginBottom: "1rem" }} />
                <h3>Ask InsightFlow Analyst</h3>
                <p style={{ maxWidth: "450px", fontSize: "0.875rem", marginTop: "0.5rem" }}>
                  Ask questions about trends, anomalies, categories, or request statistical plots. E.g.: "Compare region sales" or "Are there any outliers in revenue?"
                </p>
              </div>
            ) : (
              <>
                {messages.map((msg) => {
                  const isUser = msg.role === "user";
                  return (
                    <div key={msg.id} className={`message ${isUser ? "user" : "assistant"}`}>
                      <div className="message-avatar">{isUser ? "U" : "AI"}</div>
                      <div className="message-content-wrapper">
                        <div className="message-bubble">
                          <p style={{ whiteSpace: "pre-line" }}>{msg.content}</p>
                        </div>
                        
                        {!isUser && msg.plan && (
                          <div className="expandable-section" style={{ maxWidth: "400px" }}>
                            <div className="expandable-trigger" style={{ padding: "0.4rem 0.75rem" }}>
                              <span>Plan Executed ({msg.plan.length} steps)</span>
                            </div>
                          </div>
                        )}

                        {!isUser && msg.trace && (
                          <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.4rem" }}>
                            <button 
                              className={`btn btn-secondary btn-sm ${selectedMessageId === msg.id && activeTab === "trace" ? "btn-accent" : ""}`}
                              onClick={() => {
                                setSelectedMessageId(msg.id);
                                setActiveTab("trace");
                              }}
                            >
                              <Terminal size={12} />
                              <span>View Trace</span>
                            </button>
                            {msg.charts && msg.charts.length > 0 && (
                              <button 
                                className={`btn btn-secondary btn-sm ${selectedMessageId === msg.id && activeTab === "charts" ? "btn-accent" : ""}`}
                                onClick={() => {
                                  setSelectedMessageId(msg.id);
                                  setActiveTab("charts");
                                }}
                              >
                                <BarChart3 size={12} />
                                <span>View Charts ({msg.charts.length})</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {sendingMessage && (
                  <div className="message assistant">
                    <div className="message-avatar">AI</div>
                    <div className="message-content-wrapper">
                      <div className="message-bubble" style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                        <div className="spinner"></div>
                        <span style={{ fontSize: "0.9rem" }}>
                          {agentStepsDescriptions[agentProgressStep]}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Form input */}
          <div className="chat-input-area">
            <form onSubmit={handleSendMessage} style={{ display: "flex", gap: "0.75rem" }}>
              <input
                type="text"
                className="form-input"
                placeholder={activeConvoId ? "Ask the AI Analyst about your dataset..." : "Create a new conversation session to begin..."}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={sendingMessage || !activeConvoId}
              />
              <button 
                type="submit" 
                className="btn btn-accent" 
                disabled={sendingMessage || !inputText.trim() || !activeConvoId}
                aria-label="Send query"
              >
                <Send size={16} />
              </button>
            </form>
          </div>
        </section>

        {/* Right Observability & Visuals Tab Panel */}
        <section className="chat-visual-panel">
          <div className="visual-tabs">
            <button 
              className={`visual-tab btn ${activeTab === "trace" ? "active" : ""}`}
              onClick={() => setActiveTab("trace")}
              style={{ background: "none", border: "none" }}
            >
              <Terminal size={14} style={{ marginRight: "4px" }} />
              <span>Trace Timeline</span>
            </button>
            <button 
              className={`visual-tab btn ${activeTab === "charts" ? "active" : ""}`}
              onClick={() => setActiveTab("charts")}
              style={{ background: "none", border: "none" }}
            >
              <BarChart3 size={14} style={{ marginRight: "4px" }} />
              <span>Charts</span>
            </button>
            <button 
              className={`visual-tab btn ${activeTab === "sql" ? "active" : ""}`}
              onClick={() => setActiveTab("sql")}
              style={{ background: "none", border: "none" }}
            >
              <Database size={14} style={{ marginRight: "4px" }} />
              <span>SQL Inspector</span>
            </button>
          </div>

          <div className="visual-tab-content">
            {activeTab === "trace" && (
              <TraceView trace={activeMessage?.trace || []} />
            )}

            {activeTab === "charts" && (
              <div>
                <h3>Interactive Visualizations</h3>
                <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "1.5rem" }}>
                  AI-selected graphs mapped directly to dataset properties.
                </p>
                {chartConfigs.length === 0 ? (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "300px", color: "var(--text-muted)" }}>
                    No charts generated in this step.
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>
                    {chartConfigs.map((config, idx) => (
                      <div key={idx} className="card" style={{ padding: "1.5rem" }}>
                        <ChartRenderer config={config} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === "sql" && (
              <div>
                <h3>SQL Inspector</h3>
                <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "1.5rem" }}>
                  Text-to-SQL translations executed by the agent over DuckDB.
                </p>
                {sqlQueries.length === 0 ? (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "300px", color: "var(--text-muted)" }}>
                    No SQL queries executed in this step.
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                    {sqlQueries.map((query, idx) => (
                      <div key={idx} className="card" style={{ padding: "1rem", backgroundColor: "#1e1e24", border: "1px solid var(--border)" }}>
                        <pre style={{ margin: 0, border: "none", background: "none", color: "#60a5fa" }}>{query}</pre>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default ChatPage;
