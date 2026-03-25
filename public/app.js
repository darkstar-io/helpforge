const API = '/api/todos';
let currentFilter = 'all';

async function apiFetch(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (res.status === 204) return null;
  return res.json();
}

async function loadTodos() {
  const params = currentFilter === 'all' ? '' :
    `?completed=${currentFilter === 'completed'}`;
  const data = await apiFetch(`${API}${params}`);
  renderTodos(data.todos);
}

function renderTodos(todos) {
  const list = document.getElementById('todo-list');
  const emptyMsg = document.getElementById('empty-msg');
  list.innerHTML = '';

  if (!todos.length) {
    emptyMsg.classList.remove('hidden');
    return;
  }

  emptyMsg.classList.add('hidden');
  todos.forEach(todo => {
    const li = document.createElement('li');
    li.className = `todo-item${todo.completed ? ' done' : ''}`;
    li.dataset.id = todo.id;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = !!todo.completed;
    checkbox.addEventListener('change', () => toggleTodo(todo.id, checkbox.checked));

    const span = document.createElement('span');
    span.className = 'todo-title';
    span.textContent = todo.title;

    const delBtn = document.createElement('button');
    delBtn.className = 'delete-btn';
    delBtn.textContent = '×';
    delBtn.setAttribute('aria-label', 'Delete todo');
    delBtn.addEventListener('click', () => deleteTodo(todo.id));

    li.append(checkbox, span, delBtn);
    list.appendChild(li);
  });
}

async function addTodo(title) {
  await apiFetch(API, {
    method: 'POST',
    body: JSON.stringify({ title }),
  });
  loadTodos();
}

async function toggleTodo(id, completed) {
  await apiFetch(`${API}/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ completed }),
  });
  loadTodos();
}

async function deleteTodo(id) {
  await apiFetch(`${API}/${id}`, { method: 'DELETE' });
  loadTodos();
}

document.getElementById('todo-form').addEventListener('submit', e => {
  e.preventDefault();
  const input = document.getElementById('todo-input');
  const title = input.value.trim();
  if (!title) return;
  input.value = '';
  addTodo(title);
});

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    loadTodos();
  });
});

loadTodos();
