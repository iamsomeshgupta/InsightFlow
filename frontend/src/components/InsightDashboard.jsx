import React from "react";
import { 
  TrendingUp, AlertTriangle, HelpCircle, AlertCircle, 
  ArrowRight, ShieldAlert, BadgeAlert, Layers, Percent 
} from "lucide-react";

const InsightCard = ({ insight }) => {
  const { type, title, description, severity } = insight;

  const getIcon = () => {
    switch (type) {
      case "trend":
        return <TrendingUp size={20} />;
      case "correlation":
        return <Layers size={20} />;
      case "distribution":
        return <Percent size={20} />;
      case "warning":
        return <AlertTriangle size={20} />;
      default:
        return <HelpCircle size={20} />;
    }
  };

  const getInsightColor = () => {
    if (type === "warning" || severity === "high") {
      return {
        bg: "var(--error-light)",
        border: "var(--error)",
        text: "var(--error)",
      };
    }
    if (type === "trend") {
      return {
        bg: "var(--success-light)",
        border: "var(--success)",
        text: "var(--success)",
      };
    }
    return {
      bg: "var(--accent-light)",
      border: "var(--accent)",
      text: "var(--accent)",
    };
  };

  const colors = getInsightColor();

  return (
    <div 
      className="card" 
      style={{ 
        borderLeft: `4px solid ${colors.border}`, 
        display: "flex", 
        gap: "1rem", 
        alignItems: "flex-start",
        padding: "1.25rem"
      }}
    >
      <div style={{ color: colors.border, marginTop: "2px" }}>
        {getIcon()}
      </div>
      <div>
        <h4 style={{ margin: 0, color: "var(--text)" }}>{title}</h4>
        <p style={{ fontSize: "0.85rem", marginTop: "0.4rem", color: "var(--text-muted)", lineHeight: 1.4 }}>
          {description}
        </p>
      </div>
    </div>
  );
};

const AnomalyCard = ({ anomaly }) => {
  const { column, row_index, value, reason, severity } = anomaly;
  
  return (
    <div 
      className="card"
      style={{
        border: `1px solid ${severity === "high" ? "var(--error)" : "var(--border)"}`,
        backgroundColor: severity === "high" ? "var(--error-light)" : "var(--surface)",
        padding: "1.25rem"
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <ShieldAlert size={16} style={{ color: "var(--error)" }} />
          <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>
            Outlier in Column: '{column}'
          </span>
        </div>
        <span 
          style={{ 
            fontSize: "0.7rem", 
            fontWeight: "bold",
            padding: "0.15rem 0.4rem", 
            borderRadius: "4px", 
            backgroundColor: "var(--border)",
            color: "var(--text-muted)"
          }}
        >
          Row Index: {row_index}
        </span>
      </div>
      <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", lineHeight: 1.4 }}>
        {reason}
      </p>
      {value !== null && (
        <div style={{ marginTop: "0.5rem", fontSize: "0.8rem", fontFamily: "var(--font-mono)", color: "var(--text)" }}>
          <strong>Anomalous Value:</strong> {value.toLocaleString()}
        </div>
      )}
    </div>
  );
};

const InsightDashboard = ({ insights, anomalies }) => {
  return (
    <div>
      <div style={{ marginBottom: "2.5rem" }}>
        <h3>AI Insights Dashboard</h3>
        <p style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
          Automated analysis mapping statistical highlights and alerts. All insights are grounded on actual dataset calculations.
        </p>
      </div>

      <div className="grid-cols-2" style={{ gap: "2rem", alignItems: "flex-start" }}>
        {/* Left column: Insights */}
        <div>
          <h3 style={{ marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Layers size={18} className="text-muted" />
            <span>Key Data Insights</span>
          </h3>
          
          {insights.length === 0 ? (
            <div className="card" style={{ padding: "2rem", textAlign: "center", color: "var(--text-muted)" }}>
              No critical insights identified in the schema.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {insights.map((insight, idx) => (
                <InsightCard key={idx} insight={insight} />
              ))}
            </div>
          )}
        </div>

        {/* Right column: Anomalies */}
        <div>
          <h3 style={{ marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <BadgeAlert size={18} className="text-muted" />
            <span>Statistical Anomalies & Outliers</span>
          </h3>

          {anomalies.length === 0 ? (
            <div className="card" style={{ padding: "2rem", textAlign: "center", color: "var(--text-muted)" }}>
              No univariate or multivariate outliers detected.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {anomalies.map((anomaly, idx) => (
                <AnomalyCard key={idx} anomaly={anomaly} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default InsightDashboard;
