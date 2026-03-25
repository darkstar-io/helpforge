const articlesService = require('../services/articles');

function list(req, res) {
  const { category, search } = req.query;
  const articles = articlesService.listArticles({ category, search }, req.user);
  res.json({ articles });
}

function getOne(req, res) {
  const id = Number(req.params.id);
  const result = articlesService.getArticle(id, req.user);
  if (result.error === 'not_found') return res.status(404).json({ error: 'Article not found' });
  res.json({ article: result.article });
}

function suggest(req, res) {
  const { q } = req.query;
  const articles = articlesService.suggestArticles(q);
  res.json({ articles });
}

function create(req, res) {
  const { title, body, category, published } = req.body;

  if (!title || typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ error: 'title is required' });
  }
  if (!body || typeof body !== 'string' || !body.trim()) {
    return res.status(400).json({ error: 'body is required' });
  }
  if (!category || typeof category !== 'string' || !category.trim()) {
    return res.status(400).json({ error: 'category is required' });
  }

  const article = articlesService.createArticle(
    { title: title.trim(), body: body.trim(), category: category.trim(), published: published === true },
    req.user
  );
  res.status(201).json({ article });
}

function update(req, res) {
  const id = Number(req.params.id);
  const { title, body, category, published } = req.body;

  if (title !== undefined && (typeof title !== 'string' || !title.trim())) {
    return res.status(400).json({ error: 'title must be a non-empty string' });
  }
  if (body !== undefined && (typeof body !== 'string' || !body.trim())) {
    return res.status(400).json({ error: 'body must be a non-empty string' });
  }
  if (category !== undefined && (typeof category !== 'string' || !category.trim())) {
    return res.status(400).json({ error: 'category must be a non-empty string' });
  }
  if (published !== undefined && typeof published !== 'boolean') {
    return res.status(400).json({ error: 'published must be a boolean' });
  }

  const fields = {};
  if (title !== undefined) fields.title = title.trim();
  if (body !== undefined) fields.body = body.trim();
  if (category !== undefined) fields.category = category.trim();
  if (published !== undefined) fields.published = published;

  const result = articlesService.updateArticle(id, fields);
  if (result.error === 'not_found') return res.status(404).json({ error: 'Article not found' });
  res.json({ article: result.article });
}

function remove(req, res) {
  const id = Number(req.params.id);
  const result = articlesService.deleteArticle(id);
  if (result.error === 'not_found') return res.status(404).json({ error: 'Article not found' });
  res.status(204).end();
}

module.exports = { list, getOne, suggest, create, update, remove };
