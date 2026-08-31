const button = document.querySelector("#demo-like-button");
const label = document.querySelector("#like-label");
const count = document.querySelector("#like-count");
const hint = document.querySelector("#demo-hint");

function like() {
  if (button.getAttribute("aria-pressed") === "true") return false;
  button.setAttribute("aria-pressed", "true");
  button.classList.add("liked");
  label.textContent = "已点赞";
  count.textContent = String(Number(count.textContent) + 1);
  hint.textContent = "演示成功：工作台完成了点击并验证到状态变化。";
  hint.classList.add("success");
  return true;
}

button.addEventListener("click", like);

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== "DEMO_PERFORM_LIKE") return false;

  const expectedTaskId = new URL(location.href).searchParams.get("task");
  if (!expectedTaskId || expectedTaskId !== message.taskId) return false;

  const changed = like();
  sendResponse({
    status: changed ? "success" : "already",
    detail: changed ? "本地演示按钮已点击，点赞数从 128 变为 129" : "本地演示按钮已经点过",
  });
  return false;
});
