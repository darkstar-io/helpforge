const { Router } = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const requireRole = require('../middleware/role.middleware');
const {
  register,
  login,
  logout,
  me,
  addTeamMemberHandler,
  createApiKeyHandler,
  listApiKeysHandler,
  revokeApiKeyHandler,
} = require('../controllers/auth.controller');

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', authMiddleware, logout);
router.get('/me', authMiddleware, me);

router.post('/teams/:teamId/members', authMiddleware, requireRole('admin'), addTeamMemberHandler);

router.get('/api-keys', authMiddleware, requireRole('admin'), listApiKeysHandler);
router.post('/api-keys', authMiddleware, requireRole('admin'), createApiKeyHandler);
router.delete('/api-keys/:id', authMiddleware, requireRole('admin'), revokeApiKeyHandler);

module.exports = router;
