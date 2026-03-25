const service = require('../services/todos');

function getAll(req, res) {
  const { completed } = req.query;
  let filter = {};
  if (completed !== undefined) {
    if (completed !== 'true' && completed !== 'false') {
      return res.status(400).json({ error: 'completed must be true or false' });
    }
    filter.completed = completed === 'true';
  }
  const todos = service.findAll(filter);
  res.json({ todos });
}

function getOne(req, res) {
  const todo = service.findById(Number(req.params.id));
  if (!todo) return res.status(404).json({ error: 'Todo not found' });
  res.json({ todo });
}

function create(req, res) {
  const { title } = req.body;
  if (!title || typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ error: 'title is required' });
  }
  const todo = service.create({ title: title.trim() });
  res.status(201).json({ todo });
}

function update(req, res) {
  const { title, completed } = req.body;
  if (title !== undefined && (typeof title !== 'string' || !title.trim())) {
    return res.status(400).json({ error: 'title must be a non-empty string' });
  }
  if (completed !== undefined && typeof completed !== 'boolean') {
    return res.status(400).json({ error: 'completed must be a boolean' });
  }
  const todo = service.update(Number(req.params.id), {
    title: title ? title.trim() : title,
    completed,
  });
  if (!todo) return res.status(404).json({ error: 'Todo not found' });
  res.json({ todo });
}

function remove(req, res) {
  const deleted = service.remove(Number(req.params.id));
  if (!deleted) return res.status(404).json({ error: 'Todo not found' });
  res.status(204).end();
}

module.exports = { getAll, getOne, create, update, remove };
