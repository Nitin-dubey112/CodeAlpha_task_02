const jwt = require('jsonwebtoken');
const db = require('../db');

const SECRET = process.env.JWT_SECRET || 'nukkad-dev-secret-change-me';

function readToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

function userFromToken(token) {
  const payload = jwt.verify(token, SECRET);
  const row = db.prepare('SELECT id, name, username FROM users WHERE id = ?').get(payload.id);
  if (!row) throw new Error('user missing');
  return { id: row.id, name: row.name, username: row.username };
}

// Login required
function auth(req, res, next) {
  const token = readToken(req);
  if (!token) return res.status(401).json({ error: 'Please log in first.' });
  try {
    req.user = userFromToken(token);
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Session expired. Please log in again.' });
  }
}

// Login optional (guests can still read)
function optionalAuth(req, res, next) {
  req.user = null;
  const token = readToken(req);
  if (token) {
    try { req.user = userFromToken(token); } catch (e) { /* treat as guest */ }
  }
  next();
}

module.exports = { auth, optionalAuth, SECRET };
