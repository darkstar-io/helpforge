const { computeAnalytics } = require('../services/analytics');

function getAnalytics(_req, res) {
  const data = computeAnalytics();
  return res.json(data);
}

module.exports = { getAnalytics };
