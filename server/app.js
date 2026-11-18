const express = require('express');
const cors = require('cors');

// Import routes
const healthRouter = require('./routes/health');
const dashboardRouter = require('./routes/dashboard');
const profileRouter = require('./routes/profile');
const opportunitiesRouter = require('./routes/opportunities');
const studentsRouter = require('./routes/students');
const teamsRouter = require('./routes/teams');
const mentorsRouter = require('./routes/mentors');
const projectsRouter = require('./routes/projects');
const tasksRouter = require('./routes/tasks');

const app = express();

// Middleware
app.use(cors({
  origin: '*', // Allow frontend development on any port (default 5173)
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

// API Routes
app.use('/api/health', healthRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/profile', profileRouter);
app.use('/api/opportunities', opportunitiesRouter);
app.use('/api/students', studentsRouter);
app.use('/api/teams', teamsRouter);
app.use('/api/mentors', mentorsRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/tasks', tasksRouter);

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
    version: '1.0.0'
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error occurred.',
    message: err.message
  });
});

module.exports = app;
