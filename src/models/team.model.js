const { randomUUID } = require('crypto');
const { getDb } = require('../db');

const VALID_MEMBER_ROLES = ['admin', 'agent', 'customer'];

function nowIso() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function createTeam({ name }) {
  const db = getDb();
  const id = randomUUID();
  const team = { id, name, created_at: nowIso() };
  db.teams.push(team);
  return { ...team };
}

function findTeamById(id) {
  return getDb().teams.find(t => t.id === id) || null;
}

function addTeamMember({ teamId, userId, role }) {
  const db = getDb();
  const memberRole = VALID_MEMBER_ROLES.includes(role) ? role : 'customer';
  const id = randomUUID();
  const member = { id, team_id: teamId, user_id: userId, role: memberRole, created_at: nowIso() };
  db.team_members.push(member);
  return { ...member };
}

function findTeamMember({ teamId, userId }) {
  return getDb().team_members.find(m => m.team_id === teamId && m.user_id === userId) || null;
}

function getTeamMembers(teamId) {
  return getDb().team_members.filter(m => m.team_id === teamId);
}

function getUserTeams(userId) {
  return getDb().team_members.filter(m => m.user_id === userId);
}

module.exports = {
  createTeam,
  findTeamById,
  addTeamMember,
  findTeamMember,
  getTeamMembers,
  getUserTeams,
  VALID_MEMBER_ROLES,
};
