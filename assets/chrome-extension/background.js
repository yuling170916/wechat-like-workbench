let running = false;
let stopRequested = false;
let activeTaskTabId = null;

chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") });
});

function broadcast(message) {
  return chrome.runtime.sendMessage(message).catch(() => undefined);
}

function updateTask(taskId, status, detail = "") {
  return broadcast({ type: "TASK_STATUS", taskId, status, detail });
}

function updateQueue(status, message) {
  return broadcast({ type: "QUEUE_STATUS", status, message });
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function waitForTab(tabId, timeoutMs = 30000) {
  const existing = await chrome.tabs.get(tabId);
  if (existing.status === "complete") return existing;

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error("页面加载超时"));
    }, timeoutMs);

    function cleanup() {
      clearTimeout(timeout);
      chrome.tabs.onUpdated.removeListener(listener);
      chrome.tabs.onRemoved.removeListener(removedListener);
    }

    function listener(updatedTabId, changeInfo, tab) {
      if (updatedTabId !== tabId || changeInfo.status !== "complete") return;
      cleanup();
      resolve(tab);
    }

    function removedListener(removedTabId) {
      if (removedTabId !== tabId) return;
      cleanup();
      reject(new Error("页面已关闭"));
    }

    chrome.tabs.onUpdated.addListener(listener);
    chrome.tabs.onRemoved.addListener(removedListener);
  });
}

async function performDemo(taskId) {
  const response = await chrome.runtime.sendMessage({ type: "DEMO_PERFORM_LIKE", taskId });
  if (!response) throw new Error("演示页面没有响应");
  return response;
}

async function performWebsiteTask(tabId, taskId) {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"],
  });
  return chrome.tabs.sendMessage(tabId, { type: "PERFORM_LIKE", taskId });
}

async function processTask(task, options) {
  await updateTask(task.id, "opening", "正在打开目标页面");
  const isDemo = task.url.startsWith(chrome.runtime.getURL("demo.html"));
  const url = isDemo ? `${chrome.runtime.getURL("demo.html")}?task=${encodeURIComponent(task.id)}` : task.url;
  const tab = await chrome.tabs.create({ url, active: Boolean(options.focusTabs) });
  activeTaskTabId = tab.id;

  try {
    await waitForTab(tab.id);
    if (stopRequested) return { status: "stopped", detail: "任务已由用户停止" };

    await updateTask(task.id, "processing", "正在寻找可信的点赞按钮");
    const result = isDemo
      ? await performDemo(task.id)
      : await performWebsiteTask(tab.id, task.id);

    return result || { status: "failed", detail: "页面没有返回处理结果" };
  } finally {
    if (options.closeTabs) {
      await chrome.tabs.remove(tab.id).catch(() => undefined);
    }
    activeTaskTabId = null;
  }
}

async function runQueue(tasks, options) {
  running = true;
  stopRequested = false;
  await updateQueue("running", `共 ${tasks.length} 项，准备开始`);

  try {
    for (let index = 0; index < tasks.length; index += 1) {
      const task = tasks[index];

      if (stopRequested) {
        await updateTask(task.id, "stopped", "任务已由用户停止");
        continue;
      }

      await updateQueue("running", `正在处理第 ${index + 1} / ${tasks.length} 项`);

      try {
        const result = await processTask(task, options);
        await updateTask(task.id, result.status, result.detail || "");
      } catch (error) {
        const detail = error?.message || "未知错误";
        const status = stopRequested
          ? "stopped"
          : /Cannot access|permission|权限/iu.test(detail)
            ? "denied"
            : "failed";
        await updateTask(task.id, status, detail);
      }

      if (!stopRequested && index < tasks.length - 1) await delay(850);
    }

    if (stopRequested) {
      await updateQueue("stopped", "任务已停止");
    } else {
      await updateQueue("complete", "本轮处理完成");
    }
  } finally {
    running = false;
    stopRequested = false;
    activeTaskTabId = null;
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "RUN_QUEUE") {
    if (running) {
      sendResponse({ accepted: false, reason: "已有一组任务正在处理" });
      return false;
    }

    const tasks = Array.isArray(message.tasks)
      ? message.tasks.filter((task) => task?.id && typeof task.url === "string")
      : [];

    if (!tasks.length) {
      sendResponse({ accepted: false, reason: "没有可处理的任务" });
      return false;
    }

    sendResponse({ accepted: true });
    void runQueue(tasks, {
      closeTabs: message.options?.closeTabs !== false,
      focusTabs: message.options?.focusTabs === true,
    });
    return false;
  }

  if (message.type === "STOP_QUEUE") {
    stopRequested = true;
    if (activeTaskTabId) {
      chrome.tabs.remove(activeTaskTabId).catch(() => undefined);
      activeTaskTabId = null;
    }
    sendResponse({ stopped: true });
    return false;
  }

  return false;
});
