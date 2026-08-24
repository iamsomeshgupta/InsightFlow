const mongoose = require('mongoose');

const evaluationResultSchema = new mongoose.Schema(
  {
    query: {
      type: String,
      required: true
    },
    generatedAnswer: {
      type: String,
      required: true
    },
    referenceAnswer: {
      type: String,
      default: ''
    },
    metrics: {
      retrievalRelevance: {
        type: Number,
        required: true,
        min: 0,
        max: 1
      },
      contextRelevance: {
        type: Number,
        required: true,
        min: 0,
        max: 1
      },
      faithfulness: {
        type: Number,
        required: true,
        min: 0,
        max: 1
      },
      latencyMs: {
        type: Number,
        required: true
      }
    },
    sources: [
      {
        documentName: String,
        pageNumber: Number,
        snippet: String,
        score: Number
      }
    ],
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    kbId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'KnowledgeBase',
      required: true,
      index: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('EvaluationResult', evaluationResultSchema);
