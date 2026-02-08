const taskForm = document.getElementById("taskForm");
const taskList = document.getElementById("taskList");
const todaySummary = document.getElementById("todaySummary");
const filterChips = document.querySelectorAll(".chip");
const requestPermissionBtn = document.getElementById("requestPermission");
const todayDate = document.getElementById("todayDate");
const todayTime = document.getElementById("todayTime");

const STORAGE_KEY = "focusflow.tasks";
let tasks = [];
let activeFilter = "all";
const notificationTimers = new Map();

const formatDate = (date) =>
  date.toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

const formatTime = (date) =>
  date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

const setClock = () => {
  const now = new Date();
  todayDate.textContent = formatDate(now);
  todayTime.textContent = formatTime(now);
};

const loadTasks = () => {
  const saved = localStorage.getItem(STORAGE_KEY);
  tasks = saved ? JSON.parse(saved) : [];
};

const saveTasks = () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
};

const isToday = (date) => {
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
};

const notifyTask = (task) => {
  if (!("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  new Notification("Task due now", {
    body: `${task.title} · Priority: ${task.priority}`,
    tag: task.id,
  });
};

const scheduleNotification = (task) => {
  if (!task.notify) return;
  if (!("Notification" in window)) return;
  if (!task.dueAt) return;

  const dueDate = new Date(task.dueAt);
  if (!isToday(dueDate)) return;

  const delay = dueDate.getTime() - Date.now();
  if (delay <= 0) {
    notifyTask(task);
    return;
  }

  clearTimeout(notificationTimers.get(task.id));
  const timer = setTimeout(() => notifyTask(task), delay);
  notificationTimers.set(task.id, timer);
};

const clearNotification = (taskId) => {
  const timer = notificationTimers.get(taskId);
  if (timer) clearTimeout(timer);
  notificationTimers.delete(taskId);
};

const renderTasks = () => {
  taskList.innerHTML = "";
  const filtered =
    activeFilter === "all"
      ? tasks
      : tasks.filter((task) => task.priority === activeFilter);

  if (filtered.length === 0) {
    taskList.innerHTML =
      "<p class=\"empty\">No tasks in this view. Add one above!</p>";
  }

  filtered
    .sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt))
    .forEach((task) => {
      const card = document.createElement("article");
      card.className = `task-card ${task.complete ? "complete" : ""}`;

      card.innerHTML = `
        <div>
          <p class="task-title">${task.title}</p>
          <div class="task-meta">
            <span>${new Date(task.dueAt).toLocaleString()}</span>
            <span class="priority ${task.priority}">${task.priority}</span>
          </div>
        </div>
        <div class="task-actions">
          <button data-action="toggle" data-id="${task.id}">
            ${task.complete ? "Mark active" : "Mark complete"}
          </button>
          <button data-action="delete" data-id="${task.id}">Delete</button>
        </div>
      `;

      taskList.appendChild(card);
    });

  const todayTasks = tasks.filter((task) => isToday(new Date(task.dueAt)));
  const completedToday = todayTasks.filter((task) => task.complete).length;
  todaySummary.textContent = todayTasks.length
    ? `${completedToday}/${todayTasks.length} tasks completed today.`
    : "No tasks scheduled for today yet.";
};

const resetForm = () => {
  taskForm.reset();
  document.getElementById("taskPriority").value = "Medium";
  document.getElementById("taskNotify").checked = true;
};

const handleSubmit = (event) => {
  event.preventDefault();
  const title = document.getElementById("taskTitle").value.trim();
  const date = document.getElementById("taskDate").value;
  const time = document.getElementById("taskTime").value;
  const priority = document.getElementById("taskPriority").value;
  const notify = document.getElementById("taskNotify").checked;

  if (!title || !date || !time) return;

  const dueAt = new Date(`${date}T${time}`);

  const task = {
    id: crypto.randomUUID(),
    title,
    dueAt: dueAt.toISOString(),
    priority,
    notify,
    complete: false,
  };

  tasks.push(task);
  saveTasks();
  scheduleNotification(task);
  renderTasks();
  resetForm();
};

const handleTaskAction = (event) => {
  const action = event.target.dataset.action;
  const id = event.target.dataset.id;
  if (!action || !id) return;

  const taskIndex = tasks.findIndex((task) => task.id === id);
  if (taskIndex === -1) return;

  if (action === "toggle") {
    tasks[taskIndex].complete = !tasks[taskIndex].complete;
  }

  if (action === "delete") {
    clearNotification(id);
    tasks.splice(taskIndex, 1);
  }

  saveTasks();
  renderTasks();
};

const handleFilter = (event) => {
  const filter = event.target.dataset.filter;
  if (!filter) return;

  activeFilter = filter;
  filterChips.forEach((chip) => chip.classList.remove("active"));
  event.target.classList.add("active");
  renderTasks();
};

const handlePermissionRequest = async () => {
  if (!("Notification" in window)) {
    alert("Your browser does not support notifications.");
    return;
  }

  const permission = await Notification.requestPermission();
  if (permission === "granted") {
    tasks.forEach(scheduleNotification);
  }
};

const init = () => {
  setClock();
  setInterval(setClock, 1000);

  loadTasks();
  tasks.forEach(scheduleNotification);
  renderTasks();

  taskForm.addEventListener("submit", handleSubmit);
  taskList.addEventListener("click", handleTaskAction);
  filterChips.forEach((chip) => chip.addEventListener("click", handleFilter));
  requestPermissionBtn.addEventListener("click", handlePermissionRequest);
};

init();
