const { Router } = require('express');
const adminMiddleware = require('../middleware/admin.middleware');
const ctrl = require('../controllers/analytics.controller');

const router = Router();

router.get('/', adminMiddleware, ctrl.getAnalytics);

module.exports = router;
