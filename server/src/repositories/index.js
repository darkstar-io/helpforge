/**
 * Barrel export for all repository singletons.
 */

const teams = require('./team.repository');
const users = require('./user.repository');
const tickets = require('./ticket.repository');
const messages = require('./message.repository');
const apiKeys = require('./apikey.repository');

module.exports = { teams, users, tickets, messages, apiKeys };
