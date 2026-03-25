const { Router } = require('express');
const customerMiddleware = require('../middleware/customer.middleware');
const ctrl = require('../controllers/portal.controller');

const router = Router();

// Public portal auth — no token required
router.post('/auth/register', ctrl.register);
router.post('/auth/login', ctrl.login);

// All ticket and KB routes require a valid customer token
router.use(customerMiddleware);

router.get('/tickets', ctrl.listTickets);
router.post('/tickets', ctrl.submitTicket);
router.get('/tickets/:id', ctrl.getTicket);
router.post('/tickets/:id/replies', ctrl.addReply);

router.get('/kb/search', ctrl.searchKbArticles);

module.exports = router;
