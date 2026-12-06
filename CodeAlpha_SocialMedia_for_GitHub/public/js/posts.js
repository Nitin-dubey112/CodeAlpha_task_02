/* Nukkad - posts, comments, feed (used by the home page and profile page) */

const SVG = (d) => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
const ICON = {
  heart: SVG('<path d="M12 21s-7-4.6-9.3-9.2C1.2 8.6 3 5 6.4 5c2 0 3.6 1.1 5.6 3.2C14 6.1 15.6 5 17.6 5 21 5 22.8 8.6 21.3 11.8 19 16.4 12 21 12 21z"/>'),
  comment: SVG('<path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-5.4A8 8 0 1 1 21 12z"/>'),
  trash: SVG('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  image: SVG('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-5-8 9"/>'),
};

function linkify(text) {
  let s = esc(text);
  s = s.replace(/(^|[\s>])#(\w+)/g, '$1<span class="hashtag">#$2</span>');
  s = s.replace(/(^|[\s>])@(\w{3,20})/g, '$1<a class="mention" href="/profile.html?u=$2">@$2</a>');
  return s.replace(/\n/g, '<br>');
}

function isMine(username) {
  const me = Store.user;
  return !!me && me.username.toLowerCase() === String(username).toLowerCase();
}

function postHtml(p) {
  const profile = '/profile.html?u=' + encodeURIComponent(p.username);
  return '<article class="post" data-id="' + p.id + '" data-username="' + esc(p.username) + '">' +
    '<a href="' + profile + '" class="post-av" aria-label="' + esc(p.name) + '">' + avatarHtml(p, 44) + '</a>' +
    '<div class="post-main">' +
      '<header class="post-head"><a class="pname" href="' + profile + '">' + esc(p.name) + '</a>' +
        '<span class="handle">@' + esc(p.username) + '</span><span class="dot">&middot;</span><time class="muted">' + esc(timeAgo(p.created_at)) + '</time>' +
        (isMine(p.username) ? '<button type="button" class="icon-btn small del" aria-label="Delete post" title="Delete post">' + ICON.trash + '</button>' : '') +
      '</header>' +
      (p.text ? '<p class="ptext">' + linkify(p.text) + '</p>' : '') +
      (p.image ? '<img class="pimg" src="' + esc(p.image) + '" alt="Photo posted by ' + esc(p.name) + '" loading="lazy">' : '') +
      '<footer class="actions">' +
        '<button type="button" class="act like' + (p.liked ? ' on' : '') + '" aria-pressed="' + p.liked + '" aria-label="Like">' + ICON.heart + '<span class="n">' + p.likes + '</span></button>' +
        '<button type="button" class="act ctoggle" aria-expanded="false" aria-label="Comments">' + ICON.comment + '<span class="n">' + p.comments + '</span></button>' +
      '</footer>' +
      '<section class="comments" hidden>' +
        '<div class="clist"></div>' +
        '<form class="cform"><input maxlength="200" placeholder="Write a comment" aria-label="Write a comment" autocomplete="off"><button type="submit" class="btn small">Reply</button></form>' +
      '</section>' +
    '</div></article>';
}

function commentHtml(c, postOwner) {
  const canDelete = isMine(c.username) || isMine(postOwner);
  return '<div class="comment" data-cid="' + c.id + '">' +
    '<a href="/profile.html?u=' + encodeURIComponent(c.username) + '">' + avatarHtml(c, 30) + '</a>' +
    '<div class="cbody"><div><a class="pname" href="/profile.html?u=' + encodeURIComponent(c.username) + '">' + esc(c.name) + '</a> ' +
    '<span class="muted">' + esc(timeAgo(c.created_at)) + '</span></div><p>' + linkify(c.text) + '</p></div>' +
    (canDelete ? '<button type="button" class="icon-btn small cdel" aria-label="Delete comment">' + ICON.trash + '</button>' : '') + '</div>';
}

function postSkeletons(n) {
  let h = '';
  for (let i = 0; i < n; i++) {
    h += '<article class="post skeleton" aria-hidden="true"><span class="sk-av"></span><div class="post-main"><span class="sk-line short"></span><span class="sk-line"></span><span class="sk-line"></span></div></article>';
  }
  return h;
}

function setCount(btn, n) { $('.n', btn).textContent = n; }

/* Likes, comments and deleting - attach once to a container of posts */
function bindPosts(container) {
  container.addEventListener('click', async (e) => {
    const post = e.target.closest('.post');
    if (!post) return;
    const id = post.dataset.id;

    const like = e.target.closest('.like');
    if (like) {
      if (!requireLogin('Log in to like posts.')) return;
      const was = like.classList.contains('on');
      const n = Number($('.n', like).textContent);
      like.classList.toggle('on', !was);
      like.setAttribute('aria-pressed', String(!was));
      setCount(like, n + (was ? -1 : 1));
      try {
        const r = await api('/posts/' + id + '/like', { method: 'POST' });
        like.classList.toggle('on', r.liked);
        setCount(like, r.likes);
      } catch (err) {
        like.classList.toggle('on', was);
        setCount(like, n);
        toast(err.message);
      }
      return;
    }

    const toggle = e.target.closest('.ctoggle');
    if (toggle) {
      const section = $('.comments', post);
      const open = section.hidden;
      section.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (open && !section.dataset.loaded) {
        section.dataset.loaded = '1';
        $('.clist', section).innerHTML = '<p class="muted small">Loading comments...</p>';
        try {
          const list = await api('/posts/' + id + '/comments');
          $('.clist', section).innerHTML = list.length ? list.map((c) => commentHtml(c, post.dataset.username)).join('') : '<p class="muted small empty-c">No comments yet. Be the first.</p>';
        } catch (err) {
          $('.clist', section).innerHTML = '<p class="muted small">' + esc(err.message) + '</p>';
        }
      }
      if (open) $('.cform input', section).focus();
      return;
    }

    const del = e.target.closest('.del');
    if (del) {
      if (!(await confirmBox('Delete this post?', 'This cannot be undone. Its likes and comments will be removed too.'))) return;
      try {
        await api('/posts/' + id, { method: 'DELETE' });
        post.classList.add('removing');
        setTimeout(() => { post.remove(); document.dispatchEvent(new CustomEvent('postdeleted')); }, 250);
        toast('Post deleted');
      } catch (err) { toast(err.message); }
      return;
    }

    const cdel = e.target.closest('.cdel');
    if (cdel) {
      const row = cdel.closest('.comment');
      try {
        await api('/comments/' + row.dataset.cid, { method: 'DELETE' });
        row.remove();
        setCount($('.ctoggle', post), Math.max(0, Number($('.ctoggle .n', post).textContent) - 1));
      } catch (err) { toast(err.message); }
    }
  });

  container.addEventListener('submit', async (e) => {
    const form = e.target.closest('.cform');
    if (!form) return;
    e.preventDefault();
    if (!requireLogin('Log in to comment.')) return;
    const post = form.closest('.post');
    const input = $('input', form);
    const text = input.value.trim();
    if (!text) return;
    const btn = $('button', form);
    btn.disabled = true;
    try {
      const c = await api('/posts/' + post.dataset.id + '/comments', { method: 'POST', body: JSON.stringify({ text }) });
      const list = $('.clist', post);
      const empty = $('.empty-c', list);
      if (empty) empty.remove();
      list.insertAdjacentHTML('beforeend', commentHtml(c, post.dataset.username));
      input.value = '';
      setCount($('.ctoggle', post), Number($('.ctoggle .n', post).textContent) + 1);
    } catch (err) { toast(err.message); }
    finally { btn.disabled = false; }
  });
}

/* A feed that loads 10 posts at a time. opts: list, more, empty, query() */
function createFeed(opts) {
  let last = 0;
  let loading = false;
  async function load(reset) {
    if (loading) return;
    loading = true;
    if (reset) {
      last = 0;
      opts.list.innerHTML = postSkeletons(3);
      opts.more.hidden = true;
      opts.empty.hidden = true;
    }
    opts.more.disabled = true;
    try {
      const posts = await api('/posts?limit=10' + (last ? '&before=' + last : '') + '&' + opts.query());
      if (reset) opts.list.innerHTML = '';
      opts.list.insertAdjacentHTML('beforeend', posts.map(postHtml).join(''));
      if (posts.length) last = posts[posts.length - 1].id;
      opts.more.hidden = posts.length < 10;
      opts.empty.hidden = !(reset && posts.length === 0);
    } catch (err) {
      if (reset) opts.list.innerHTML = '';
      opts.empty.hidden = false;
      opts.empty.querySelector('.empty-text').textContent = err.message;
    } finally {
      opts.more.disabled = false;
      loading = false;
    }
  }
  opts.more.addEventListener('click', () => load(false));
  document.addEventListener('postdeleted', () => {
    opts.empty.hidden = opts.list.children.length > 0;
  });
  return {
    load,
    prepend(p) {
      opts.list.insertAdjacentHTML('afterbegin', postHtml(p));
      opts.list.firstElementChild.classList.add('fresh');
      opts.empty.hidden = true;
    },
  };
}

/* Shrink a chosen photo in the browser so it stays small */
function fileToDataUrl(file, maxSide) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file is not a picture.')); };
    img.src = url;
  });
}
