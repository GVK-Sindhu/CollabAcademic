/**
 * Authentication & Role-Based Access Control Middleware
 */

const authService = require('../services/authService');
const storageService = require('../services/storageService');

function extractBearerToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

// Attaches req.user if a valid Bearer token is provided; does not reject anonymous requests
function attachUser(req, res, next) {
  const token = extractBearerToken(req);
  if (token) {
    const payload = authService.verifyToken(token);
    if (payload && payload.sub) {
      const user = storageService.getUserById(payload.sub);
      if (user && user.isActive !== false) {
        req.user = authService.sanitizeUser(user);
      }
    }
  }
  next();
}

// Requires a valid authenticated user
function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required. Please sign in to continue.'
    });
  }
  next();
}

// Requires user to hold one of the permitted roles
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required. Please sign in to continue.'
      });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}.`
      });
    }
    next();
  };
}

module.exports = {
  attachUser,
  requireAuth,
  requireRole
};
