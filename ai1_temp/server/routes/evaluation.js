const express = require('express');
const router = express.Router();
const axios = require('axios');
const EvaluationResult = require('../models/EvaluationResult');
const Document = require('../models/Document');
const KnowledgeBase = require('../models/KnowledgeBase');
const { protect } = require('../middleware/auth');
const config = require('../config');

// @desc    Run RAG pipeline evaluation on a knowledge base
// @route   POST /api/evaluation/run
// @access  Private
router.post('/run', protect, async (req, res) => {
  const { kbId, numQuestions = 3 } = req.body;

  if (!kbId) {
    return res.status(400).json({ error: 'kbId is required' });
  }

  try {
    // Check if KB belongs to user
    const kb = await KnowledgeBase.findOne({ _id: kbId, userId: req.user._id });
    if (!kb) {
      return res.status(404).json({ error: 'Knowledge Base not found' });
    }

    // Verify there are ready documents in this KB
    const docsCount = await Document.countDocuments({ kbId, userId: req.user._id, status: 'Ready' });
    if (docsCount === 0) {
      return res.status(400).json({ error: 'No documents in status "Ready" are available for evaluation' });
    }

    // Call FastAPI evaluation engine
    const response = await axios.post(`${config.AI_SERVICE_URL}/api/evaluate`, {
      kbId: kbId.toString(),
      userId: req.user._id.toString(),
      numQuestions: parseInt(numQuestions)
    });

    const evalResults = response.data.results; // array of evaluation outcomes

    // Save each test case evaluation in MongoDB
    const savedResults = [];
    for (const item of evalResults) {
      const saved = await EvaluationResult.create({
        query: item.query,
        generatedAnswer: item.generatedAnswer,
        referenceAnswer: item.referenceAnswer,
        metrics: {
          retrievalRelevance: item.metrics.retrievalRelevance,
          contextRelevance: item.metrics.contextRelevance,
          faithfulness: item.metrics.faithfulness,
          latencyMs: item.metrics.latencyMs
        },
        sources: item.sources || [],
        userId: req.user._id,
        kbId: kbId
      });
      savedResults.push(saved);
    }

    res.json({
      summary: response.data.summary,
      results: savedResults
    });

  } catch (err) {
    console.error('Evaluation run failure:', err.message);
    if (err.response) {
      return res.status(err.response.status).json({ error: err.response.data.detail || 'AI Service evaluation error' });
    }
    res.status(500).json({ error: err.message });
  }
});

// @desc    Get all evaluation results for a knowledge base
// @route   GET /api/evaluation/results
// @access  Private
router.get('/results', protect, async (req, res) => {
  const { kbId } = req.query;

  if (!kbId) {
    return res.status(400).json({ error: 'kbId query parameter is required' });
  }

  try {
    const results = await EvaluationResult.find({
      kbId,
      userId: req.user._id
    }).sort({ createdAt: -1 });

    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
