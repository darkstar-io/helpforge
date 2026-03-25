const express = require('express');
const router = express.Router();
const Users = require('../models/users');
const { authenticate } = require('../middleware/auth');

/**
 * GET /api/teams/members
 * List all users in the current user's team.
 * Requires authentication.
 */
router.get('/teams/members', authenticate, (req, res) => {
  if (!req.user.team_id) {
    return res.status(400).json({ error: 'User is not assigned to a team' });
  }
  const members = Users.findByTeam(req.user.team_id);
  res.json({ members });
});

module.exports = router;
