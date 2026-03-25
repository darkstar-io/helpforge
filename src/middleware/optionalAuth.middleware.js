const jwt = require('jsonwebtoken');

/**
 * Like authMiddleware but non-blocking — sets req.user if a valid token
 * is present, leaves it undefined otherwise, then always calls next().
 */
function optionalAuthMiddleware(req, _res, next) {
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = { id: decoded.id, email: decoded.email, role: decoded.role || 'customer' };
    } catch {
      // Invalid token — treat as unauthenticated
      req.user = undefined;
    }
  }
  return next();
}

module.exports = optionalAuthMiddleware;
