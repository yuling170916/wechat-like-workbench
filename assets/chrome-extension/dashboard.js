import { parseChatRecords, SAMPLE_CHAT, summarizeTasks } from "./lib/parser.js";

const elements = {
  chatInput: document.querySelector("#chat-input"),
  onlyLikeRequests: document.querySelector("#only-like-requests"),
  parseButton: document.querySelector("#parse-button"),
  loadSample: document.querySelector("#load-sample"),
  addDemoTask: document.querySelector("#add-demo-task"),
  openDemoPage: document.querySelector("#open-demo-page"),
  clearList: document.querySelector("#clear-list"),
  runButton: document.querySelector("#run-button"),
  stopButton: document.querySelector("#stop-button"),
  runCount: document.querySelector("#run-count"),
  runState: document.querySelector("#run-state"),
  taskList: document.querySelector("#task-list"),
  emptyState: document.querySelector("#empty-state"),
  selectAll: document.querySelector("#select-all"),
  closeTabs: document.querySelector("#close-tabs"),
  focusTabs: document.querySelector("#focus-tabs"),
  metricFound: document.querySelector("#metric-found"),
  metricSelected: document.querySelector("#metric-selected"),
  metricSites: document.querySelector("#metric-sites"),
  toast: document.querySelector("#toast"),
};

const state = {
  tasks: [],
  totalFound: 0,
  running: false,
};

const STATUS_LABELS = {
  pending: "等待处理",
  opening: "正在打开",
  processing: "识别按钮",
  success: "点赞成功",
  already: "已经点过",
  manual: "需要手动",
  unverified: "已点击·待确认",
  failed: "处理失败",
  denied: "未授权",
  stopped: "已停止",
};

let toastTimer;

function makeId(prefix = "task") {
  return `${prefix}-${crypto.randomUUID()}`;
}

function showToast(message) {
  clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");
  toastTimer = setTimeout(() => elements.toast.classList.remove("visible"), 2600);
}

function makeCell(className) {
  const cell = document.createElement("td");
  if (className) cell.className = className;
  return cell;
}

function taskRow(task) {
  const row = document.createElement("tr");
  row.dataset.taskId = task.id;

  const checkCell = makeCell("check-cell");
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = task.selected;
  checkbox.disabled = state.running;
  checkbox.setAttribute("aria-label", `选择 ${task.context}`);
  checkbox.addEventListener("change", () => {
    task.selected = checkbox.checked;
    updateMetrics();
  });
  checkCell.append(checkbox);

  const requestCell = makeCell("request-cell");
  const context = document.createElement("strong");
  context.textContent = task.context;
  context.title = task.context;
  const link = document.createElement("a");
  link.href = task.url;
  link.target = "_blank";
  link.rel = "noreferrer";
  link.textContent = task.url;
  link.title = task.url;
  requestCell.append(context, link);

  const siteCell = makeCell("site-cell");
  const dot = document.createElement("span");
  dot.className = "site-dot";
  const siteName = document.createElement("span");
  siteName.textContent = task.hostname;
  siteCell.append(dot, siteName);

  const intentCell = makeCell();
  const intent = document.createElement("span");
  intent.className = `intent-tag ${task.intentKind === "link" ? "link" : ""}`;
  intent.textContent = task.intent;
  intentCell.append(intent);

  const statusCell = makeCell();
  const status = document.createElement("span");
  status.className = `status-pill ${task.status}`;
  status.textContent = STATUS_LABELS[task.status] ?? task.status;
  if (task.detail) status.title = task.detail;
  statusCell.append(status);

  row.append(checkCell, requestCell, siteCell, intentCell, statusCell);
  return row;
}

function renderTasks() {
  elements.taskList.replaceChildren(...state.tasks.map(taskRow));
  elements.emptyState.hidden = state.tasks.length > 0;
  elements.taskList.closest("table").hidden = state.tasks.length === 0;
  updateMetrics();
}

function updateMetrics() {
  const summary = summarizeTasks(state.tasks);
  elements.metricFound.textContent = String(state.totalFound || summary.total);
  elements.metricSelected.textContent = String(summary.selected);
  elements.metricSites.textContent = String(summary.sites);
  elements.runCount.textContent = String(summary.selected);
  elements.runButton.disabled = summary.selected === 0 || state.running;

  const selectableTasks = state.tasks.filter((task) => !state.running);
  elements.selectAll.checked = selectableTasks.length > 0 && selectableTasks.every((task) => task.selected);
  elements.selectAll.indeterminate = selectableTasks.some((task) => task.selected) && !elements.selectAll.checked;
  elements.selectAll.disabled = state.running || state.tasks.length === 0;

  if (!state.running) {
    elements.runState.textContent = summary.selected > 0 ? `已选择 ${summary.selected} 项` : "等待清单";
    elements.runState.classList.remove("running");
  }
}

function setRunning(running, message = "") {
  state.running = running;
  elements.runButton.hidden = running;
  elements.stopButton.hidden = !running;
  elements.parseButton.disabled = running;
  elements.clearList.disabled = running;
  elements.addDemoTask.disabled = running;
  renderTasks();
  elements.runState.textContent = message || (running ? "正在处理…" : "处理完成");
  elements.runState.classList.toggle("running", running);
}

function addDemoTask() {
  if (state.tasks.some((task) => task.intentKind === "demo")) {
    showToast("演示任务已经在清单中");
    return;
  }

  state.tasks.unshift({
    id: makeId("demo"),
    url: chrome.runtime.getURL("demo.html"),
    canonical: chrome.runtime.getURL("demo.html"),
    context: "本地演示：请帮这个作品点个赞",
    hostname: "扩展内置演示页",
    intent: "点赞演示",
    intentKind: "demo",
    selected: true,
    status: "pending",
    detail: "",
  });
  state.totalFound = Math.max(state.totalFound, state.tasks.length);
  renderTasks();
  showToast("已加入安全演示任务");
}

function parseInput() {
  const text = elements.chatInput.value.trim();
  if (!text) {
    showToast("请先粘贴聊天记录");
    elements.chatInput.focus();
    return;
  }

  const parsed = parseChatRecords(text, {
    onlyLikeRequests: elements.onlyLikeRequests.checked,
  });
  const demos = state.tasks.filter((task) => task.intentKind === "demo");
  state.tasks = [
    ...demos,
    ...parsed.items.map((item) => ({
      ...item,
      id: makeId(),
      status: "pending",
      detail: "",
    })),
  ];
  state.totalFound = parsed.totalUrls + demos.length;
  renderTasks();

  if (parsed.items.length === 0) {
    showToast(parsed.totalUrls ? "找到了链接，但没有明确的点赞请求" : "没有识别到 http 或 https 链接");
  } else {
    const duplicateMessage = parsed.duplicateCount ? `，已去重 ${parsed.duplicateCount} 条` : "";
    showToast(`已生成 ${parsed.items.length} 条任务${duplicateMessage}`);
  }
}

function permissionOrigins(tasks) {
  const origins = new Set();
  for (const task of tasks) {
    try {
      const parsed = new URL(task.url);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        origins.add(`${parsed.origin}/*`);
      }
    } catch {
      // Invalid links are rejected by the parser. Ignore defensively here.
    }
  }
  return [...origins];
}

async function runSelectedTasks() {
  const selectedTasks = state.tasks.filter((task) => task.selected);
  if (!selectedTasks.length) return;

  const origins = permissionOrigins(selectedTasks);
  let granted = true;

  if (origins.length) {
    try {
      granted = await chrome.permissions.request({ origins });
    } catch (error) {
      granted = false;
      showToast(`无法请求网站权限：${error.message}`);
    }
  }

  if (!granted) {
    selectedTasks.forEach((task) => {
      if (task.url.startsWith("http")) {
        task.status = "denied";
        task.detail = "你没有授予该网站的访问权限";
      }
    });
    renderTasks();
    showToast("未获得网站权限，任务没有开始");
    return;
  }

  selectedTasks.forEach((task) => {
    task.status = "pending";
    task.detail = "";
  });
  setRunning(true, `准备处理 ${selectedTasks.length} 项…`);

  try {
    const response = await chrome.runtime.sendMessage({
      type: "RUN_QUEUE",
      tasks: selectedTasks.map(({ id, url }) => ({ id, url })),
      options: {
        closeTabs: elements.closeTabs.checked,
        focusTabs: elements.focusTabs.checked,
      },
    });

    if (!response?.accepted) {
      setRunning(false, response?.reason || "任务未启动");
      showToast(response?.reason || "任务未启动");
    }
  } catch (error) {
    setRunning(false, "扩展后台未响应");
    showToast(`启动失败：${error.message}`);
  }
}

function handleRuntimeMessage(message) {
  if (message.type === "TASK_STATUS") {
    const task = state.tasks.find((candidate) => candidate.id === message.taskId);
    if (!task) return;
    task.status = message.status;
    task.detail = message.detail || "";
    renderTasks();
    return;
  }

  if (message.type === "QUEUE_STATUS") {
    if (message.status === "running") {
      setRunning(true, message.message || "正在处理…");
      return;
    }

    setRunning(false, message.message || "处理完成");
    if (message.status === "complete") showToast("本轮任务处理完成");
    if (message.status === "stopped") showToast("任务已停止");
  }
}

elements.loadSample.addEventListener("click", () => {
  elements.chatInput.value = SAMPLE_CHAT;
  elements.chatInput.focus();
  showToast("已填入示例聊天记录");
});

elements.parseButton.addEventListener("click", parseInput);
elements.addDemoTask.addEventListener("click", addDemoTask);
elements.openDemoPage.addEventListener("click", () => chrome.tabs.create({ url: chrome.runtime.getURL("demo.html") }));

elements.clearList.addEventListener("click", () => {
  if (state.running) return;
  state.tasks = [];
  state.totalFound = 0;
  renderTasks();
});

elements.selectAll.addEventListener("change", () => {
  if (state.running) return;
  state.tasks.forEach((task) => {
    task.selected = elements.selectAll.checked;
  });
  renderTasks();
});

elements.runButton.addEventListener("click", runSelectedTasks);
elements.stopButton.addEventListener("click", async () => {
  elements.stopButton.disabled = true;
  try {
    await chrome.runtime.sendMessage({ type: "STOP_QUEUE" });
  } finally {
    elements.stopButton.disabled = false;
  }
});

if (globalThis.chrome?.runtime?.onMessage) {
  chrome.runtime.onMessage.addListener(handleRuntimeMessage);
}

renderTasks();

if (new URL(location.href).searchParams.has("preview")) {
  elements.chatInput.value = SAMPLE_CHAT;
  parseInput();
}
