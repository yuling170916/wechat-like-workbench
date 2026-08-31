(() => {
  if (globalThis.__LIKE_WORKBENCH_LOADED__) return;
  globalThis.__LIKE_WORKBENCH_LOADED__ = true;

  const EXACT_POSITIVE = /^(点赞|点个赞|赞|赞一下|投票|支持|助力|like|vote|upvote)$/iu;
  const POSITIVE = /(点赞|点个赞|赞一下|投票|助力|支持一下|\blike\b|\bvote\b|\bupvote\b)/iu;
  const ALREADY = /(取消点赞|已经点赞|已点赞|已赞|取消投票|已投票|unlike|liked|voted)/iu;
  const DANGEROUS = /(购买|支付|订单|删除|关注|收藏|分享|下载|登录|注册|报名|转账|打赏|赞助|subscribe|follow|buy|pay|delete|download|sign in)/iu;
  const CLASS_POSITIVE = /(^|[-_])(like|liked|vote|voted|upvote|digg|zan|praise)([-_]|$)/iu;

  function normalize(value) {
    return String(value ?? "").replace(/\s+/gu, " ").trim();
  }

  function labelOf(element) {
    return normalize(
      element.getAttribute("aria-label") ||
      element.getAttribute("title") ||
      element.value ||
      element.innerText ||
      element.textContent,
    );
  }

  function isVisible(element) {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return (
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      Number(style.opacity) > 0.05 &&
      rect.width > 3 &&
      rect.height > 3
    );
  }

  function collectCandidates(root = document) {
    const selector = "button, [role='button'], a, input[type='button'], input[type='submit'], [onclick]";
    const candidates = [...root.querySelectorAll(selector)];

    for (const element of root.querySelectorAll("*")) {
      if (element.shadowRoot) candidates.push(...collectCandidates(element.shadowRoot));
    }

    return [...new Set(candidates)].slice(0, 4000);
  }

  function isAlreadyLiked(element, label) {
    const pressed = element.getAttribute("aria-pressed");
    const selected = element.getAttribute("aria-selected");
    const classAndId = `${element.id} ${element.className}`;
    return (
      pressed === "true" ||
      selected === "true" ||
      ALREADY.test(label) ||
      /(^|[-_])(liked|voted|selected|active)([-_]|$)/iu.test(classAndId)
    );
  }

  function scoreCandidate(element) {
    if (!isVisible(element) || element.disabled) return null;

    const label = labelOf(element);
    const classAndId = `${element.id} ${element.className}`;
    const combined = `${label} ${classAndId}`;
    if (!label && !CLASS_POSITIVE.test(classAndId)) return null;
    if (DANGEROUS.test(combined)) return null;

    let score = 0;
    if (EXACT_POSITIVE.test(label)) score += 12;
    else if (POSITIVE.test(label)) score += 7;
    if (CLASS_POSITIVE.test(classAndId)) score += 4;
    if (element.tagName === "BUTTON") score += 3;
    if (element.getAttribute("role") === "button") score += 2;
    if (element.hasAttribute("aria-label")) score += 2;
    if (label.length > 32) score -= 4;

    return {
      element,
      label: label || "未命名按钮",
      score,
      already: isAlreadyLiked(element, label),
    };
  }

  function snapshot(element) {
    return {
      label: labelOf(element),
      className: String(element.className),
      pressed: element.getAttribute("aria-pressed"),
      selected: element.getAttribute("aria-selected"),
      disabled: Boolean(element.disabled),
    };
  }

  function changed(before, after) {
    return (
      before.label !== after.label ||
      before.className !== after.className ||
      before.pressed !== after.pressed ||
      before.selected !== after.selected ||
      before.disabled !== after.disabled
    );
  }

  function wait(milliseconds) {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
  }

  async function performLike() {
    const ranked = collectCandidates()
      .map(scoreCandidate)
      .filter(Boolean)
      .sort((left, right) => right.score - left.score);

    const candidate = ranked[0];
    if (!candidate || candidate.score < 10) {
      return {
        status: "manual",
        detail: "没有找到置信度足够高的点赞按钮，已停止自动点击",
      };
    }

    if (candidate.already) {
      return {
        status: "already",
        detail: `页面显示已经处理：${candidate.label}`,
      };
    }

    const before = snapshot(candidate.element);
    candidate.element.scrollIntoView({ block: "center", behavior: "instant" });
    candidate.element.style.outline = "3px solid #bfff5a";
    candidate.element.style.outlineOffset = "3px";
    await wait(160);
    candidate.element.click();
    await wait(1100);

    const after = snapshot(candidate.element);
    const verified = isAlreadyLiked(candidate.element, after.label) || changed(before, after);
    candidate.element.style.outline = "";
    candidate.element.style.outlineOffset = "";

    if (verified) {
      return {
        status: "success",
        detail: `已点击并观察到页面状态变化：${candidate.label}`,
      };
    }

    return {
      status: "unverified",
      detail: `已经点击“${candidate.label}”，但页面没有提供可验证的状态变化`,
    };
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type !== "PERFORM_LIKE") return false;

    performLike()
      .then(sendResponse)
      .catch((error) => sendResponse({
        status: "failed",
        detail: error?.message || "页面处理失败",
      }));
    return true;
  });
})();
