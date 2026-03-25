/**
 * Role-based access control middleware factory.
 * Usage: router.get('/admin-only', authMiddleware, requireRole('admin'), handler)
 *        router.get('/staff', authMiddleware, requireRole('admin', 'agent'), handler)
 */
function requireRole(...roles) {
  return function roleMiddleware(req, res, next) {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    return next();
  };
}

module.exports = requireRole;
