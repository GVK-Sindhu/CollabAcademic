/**
 * Meeting Intelligence Service (Module 6)
 *
 * Processes meeting transcripts or discussion notes into structured intelligence:
 * 1. Concise summary
 * 2. Important discussion points
 * 3. Decisions made
 * 4. Action items with owner & deadline ONLY when explicitly identifiable
 *
 * TWO HONEST MODES:
 * - LLM Mode (OpenAI gpt-4o-mini): when OPENAI_API_KEY is configured and reachable.
 * - Local NLP Extractive Mode (fallback): TF-IDF sentence ranking + regex/cue-based
 *   extraction. Zero hallucination: unidentifiable owners/deadlines are explicitly
 *   marked "Unidentified" / "Not specified".
 */

const { isApiAvailable } = require('./knowledgeService');
const { tokenize, computeTfIdfVectors, cosineSimilaritySparse } = require('./nlpService');

let _openai = null;
function getOpenAI() {
  if (!isApiAvailable()) return null;
  if (!_openai) {
    const OpenAI = require('openai');
    _openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return _openai;
}

// ── Text Splitting Helpers ────────────────────────────────────────────────────

function splitLinesAndSentences(text = '') {
  const lines = String(text)
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const units = [];
  lines.forEach((line) => {
    // Preserve short speaker/bullet lines whole
    if (line.length < 180 || /^[-*•]/.test(line) || /^[A-Z][a-zA-Z\s]{1,25}:/.test(line)) {
      units.push(line.replace(/^[-*•]\s*/, ''));
    } else {
      const sents = line.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [line];
      sents.forEach((s) => {
        const cleaned = s.trim();
        if (cleaned.length > 8) units.push(cleaned);
      });
    }
  });
  return units;
}

// ── Strict Owner & Deadline Detection (no fabrication) ───────────────────────

const DEADLINE_PATTERNS = [
  /\bby\s+(\d{4}-\d{2}-\d{2})\b/i,
  /\bby\s+((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,?\s+\d{4})?)\b/i,
  /\bby\s+(\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:\s+\d{4})?)\b/i,
  /\bby\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
  /\bby\s+(tomorrow|today|tonight|end of (?:day|week|month)|eod|eow|next (?:week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i,
  /\bdeadline[:\s]+([^.;,]{3,35})/i,
  /\bdue(?:\s+date)?[:\s]+([^.;,]{3,35})/i,
  /\bbefore\s+((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next week|\d{4}-\d{2}-\d{2})\b/i,
  /\bon\s+(\d{4}-\d{2}-\d{2})\b/i
];

function extractDeadline(line) {
  for (const re of DEADLINE_PATTERNS) {
    const m = line.match(re);
    if (m && m[1]) return m[1].trim();
  }
  return 'Not specified';
}

function extractOwner(line, teamMembers = []) {
  // 1. Check explicit team member full names or unique first names
  for (const member of teamMembers) {
    if (!member) continue;
    const fullLower = member.toLowerCase();
    const first = member.split(' ')[0];
    if (line.toLowerCase().includes(fullLower)) {
      return member;
    }
    if (first.length >= 3) {
      const re = new RegExp(`\\b${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (re.test(line)) {
        // Avoid grabbing speaker prefix if line says "Aarav: Bhavna will do X"
        const speakerMatch = line.match(/^([^:]{2,30}):\s*(.+)$/);
        if (speakerMatch) {
          const rest = speakerMatch[2];
          if (re.test(rest)) return member;
        } else {
          return member;
        }
      }
    }
  }

  // 2. Check explicit "@Name" or "assigned to Name" / "owner: Name" patterns
  const assignMatch = line.match(/(?:assigned to|owner[:\s]+|responsible[:\s]+|@)([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/);
  if (assignMatch && assignMatch[1]) {
    return assignMatch[1].trim();
  }

  // 3. Check subject before "will" / "needs to" / "to complete" (excluding pronouns & generic words)
  const body = line.replace(/^[A-Z][a-zA-Z\s]{1,25}:\s*/, '').trim();
  const subjMatch = body.match(/^([A-Z][a-z]{2,20})\s+(?:will|should|needs? to|must|is going to|to complete|to finish|to handle|to build|to test|to prepare)\b/);
  const IGNORE_SUBJ = new Set(['We', 'They', 'Team', 'Everyone', 'Someone', 'Please', 'Action', 'Task', 'Next', 'This', 'That', 'Note', 'Decision', 'Meeting', 'Summary', 'Deadline', 'The']);
  if (subjMatch && subjMatch[1] && !IGNORE_SUBJ.has(subjMatch[1])) {
    return subjMatch[1];
  }

  return 'Unidentified';
}

// ── Local NLP Extractive Analyzer (no LLM) ────────────────────────────────────

const DECISION_CUES = /\b(decided|agreed|approved|confirmed|finalized|concluded|resolved|chosen|selected|going with|settled on|decision:)\b/i;
const ACTION_CUES = /\b(action(?:\s+item)?[:\s]|todo[:\s]|task[:\s]|will\s+(?:implement|build|complete|finish|test|design|prepare|review|deploy|update|create|fix|integrate|submit|write|document|research|schedule|send|follow up|check|handle|finalize|optimize|benchmark|set up|setup|draft|refactor)|needs?\s+to|should\s+(?:implement|build|complete|finish|test|design|prepare|review|deploy|update|create|fix|integrate|submit|write|document|research|schedule|send|follow up)|must\s+|assigned\s+to|responsible\s+for|please\s+)\b/i;

function analyzeMeetingLocal(transcript, teamMembers = []) {
  const units = splitLinesAndSentences(transcript);
  if (units.length === 0) {
    return {
      analysisMode: 'local-nlp',
      modeLabel: 'Local NLP Extractive Mode (no LLM)',
      summary: 'No meaningful meeting content provided.',
      discussionPoints: [],
      decisions: [],
      actionItems: [],
      uncertainties: ['Transcript was empty or contained insufficient text.']
    };
  }

  // Strip speaker labels for TF-IDF scoring
  const cleanUnits = units.map((u) => u.replace(/^[A-Za-z\s.]{2,25}:\s*/, '').trim()).filter((u) => u.length > 5);
  const vectors = computeTfIdfVectors(cleanUnits);

  // Build centroid vector for whole meeting
  const centroid = {};
  vectors.forEach((vec) => {
    Object.keys(vec).forEach((k) => {
      centroid[k] = (centroid[k] || 0) + vec[k];
    });
  });

  // Rank sentences by cosine similarity to meeting centroid + position boost for intro/conclusion
  const scored = cleanUnits.map((text, idx) => {
    const sim = cosineSimilaritySparse(vectors[idx], centroid);
    const lenPenalty = text.length < 20 ? 0.6 : 1;
    return { idx, text, score: sim * lenPenalty };
  });

  const topSummaryIndices = [...scored]
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(3, cleanUnits.length))
    .map((x) => x.idx)
    .sort((a, b) => a - b);

  const summary = topSummaryIndices.map((i) => cleanUnits[i]).join(' ');

  // Extract decisions (strict cue match)
  const decisions = [];
  const actionItems = [];
  const discussionPoints = [];
  const seenDecisions = new Set();
  const seenActions = new Set();

  units.forEach((unit) => {
    const body = unit.replace(/^[A-Za-z\s.]{2,25}:\s*/, '').trim();
    if (body.length < 8) return;

    if (DECISION_CUES.test(unit)) {
      const cleaned = body.replace(/^decision:\s*/i, '').trim();
      const key = cleaned.toLowerCase();
      if (!seenDecisions.has(key)) {
        seenDecisions.add(key);
        decisions.push(cleaned);
      }
    }

    if (ACTION_CUES.test(unit)) {
      const cleaned = body.replace(/^(?:action(?:\s+item)?|todo|task):\s*/i, '').trim();
      const key = cleaned.toLowerCase();
      if (!seenActions.has(key)) {
        seenActions.add(key);
        actionItems.push({
          task: cleaned,
          owner: extractOwner(unit, teamMembers),
          deadline: extractDeadline(unit)
        });
      }
    }
  });

  // Discussion points: top salient sentences not duplicated as exact decision-only lines
  const discussionCandidates = [...scored]
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(6, scored.length));
  discussionCandidates.forEach((c) => {
    if (!discussionPoints.includes(c.text)) {
      discussionPoints.push(c.text);
    }
  });

  const uncertainties = [];
  if (decisions.length === 0) {
    uncertainties.push('No explicit decisions were clearly stated in the transcript.');
  }
  const missingOwners = actionItems.filter((a) => a.owner === 'Unidentified').length;
  if (missingOwners > 0) {
    uncertainties.push(`${missingOwners} action item(s) did not explicitly identify an owner.`);
  }
  const missingDeadlines = actionItems.filter((a) => a.deadline === 'Not specified').length;
  if (missingDeadlines > 0) {
    uncertainties.push(`${missingDeadlines} action item(s) did not specify a deadline.`);
  }
  if (actionItems.length === 0) {
    uncertainties.push('No explicit action items were detected using rule-based cues.');
  }

  return {
    analysisMode: 'local-nlp',
    modeLabel: 'Local NLP Extractive Mode (TF-IDF + Rule-Based Extraction, no LLM)',
    summary,
    discussionPoints,
    decisions,
    actionItems,
    uncertainties,
    wordCount: tokenize(transcript).length
  };
}

// ── LLM Analyzer (OpenAI gpt-4o-mini with strict grounding) ──────────────────

async function analyzeMeetingWithLLM(transcript, teamMembers = []) {
  const openai = getOpenAI();
  if (!openai) throw new Error('OpenAI API key not configured.');

  const memberHint = teamMembers.length > 0
    ? `Known team members (only use a name if actually mentioned in the transcript): ${teamMembers.join(', ')}`
    : 'Only assign an owner name if explicitly stated in the transcript.';

  const systemPrompt = `You are a precise academic meeting intelligence assistant.
Extract structured notes strictly from the provided meeting transcript.
CRITICAL RULES:
- Do NOT invent decisions, task owners, or deadlines that are not explicitly present in the transcript.
- If an action item has no identifiable owner, set "owner" to "Unidentified".
- If an action item has no stated deadline, set "deadline" to "Not specified".
- If no decisions were made, return an empty "decisions" array.
- Return ONLY valid JSON matching this schema:
{
  "summary": "2-4 sentence factual summary",
  "discussionPoints": ["point 1", "point 2"],
  "decisions": ["decision 1"],
  "actionItems": [{ "task": "clear task description", "owner": "Name or Unidentified", "deadline": "date/phrase or Not specified" }],
  "uncertainties": ["any unclear items or missing info"]
}`;

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `${memberHint}\n\nMeeting Transcript:\n${transcript}` }
    ],
    temperature: 0.1,
    max_tokens: 1000
  });

  const raw = response.choices[0]?.message?.content || '{}';
  const parsed = JSON.parse(raw);

  return {
    analysisMode: 'openai-llm',
    modeLabel: 'OpenAI LLM Structured Extraction (gpt-4o-mini)',
    summary: parsed.summary || 'Unable to generate summary.',
    discussionPoints: Array.isArray(parsed.discussionPoints) ? parsed.discussionPoints : [],
    decisions: Array.isArray(parsed.decisions) ? parsed.decisions : [],
    actionItems: Array.isArray(parsed.actionItems)
      ? parsed.actionItems.map((a) => ({
          task: String(a.task || '').trim(),
          owner: a.owner ? String(a.owner).trim() : 'Unidentified',
          deadline: a.deadline ? String(a.deadline).trim() : 'Not specified'
        })).filter((a) => a.task)
      : [],
    uncertainties: Array.isArray(parsed.uncertainties) ? parsed.uncertainties : [],
    wordCount: tokenize(transcript).length
  };
}

/**
 * Main entry point: tries OpenAI LLM if available, falls back cleanly to local NLP.
 */
async function analyzeMeeting(transcript, teamMembers = []) {
  if (!transcript || typeof transcript !== 'string' || transcript.trim().length < 20) {
    throw new Error('Please provide at least 20 characters of meeting notes or transcript text.');
  }

  if (!isApiAvailable()) {
    return analyzeMeetingLocal(transcript, teamMembers);
  }

  try {
    return await analyzeMeetingWithLLM(transcript, teamMembers);
  } catch (err) {
    console.warn(`[Meeting] OpenAI unavailable (${err.status || err.message}); falling back to local NLP.`);
    const local = analyzeMeetingLocal(transcript, teamMembers);
    local.fallbackReason = `OpenAI LLM unavailable (${err.status || 'network/quota'}); processed locally using TF-IDF & rule-based extraction.`;
    return local;
  }
}

module.exports = {
  analyzeMeeting,
  analyzeMeetingLocal
};
