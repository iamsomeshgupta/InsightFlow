import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { getKBDetails, getDocuments, uploadDocument, deleteDocument } from '../services/api';
import { 
  FileText, 
  Upload, 
  Trash2, 
  ArrowLeft, 
  Database, 
  MessageSquare, 
  Info 
} from 'lucide-react';

const KBDetails = () => {
  const { id } = useParams();
  const [kb, setKb] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Upload States
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  // Polling Ref to clear interval on unmount
  const pollingRef = useRef(null);

  const fetchData = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const kbData = await getKBDetails(id);
      setKb(kbData);
      
      const docsData = await getDocuments(id);
      setDocuments(docsData);
      
      // Determine if we need to poll (if any document is still 'Processing' or 'Uploaded')
      const isStillProcessing = docsData.some(doc => 
        doc.status === 'Processing' || doc.status === 'Uploaded'
      );
      
      if (isStillProcessing) {
        startStatusPolling();
      } else {
        stopStatusPolling();
      }

      setError('');
    } catch (err) {
      console.error(err);
      setError('Failed to load knowledge base details');
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  const startStatusPolling = () => {
    if (pollingRef.current) return; // already polling
    console.log('Starting polling for document statuses...');
    pollingRef.current = setInterval(() => {
      fetchData(false);
    }, 3000);
  };

  const stopStatusPolling = () => {
    if (pollingRef.current) {
      console.log('Stopping polling for document statuses.');
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  };

  useEffect(() => {
    fetchData();
    return () => stopStatusPolling();
  }, [id]);

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate type
    if (file.type !== 'application/pdf') {
      alert('Only PDF documents are allowed.');
      return;
    }

    // Validate size (20MB)
    if (file.size > 20 * 1024 * 1024) {
      alert('File size exceeds the 20MB limit.');
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setError('');

    try {
      await uploadDocument(id, file, (progressEvent) => {
        const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        setUploadProgress(percentCompleted);
      });
      // Refresh documents
      await fetchData(false);
    } catch (err) {
      setError(err.message || 'File upload failed');
    } finally {
      setUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteDoc = async (docId) => {
    if (!window.confirm('Delete this document? Its vector embeddings will be removed.')) return;
    try {
      await deleteDocument(docId);
      setDocuments(documents.filter(d => d._id !== docId));
    } catch (err) {
      alert(err.message || 'Failed to delete document');
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    if (uploading) return;
    const file = e.dataTransfer.files[0];
    if (file) {
      const mockEvent = { target: { files: [file] } };
      handleFileChange(mockEvent);
    }
  };

  return (
    <Layout title={kb ? `KB: ${kb.name}` : 'Knowledge Base'}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
        
        {/* Back navigation */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Link to="/knowledge-bases" style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '8px', 
            color: 'var(--text-secondary)', 
            textDecoration: 'none',
            fontSize: '0.9rem'
          }}>
            <ArrowLeft size={16} /> Back to Knowledge Bases
          </Link>

          {kb && documents.some(d => d.status === 'Ready') && (
            <Link to="/chat" className="btn-rm btn-rm-primary" style={{ padding: '8px 16px' }}>
              <MessageSquare size={16} /> Chat with this KB
            </Link>
          )}
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px' }}>
            <div className="badge-rm badge-processing" style={{ padding: '8px 16px' }}>Loading KB Details...</div>
          </div>
        ) : error ? (
          <div style={{ 
            padding: '20px', 
            background: 'rgba(239, 68, 68, 0.1)', 
            border: '1px solid rgba(239, 68, 68, 0.2)', 
            borderRadius: 'var(--border-radius)',
            color: '#fca5a5'
          }}>
            <p>{error}</p>
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 320px',
            gap: '30px',
            alignItems: 'start'
          }}>
            
            {/* Left Side: Document List */}
            <div className="glass-panel" style={{ padding: '24px' }}>
              <h3 style={{ fontSize: '1.2rem', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <FileText size={20} style={{ color: 'var(--primary)' }} />
                Uploaded Documents
              </h3>

              {documents.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-secondary)' }}>
                  <p>No documents uploaded to this knowledge base yet.</p>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    Use the upload panel on the right to import PDF files.
                  </p>
                </div>
              ) : (
                <table className="table-rm">
                  <thead>
                    <tr>
                      <th>Document Name</th>
                      <th>Size</th>
                      <th>Chunks</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {documents.map(doc => (
                      <tr key={doc._id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <FileText size={16} style={{ color: 'var(--text-secondary)' }} />
                            {doc.status === 'Ready' ? (
                              <a 
                                href={`http://127.0.0.1:5000/uploads/${pathParamName(doc.filePath)}`} 
                                target="_blank" 
                                rel="noreferrer"
                                style={{ color: 'inherit', textDecoration: 'none', fontWeight: 500 }}
                                onMouseEnter={e => e.currentTarget.style.color = 'var(--primary)'}
                                onMouseLeave={e => e.currentTarget.style.color = 'inherit'}
                              >
                                {doc.name}
                              </a>
                            ) : (
                              <span>{doc.name}</span>
                            )}
                          </div>
                          {doc.errorMessage && (
                            <p style={{ fontSize: '0.75rem', color: 'var(--danger)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <Info size={12} /> {doc.errorMessage}
                            </p>
                          )}
                        </td>
                        <td>{formatBytes(doc.fileSize)}</td>
                        <td>{doc.chunkCount || 0}</td>
                        <td>
                          <span className={`badge-rm badge-${doc.status.toLowerCase()}`}>
                            {doc.status}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button 
                            onClick={() => handleDeleteDoc(doc._id)} 
                            className="btn-rm btn-rm-danger"
                            style={{ padding: '6px', borderRadius: '6px' }}
                            title="Delete Document"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Right Side: Upload Zone */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              
              <div className="glass-panel" style={{ padding: '24px' }}>
                <h3 style={{ fontSize: '1.2rem', marginBottom: '16px' }}>Information</h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: '12px' }}>
                  {kb?.description || 'No description provided for this Knowledge Base.'}
                </p>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', borderTop: '1px solid var(--border-glass)', paddingTop: '12px' }}>
                  <p>Documents are split into semantic chunks, vectorized, and stored in isolated collections.</p>
                </div>
              </div>

              {/* Upload Drag/Drop Box */}
              <div 
                className="glass-panel"
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                style={{ 
                  padding: '30px 20px', 
                  textAlign: 'center', 
                  border: '2px dashed var(--border-glass)',
                  background: uploading ? 'rgba(99, 102, 241, 0.02)' : 'var(--bg-card)',
                  cursor: uploading ? 'not-allowed' : 'pointer'
                }}
                onClick={() => !uploading && fileInputRef.current.click()}
              >
                <input
                  type="file"
                  accept=".pdf"
                  onChange={handleFileChange}
                  ref={fileInputRef}
                  style={{ display: 'none' }}
                  disabled={uploading}
                />
                
                <Upload size={36} style={{ color: uploading ? 'var(--primary)' : 'var(--text-muted)', marginBottom: '12px', animation: uploading ? 'pulse-anim 1s infinite' : 'none' }} />
                
                <h4 style={{ fontSize: '1rem', marginBottom: '6px' }}>
                  {uploading ? 'Uploading Document...' : 'Upload PDF Document'}
                </h4>
                
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Drag & drop your PDF file here, or click to browse. Max size 20MB.
                </p>

                {uploading && (
                  <div style={{ marginTop: '20px' }}>
                    <div style={{ 
                      width: '100%', 
                      height: '6px', 
                      background: 'rgba(255,255,255,0.05)', 
                      borderRadius: '3px',
                      overflow: 'hidden'
                    }}>
                      <div style={{ 
                        width: `${uploadProgress}%`, 
                        height: '100%', 
                        background: 'var(--primary)',
                        transition: 'width 0.1s ease'
                      }} />
                    </div>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '8px', display: 'inline-block' }}>
                      {uploadProgress}%
                    </span>
                  </div>
                )}
              </div>

            </div>

          </div>
        )}
      </div>
    </Layout>
  );
};

// Helper function to format file sizes
const formatBytes = (bytes, decimals = 2) => {
  if (!bytes) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
};

// Helper function to extract filename from full path
const pathParamName = (filePath) => {
  if (!filePath) return '';
  const parts = filePath.split(/[\\/]/);
  return parts[parts.length - 1];
};

export default KBDetails;
