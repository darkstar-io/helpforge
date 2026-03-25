const { Router } = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const ctrl = require('../controllers/tickets.controller');

const router = Router();

// All ticket routes require authentication
router.use(authMiddleware);

router.get('/', ctrl.getAll);
router.post('/', ctrl.create);
router.get('/:id', ctrl.getOne);
router.patch('/:id', ctrl.update);
router.post('/:id/messages', ctrl.addMessage);

module.exports = router;
