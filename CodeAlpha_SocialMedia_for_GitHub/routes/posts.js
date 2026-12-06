const express = require('express');
const db = require('../db');
const { auth, optionalAuth } = require('../middleware/auth');

const router = express.Router();

const SELECT = `
  SELECT p.id, p.text, p.image, p.created_at, u.name, u.username,
    (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.id) AS likes,
    (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comments,
    EXISTS(SELECT 1 FROM likes l WHERE l.post_id = p.id AND l.user_id = ?) AS liked
  FROM posts p JOIN users u ON u.id = p.user_id`;

const shape = (r) => ({ ...r, likes: Number(r.likes), comments: Number(r.comments), liked: !!r.liked });
const IMAGE_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

// Feed: ?feed=following | everyone, ?user=username, ?before=id, ?limit=n
router.get('/', optionalAuth, (req, res) => {
  const me = req.user ? req.user.id : 0;
  const limit = Math.min(parseInt(req.query.limit, 10) || 10, 30);
  const before = parseInt(req.query.before, 10) || 0;
  const where = [];
  const params = [me];
  if (req.query.feed === 'following') {
    if (!me) return res.status(401).json({ error: 'Please log in first.' });
    where.push('(p.user_id IN (SELECT following_id FROM follows WHERE follower_id = ?) OR p.user_id = ?)');
    params.push(me, me);
  }
  if (req.query.user) { where.push('u.username = ?'); params.push(String(req.query.user)); }
  if (before) { where.push('p.id < ?'); params.push(before); }
  const sql = SELECT + (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY p.id DESC LIMIT ?';
  params.push(limit);
  res.json(db.prepare(sql).all(...params).map(shape));
});

router.post('/', auth, (req, res) => {
  const text = String((req.body || {}).text || '').trim();
  const image = (req.body || {}).image || null;
  if (!text && !image) return res.status(400).json({ error: 'Write something or add a photo.' });
  if (text.length > 280) return res.status(400).json({ error: 'A post can be up to 280 characters.' });
  if (image && (typeof image !== 'string' || image.length > 1500000 || !IMAGE_RE.test(image))) {
    return res.status(400).json({ error: 'That photo cannot be used. Try a smaller JPG or PNG.' });
  }
  const info = db.prepare('INSERT INTO posts (user_id, text, image) VALUES (?, ?, ?)').run(req.user.id, text, image);
  const post = db.prepare(SELECT + ' WHERE p.id = ?').get(req.user.id, Number(info.lastInsertRowid));
  res.status(201).json(shape(post));
});

router.delete('/:id', auth, (req, res) => {
  const post = db.prepare('SELECT id, user_id FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  if (post.user_id !== req.user.id) return res.status(403).json({ error: 'You can only delete your own posts.' });
  db.prepare('DELETE FROM posts WHERE id = ?').run(post.id);
  res.json({ ok: true });
});

// Like / unlike (toggle)
router.post('/:id/like', auth, (req, res) => {
  const post = db.prepare('SELECT id FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  const had = db.prepare('SELECT 1 AS x FROM likes WHERE user_id = ? AND post_id = ?').get(req.user.id, post.id);
  if (had) db.prepare('DELETE FROM likes WHERE user_id = ? AND post_id = ?').run(req.user.id, post.id);
  else db.prepare('INSERT INTO likes (user_id, post_id) VALUES (?, ?)').run(req.user.id, post.id);
  const likes = Number(db.prepare('SELECT COUNT(*) AS c FROM likes WHERE post_id = ?').get(post.id).c);
  res.json({ liked: !had, likes });
});

router.get('/:id/comments', (req, res) => {
  const rows = db.prepare(`
    SELECT c.id, c.text, c.created_at, u.name, u.username
    FROM comments c JOIN users u ON u.id = c.user_id
    WHERE c.post_id = ? ORDER BY c.id ASC LIMIT 100`).all(req.params.id);
  res.json(rows);
});

router.post('/:id/comments', auth, (req, res) => {
  const post = db.prepare('SELECT id FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  const text = String((req.body || {}).text || '').trim();
  if (!text) return res.status(400).json({ error: 'Write a comment first.' });
  if (text.length > 200) return res.status(400).json({ error: 'A comment can be up to 200 characters.' });
  const info = db.prepare('INSERT INTO comments (post_id, user_id, text) VALUES (?, ?, ?)').run(post.id, req.user.id, text);
  const row = db.prepare(`
    SELECT c.id, c.text, c.created_at, u.name, u.username
    FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?`).get(Number(info.lastInsertRowid));
  res.status(201).json(row);
});

module.exports = router;
