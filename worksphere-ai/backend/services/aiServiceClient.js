import axios from 'axios';
import env from '../config/env.js';
import { ApiError } from '../utils/http.js';

const aiClient = axios.create({
  baseURL: env.aiServiceUrl,
  timeout: 300000,
  headers: {
    'X-Internal-API-Key': env.internalApiKey,
    'Content-Type': 'application/json',
  },
});

export async function checkAiHealth() {
  const { data } = await aiClient.get('/health', { timeout: 5000 });
  return data;
}

export async function ingestDocumentInAiService(payload) {
  try {
    const { data } = await aiClient.post('/rag/ingest', payload);
    return data;
  } catch (err) {
    const msg = err.response?.data?.detail || err.message || 'AI ingestion service unavailable.';
    throw new ApiError(502, `Document indexing failed: ${msg}`);
  }
}

export async function deleteDocumentChunksInAiService(documentId) {
  try {
    await aiClient.delete(`/rag/documents/${documentId}`);
  } catch (err) {
    console.warn(`Could not remove vectors in AI service for ${documentId}:`, err.message);
  }
}

export async function queryRagAssistant(payload) {
  try {
    const { data } = await aiClient.post('/rag/query', payload);
    return data;
  } catch (err) {
    if (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND') {
      throw new ApiError(
        503,
        'The AI Assistant service is currently offline. Please ensure the Python FastAPI service is running.'
      );
    }
    const msg = err.response?.data?.detail || err.message || 'Failed to get AI response.';
    throw new ApiError(err.response?.status >= 400 && err.response?.status < 500 ? err.response.status : 502, msg);
  }
}
