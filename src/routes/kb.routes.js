const { Router } = require('express');
const ctrl = require('../controllers/articles');
const optionalAuth = require('../middleware/optionalAuth.middleware');
const adminMiddleware = require('../middleware/admin.middleware');

const router = Router();

// Read-only endpoints — auth optional (used to determine visibility for admins)
router.get('/articles/suggest', optionalAuth, ctrl.suggest);
router.get('/articles', optionalAuth, ctrl.list);
router.get('/articles/:id', optionalAuth, ctrl.getOne);

// Admin/agent-only write endpoints
router.post('/articles', adminMiddleware, ctrl.create);
router.put('/articles/:id', adminMiddleware, ctrl.update);
router.delete('/articles/:id', adminMiddleware, ctrl.remove);

module.exports = router;
