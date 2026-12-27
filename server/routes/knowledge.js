/**
 * Knowledge Assistant Routes (Module 7 — RAG)
 *
 *   POST   /api/knowledge/upload              — Upload and ingest a PDF/TXT document
 *   GET    /api/knowledge/documents           — List indexed documents
 *   POST   /api/knowledge/documents/:id/reindex — Upgrade keyword doc to semantic embeddings
 *   DELETE /api/knowledge/documents/:id       — Delete document and its chunks/embeddings
 *   POST   /api/knowledge/chat                — Ask a question (Semantic RAG w/ honest Keyword fallback)
 *   GET    /api/knowledge/health              — Service health status
 */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const knowledgeService = require('../services/knowledgeService');
const vectorStore = require('../services/vectorStore');
const storageService = require('../services/storageService');
const { requireAuth } = require('../middleware/auth');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_MIMETYPES = ['application/pdf', 'text/plain'];
const ALLOWED_EXTENSIONS = ['.pdf', '.txt'];

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueName = `${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, uniqueName);
  }
});

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ALLOWED_MIMETYPES.includes(file.mimetype) && ALLOWED_EXTENSIONS.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error(`Unsupported file type. Only PDF and TXT files are accepted. Received: ${file.originalname}`));
  }
};

function getUploadMiddleware() {
  const settings = storageService.getSettings();
  const maxMb = Number(settings.maxUploadSizeMb) || 10;
  return multer({
    storage,
    fileFilter,
    limits: { fileSize: maxMb * 1024 * 1024 }
  });
}

function safeDeleteFile(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (err) {
    console.warn('Could not delete uploaded file:', err.message);
  }
}

// ── POST /api/knowledge/upload ────────────────────────────────────────────────

router.post('/upload', requireAuth, (req, res) => {
  getUploadMiddleware().single('document')(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ success: false, error: uploadErr.message || 'File upload failed.' });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file received. Please attach a PDF or TXT file.' });
    }

    const { path: filePath, originalname, mimetype, size } = req.file;

    try {
      const docId = `doc_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const result = await knowledgeService.ingestDocument(filePath, mimetype, originalname, docId);

      if (result.skipped) {
        safeDeleteFile(filePath);
        return res.status(200).json({
          success: true,
          skipped: true,
          message: 'This document has already been uploaded and indexed. Duplicate skipped.'
        });
      }

      const isDemo = result.demoMode === true;
      const status = isDemo ? 'indexed_keyword' : 'indexed';
      const statusMessage = isDemo
        ? `Indexed ${result.chunkCount} chunk(s) for keyword retrieval.${result.fallbackReason ? ` (${result.fallbackReason})` : ''}`
        : `Indexed ${result.chunkCount} chunk(s) with semantic embeddings.`;

      const docRecord = {
        id: docId,
        originalName: originalname,
        filePath,
        mimetype,
        sizeBytes: size || 0,
        ownerId: req.user.id,
        ownerName: req.user.name,
        uploadedAt: new Date().toISOString(),
        pageCount: result.pageCount || 1,
        chunkCount: result.chunkCount || 0,
        contentHash: result.contentHash,
        indexingMode: result.indexingMode || (isDemo ? 'keyword' : 'semantic'),
        status,
        statusMessage
      };

      vectorStore.addDocument(docRecord);
      storageService.logActivity('DOC_UPLOADED', `Uploaded "${originalname}" (${status})`, req.user);

      return res.status(201).json({
        success: true,
        message: statusMessage,
        data: {
          id: docId,
          originalName: originalname,
          sizeBytes: docRecord.sizeBytes,
          chunkCount: docRecord.chunkCount,
          pageCount: docRecord.pageCount,
          uploadedAt: docRecord.uploadedAt,
          indexingMode: docRecord.indexingMode,
          status,
          apiKeyRequired: isDemo
        }
      });
    } catch (err) {
      safeDeleteFile(filePath);
      console.error('[Knowledge] Ingestion error:', err.message);
      return res.status(500).json({
        success: false,
        error: err.message || 'Failed to process the uploaded document.'
      });
    }
  });
});

// ── GET /api/knowledge/documents ─────────────────────────────────────────────

router.get('/documents', (req, res) => {
  try {
    const docs = vectorStore.loadDocuments().map((doc) => ({
      id: doc.id,
      originalName: doc.originalName,
      sizeBytes: doc.sizeBytes || 0,
      ownerName: doc.ownerName || 'Academic Team',
      uploadedAt: doc.uploadedAt,
      pageCount: doc.pageCount || 1,
      chunkCount: vectorStore.getChunkCountForDoc(doc.id) || doc.chunkCount || 0,
      indexingMode: doc.indexingMode || (doc.status === 'indexed' ? 'semantic' : 'keyword'),
      status: doc.status || 'unknown',
      statusMessage: doc.statusMessage || ''
    }));

    res.status(200).json({ success: true, count: docs.length, data: docs });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to retrieve document list.' });
  }
});

// ── POST /api/knowledge/documents/:id/reindex ─────────────────────────────────

router.post('/documents/:id/reindex', requireAuth, async (req, res) => {
  try {
    const doc = vectorStore.getDocumentById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, error: 'Document not found.' });
    const count = await knowledgeService.reindexDocument(doc.id);
    res.json({ success: true, message: `Re-indexed ${count} chunk(s) with semantic embeddings.` });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message || 'Failed to re-index document.' });
  }
});

// ── DELETE /api/knowledge/documents/:id ──────────────────────────────────────

router.delete('/documents/:id', requireAuth, (req, res) => {
  try {
    const { id } = req.params;
    const doc = vectorStore.getDocumentById(id);
    if (!doc) {
      return res.status(404).json({ success: false, error: `Document '${id}' was not found.` });
    }

    if (doc.ownerId && req.user.role !== 'admin' && doc.ownerId !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Only the document owner or an admin can delete this file.' });
    }

    vectorStore.removeDocumentChunks(id);
    vectorStore.removeDocument(id);
    safeDeleteFile(doc.filePath);
    storageService.logActivity('DOC_DELETED', `Deleted "${doc.originalName}"`, req.user);

    res.status(200).json({
      success: true,
      message: `Document '${doc.originalName}' and its indexed chunks have been removed.`
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to delete document.' });
  }
});

// ── POST /api/knowledge/chat ──────────────────────────────────────────────────

router.post('/chat', requireAuth, async (req, res) => {
  const { question, docIds } = req.body;

  if (!question || typeof question !== 'string' || question.trim().length === 0) {
    return res.status(400).json({
      success: false,
      error: 'Please provide a question in the request body: { "question": "..." }'
    });
  }

  const trimmedQuestion = question.trim();
  const docs = vectorStore.loadDocuments();
  if (docs.length === 0) {
    return res.status(200).json({
      success: true,
      answer: 'No documents have been uploaded yet. Please upload a PDF or TXT document first, then ask your question.',
      sources: [],
      mode: 'none'
    });
  }

  const docMap = {};
  docs.forEach((d) => { docMap[d.id] = d; });
  const scopedDocIds = Array.isArray(docIds) && docIds.length > 0 ? docIds : null;

  // Attempt semantic RAG mode first if API key is present and embedded chunks exist
  const hasEmbeddedChunks = vectorStore
    .getAllChunks(scopedDocIds)
    .some((c) => Array.isArray(c.embedding) && c.embedding.length > 0);

  if (knowledgeService.isApiAvailable() && hasEmbeddedChunks) {
    try {
      const [queryEmbedding] = await knowledgeService.generateEmbeddings([trimmedQuestion]);
      const relevantChunks = knowledgeService.retrieveRelevantChunks(queryEmbedding, 5, scopedDocIds);
      const { answer, sources, mode } = await knowledgeService.generateAnswer(
        trimmedQuestion,
        relevantChunks,
        docMap
      );
      return res.status(200).json({
        success: true,
        question: trimmedQuestion,
        answer,
        sources,
        mode,
        demoMode: false,
        chunksRetrieved: relevantChunks.length
      });
    } catch (err) {
      console.warn(`[Knowledge] OpenAI RAG failed (${err.status || err.message}); falling back to keyword retrieval.`);
      const keywordChunks = knowledgeService.retrieveChunksByKeyword(trimmedQuestion, 4, scopedDocIds);
      const fallback = knowledgeService.buildKeywordAnswer(
        trimmedQuestion,
        keywordChunks,
        docMap,
        `OpenAI service unavailable (${err.status || 'network/quota'})`
      );
      return res.status(200).json({
        success: true,
        question: trimmedQuestion,
        ...fallback,
        chunksRetrieved: keywordChunks.length
      });
    }
  }

  // Honest Keyword / BM25-style retrieval fallback (no LLM)
  const keywordChunks = knowledgeService.retrieveChunksByKeyword(trimmedQuestion, 4, scopedDocIds);
  const reason = !knowledgeService.isApiAvailable()
    ? null
    : 'Uploaded documents are indexed in keyword mode (no dense embeddings yet)';
  const fallback = knowledgeService.buildKeywordAnswer(trimmedQuestion, keywordChunks, docMap, reason);

  return res.status(200).json({
    success: true,
    question: trimmedQuestion,
    ...fallback,
    chunksRetrieved: keywordChunks.length
  });
});

// ── GET /api/knowledge/health ─────────────────────────────────────────────────

router.get('/health', (req, res) => {
  try {
    const docs = vectorStore.loadDocuments();
    const chunks = vectorStore.getAllChunks();
    const semanticIndexedDocs = docs.filter((d) => d.status === 'indexed').length;
    const keywordIndexedDocs = docs.filter((d) => d.status === 'indexed_keyword' || d.status === 'uploaded_demo').length;

    res.status(200).json({
      success: true,
      data: {
        apiKeyConfigured: knowledgeService.isApiAvailable(),
        embeddingModel: 'text-embedding-3-small',
        generationModel: 'gpt-4o-mini',
        totalDocuments: docs.length,
        indexedDocuments: semanticIndexedDocs + keywordIndexedDocs,
        semanticIndexedDocuments: semanticIndexedDocs,
        keywordIndexedDocuments: keywordIndexedDocs,
        totalChunks: chunks.length,
        vectorStoreType: 'Local JSON Prototype Store (with atomic writes)',
        status: knowledgeService.isApiAvailable() ? 'ready' : 'keyword_fallback_mode'
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Health check failed.' });
  }
});

module.exports = router;
