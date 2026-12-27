/**
 * Vector Store Service
 *
 * Manages local JSON-based storage of document chunk embeddings & TF-IDF tokens.
 * Note: Intended as a reliable prototype vector store (not a production vector DB).
 * Atomic writes prevent JSON corruption on unexpected termination.
 */

const fs = require('fs');
const path = require('path');

const STORAGE_DIR = path.join(__dirname, '..', 'data', 'storage');
const VECTORS_FILE = path.join(STORAGE_DIR, 'vectors.json');
const DOCS_FILE = path.join(STORAGE_DIR, 'knowledge_docs.json');

function ensureStorageDir() {
  if (!fs.existsSync(STORAGE_DIR)) {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
  }
}

function atomicWrite(filePath, data) {
  ensureStorageDir();
  const tmp = `${filePath}.tmp_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmp, filePath);
}

function safeRead(filePath, defaultValue) {
  try {
    if (!fs.existsSync(filePath)) return defaultValue;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return defaultValue;
  }
}

// ── Document Index ────────────────────────────────────────────────────────────

function loadDocuments() {
  return safeRead(DOCS_FILE, []);
}

function saveDocuments(docs) {
  ensureStorageDir();
  atomicWrite(DOCS_FILE, docs);
}

function addDocument(doc) {
  const docs = loadDocuments();
  docs.unshift(doc);
  saveDocuments(docs);
}

function updateDocument(docId, updates) {
  const docs = loadDocuments();
  const idx = docs.findIndex((d) => d.id === docId);
  if (idx === -1) return null;
  docs[idx] = { ...docs[idx], ...updates, id: docId };
  saveDocuments(docs);
  return docs[idx];
}

function removeDocument(docId) {
  const docs = loadDocuments().filter((d) => d.id !== docId);
  saveDocuments(docs);
}

function getDocumentById(docId) {
  return loadDocuments().find((d) => d.id === docId) || null;
}

function documentExistsByHash(contentHash) {
  return loadDocuments().some((d) => d.contentHash === contentHash);
}

// ── Chunk Vector Store ────────────────────────────────────────────────────────

function loadChunks() {
  return safeRead(VECTORS_FILE, []);
}

function saveChunks(chunks) {
  ensureStorageDir();
  atomicWrite(VECTORS_FILE, chunks);
}

function addDocumentChunks(docId, chunks, docName = '') {
  const existing = loadChunks();
  const newEntries = chunks.map((c, i) => ({
    chunkId: c.chunkId || `${docId}_c${i + 1}`,
    docId,
    docName: c.docName || docName || '',
    chunkIndex: i,
    text: c.text,
    embedding: c.embedding || null,
    termFrequency: c.termFrequency || null,
    pageNumber: c.pageNumber || null
  }));
  saveChunks([...existing, ...newEntries]);
}

function removeDocumentChunks(docId) {
  const remaining = loadChunks().filter((c) => c.docId !== docId);
  saveChunks(remaining);
}

function getAllChunks(docIds = null) {
  const all = loadChunks();
  if (Array.isArray(docIds) && docIds.length > 0) {
    const allowed = new Set(docIds);
    return all.filter((c) => allowed.has(c.docId));
  }
  return all;
}

function getChunkCountForDoc(docId) {
  return loadChunks().filter((c) => c.docId === docId).length;
}

module.exports = {
  loadDocuments,
  saveDocuments,
  addDocument,
  updateDocument,
  removeDocument,
  getDocumentById,
  documentExistsByHash,
  addDocumentChunks,
  removeDocumentChunks,
  getAllChunks,
  getChunkCountForDoc
};
