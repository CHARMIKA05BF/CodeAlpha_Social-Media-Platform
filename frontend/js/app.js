const state = {
  user: null,
  users: [],
  posts: []
};

const elements = {
  loginForm: document.getElementById('loginForm'),
  registerForm: document.getElementById('registerForm'),
  loginInput: document.getElementById('loginInput'),
  loginBtn: document.getElementById('loginBtn'),
  registerSubmitBtn: document.getElementById('registerSubmitBtn'),
  showLoginBtn: document.getElementById('showLoginBtn'),
  showRegisterBtn: document.getElementById('showRegisterBtn'),
  registerNameInput: document.getElementById('registerNameInput'),
  registerUsernameInput: document.getElementById('registerUsernameInput'),
  registerEmailInput: document.getElementById('registerEmailInput'),
  registerBioInput: document.getElementById('registerBioInput'),
  authState: document.getElementById('authState'),
  authMessage: document.getElementById('authMessage'),
  userBadge: document.getElementById('userBadge'),
  profileList: document.getElementById('profileList'),
  postInput: document.getElementById('postInput'),
  postBtn: document.getElementById('postBtn'),
  feed: document.getElementById('feed')
};

async function api(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Request failed');
  return data;
}

function getUserInitials(user) {
  return (user.name || user.username || '').split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();
}

function setAuthMessage(message, isError = false) {
  elements.authMessage.textContent = message;
  elements.authMessage.classList.toggle('error', isError);
}

function showAuthView(view) {
  elements.loginForm.classList.toggle('hidden', view !== 'login');
  elements.registerForm.classList.toggle('hidden', view !== 'register');
  elements.showLoginBtn.classList.toggle('active', view === 'login');
  elements.showRegisterBtn.classList.toggle('active', view === 'register');
  setAuthMessage('');
}

function renderAuth() {
  if (state.user) {
    elements.authState.classList.add('hidden');
    elements.userBadge.classList.remove('hidden');
    elements.userBadge.innerHTML = `
      <div class="avatar">${getUserInitials(state.user)}</div>
      <div>
        <strong>${state.user.name}</strong><br />
        <span>@${state.user.username}</span>
      </div>
    `;
  } else {
    elements.authState.classList.remove('hidden');
    elements.userBadge.classList.add('hidden');
  }
}

function renderProfiles() {
  elements.profileList.innerHTML = state.users.map((user) => `
    <div class="user-row">
      <div class="user-main">
        <div class="avatar-lg">${getUserInitials(user)}</div>
        <div class="user-meta">
          <strong>${user.name}</strong>
          <span>@${user.username}</span>
          <span>${user.followersCount} followers</span>
        </div>
      </div>
      <button class="follow-btn" data-user-id="${user.id}">${state.user && state.user.id === user.id ? 'You' : 'Follow'}</button>
    </div>
  `).join('');
}

function renderFeed() {
  if (!state.posts.length) {
    elements.feed.innerHTML = '<div class="panel"><p>No posts yet. Be the first to share something wonderful.</p></div>';
    return;
  }

  elements.feed.innerHTML = state.posts.map((post) => `
    <article class="post-card">
      <div class="post-head">
        <div class="user-main">
          <div class="avatar-lg">${post.author ? getUserInitials(post.author) : 'U'}</div>
          <div>
            <h3>${post.author?.name || 'Unknown user'}</h3>
            <p class="meta">@${post.author?.username || 'user'} · ${new Date(post.createdAt).toLocaleString()}</p>
          </div>
        </div>
      </div>
      <p class="post-content">${post.content}</p>
      <div class="post-actions">
        <button class="action-btn ${post.likedByCurrentUser ? 'active' : ''}" data-like-id="${post.id}">♥ ${post.likesCount}</button>
        <button class="action-btn" data-comment-toggle="${post.id}">💬 ${post.comments?.length || 0}</button>
      </div>
      <div class="comment-box">
        <input data-comment-input="${post.id}" placeholder="Write a thoughtful comment..." />
        <button class="action-btn" data-comment-submit="${post.id}">Comment</button>
        <div class="comment-list">
          ${(post.comments || []).map((comment) => `
            <div class="comment-item">
              <strong>${comment.author?.name || 'User'}</strong>
              <div class="comment-text">${comment.text}</div>
            </div>
          `).join('')}
        </div>
      </div>
    </article>
  `).join('');
}

async function loadData() {
  state.users = await api('/api/users');
  state.posts = await api(`/api/posts${state.user ? `?userId=${state.user.id}` : ''}`);
  renderProfiles();
  renderFeed();
}

async function login(event) {
  if (event) event.preventDefault();
  const value = elements.loginInput.value.trim();
  if (!value) {
    setAuthMessage('Please enter your username or email.', true);
    return;
  }

  try {
    const user = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: value, email: value })
    });
    state.user = user;
    renderAuth();
    await loadData();
    setAuthMessage(`Welcome back, ${user.name}!`);
    elements.loginForm.reset();
  } catch (error) {
    setAuthMessage(error.message, true);
  }
}

async function register(event) {
  if (event) event.preventDefault();
  const name = elements.registerNameInput.value.trim();
  const username = elements.registerUsernameInput.value.trim();
  const email = elements.registerEmailInput.value.trim();
  const bio = elements.registerBioInput.value.trim();

  if (!name || !username || !email) {
    setAuthMessage('Name, username, and email are required.', true);
    return;
  }

  try {
    const user = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, username, email, bio })
    });
    state.user = user;
    renderAuth();
    await loadData();
    setAuthMessage(`Account created for ${user.name}.`);
    elements.registerForm.reset();
    showAuthView('login');
  } catch (error) {
    setAuthMessage(error.message, true);
  }
}

async function createPost() {
  if (!state.user) {
    setAuthMessage('Please log in before posting.', true);
    return;
  }
  const content = elements.postInput.value.trim();
  if (!content) return;
  try {
    await api('/api/posts', {
      method: 'POST',
      body: JSON.stringify({ userId: state.user.id, content })
    });
    elements.postInput.value = '';
    await loadData();
    setAuthMessage('Post published successfully.');
  } catch (error) {
    setAuthMessage(error.message, true);
  }
}

async function toggleLike(postId) {
  if (!state.user) {
    setAuthMessage('Please log in to like posts.', true);
    return;
  }
  try {
    await api(`/api/posts/${postId}/like`, {
      method: 'POST',
      body: JSON.stringify({ userId: state.user.id })
    });
    await loadData();
  } catch (error) {
    setAuthMessage(error.message, true);
  }
}

async function addComment(postId) {
  if (!state.user) {
    setAuthMessage('Please log in to comment.', true);
    return;
  }
  const input = document.querySelector(`[data-comment-input="${postId}"]`);
  const text = input?.value.trim();
  if (!text) return;
  try {
    await api(`/api/posts/${postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ userId: state.user.id, text })
    });
    input.value = '';
    await loadData();
    setAuthMessage('Comment added.');
  } catch (error) {
    setAuthMessage(error.message, true);
  }
}

async function toggleFollow(userId) {
  if (!state.user) {
    setAuthMessage('Please log in to follow people.', true);
    return;
  }
  try {
    await api(`/api/users/${userId}/follow`, {
      method: 'POST',
      body: JSON.stringify({ followerId: state.user.id })
    });
    await loadData();
  } catch (error) {
    setAuthMessage(error.message, true);
  }
}

function bindEvents() {
  elements.loginForm.addEventListener('submit', login);
  elements.registerForm.addEventListener('submit', register);
  elements.showLoginBtn.addEventListener('click', () => showAuthView('login'));
  elements.showRegisterBtn.addEventListener('click', () => showAuthView('register'));
  elements.postBtn.addEventListener('click', createPost);

  elements.profileList.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-user-id]');
    if (!button) return;
    toggleFollow(button.dataset.userId);
  });

  elements.feed.addEventListener('click', (event) => {
    const likeButton = event.target.closest('button[data-like-id]');
    if (likeButton) {
      toggleLike(likeButton.dataset.likeId);
      return;
    }

    const commentButton = event.target.closest('button[data-comment-submit]');
    if (commentButton) {
      addComment(commentButton.dataset.commentSubmit);
    }
  });

  elements.feed.addEventListener('keydown', (event) => {
    const input = event.target.closest('input[data-comment-input]');
    if (input && event.key === 'Enter') {
      addComment(input.dataset.commentInput);
    }
  });
}

(async function init() {
  bindEvents();
  showAuthView('login');
  renderAuth();
  await loadData();
})();
