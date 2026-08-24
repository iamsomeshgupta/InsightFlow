const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const Document = require('../models/Document');
const KnowledgeBase = require('../models/KnowledgeBase');
const { protect } = require('../middleware/auth');
const config = require('../config');

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, '..', config.UPLOAD_DIR);
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer Config
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Save with unique name to prevent collisions
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// PDF file filter
const fileFilter = (req, file, cb) => {
  if (file.mimetype === 'application/pdf') {
    cb(null, true);
  } else {
    cb(new Error('Only PDF files are allowed!'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: { fileSize: 20 * 1024 * 1024 } // 20MB limit
});

// @desc    Upload document to a knowledge base
// @route   POST /api/documents/upload
// @access  Private
router.post('/upload', protect, upload.single('file'), async (req, res) => {
  try {
    const { kbId } = req.body;
    const file = req.file;

    if (!kbId) {
      if (file) fs.unlinkSync(file.path); // clean up file
      return res.status(400).json({ error: 'kbId is required' });
    }

    if (!file) {
      return res.status(400).json({ error: 'No PDF file uploaded' });
    }

    // Verify KB exists and belongs to user
    const kb = await KnowledgeBase.findOne({ _id: kbId, userId: req.user._id });
    if (!kb) {
      fs.unlinkSync(file.path);
      return res.status(404).json({ error: 'Knowledge Base not found' });
    }

    // Create document in MongoDB (status: Processing)
    const doc = await Document.create({
      name: file.originalname,
      status: 'Processing',
      kbId: kbId,
      userId: req.user._id,
      filePath: file.path,
      fileSize: file.size
    });

    // Notify FastAPI service to run the document ingestion pipeline asynchronously
    try {
      const callbackUrl = `http://127.0.0.1:${config.PORT}/api/documents/status-webhook`;
      
      // Call AI service in background
      axios.post(`${config.AI_SERVICE_URL}/api/process-document`, {
        docId: doc._id.toString(),
        kbId: kbId.toString(),
        userId: req.user._id.toString(),
        filePath: file.path,
        fileName: file.originalname,
        callbackUrl: callbackUrl
      }).catch(err => {
        console.error('FastAPI background process call error:', err.message);
        // If the immediate call fails (e.g. FastAPI offline), update MongoDB status to Failed
        doc.status = 'Failed';
        doc.errorMessage = 'AI processing service is offline';
        doc.save();
      });

    } catch (err) {
      console.error('FastAPI service trigger failed:', err);
    }

    res.status(202).json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// @desc    Get all documents for a knowledge base
// @route   GET /api/documents
// @access  Private
router.get('/', protect, async (req, res) => {
  const { kbId } = req.query;

  try {
    const filter = { userId: req.user._id };
    if (kbId) {
      filter.kbId = kbId;
    }

    const docs = await Document.find(filter).sort({ createdAt: -1 });
    res.json(docs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// @desc    Delete a document
// @route   DELETE /api/documents/:id
// @access  Private
router.delete('/:id', protect, async (req, res) => {
  try {
    const doc = await Document.findOne({ _id: req.params.id, userId: req.user._id });
    if (!doc) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // Call FastAPI service to delete vector embeddings for this document
    try {
      await axios.delete(`${config.AI_SERVICE_URL}/api/documents/${doc._id}`);
    } catch (apiErr) {
      console.error(`Failed to delete vectors for Doc ${doc._id} in AI service:`, apiErr.message);
    }

    // Delete file from filesystem
    if (fs.existsSync(doc.filePath)) {
      try {
        fs.unlinkSync(doc.filePath);
      } catch (err) {
        console.error('Failed to delete physical file:', err.message);
      }
    }

    await doc.deleteOne();
    res.json({ message: 'Document and vectors deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// @desc    Webhook for FastAPI to update document processing status
// @route   PATCH /api/documents/status-webhook
// @access  Public (should verify secret or local source)
router.patch('/status-webhook', async (req, res) => {
  const { docId, status, chunkCount, errorMessage } = req.body;

  if (!docId || !status) {
    return res.status(400).json({ error: 'docId and status are required' });
  }

  try {
    const doc = await Document.findById(docId);
    if (!doc) {
      return res.status(404).json({ error: 'Document not found' });
    }

    doc.status = status;
    if (chunkCount !== undefined) doc.chunkCount = chunkCount;
    if (errorMessage !== undefined) doc.errorMessage = errorMessage;

    await doc.save();
    console.log(`Document ${docId} status updated to: ${status} (${chunkCount || 0} chunks)`);
    res.json({ message: 'Status updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
