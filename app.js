// Minimal, readable To‑Do app with localStorage persistence
// High-verbosity, self-contained, no external dependencies

/** @typedef {{ id: string; title: string; completed: boolean; createdAt: number }} Todo */

(function initTodoApp() {
  'use strict';

  const STORAGE_KEY = 'todos.v1';
  const FILTER_KEY = 'todos.filter.v1';

  /** @type {HTMLInputElement} */
  const input = document.getElementById('todo-input');
  /** @type {HTMLButtonElement} */
  const addButton = document.getElementById('add-btn');
  /** @type {HTMLUListElement} */
  const list = document.getElementById('todo-list');
  /** @type {HTMLElement} */
  const itemsLeft = document.getElementById('items-left');
  /** @type {NodeListOf<HTMLButtonElement>} */
  const filterButtons = document.querySelectorAll('.filter-btn');
  /** @type {HTMLButtonElement} */
  const clearCompletedButton = document.getElementById('clear-completed');

  let todos = loadTodos();
  let filter = loadFilter();

  render();
  wireEvents();

  function wireEvents() {
    addButton.addEventListener('click', onAddFromButton);
    input.addEventListener('keydown', onAddFromEnter);
    clearCompletedButton.addEventListener('click', onClearCompleted);
    filterButtons.forEach((btn) => btn.addEventListener('click', onFilterClick));
  }

  function onAddFromButton() {
    addTodoFromInput();
  }

  function onAddFromEnter(event) {
    if (event.key === 'Enter') {
      addTodoFromInput();
    }
  }

  function addTodoFromInput() {
    const title = input.value.trim();
    if (title.length === 0) return;
    const todo = /** @type {Todo} */ ({
      id: generateId(),
      title,
      completed: false,
      createdAt: Date.now(),
    });
    todos.unshift(todo);
    input.value = '';
    persist();
    render();
  }

  function onToggle(id) {
    const todo = todos.find((t) => t.id === id);
    if (!todo) return;
    todo.completed = !todo.completed;
    persist();
    render();
  }

  function onDelete(id) {
    todos = todos.filter((t) => t.id !== id);
    persist();
    render();
  }

  function onBeginEdit(id) {
    const item = list.querySelector(`[data-id="${id}"]`);
    if (!item) return;
    const label = item.querySelector('.label');
    const edit = item.querySelector('.edit');
    if (!label || !edit) return;
    label.classList.add('hidden');
    edit.classList.remove('hidden');
    /** @type {HTMLInputElement} */ (edit).focus();
    /** @type {HTMLInputElement} */ (edit).setSelectionRange(0, 9999);
  }

  function onCommitEdit(id, newTitleRaw) {
    const newTitle = newTitleRaw.trim();
    const todo = todos.find((t) => t.id === id);
    if (!todo) return;
    if (newTitle.length === 0) {
      // Empty title deletes the item
      todos = todos.filter((t) => t.id !== id);
    } else {
      todo.title = newTitle;
    }
    persist();
    render();
  }

  function onCancelEdit(id) {
    render();
    const item = list.querySelector(`[data-id="${id}"]`);
    const edit = item && item.querySelector('.edit');
    if (edit) /** @type {HTMLInputElement} */(edit).blur();
  }

  function onFilterClick(event) {
    const button = /** @type {HTMLButtonElement} */ (event.currentTarget);
    filter = button.dataset.filter || 'all';
    persistFilter();
    render();
  }

  function onClearCompleted() {
    todos = todos.filter((t) => !t.completed);
    persist();
    render();
  }

  function render() {
    // Update filters active state and aria
    filterButtons.forEach((btn) => {
      const isActive = (btn.dataset.filter || 'all') === filter;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });

    // Build list
    const filtered = todos.filter((t) =>
      filter === 'active' ? !t.completed : filter === 'completed' ? t.completed : true
    );

    list.innerHTML = '';
    for (const t of filtered) {
      const li = document.createElement('li');
      li.className = 'item';
      li.dataset.id = t.id;

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'toggle';
      checkbox.checked = t.completed;
      checkbox.addEventListener('change', () => onToggle(t.id));

      const label = document.createElement('span');
      label.className = 'label';
      label.textContent = t.title;
      label.title = 'Double-click to edit';
      label.addEventListener('dblclick', () => onBeginEdit(t.id));

      const edit = document.createElement('input');
      edit.type = 'text';
      edit.className = 'edit hidden';
      edit.value = t.title;
      edit.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') onCommitEdit(t.id, edit.value);
        if (e.key === 'Escape') onCancelEdit(t.id);
      });
      edit.addEventListener('blur', () => onCommitEdit(t.id, edit.value));

      const destroy = document.createElement('button');
      destroy.className = 'destroy';
      destroy.setAttribute('aria-label', 'Delete');
      destroy.textContent = '✕';
      destroy.addEventListener('click', () => onDelete(t.id));

      const content = document.createElement('div');
      content.className = 'content';
      content.appendChild(checkbox);
      content.appendChild(label);
      content.appendChild(edit);

      li.appendChild(content);
      li.appendChild(destroy);
      li.classList.toggle('completed', t.completed);
      list.appendChild(li);
    }

    // Items left
    const activeCount = todos.filter((t) => !t.completed).length;
    itemsLeft.textContent = `${activeCount} item${activeCount === 1 ? '' : 's'} left`;
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
    } catch (err) {
      // ignore
    }
  }

  function persistFilter() {
    try {
      localStorage.setItem(FILTER_KEY, filter);
    } catch (err) {
      // ignore
    }
  }

  function loadTodos() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(isValidTodo);
    } catch {
      return [];
    }
  }

  function loadFilter() {
    try {
      const f = localStorage.getItem(FILTER_KEY);
      return f === 'active' || f === 'completed' ? f : 'all';
    } catch {
      return 'all';
    }
  }

  /** @param {unknown} x */
  function isValidTodo(x) {
    if (!x || typeof x !== 'object') return false;
    const t = /** @type {any} */ (x);
    return (
      typeof t.id === 'string' &&
      typeof t.title === 'string' &&
      typeof t.completed === 'boolean' &&
      typeof t.createdAt === 'number'
    );
  }

  function generateId() {
    const random = Math.random().toString(36).slice(2, 8);
    return `${Date.now().toString(36)}_${random}`;
  }
})();
