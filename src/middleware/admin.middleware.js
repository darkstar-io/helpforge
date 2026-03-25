const authMiddleware = require('./auth.middleware');

function adminMiddleware(req, res, next) {
  authMiddleware(req, res, () => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: admin role required' });
    }
    return next();
  });
}

module.exports = adminMiddleware;
