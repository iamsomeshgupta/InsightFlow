const express = require('express');
const cors = require('cors');
const path = require('path');
const connectDB = require('./config/db');
const config = require('./config');

// Initialize Express app
const app = express();

// Connect to MongoDB
connectDB();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve Uploaded PDFs statically
app.use('/uploads', express.static(path.join(__dirname, config.UPLOAD_DIR)));

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/knowledge-bases', require('./routes/kb'));
app.use('/api/documents', require('./routes/document'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/evaluation', require('./routes/evaluation'));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'ResearchMind Express Backend' });
});

// 404 handler
app.use((req, res, next) => {
  res.status(404).json({ error: 'Route not found' });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err.message || err);
  
  // Handle multer file limit error
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'File size limit exceeded (Max 20MB)' });
  }

  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error'
  });
});

// Start Server
const server = app.listen(config.PORT, () => {
  console.log(`ResearchMind backend running in dev mode on port ${config.PORT}`);
});

module.exports = server;
