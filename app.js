const STORAGE_KEY = 'quizkids-state';
const USERS_KEY = 'quizkids-users';
const AUTH_KEY = 'quizkids-auth';

function createDefaultState() {
  return {
    profileName: 'Captain Spark',
    settings: {
      theme: 'sunset',
      kidMode: true,
      soundEffects: true,
    },
    quizzes: [
      {
        id: crypto.randomUUID(),
        title: 'Space Adventure',
        subject: 'Science',
        description: 'A gentle quiz about planets and stars.',
        questions: [
          {
            prompt: 'Which planet is known as the Red Planet?',
            options: ['Mars', 'Venus', 'Mercury', 'Jupiter'],
            correctAnswer: 'Mars',
          },
          {
            prompt: 'What do we call the star that gives us light and heat?',
            options: ['Moon', 'Sun', 'Comet', 'Rocket'],
            correctAnswer: 'Sun',
          },
        ],
      },
      {
        id: crypto.randomUUID(),
        title: 'Animal Match-Up',
        subject: 'Nature',
        description: 'Match animal facts with bright pictures.',
        questions: [
          {
            prompt: 'Which animal is the fastest on land?',
            options: ['Elephant', 'Cheetah', 'Rabbit', 'Koala'],
            correctAnswer: 'Cheetah',
          },
        ],
      },
    ],
    activeView: 'home',
    gamesPlayed: 0,
    currentGame: null,
    currentUserId: null,
  };
}

let users = loadUsers();
let state = loadState();
let authMode = 'signin';

const navButtons = Array.from(document.querySelectorAll('.nav-btn'));
const viewButtons = Array.from(document.querySelectorAll('[data-view]'));
const questionFields = document.getElementById('questionFields');
const quizForm = document.getElementById('quizForm');
const settingsForm = document.getElementById('settingsForm');
const playContent = document.getElementById('playContent');
const logoutBtn = document.getElementById('logoutBtn');
const deleteAccountBtn = document.getElementById('deleteAccountBtn');
const signinForm = document.getElementById('signinForm');
const signupForm = document.getElementById('signupForm');
const toggleAuthBtn = document.getElementById('toggleAuthBtn');
const authTitle = document.getElementById('authTitle');
const authMessage = document.getElementById('authMessage');
const userBadge = document.getElementById('userBadge');

init();

function init() {
  bindEvents();
  render();
  ensureQuestionBlocks();
  applyTheme();
}

function bindEvents() {
  navButtons.forEach((button) => {
    button.addEventListener('click', () => setView(button.dataset.view));
  });

  viewButtons.forEach((button) => {
    if (button.id === 'addQuestionBtn') return;
    if (button.dataset.view) {
      button.addEventListener('click', () => setView(button.dataset.view));
    }
  });

  document.getElementById('addQuestionBtn').addEventListener('click', () => addQuestionBlock());

  quizForm.addEventListener('submit', (event) => {
    event.preventDefault();
    saveQuizFromForm();
  });

  settingsForm.addEventListener('submit', (event) => {
    event.preventDefault();
    saveSettings();
  });

  logoutBtn.addEventListener('click', signOut);
  deleteAccountBtn.addEventListener('click', deleteAccount);

  signinForm.addEventListener('submit', (event) => {
    event.preventDefault();
    handleSignIn();
  });

  signupForm.addEventListener('submit', (event) => {
    event.preventDefault();
    handleSignUp();
  });

  toggleAuthBtn.addEventListener('click', toggleAuthMode);

  questionFields.addEventListener('click', (event) => {
    if (event.target.classList.contains('remove-question')) {
      const card = event.target.closest('.question-card');
      if (card) {
        card.remove();
      }
    }
  });
}

function render() {
  renderAuth();
  renderUserBadge();
  setView(state.activeView || 'auth', false);
  renderHome();
  renderLibrary();
  renderSettings();
  renderPlay();
}

function setView(viewName, persist = true) {
  if (!state.currentUserId && viewName !== 'auth') {
    viewName = 'auth';
  }

  document.querySelectorAll('.view').forEach((view) => view.classList.remove('active'));
  document.getElementById(`${viewName}View`)?.classList.add('active');

  navButtons.forEach((button) => {
    button.classList.toggle('active', button.dataset.view === viewName);
  });

  if (persist) {
    state.activeView = viewName;
    saveState();
  }
}

function renderAuth() {
  signinForm.classList.toggle('hidden', authMode !== 'signin');
  signupForm.classList.toggle('hidden', authMode !== 'signup');
  toggleAuthBtn.textContent = authMode === 'signin' ? 'Create account' : 'Already have an account?';
  authTitle.textContent = authMode === 'signin' ? 'Sign in to continue' : 'Create your account';
  authMessage.textContent = authMode === 'signin'
    ? 'Pick a fun name and start learning.'
    : 'Create an account to save your quizzes and settings.';
}

function renderUserBadge() {
  userBadge.textContent = state.currentUserId ? `👋 ${state.profileName}` : 'Guest mode';
  logoutBtn.style.display = state.currentUserId ? 'inline-flex' : 'none';
}

function renderHome() {
  document.getElementById('heroName').textContent = state.profileName;
  document.getElementById('quizCount').textContent = state.quizzes.length;
  document.getElementById('gameCount').textContent = state.gamesPlayed;
  document.getElementById('kidModeBadge').textContent = state.settings.kidMode ? 'On' : 'Off';

  const preview = document.getElementById('homePreview');
  preview.innerHTML = '';
  state.quizzes.slice(0, 2).forEach((quiz) => {
    preview.appendChild(createQuizCard(quiz, true));
  });
}

function renderLibrary() {
  const quizList = document.getElementById('quizList');
  quizList.innerHTML = '';

  if (!state.quizzes.length) {
    quizList.innerHTML = '<p>No quizzes yet. Create your first one!</p>';
    return;
  }

  state.quizzes.forEach((quiz) => {
    quizList.appendChild(createQuizCard(quiz));
  });
}

function renderSettings() {
  document.getElementById('profileNameInput').value = state.profileName;
  document.getElementById('themeSelect').value = state.settings.theme;
  document.getElementById('kidModeInput').checked = state.settings.kidMode;
  document.getElementById('soundInput').checked = state.settings.soundEffects;
}

function renderPlay() {
  if (!state.currentGame || state.activeView !== 'play') {
    playContent.innerHTML = '<div class="result-box"><h3>Ready to play?</h3><p>Select a quiz from the library to begin.</p></div>';
    return;
  }

  const quiz = state.quizzes.find((item) => item.id === state.currentGame.quizId);
  if (!quiz) {
    playContent.innerHTML = '<div class="result-box"><h3>Quiz not found</h3><p>That quiz was removed.</p></div>';
    return;
  }

  const currentIndex = state.currentGame.currentQuestionIndex;
  const currentQuestion = quiz.questions[currentIndex];

  if (!currentQuestion) {
    finishGame();
    return;
  }

  playContent.innerHTML = '';
  const card = document.createElement('div');
  card.className = 'play-card';

  const head = document.createElement('div');
  head.className = 'play-head';
  head.innerHTML = `
    <div>
      <p class="eyebrow">${quiz.subject}</p>
      <h2>${quiz.title}</h2>
    </div>
    <div class="badge">${currentIndex + 1}/${quiz.questions.length}</div>
  `;
  card.appendChild(head);

  const question = document.createElement('div');
  question.className = 'play-question';
  question.textContent = currentQuestion.prompt;
  card.appendChild(question);

  const optionList = document.createElement('div');
  optionList.className = 'option-list';
  currentQuestion.options.forEach((option) => {
    const button = document.createElement('button');
    button.className = 'option-btn';
    button.textContent = option;
    button.addEventListener('click', () => answerQuestion(option));
    optionList.appendChild(button);
  });
  card.appendChild(optionList);

  if (state.currentGame.feedback) {
    const feedback = document.createElement('div');
    feedback.className = 'feedback';
    feedback.innerHTML = `<strong>${state.currentGame.feedback.correct ? 'Correct!' : 'Nice try!'}</strong><br />${state.currentGame.feedback.message}`;
    card.appendChild(feedback);
  }

  playContent.appendChild(card);
}

function createQuizCard(quiz, compact = false) {
  const article = document.createElement('article');
  article.className = 'quiz-card';

  article.innerHTML = `
    <div class="badge-row">
      <span class="badge">${quiz.subject}</span>
      <span class="badge">${quiz.questions.length} questions</span>
    </div>
    <h3>${quiz.title}</h3>
    <p>${quiz.description || 'A cheerful quiz for learners.'}</p>
  `;

  const actions = document.createElement('div');
  actions.className = 'quiz-actions';

  const playButton = document.createElement('button');
  playButton.className = 'primary-btn';
  playButton.textContent = '▶ Play';
  playButton.addEventListener('click', () => startGame(quiz.id));

  actions.appendChild(playButton);

  if (!compact) {
    const renameButton = document.createElement('button');
    renameButton.className = 'secondary-btn';
    renameButton.textContent = '✏️ Rename';
    renameButton.addEventListener('click', () => renameQuiz(quiz.id));

    const deleteButton = document.createElement('button');
    deleteButton.className = 'tiny-btn';
    deleteButton.textContent = '🗑️ Delete';
    deleteButton.addEventListener('click', () => deleteQuiz(quiz.id));

    actions.append(renameButton, deleteButton);
  }

  article.appendChild(actions);
  return article;
}

function addQuestionBlock() {
  const card = document.createElement('div');
  card.className = 'question-card';
  card.innerHTML = `
    <div class="question-head">
      <strong>Question ${questionFields.children.length + 1}</strong>
      <button type="button" class="tiny-btn remove-question">Remove</button>
    </div>
    <label>
      Question text
      <input name="questionPrompt" placeholder="What is 2 + 2?" required />
    </label>
    <div class="option-grid">
      <label>Option 1<input name="option1" placeholder="4" required /></label>
      <label>Option 2<input name="option2" placeholder="5" required /></label>
      <label>Option 3<input name="option3" placeholder="6" required /></label>
      <label>Option 4<input name="option4" placeholder="7" required /></label>
    </div>
    <label>
      Correct answer
      <input name="correctAnswer" placeholder="4" required />
    </label>
  `;

  questionFields.appendChild(card);
}

function ensureQuestionBlocks() {
  if (questionFields.children.length === 0) {
    addQuestionBlock();
    addQuestionBlock();
    addQuestionBlock();
  }
}

function saveQuizFromForm() {
  const title = document.getElementById('quizTitle').value.trim();
  const subject = document.getElementById('quizSubject').value.trim();
  const description = document.getElementById('quizDescription').value.trim();

  const questionCards = Array.from(questionFields.querySelectorAll('.question-card'));
  const questions = questionCards
    .map((card) => {
      const prompt = card.querySelector('input[name="questionPrompt"]').value.trim();
      const options = [
        card.querySelector('input[name="option1"]').value.trim(),
        card.querySelector('input[name="option2"]').value.trim(),
        card.querySelector('input[name="option3"]').value.trim(),
        card.querySelector('input[name="option4"]').value.trim(),
      ].filter(Boolean);
      const correctAnswer = card.querySelector('input[name="correctAnswer"]').value.trim();
      if (!prompt || options.length < 2 || !correctAnswer) return null;
      return { prompt, options, correctAnswer };
    })
    .filter(Boolean);

  if (!title || !subject || questions.length === 0) {
    alert('Please add a title, subject, and at least one complete question.');
    return;
  }

  state.quizzes.unshift({
    id: crypto.randomUUID(),
    title,
    subject,
    description,
    questions,
  });

  quizForm.reset();
  questionFields.innerHTML = '';
  ensureQuestionBlocks();
  saveState();
  render();
  setView('library');
  alert('Quiz created!');
}

function saveSettings() {
  state.profileName = document.getElementById('profileNameInput').value.trim() || state.profileName;
  state.settings.theme = document.getElementById('themeSelect').value;
  state.settings.kidMode = document.getElementById('kidModeInput').checked;
  state.settings.soundEffects = document.getElementById('soundInput').checked;
  applyTheme();
  saveState();
  render();
  alert('Settings saved!');
}

function startGame(quizId) {
  const quiz = state.quizzes.find((item) => item.id === quizId);
  if (!quiz) return;

  state.currentGame = {
    quizId,
    currentQuestionIndex: 0,
    score: 0,
    answers: [],
    feedback: null,
  };
  saveState();
  setView('play');
  renderPlay();
}

function answerQuestion(option) {
  if (!state.currentGame) return;
  const quiz = state.quizzes.find((item) => item.id === state.currentGame.quizId);
  const question = quiz.questions[state.currentGame.currentQuestionIndex];
  const correct = option === question.correctAnswer;

  state.currentGame.answers.push({
    prompt: question.prompt,
    selected: option,
    correct,
  });

  state.currentGame.score += correct ? 10 : 0;
  state.currentGame.feedback = {
    correct,
    message: correct
      ? `You picked ${option}! Great job.`
      : `The right answer was ${question.correctAnswer}.`,
  };

  saveState();
  renderPlay();

  setTimeout(() => {
    if (!state.currentGame) return;
    state.currentGame.currentQuestionIndex += 1;
    state.currentGame.feedback = null;
    saveState();

    if (state.currentGame.currentQuestionIndex >= quiz.questions.length) {
      finishGame();
    } else {
      renderPlay();
    }
  }, 1100);
}

function finishGame() {
  if (!state.currentGame) return;
  state.gamesPlayed += 1;
  state.currentGame.finished = true;
  const quiz = state.quizzes.find((item) => item.id === state.currentGame.quizId);
  const correctAnswers = state.currentGame.answers.filter((entry) => entry.correct).length;
  const accuracy = Math.round((correctAnswers / quiz.questions.length) * 100);

  playContent.innerHTML = `
    <div class="result-box">
      <p class="eyebrow">Game complete</p>
      <h2>${quiz.title} finished!</h2>
      <p>You got ${correctAnswers} out of ${quiz.questions.length} right.</p>
      <p>Score: ${state.currentGame.score}</p>
      <p>Accuracy: ${accuracy}%</p>
      <div class="quiz-actions">
        <button class="primary-btn" onclick="startGame('${quiz.id}')">Play again</button>
        <button class="secondary-btn" onclick="setView('library')">Back to library</button>
      </div>
    </div>
  `;
  saveState();
}

function renameQuiz(quizId) {
  const quiz = state.quizzes.find((item) => item.id === quizId);
  const nextName = prompt('Rename this quiz:', quiz.title);
  if (!nextName) return;
  quiz.title = nextName.trim();
  saveState();
  renderLibrary();
}

function deleteQuiz(quizId) {
  const quiz = state.quizzes.find((item) => item.id === quizId);
  const confirmed = confirm(`Delete ${quiz.title}?`);
  if (!confirmed) return;
  state.quizzes = state.quizzes.filter((item) => item.id !== quizId);
  saveState();
  render();
}

function applyTheme() {
  const colors = {
    sunset: ['#ff7e5f', '#feb47b'],
    ocean: ['#4f46e5', '#38bdf8'],
    rainbow: ['#f43f5e', '#f59e0b', '#10b981', '#3b82f6'],
    candy: ['#ec4899', '#f472b6'],
    forest: ['#16a34a', '#84cc16'],
    galaxy: ['#7c3aed', '#0ea5e9'],
  };

  const theme = colors[state.settings.theme] || colors.sunset;
  document.documentElement.style.setProperty('--accent', theme[0]);
  document.documentElement.style.setProperty('--accent-2', theme[1]);
}

function saveState() {
  if (!state.currentUserId) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return;
  }

  const currentUser = users.find((user) => user.id === state.currentUserId);
  if (currentUser) {
    const snapshot = { ...currentUser, ...state, id: state.currentUserId };
    users = users.map((user) => (user.id === state.currentUserId ? snapshot : user));
    saveUsers(users);
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function loadState() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const currentUserId = localStorage.getItem(AUTH_KEY);
    const baseState = createDefaultState();

    if (!stored && !currentUserId) {
      return { ...baseState, activeView: 'auth', currentUserId: null };
    }

    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed.currentUserId && parsed.currentUserId !== currentUserId) {
        localStorage.setItem(AUTH_KEY, parsed.currentUserId);
      }
      return { ...baseState, ...parsed, settings: { ...baseState.settings, ...(parsed.settings || {}) } };
    }

    const user = loadUsers().find((item) => item.id === currentUserId);
    if (!user) {
      localStorage.removeItem(AUTH_KEY);
      return { ...baseState, activeView: 'auth', currentUserId: null };
    }

    return { ...user, currentUserId: user.id };
  } catch (error) {
    return { ...createDefaultState(), activeView: 'auth', currentUserId: null };
  }
}

function loadUsers() {
  try {
    const stored = localStorage.getItem(USERS_KEY);
    if (!stored) {
      return [];
    }
    return JSON.parse(stored);
  } catch (error) {
    return [];
  }
}

function saveUsers(payload) {
  localStorage.setItem(USERS_KEY, JSON.stringify(payload));
}

function toggleAuthMode() {
  authMode = authMode === 'signin' ? 'signup' : 'signin';
  renderAuth();
}

function handleSignIn() {
  const email = document.getElementById('signinEmail').value.trim().toLowerCase();
  const password = document.getElementById('signinPassword').value;

  const user = users.find((entry) => entry.email === email && entry.password === password);
  if (!user) {
    alert('No account matches that email and password.');
    return;
  }

  state = { ...user, currentUserId: user.id };
  localStorage.setItem(AUTH_KEY, user.id);
  saveState();
  setView('home');
  render();
  alert(`Welcome back, ${user.profileName}!`);
}

function handleSignUp() {
  const name = document.getElementById('signupName').value.trim();
  const email = document.getElementById('signupEmail').value.trim().toLowerCase();
  const password = document.getElementById('signupPassword').value;

  if (!name || !email || !password) {
    alert('Please fill in your name, email, and password.');
    return;
  }

  if (users.some((entry) => entry.email === email)) {
    alert('That email already has an account. Try signing in instead.');
    return;
  }

  const newUser = {
    id: crypto.randomUUID(),
    email,
    password,
    profileName: name,
    settings: { theme: 'sunset', kidMode: true, soundEffects: true },
    quizzes: [],
    activeView: 'home',
    gamesPlayed: 0,
    currentGame: null,
  };

  users.push(newUser);
  saveUsers(users);
  state = { ...newUser, currentUserId: newUser.id };
  localStorage.setItem(AUTH_KEY, newUser.id);
  saveState();
  setView('home');
  render();
  alert(`Account created for ${newUser.profileName}!`);
}

function signOut() {
  const currentUser = users.find((user) => user.id === state.currentUserId);
  if (currentUser) {
    saveState();
  }
  localStorage.removeItem(AUTH_KEY);
  state = { ...createDefaultState(), activeView: 'auth', currentUserId: null };
  render();
  setView('auth');
}

function deleteAccount() {
  if (!state.currentUserId) return;
  const user = users.find((entry) => entry.id === state.currentUserId);
  const confirmed = confirm(`Delete ${user.profileName}'s account? This cannot be undone.`);
  if (!confirmed) return;

  users = users.filter((entry) => entry.id !== state.currentUserId);
  saveUsers(users);
  localStorage.removeItem(AUTH_KEY);
  state = { ...createDefaultState(), activeView: 'auth', currentUserId: null };
  render();
  setView('auth');
  alert('Account deleted.');
}
