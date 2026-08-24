import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { datasetsAPI, chatAPI } from "../services/api";
import { 
  FileSpreadsheet, MessageSquare, Plus, Play, Eye, 
  LayoutDashboard, Clock, BarChart2 
} from "lucide-react";

const Dashboard = () => {
  const [datasets, setDatasets] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [dsRes, convRes] = await Promise.all([
          datasetsAPI.getAll(),
          chatAPI.getConversations()
        ]);
        setDatasets(dsRes.data);
        setConversations(convRes.data);
      } catch (err) {
        setError("Failed to load dashboard data.");
      } finally {
        setLoading(false);
      }
    };
    
    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div style={{ minHeight: "80vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div className="spinner" style={{ width: "2.5rem", height: "2.5rem" }}></div>
      </div>
    );
  }

  return (
    <div className="container">
      <div style={{ marginBottom: "2rem" }}>
        <h2>Welcome to InsightFlow, {user.email || "Analyst"}</h2>
        <p>Explore schemas, execute DuckDB queries, run pandas code blocks, and chat with your AI Analyst agent.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid-cols-3" style={{ marginBottom: "2.5rem" }}>
        <div className="card kpi-card">
          <div>
            <div className="form-label">Total Datasets</div>
            <div className="kpi-val">{datasets.length}</div>
          </div>
          <div style={{ color: "var(--accent)" }}>
            <FileSpreadsheet size={28} />
          </div>
        </div>

        <div className="card kpi-card">
          <div>
            <div className="form-label">Analysis Sessions</div>
            <div className="kpi-val">{conversations.length}</div>
          </div>
          <div style={{ color: "var(--success)" }}>
            <MessageSquare size={28} />
          </div>
        </div>

        <div className="card kpi-card">
          <div>
            <div className="form-label">Workspace Health</div>
            <div className="kpi-val" style={{ color: "var(--success)" }}>Active</div>
          </div>
          <div style={{ color: "var(--warning)" }}>
            <LayoutDashboard size={28} />
          </div>
        </div>
      </div>

      {/* Main split sections */}
      <div className="grid-cols-2" style={{ gap: "2rem" }}>
        {/* Left Side: Recent Datasets */}
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3>Recent Datasets</h3>
            <Link to="/datasets" className="btn btn-secondary btn-sm">View All</Link>
          </div>

          {datasets.length === 0 ? (
            <div style={{ padding: "2rem 0", textAlign: "center", color: "var(--text-muted)", fontSize: "0.875rem" }}>
              <p>No datasets uploaded yet.</p>
              <Link to="/datasets" className="btn btn-primary btn-sm" style={{ marginTop: "1rem" }}>
                <Plus size={12} />
                <span>Upload CSV</span>
              </Link>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {datasets.slice(0, 5).map((d) => (
                <div key={d.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--border)", paddingBottom: "0.75rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <FileSpreadsheet size={16} className="text-muted" />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{d.filename}</div>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                        {d.row_count.toLocaleString()} rows • {d.col_count} columns
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "0.25rem" }}>
                    <Link to={`/datasets/${d.id}`} className="btn btn-secondary btn-sm" style={{ padding: "4px 8px" }}>
                      <Eye size={12} />
                    </Link>
                    <Link to={`/datasets/${d.id}/chat`} className="btn btn-accent btn-sm" style={{ padding: "4px 8px" }}>
                      <Play size={12} />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Side: Recent Analysis */}
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3>Active Conversations</h3>
            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Ordered by activity</span>
          </div>

          {conversations.length === 0 ? (
            <div style={{ padding: "2rem 0", textAlign: "center", color: "var(--text-muted)", fontSize: "0.875rem" }}>
              <p>No active sessions. Start an AI chat on one of your datasets.</p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {conversations.slice(0, 5).map((convo) => (
                <div key={convo.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--border)", paddingBottom: "0.75rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <Clock size={16} className="text-muted" />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{convo.title}</div>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                        Updated: {new Date(convo.updated_at).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  <Link to={`/datasets/${convo.dataset_id}/chat`} className="btn btn-secondary btn-sm">
                    <span>Open Chat</span>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
