import React, { useState, useEffect, useRef, useCallback } from 'react';
import api from '../services/api';
import {
  UploadIcon, SendIcon, TrashIcon, FileIcon, BotIcon, RefreshIcon
} from '../components/Icons';

const EXAMPLE_QUESTIONS = [
  'Explain the methodology described in this document.',
  'What algorithms or techniques are discussed?',
  'What are the key findings or conclusions?',
  'What limitations are mentioned in the text?'
];

function StatusBadge({ status }) {
  const map = {
    indexed: { label: 'Semantic', cls: 'badge-mint' },
    indexed_keyword: { label: 'Keyword', cls: 'badge-navy' },
    uploaded_demo: { label: 'Keyword', cls: 'badge-navy' },
    uploaded_pending_key: { label: 'Pending', cls: 'badge-amber' },
    error: { label: 'Error', cls: 'badge-danger' }
  };
  const { label, cls } = map[status] || { label: status, cls: 'badge' };
  return <span className={`badge ${cls}`}>{label}</span>;
}

function DocListItem({ doc, selected, onToggleSelect, onDelete, onReindex, showReindex }) {
  const uploadDate = new Date(doc.uploadedAt).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric'
  });
  const ext = doc.originalName.split('.').pop().toUpperCase();

  return (
    <div className="doc-list-item">
      <div className="doc-list-left">
        <input
          type="checkbox"
          checked={selected}
          onChange={() => onToggleSelect(doc.id)}
          title="Filter Q&A to selected document(s)"
          style={{ marginTop: '4px', cursor: 'pointer' }}
        />
        <span className="doc-ext-badge">{ext}</span>
        <div style={{ minWidth: 0 }}>
          <div className="doc-name" title={doc.originalName}>{doc.originalName}</div>
          <div className="doc-meta">
            {uploadDate}
            {doc.chunkCount > 0 && <> &bull; {doc.chunkCount} chunks</>}
            {doc.pageCount > 1 && <> &bull; {doc.pageCount} pages</>}
          </div>
        </div>
      </div>
      <div className="doc-list-right">
        <StatusBadge status={doc.status} />
        {showReindex && doc.status !== 'indexed' && (
          <button className="btn btn-outline btn-sm" style={{ padding: '2px 5px', fontSize: '10px' }} onClick={() => onReindex(doc.id)} title="Re-index with semantic embeddings">
            Embed
          </button>
        )}
        <button className="btn btn-sm doc-delete-btn" onClick={() => onDelete(doc.id, doc.originalName)} title="Remove document">
          <TrashIcon size={13} />
        </button>
      </div>
    </div>
  );
}

function ChatMessage({ message }) {
  const isUser = message.role === 'user';
  const isSystem = message.role === 'system';

  if (isSystem) {
    return <div className="chat-system-msg">{message.content}</div>;
  }

  return (
    <div className={`chat-bubble-wrap ${isUser ? 'chat-bubble-wrap-user' : ''}`}>
      {!isUser && (
        <div className="chat-avatar">
          <BotIcon size={14} color="var(--navy)" />
        </div>
      )}
      <div className={`chat-bubble ${isUser ? 'chat-bubble-user' : 'chat-bubble-ai'}`}>
        {!isUser && message.mode && (
          <div style={{ marginBottom: '6px' }}>
            <span className={`badge ${message.mode === 'openai-rag' ? 'badge-mint' : 'badge-amber'}`}>
              {message.mode === 'openai-rag' ? 'OpenAI RAG Answer' : 'Keyword Retrieval Fallback (Not LLM)'}
            </span>
          </div>
        )}
        <div className="chat-bubble-text">{message.content}</div>

        {!isUser && message.sources && message.sources.length > 0 && (
          <div className="citation-list">
            <div className="citation-label">Source Attribution ({message.sources.length})</div>
            {message.sources.map((src, i) => (
              <div key={i} className="citation-card" style={{ flexDirection: 'column', gap: '2px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <FileIcon size={12} color="var(--navy)" />
                  <span className="citation-docname">{src.documentName}</span>
                  {src.pageNumber && <span className="citation-page">· p.{src.pageNumber}</span>}
                  {src.chunkId && <span className="citation-page">· {src.chunkId}</span>}
                  <span className="citation-score">· {Math.round(src.similarity * 100)}% relevance</span>
                </div>
                {src.excerpt && (
                  <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', paddingLeft: '17px' }}>
                    "{src.excerpt}"
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {!isUser && message.isLoading && (
          <div className="chat-loading-dots"><span /><span /><span /></div>
        )}
      </div>
    </div>
  );
}

export default function KnowledgeAssistant() {
  const [documents, setDocuments] = useState([]);
  const [selectedDocIds, setSelectedDocIds] = useState([]);
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [docsLoading, setDocsLoading] = useState(true);
  const [healthStatus, setHealthStatus] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');

  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const questionInputRef = useRef(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);
  useEffect(() => { loadDocuments(); loadHealth(); }, []);

  async function loadDocuments() {
    setDocsLoading(true);
    try {
      const res = await api.getDocuments();
      if (res.success) setDocuments(res.data || []);
    } catch { /* non-fatal */ } finally {
      setDocsLoading(false);
    }
  }

  async function loadHealth() {
    try {
      const res = await api.getKnowledgeHealth();
      if (res.success) setHealthStatus(res.data);
    } catch {
      setHealthStatus(null);
    }
  }

  function toggleDocSelection(docId) {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(''); setUploadSuccess('');

    const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    if (!['.pdf', '.txt'].includes(ext)) {
      setUploadError('Only PDF (.pdf) and plain text (.txt) files are supported.');
      fileInputRef.current.value = '';
      return;
    }

    const formData = new FormData();
    formData.append('document', file);
    setUploading(true);
    try {
      const res = await api.uploadDocument(formData);
      if (res.success) {
        setUploadSuccess(res.skipped ? 'Duplicate document skipped (already indexed).' : res.message);
        await loadDocuments();
        await loadHealth();
      }
    } catch (err) {
      setUploadError(err.message || 'Upload failed.');
    } finally {
      setUploading(false);
      fileInputRef.current.value = '';
    }
  }

  async function handleReindex(docId) {
    setUploadError(''); setUploadSuccess('');
    try {
      const res = await api.reindexDocument(docId);
      setUploadSuccess(res.message);
      await loadDocuments();
      await loadHealth();
    } catch (err) {
      setUploadError(err.message || 'Re-index failed.');
    }
  }

  async function handleDelete(docId, docName) {
    if (!window.confirm(`Remove "${docName}" and its indexed chunks?`)) return;
    try {
      await api.deleteDocument(docId);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      setSelectedDocIds((prev) => prev.filter((id) => id !== docId));
      await loadHealth();
    } catch (err) {
      setUploadError(err.message || 'Failed to delete document.');
    }
  }

  async function handleSend(customQuestion) {
    const q = (customQuestion || question).trim();
    if (!q || sending) return;

    setQuestion('');
    setSending(true);
    setMessages((prev) => [...prev, { role: 'user', content: q }, { role: 'assistant', content: '', isLoading: true }]);

    try {
      const res = await api.chatWithKnowledge(q, selectedDocIds);
      setMessages((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          role: 'assistant',
          content: res.answer,
          sources: res.sources || [],
          mode: res.mode || null
        };
        return updated;
      });
    } catch (err) {
      setMessages((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = { role: 'system', content: `Error: ${err.message || 'Could not get response.'}` };
        return updated;
      });
    } finally {
      setSending(false);
      questionInputRef.current?.focus();
    }
  }

  const apiKeyMissing = healthStatus && !healthStatus.apiKeyConfigured;

  return (
    <div className="page-content">
      <div className="page-header">
        <div>
          <h2 className="page-heading">Knowledge Assistant (RAG)</h2>
          <p className="page-subheading">
            Upload PDF or TXT academic documents and ask grounded questions with source, page & chunk citations.
          </p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={() => { loadDocuments(); loadHealth(); }}>
          <RefreshIcon size={13} /> Refresh
        </button>
      </div>

      {apiKeyMissing && (
        <div className="alert alert-warning" style={{ marginBottom: '12px' }}>
          <div>
            <strong>Keyword Fallback Mode Active.</strong> OpenAI API key is not configured, so uploads are indexed locally for BM25/TF-IDF passage retrieval with source citations (no LLM synthesis).
          </div>
        </div>
      )}

      <div className="knowledge-layout">
        {/* Left: Documents */}
        <div className="knowledge-docs-panel">
          <div className="card" style={{ marginBottom: 0, height: '100%' }}>
            <div className="card-header">
              <span className="card-title"><FileIcon size={14} color="var(--navy)" /> Documents</span>
              {healthStatus && (
                <span className="badge badge-navy">{healthStatus.indexedDocuments} indexed</span>
              )}
            </div>

            <div className="upload-zone" onClick={() => fileInputRef.current?.click()}>
              <input ref={fileInputRef} type="file" accept=".pdf,.txt" style={{ display: 'none' }} onChange={handleFileUpload} disabled={uploading} />
              <UploadIcon size={20} color="var(--text-muted)" />
              <div className="upload-zone-label">{uploading ? 'Processing & indexing…' : 'Click to upload PDF or TXT'}</div>
              <div className="upload-zone-hint">Supports multi-page PDF &amp; TXT</div>
            </div>

            {selectedDocIds.length > 0 && (
              <div style={{ fontSize: '11px', color: 'var(--navy)', marginBottom: '6px' }}>
                Searching {selectedDocIds.length} selected doc(s) • <button type="button" style={{ background: 'none', border: 'none', color: 'var(--navy)', fontWeight: 600, cursor: 'pointer' }} onClick={() => setSelectedDocIds([])}>Clear filter</button>
              </div>
            )}

            {uploadError && <div className="alert alert-error" style={{ marginBottom: '8px' }}>{uploadError}</div>}
            {uploadSuccess && <div className="alert alert-success" style={{ marginBottom: '8px' }}>{uploadSuccess}</div>}

            <div className="doc-list-container">
              {docsLoading ? (
                <div className="state-box" style={{ padding: '20px' }}><div className="state-desc">Loading documents…</div></div>
              ) : documents.length === 0 ? (
                <div className="state-box" style={{ padding: '24px 16px' }}>
                  <div className="state-title">No documents yet</div>
                  <div className="state-desc">Upload a PDF or TXT file to start asking questions.</div>
                </div>
              ) : (
                documents.map((doc) => (
                  <DocListItem
                    key={doc.id}
                    doc={doc}
                    selected={selectedDocIds.includes(doc.id)}
                    onToggleSelect={toggleDocSelection}
                    onDelete={handleDelete}
                    onReindex={handleReindex}
                    showReindex={Boolean(healthStatus?.apiKeyConfigured)}
                  />
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right: Chat */}
        <div className="knowledge-chat-panel">
          <div className="card" style={{ marginBottom: 0, height: '100%', display: 'flex', flexDirection: 'column' }}>
            <div className="card-header">
              <span className="card-title"><BotIcon size={14} color="var(--navy)" /> Ask a Question</span>
              {messages.length > 0 && (
                <button className="btn btn-outline btn-sm" onClick={() => { setMessages([]); setQuestion(''); }}>Clear</button>
              )}
            </div>

            <div className="chat-messages">
              {messages.length === 0 ? (
                <div className="chat-empty-state">
                  <BotIcon size={28} color="var(--text-light)" />
                  <div className="chat-empty-title">Ask anything about your documents</div>
                  <div className="chat-empty-hint">
                    {documents.length === 0
                      ? 'Upload a PDF or TXT file on the left, then ask a question.'
                      : 'Select checkboxes to narrow scope, or query all uploaded documents.'}
                  </div>
                  <div className="example-chips">
                    {EXAMPLE_QUESTIONS.map((q) => (
                      <button key={q} className="example-chip" onClick={() => handleSend(q)} disabled={sending}>{q}</button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  {messages.map((msg, i) => <ChatMessage key={i} message={msg} />)}
                  <div ref={messagesEndRef} />
                </>
              )}
            </div>

            <div className="chat-input-area">
              <textarea
                ref={questionInputRef}
                className="chat-input"
                placeholder="Ask a question about your uploaded documents… (Enter to send)"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                disabled={sending}
                rows={2}
              />
              <button className="btn btn-primary chat-send-btn" onClick={() => handleSend()} disabled={sending || !question.trim()} title="Send question">
                <SendIcon size={15} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
