import React from "react";
import { User, Shield, Info, Database, Cpu } from "lucide-react";

const Settings = () => {
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  return (
    <div className="container" style={{ maxWidth: "800px" }}>
      <div style={{ marginBottom: "2rem" }}>
        <h2>Workspace Settings</h2>
        <p>Manage your user account credentials and inspect system configuration details</p>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
        {/* Profile Card */}
        <div className="card">
          <h3 style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem" }}>
            <User size={18} className="text-muted" />
            <span>Profile Details</span>
          </h3>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Email Address</label>
            <input 
              type="text" 
              className="form-input" 
              value={user.email || ""} 
              disabled 
              style={{ cursor: "not-allowed" }}
            />
            <p style={{ fontSize: "0.75rem", marginTop: "0.5rem" }}>
              Registered on {user.created_at ? new Date(user.created_at).toLocaleDateString() : "N/A"}.
            </p>
          </div>
        </div>

        {/* Security / Keys Info */}
        <div className="card">
          <h3 style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem" }}>
            <Shield size={18} className="text-muted" />
            <span>AI Model Keys Configuration</span>
          </h3>
          <p style={{ fontSize: "0.875rem", marginBottom: "1.25rem", lineHeight: 1.4 }}>
            InsightFlow relies on secure backend variables to authenticate tool-calling behaviors. To configure or swap model providers:
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: "1rem", fontSize: "0.85rem" }}>
            <div style={{ padding: "0.75rem 1rem", border: "1px solid var(--border)", borderRadius: "var(--radius)", backgroundColor: "var(--background)" }}>
              <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: "0.4rem", color: "var(--text)" }}>
                <Cpu size={14} className="text-muted" />
                <span>Gemini API (Primary)</span>
              </div>
              <p style={{ fontSize: "0.75rem", marginTop: "0.25rem" }}>
                Add <code>GEMINI_API_KEY</code> to the backend <code>.env</code> file. Uses <code>gemini-1.5-flash</code>.
              </p>
            </div>

            <div style={{ padding: "0.75rem 1rem", border: "1px solid var(--border)", borderRadius: "var(--radius)", backgroundColor: "var(--background)" }}>
              <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: "0.4rem", color: "var(--text)" }}>
                <Cpu size={14} className="text-muted" />
                <span>OpenAI API (Fallback)</span>
              </div>
              <p style={{ fontSize: "0.75rem", marginTop: "0.25rem" }}>
                Add <code>OPENAI_API_KEY</code> to the backend <code>.env</code>. Uses <code>gpt-4o-mini</code>.
              </p>
            </div>
          </div>
        </div>

        {/* System Info */}
        <div className="card">
          <h3 style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem" }}>
            <Info size={18} className="text-muted" />
            <span>Database Backend specifications</span>
          </h3>
          <p style={{ fontSize: "0.875rem", lineHeight: 1.4, color: "var(--text-muted)" }}>
            InsightFlow is configured to initialize tables locally using a secure SQLite connection string (<code>data/insightflow.db</code>). For scalable production environments, simply update the <code>DATABASE_URL</code> variable to target your active PostgreSQL service.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Settings;
