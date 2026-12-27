/**
 * Shared Local NLP Utilities
 *
 * Implements genuine, deterministic NLP primitives with zero external API dependencies:
 * - Tokenization & stop-word filtering
 * - Smoothed corpus TF-IDF vectorization
 * - Sparse & dense cosine similarity
 * - Skill extraction from free text
 */

const STOP_WORDS = new Set([
  'a','an','the','is','are','was','were','be','been','being',
  'have','has','had','do','does','did','will','would','could','should','may',
  'might','shall','can','need','ought','used','and','or','but','if','in',
  'on','at','to','for','of','with','by','from','as','into','through',
  'during','before','after','above','below','up','down','out','off','over',
  'under','again','further','then','once','here','there','when','where',
  'why','how','all','both','each','few','more','most','other','some','such',
  'no','not','only','same','so','than','too','very','just','about','what',
  'which','who','this','that','these','those','i','you','he','she','it',
  'we','they','me','him','her','us','them','my','your','his','its','our',
  'their','whom','whose','also','using','built','based','work','working'
]);

const SKILL_ALIASES = {
  'js': 'javascript',
  'ts': 'typescript',
  'reactjs': 'react',
  'react.js': 'react',
  'nodejs': 'node.js',
  'node': 'node.js',
  'expressjs': 'express',
  'express.js': 'express',
  'py': 'python',
  'python3': 'python',
  'cpp': 'c++',
  'cplusplus': 'c++',
  'ml': 'machine learning',
  'ai': 'artificial intelligence',
  'nlp': 'natural language processing',
  'dl': 'deep learning',
  'cv': 'computer vision',
  'ui/ux': 'ui/ux design',
  'ui': 'ui/ux design',
  'ux': 'ui/ux design',
  'dbms': 'sql',
  'postgres': 'postgresql',
  'mongo': 'mongodb',
  'k8s': 'kubernetes',
  'rest': 'rest apis',
  'restful': 'rest apis',
  'aws cloud': 'aws'
};

const KNOWN_SKILLS = [
  'React', 'JavaScript', 'TypeScript', 'Node.js', 'Express', 'HTML', 'CSS',
  'Python', 'Java', 'C++', 'C', 'Go', 'Dart', 'Flutter', 'Firebase',
  'SQL', 'MongoDB', 'PostgreSQL', 'Redis', 'Kafka', 'REST APIs', 'GraphQL',
  'Machine Learning', 'Deep Learning', 'PyTorch', 'TensorFlow', 'Scikit-Learn',
  'Natural Language Processing', 'Image Processing', 'Computer Vision', 'Data Analysis',
  'Pandas', 'Tableau', 'Statistics', 'OpenCV',
  'Docker', 'Kubernetes', 'Linux', 'Cloud Computing', 'AWS', 'Git', 'Microservices',
  'Spring Boot', 'UI/UX Design', 'Figma',
  'Algorithms', 'Data Structures', 'Mathematics',
  'IoT', 'Embedded Systems', 'Arduino', 'Raspberry Pi', 'Sensors', 'MQTT',
  'Cybersecurity', 'Networking', 'Cryptography', 'Penetration Testing'
];

function normalizeSkill(skill) {
  if (!skill || typeof skill !== 'string') return '';
  const cleaned = skill.trim().toLowerCase();
  return SKILL_ALIASES[cleaned] || cleaned;
}

function tokenize(text) {
  if (!text || typeof text !== 'string') return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^[.-]+|[.-]+$/g, ''))
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

function computeTermFrequencies(tokens) {
  const tf = {};
  if (!tokens.length) return tf;
  tokens.forEach((t) => { tf[t] = (tf[t] || 0) + 1; });
  Object.keys(tf).forEach((t) => {
    tf[t] = tf[t] / tokens.length;
  });
  return tf;
}

/**
 * Computes smoothed TF-IDF vectors for an array of document strings.
 * idf(t) = ln((N + 1) / (df(t) + 1)) + 1
 */
function computeTfIdfVectors(documents = []) {
  const tokenizedDocs = documents.map(tokenize);
  const N = tokenizedDocs.length;
  const df = {};

  tokenizedDocs.forEach((tokens) => {
    const unique = new Set(tokens);
    unique.forEach((term) => {
      df[term] = (df[term] || 0) + 1;
    });
  });

  const idf = {};
  Object.keys(df).forEach((term) => {
    idf[term] = Math.log((N + 1) / (df[term] + 1)) + 1;
  });

  return tokenizedDocs.map((tokens) => {
    const tf = computeTermFrequencies(tokens);
    const vec = {};
    Object.keys(tf).forEach((term) => {
      vec[term] = tf[term] * (idf[term] || 1);
    });
    return vec;
  });
}

function cosineSimilaritySparse(vecA, vecB) {
  if (!vecA || !vecB) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;

  Object.keys(vecA).forEach((k) => {
    const a = vecA[k];
    normA += a * a;
    if (vecB[k]) dot += a * vecB[k];
  });
  Object.keys(vecB).forEach((k) => {
    const b = vecB[k];
    normB += b * b;
  });

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

function cosineSimilarityDense(vecA, vecB) {
  if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

/**
 * Computes TF-IDF cosine similarity between a query text and an array of target texts.
 * Returns an array of scores in [0, 1] aligned with targets.
 */
function batchTfIdfSimilarity(queryText, targetTexts = []) {
  if (!targetTexts.length) return [];
  const vectors = computeTfIdfVectors([queryText || '', ...targetTexts]);
  const queryVec = vectors[0];
  return vectors.slice(1).map((tVec) => Math.max(0, Math.min(1, cosineSimilaritySparse(queryVec, tVec))));
}

/**
 * Extracts known technical skills appearing in free-form text (bios, projects, transcripts).
 */
function extractSkillsFromText(text, skillCatalog = KNOWN_SKILLS) {
  if (!text || typeof text !== 'string') return [];
  const lower = ` ${text.toLowerCase()} `;
  const found = [];

  skillCatalog.forEach((skill) => {
    const sLower = skill.toLowerCase();
    // Use boundary-safe regex for short symbols like 'c', 'go', 'r'
    if (sLower.length <= 2) {
      const escaped = sLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
      if (re.test(text)) found.push(skill);
    } else if (lower.includes(sLower)) {
      found.push(skill);
    }
  });

  // Also check common aliases
  Object.keys(SKILL_ALIASES).forEach((alias) => {
    if (alias.length >= 2) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
      if (re.test(text)) {
        const canonical = SKILL_ALIASES[alias];
        const match = skillCatalog.find((s) => s.toLowerCase() === canonical);
        if (match && !found.includes(match)) found.push(match);
      }
    }
  });

  return found;
}

module.exports = {
  STOP_WORDS,
  SKILL_ALIASES,
  KNOWN_SKILLS,
  normalizeSkill,
  tokenize,
  computeTermFrequencies,
  computeTfIdfVectors,
  cosineSimilaritySparse,
  cosineSimilarityDense,
  batchTfIdfSimilarity,
  extractSkillsFromText
};
