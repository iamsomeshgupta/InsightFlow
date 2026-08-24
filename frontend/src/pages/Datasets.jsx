import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { datasetsAPI } from "../services/api";
import { 
  FileSpreadsheet, Upload, Trash2, Edit2, Play, Eye, 
  AlertCircle, CheckCircle, BarChart2 
} from "lucide-react";

const Datasets = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [datasets, setDatasets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [newName, setNewName] = useState("");

  const fetchDatasets = async () => {
    try {
      const response = await datasetsAPI.getAll();
      setDatasets(response.data);
    } catch (err) {
      setError("Failed to load datasets.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDatasets();
  }, []);

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.name.endsWith(".csv")) {
      setError("Invalid file format. Only CSV files are supported.");
      return;
    }

    setError("");
    setSuccess("");
    setUploading(true);
    setUploadProgress(0);

    try {
      await datasetsAPI.upload(file, (progressEvent) => {
        const percentCompleted = Math.round(
          (progressEvent.loaded * 100) / progressEvent.total
        );
        setUploadProgress(percentCompleted);
      });
      setSuccess("Dataset uploaded and profiled successfully!");
      fetchDatasets();
    } catch (err) {
      setError(
        err.response?.data?.detail || "Failed to upload file. Please check its integrity."
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this dataset? All associated conversations, insights, and reports will be lost.")) {
      return;
    }

    try {
      await datasetsAPI.delete(id);
      setSuccess("Dataset deleted.");
      setDatasets((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setError("Failed to delete dataset.");
    }
  };

  const startEditing = (id, currentName) => {
    setEditingId(id);
    setNewName(currentName);
  };

  const handleRename = async (id) => {
    if (!newName.trim()) return;
    try {
      await datasetsAPI.rename(id, newName.trim());
      setSuccess("Dataset renamed.");
      setEditingId(null);
      setDatasets((prev) =>
        prev.map((d) => (d.id === id ? { ...d, filename: newName.trim() } : d))
      );
    } catch (err) {
      setError("Failed to rename dataset.");
    }
  };

  return (
    <div className="container">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem" }}>
        <div>
          <h2>Datasets Dashboard</h2>
          <p>Upload and manage CSV data files to begin AI analytical workflows</p>
        </div>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="alert alert-success">
          <CheckCircle size={18} />
          <span>{success}</span>
        </div>
      )}

      {/* Upload Box */}
      <div 
        className="card" 
        style={{ 
          display: "flex", 
          flexDirection: "column", 
          alignItems: "center", 
          padding: "3rem 1.5rem", 
          textAlign: "center",
          border: "2px dashed var(--border)",
          cursor: "pointer",
          marginBottom: "2.5rem"
        }}
        onClick={() => fileInputRef.current?.click()}
      >
        <input 
          type="file" 
          ref={fileInputRef} 
          style={{ display: "none" }} 
          onChange={handleFileChange}
          accept=".csv"
          disabled={uploading}
        />
        <div style={{ color: "var(--accent)", marginBottom: "1rem" }}>
          <Upload size={48} />
        </div>
        <h3>Upload CSV Dataset</h3>
        <p style={{ maxWidth: "400px", margin: "0.5rem auto 1.5rem" }}>
          Drag & drop your CSV file here, or click to browse. Max size 100MB.
        </p>

        {uploading && (
          <div style={{ width: "100%", maxWidth: "300px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", marginBottom: "0.25rem" }}>
              <span>Uploading & Profiling...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div style={{ height: "6px", backgroundColor: "var(--border)", borderRadius: "3px", overflow: "hidden" }}>
              <div 
                style={{ 
                  height: "100%", 
                  backgroundColor: "var(--accent)", 
                  width: `${uploadProgress}%`, 
                  transition: "width 0.2s" 
                }} 
              />
            </div>
          </div>
        )}
      </div>

      {/* Datasets List */}
      <h3>My Uploaded Datasets</h3>
      {loading ? (
        <div style={{ padding: "3rem 0", display: "flex", justifyContent: "center" }}>
          <div className="spinner" style={{ width: "2rem", height: "2rem" }}></div>
        </div>
      ) : datasets.length === 0 ? (
        <div className="card" style={{ padding: "3rem 1.5rem", textAlign: "center", marginTop: "1rem" }}>
          <p>No datasets uploaded yet. Upload a CSV file above to start analyzing.</p>
        </div>
      ) : (
        <div className="grid-cols-1" style={{ marginTop: "1rem" }}>
          {datasets.map((d) => (
            <div key={d.id} className="card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                <div style={{ width: "48px", height: "48px", borderRadius: "12px", backgroundColor: "var(--accent-light)", color: "var(--accent)", display: "flex", alignItems: "center", justifyValue: "center", justifyContent: "center", flexShrink: 0 }}>
                  <FileSpreadsheet size={24} />
                </div>
                <div>
                  {editingId === d.id ? (
                    <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                      <input
                        type="text"
                        className="form-input"
                        style={{ padding: "0.25rem 0.5rem", fontSize: "0.875rem", width: "250px" }}
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        autoFocus
                      />
                      <button className="btn btn-primary btn-sm" onClick={() => handleRename(d.id)}>Save</button>
                      <button className="btn btn-secondary btn-sm" onClick={() => setEditingId(null)}>Cancel</button>
                    </div>
                  ) : (
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <h4 style={{ margin: 0 }}>{d.filename}</h4>
                      <button 
                        style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer" }}
                        onClick={() => startEditing(d.id, d.filename)}
                        aria-label="Rename dataset"
                      >
                        <Edit2 size={14} />
                      </button>
                    </div>
                  )}
                  <p style={{ fontSize: "0.75rem", marginTop: "0.25rem" }}>
                    {d.row_count.toLocaleString()} rows • {d.col_count} columns • Uploaded on {new Date(d.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div style={{ display: "flex", gap: "0.5rem" }}>
                <Link to={`/datasets/${d.id}`} className="btn btn-secondary btn-sm">
                  <Eye size={14} />
                  <span>Schema & Stats</span>
                </Link>
                <Link to={`/datasets/${d.id}/chat`} className="btn btn-accent btn-sm">
                  <Play size={14} />
                  <span>Start AI Chat</span>
                </Link>
                <button className="btn btn-destructive btn-sm" onClick={() => handleDelete(d.id)} aria-label="Delete dataset">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Datasets;
