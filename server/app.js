// Load environment variables before anything else (works regardless of cwd)
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');

const { attachUser } = require('./middleware/auth');

// Import routes
const healthRouter = require('./routes/health');
const authRouter = require('./routes/auth');
const dashboardRouter = require('./routes/dashboard');
const profileRouter = require('./routes/profile');
const opportunitiesRouter = require('./routes/opportunities');
const studentsRouter = require('./routes/students');
const teamsRouter = require('./routes/teams');
const mentorsRouter = require('./routes/mentors');
const projectsRouter = require('./routes/projects');
const tasksRouter = require('./routes/tasks');
const meetingsRouter = require('./routes/meetings');
const knowledgeRouter = require('./routes/knowledge');
const adminRouter = require('./routes/admin');
const reportsRouter = require('./routes/reports');

const app = express();

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Configurable CORS (defaults to Vite dev server origins)
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow non-browser tools (curl, tests) with no Origin header, or configured origins
    if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '2mb' }));

// Attach authenticated user from Bearer token when provided
app.use(attachUser);

// API Routes
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/profile', profileRouter);
app.use('/api/opportunities', opportunitiesRouter);
app.use('/api/students', studentsRouter);
app.use('/api/teams', teamsRouter);
app.use('/api/mentors', mentorsRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/tasks', tasksRouter);
app.use('/api/meetings', meetingsRouter);
app.use('/api/knowledge', knowledgeRouter);
app.use('/api/admin', adminRouter);
app.use('/api/reports', reportsRouter);

// 404 Handler for undefined API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    error: `API route not found: ${req.method} ${req.originalUrl}`
  });
});

// Root welcome
app.get('/', (req, res) => {
  res.json({
    service: 'AI Academic Collaboration Platform Backend',
    documentation: 'See /api/health for system status, or run Vite frontend at http://localhost:5173',
    version: '2.0.0',
    features: [
      'Authentication & Role-Based Access Control (Student, Mentor, Admin)',
      'NLP Student Profile & Skill Gap Analysis',
      'Academic Opportunity Matching (Rule-based Eligibility + TF-IDF + Optional OpenAI Hybrid)',
      'Intelligent Complementary-Skill Team Formation',
      'Mentor Matching & Mentorship Request Workflow',
      'Project Collaboration Workspace (Tasks, Milestones, Notes, Activity)',
      'Meeting Intelligence (LLM + Local NLP Extractive Fallback)',
      'RAG Knowledge Assistant (PDF/TXT + Page Citations + Keyword Fallback)',
      'Administrator Moderation & Settings Console'
    ]
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'Internal server error occurred.'
  });
});

module.exports = app;
