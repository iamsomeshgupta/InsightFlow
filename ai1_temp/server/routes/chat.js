const express = require('express');
const router = express.Router();
const axios = require('axios');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const KnowledgeBase = require('../models/KnowledgeBase');
const { protect } = require('../middleware/auth');
const config = require('../config');

// @desc    Get all conversations for a knowledge base
// @route   GET /api/chat/conversations
// @access  Private
router.get('/conversations', protect, async (req, res) => {
  const { kbId } = req.query;
  if (!kbId) {
    return res.status(400).json({ error: 'kbId is required' });
  }

  try {
    const conversations = await Conversation.find({
      kbId,
      userId: req.user._id
    }).sort({ updatedAt: -1 });
    res.json(conversations);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// @desc    Get conversation history (messages)
// @route   GET /api/chat/conversations/:id
// @access  Private
router.get('/conversations/:id', protect, async (req, res) => {
  try {
    const conv = await Conversation.findOne({ _id: req.params.id, userId: req.user._id });
    if (!conv) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    const messages = await Message.find({ conversationId: conv._id }).sort({ createdAt: 1 });
    res.json({ conversation: conv, messages });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// @desc    Delete a conversation
// @route   DELETE /api/chat/conversations/:id
// @access  Private
router.delete('/conversations/:id', protect, async (req, res) => {
  try {
    const conv = await Conversation.findOne({ _id: req.params.id, userId: req.user._id });
    if (!conv) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    // Delete messages and conversation
    await Message.deleteMany({ conversationId: conv._id });
    await conv.deleteOne();

    res.json({ message: 'Conversation and messages deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// @desc    Rename a conversation
// @route   PATCH /api/chat/conversations/:id
// @access  Private
router.patch('/conversations/:id', protect, async (req, res) => {
  const { title } = req.body;
  if (!title) {
    return res.status(400).json({ error: 'Title is required' });
  }

  try {
    const conv = await Conversation.findOne({ _id: req.params.id, userId: req.user._id });
    if (!conv) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    conv.title = title;
    await conv.save();
    res.json(conv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// @desc    Send a message & stream RAG response
// @route   POST /api/chat
// @access  Private
router.post('/', protect, async (req, res) => {
  let { conversationId, kbId, message, retrievalSettings } = req.body;

  if (!kbId || !message) {
    return res.status(400).json({ error: 'kbId and message are required' });
  }

  try {
    // Verify KB ownership
    const kb = await KnowledgeBase.findOne({ _id: kbId, userId: req.user._id });
    if (!kb) {
      return res.status(404).json({ error: 'Knowledge Base not found' });
    }

    // If no conversationId, create a new conversation
    let conversation;
    if (!conversationId) {
      // Auto generate title from first message
      const title = message.length > 30 ? message.substring(0, 30) + '...' : message;
      conversation = await Conversation.create({
        title,
        kbId,
        userId: req.user._id
      });
      conversationId = conversation._id;
    } else {
      conversation = await Conversation.findOne({ _id: conversationId, userId: req.user._id });
      if (!conversation) {
        return res.status(404).json({ error: 'Conversation not found' });
      }
    }

    // Save user message
    const userMessageObj = await Message.create({
      conversationId,
      role: 'user',
      content: message
    });

    // Get previous message history for context (last 6 messages)
    const historyMessages = await Message.find({ conversationId }).sort({ createdAt: -1 }).limit(7);
    // Reverse to chronological order, exclude the current user message we just saved
    const chatHistory = historyMessages
      .filter(m => m._id.toString() !== userMessageObj._id.toString())
      .reverse()
      .map(m => ({
        role: m.role,
        content: m.content
      }));

    // Setup headers for Server-Sent Events (SSE)
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    // Send the conversation ID to the frontend first so it knows if a new one was created
    res.write(`event: conversationId\ndata: ${conversationId}\n\n`);

    // Call FastAPI service with query and streaming
    try {
      const response = await axios({
        method: 'post',
        url: `${config.AI_SERVICE_URL}/api/query`,
        data: {
          query: message,
          kbId: kbId.toString(),
          userId: req.user._id.toString(),
          chatHistory: chatHistory,
          settings: retrievalSettings || {}
        },
        responseType: 'stream'
      });

      let assistantAnswer = '';
      let assistantSources = [];

      response.data.on('data', (chunk) => {
        const lines = chunk.toString().split('\n');
        for (const line of lines) {
          if (!line.trim()) continue;

          // Write directly to frontend stream
          res.write(`${line}\n\n`);

          // Aggregate text tokens & sources to save in MongoDB at the end
          if (line.startsWith('data: ')) {
            const dataStr = line.slice(6);
            if (line.startsWith('event: token')) {
              assistantAnswer += dataStr;
            } else if (line.startsWith('event: sources')) {
              try {
                assistantSources = JSON.parse(dataStr);
              } catch (e) {
                console.error('Failed to parse streaming sources:', e.message);
              }
            }
          }
        }
      });

      response.data.on('end', async () => {
        // Save assistant message to MongoDB
        if (assistantAnswer.trim()) {
          await Message.create({
            conversationId,
            role: 'assistant',
            content: assistantAnswer,
            sources: assistantSources
          });
        }
        res.write('event: done\ndata: [DONE]\n\n');
        res.end();
      });

      response.data.on('error', (err) => {
        console.error('FastAPI Stream Error:', err.message);
        res.write(`event: error\ndata: ${err.message}\n\n`);
        res.end();
      });

    } catch (apiErr) {
      console.error('Axios FastAPI stream call failed:', apiErr.message);
      res.write(`event: error\ndata: Failed to connect to AI Service\n\n`);
      res.end();
    }

  } catch (err) {
    console.error('Chat error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
