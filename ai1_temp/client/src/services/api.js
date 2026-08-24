import axios from 'axios';

// Knowledge Bases
export const getKBs = async () => {
  const res = await axios.get('/knowledge-bases');
  return res.data;
};

export const getDashboardStats = async () => {
  const res = await axios.get('/knowledge-bases/dashboard/stats');
  return res.data;
};

export const getKBDetails = async (id) => {
  const res = await axios.get(`/knowledge-bases/${id}`);
  return res.data;
};

export const createKB = async (name, description) => {
  const res = await axios.post('/knowledge-bases', { name, description });
  return res.data;
};

export const deleteKB = async (id) => {
  const res = await axios.delete(`/knowledge-bases/${id}`);
  return res.data;
};

// Documents
export const getDocuments = async (kbId) => {
  const res = await axios.get('/documents', { params: { kbId } });
  return res.data;
};

export const uploadDocument = async (kbId, file, onUploadProgress) => {
  const formData = new FormData();
  formData.append('kbId', kbId);
  formData.append('file', file);

  const res = await axios.post('/documents/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    },
    onUploadProgress
  });
  return res.data;
};

export const deleteDocument = async (id) => {
  const res = await axios.delete(`/documents/${id}`);
  return res.data;
};

// Chat
export const getConversations = async (kbId) => {
  const res = await axios.get('/chat/conversations', { params: { kbId } });
  return res.data;
};

export const getConversationHistory = async (id) => {
  const res = await axios.get(`/chat/conversations/${id}`);
  return res.data;
};

export const deleteConversation = async (id) => {
  const res = await axios.delete(`/chat/conversations/${id}`);
  return res.data;
};

export const renameConversation = async (id, title) => {
  const res = await axios.patch(`/chat/conversations/${id}`, { title });
  return res.data;
};

// Evaluation
export const runEvaluation = async (kbId, numQuestions) => {
  const res = await axios.post('/evaluation/run', { kbId, numQuestions });
  return res.data;
};

export const getEvaluationResults = async (kbId) => {
  const res = await axios.get('/evaluation/results', { params: { kbId } });
  return res.data;
};
