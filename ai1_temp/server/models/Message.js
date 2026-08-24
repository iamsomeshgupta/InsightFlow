const mongoose = require('mongoose');

const sourceSchema = new mongoose.Schema({
  documentId: {
    type: String
  },
  documentName: {
    type: String,
    required: true
  },
  pageNumber: {
    type: Number,
    required: true
  },
  snippet: {
    type: String,
    required: true
  },
  score: {
    type: Number
  }
}, { _id: false });

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true
    },
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true
    },
    content: {
      type: String,
      required: true
    },
    sources: [sourceSchema]
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Message', messageSchema);
