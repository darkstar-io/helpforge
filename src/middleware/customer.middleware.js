const authMiddleware = require('./auth.middleware');

/**
 * Restricts access to users with the 'customer' role.
 * Authenticates the request first, then checks the role.
 */
function customerMiddleware(req, res, next) {
  authMiddleware(req, res, () => {
    if (req.user.role !== 'customer') {
      return res.status(403).json({ error: 'Forbidden: customer role required' });
    }
    return next();
  });
}

module.exports = customerMiddleware;
