const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { auth, SECRET } = require('../middleware/auth');

const router = express.Router();

function publicUser(u) {
  return { id: u.id, name: u.name, username: u.username, email: u.email, bio: u.bio };
}
function makeToken(u) {
  return jwt.sign({ id: u.id }, SECRET, { expiresIn: '7d' });
}

router.post('/register', (req, res) => {
  const { name, username, email, password } = req.body || {};
  if (!name || !username || !email || !password) return res.status(400).json({ error: 'Name, username, email and password are required.' });
  if (String(name).trim().length < 2 || String(name).trim().length > 40) return res.status(400).json({ error: 'Name must be 2 to 40 characters.' });
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) return res.status(400).json({ error: 'Username can have letters, numbers and _ (3 to 20 characters).' });
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (String(password).length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });

  if (db.prepare('SELECT id FROM users WHERE username = ?').get(username)) return res.status(409).json({ error: 'That username is already taken.' });
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email.trim())) return res.status(409).json({ error: 'An account with this email already exists.' });

  const info = db.prepare('INSERT INTO users (name, username, email, password) VALUES (?, ?, ?, ?)')
    .run(String(name).trim(), username, email.trim().toLowerCase(), bcrypt.hashSync(String(password), 10));
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ token: makeToken(user), user: publicUser(user) });
});

router.post('/login', (req, res) => {
  const { login, password } = req.body || {};
  if (!login || !password) return res.status(400).json({ error: 'Enter your email or username and your password.' });
  const id = String(login).trim();
  const user = db.prepare('SELECT * FROM users WHERE email = ? OR username = ?').get(id, id);
  if (!user || !bcrypt.compareSync(String(password), user.password)) {
    return res.status(401).json({ error: 'Incorrect email/username or password.' });
  }
  res.json({ token: makeToken(user), user: publicUser(user) });
});

router.get('/me', auth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(user) });
});

module.exports = router;
