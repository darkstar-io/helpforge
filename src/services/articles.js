const { marked } = require('marked');
const sanitizeHtml = require('sanitize-html');
const articleModel = require('../models/article.model');

const SANITIZE_OPTIONS = {
  allowedTags: sanitizeHtml.defaults.allowedTags.concat(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'img']),
  allowedAttributes: {
    ...sanitizeHtml.defaults.allowedAttributes,
    img: ['src', 'alt', 'title'],
    a: ['href', 'title'],
  },
};

function renderMarkdown(body) {
  const rawHtml = marked.parse(body || '');
  return sanitizeHtml(rawHtml, SANITIZE_OPTIONS);
}

function listArticles({ category, search }, user) {
  const isAdmin = user && (user.role === 'admin' || user.role === 'agent');
  const filter = isAdmin ? { category } : { category, published: true };
  let articles = articleModel.findAll(filter);

  if (search) {
    const lower = search.toLowerCase();
    articles = articles.filter(
      a =>
        a.title.toLowerCase().includes(lower) ||
        a.body.toLowerCase().includes(lower)
    );
  }

  return articles.map(a => articleSummary(a));
}

function getArticle(id, user) {
  const article = articleModel.findById(id);
  if (!article) return { error: 'not_found' };

  const isAdmin = user && (user.role === 'admin' || user.role === 'agent');
  if (!article.published && !isAdmin) return { error: 'not_found' };

  return { article: { ...articleSummary(article), body_html: renderMarkdown(article.body) } };
}

function createArticle({ title, body, category, published }, user) {
  return articleModel.create({ title, body, category, published, created_by_id: user.id });
}

function updateArticle(id, fields) {
  const article = articleModel.findById(id);
  if (!article) return { error: 'not_found' };
  return { article: articleModel.update(id, fields) };
}

function deleteArticle(id) {
  const deleted = articleModel.remove(id);
  if (!deleted) return { error: 'not_found' };
  return { deleted: true };
}

function suggestArticles(query) {
  if (!query || !query.trim()) return [];
  const lower = query.toLowerCase();
  const articles = articleModel.findAll({ published: true });

  return articles
    .map(a => {
      const titleScore = a.title.toLowerCase().includes(lower) ? 2 : 0;
      const bodyScore = a.body.toLowerCase().includes(lower) ? 1 : 0;
      return { article: a, score: titleScore + bodyScore };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(({ article }) => articleSummary(article));
}

function articleSummary(article) {
  return {
    id: article.id,
    title: article.title,
    category: article.category,
    published: article.published,
    created_by_id: article.created_by_id,
    created_at: article.created_at,
    updated_at: article.updated_at,
  };
}

module.exports = { listArticles, getArticle, createArticle, updateArticle, deleteArticle, suggestArticles };
