const express = require('express');
const router = express.Router();
const axios = require('axios');
const KnowledgeBase = require('../models/KnowledgeBase');
const Document = require('../models/Document');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const EvaluationResult = require('../models/EvaluationResult');
const { protect } = require('../middleware/auth');
const config = require('../config');

// @desc    Get all knowledge bases for logged in user
// @route   GET /api/knowledge-bases
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const kbs = await KnowledgeBase.find({ userId: req.user._id }).sort({ createdAt: -1 });
    res.json(kbs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// @desc    Create a knowledge base
// @route   POST /api/knowledge-bases
// @access  Private
router.post('/', protect, async (req, res) => {
  const { name, description } = req.body;

  if (!name) {
    return res.status(400).json({ error: 'Name is required' });
  }

  try {
    const kb = await KnowledgeBase.create({
      name,
      description,
      userId: req.user._id
    });
    res.status(201).json(kb);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// @desc    Get dashboard statistics
// @route   GET /api/knowledge-bases/dashboard/stats
// @access  Private
router.get('/dashboard/stats', protect, async (req, res) => {
  try {
    const kbCount = await KnowledgeBase.countDocuments({ userId: req.user._id });
    const docCount = await Document.countDocuments({ userId: req.user._id });
    const conversationCount = await Conversation.countDocuments({ userId: req.user._id });

    // Recent documents
    const recentDocs = await Document.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(5);

    // Recent conversations (with KB names populated)
    const recentConversations = await Conversation.find({ userId: req.user._id })
      .populate('kbId', 'name')
      .sort({ updatedAt: -1 })
      .limit(5);

    res.json({
      kbCount,
      docCount,
      conversationCount,
      recentDocs,
      recentConversations
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// @desc    Get knowledge base by ID
// @route   GET /api/knowledge-bases/:id
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const kb = await KnowledgeBase.findOne({ _id: req.id || req.params.id, userId: req.user._id });
    if (!kb) {
      return res.status(404).json({ error: 'Knowledge Base not found' });
    }
    res.json(kb);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// @desc    Delete a knowledge base
// @route   DELETE /api/knowledge-bases/:id
// @access  Private
router.delete('/:id', protect, async (req, res) => {
  try {
    const kbId = req.params.id;
    const kb = await KnowledgeBase.findOne({ _id: kbId, userId: req.user._id });
    if (!kb) {
      return res.status(404).json({ error: 'Knowledge Base not found' });
    }

    // Call FastAPI service to clear the vector database collection for this KB
    try {
      await axios.delete(`${config.AI_SERVICE_URL}/api/kb/${kbId}`);
    } catch (apiErr) {
      console.error(`Failed to delete vectors for KB ${kbId} in AI service:`, apiErr.message);
      // We continue to clean up MongoDB even if FastAPI is offline or errors out
    }

    // Delete associated documents
    await Document.deleteMany({ kbId, userId: req.user._id });

    // Delete associated conversations and messages
    const conversations = await Conversation.find({ kbId, userId: req.user._id });
    const convIds = conversations.map(c => c._id);
    await Message.deleteMany({ conversationId: { $in: convIds } });
    await Conversation.deleteMany({ kbId, userId: req.user._id });

    // Delete associated evaluations
    await EvaluationResult.deleteMany({ kbId, userId: req.user._id });

    // Delete the knowledge base itself
    await kb.deleteOne();

    res.json({ message: 'Knowledge Base and all associated data deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
