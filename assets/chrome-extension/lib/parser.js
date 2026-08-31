const URL_PATTERN = /https?:\/\/[^\s<>"'，。；！？【】《》]+/giu;
const TRAILING_PUNCTUATION = /[),.;:!?，。；：！？）】》]+$/u;

const POSITIVE_PATTERNS = [
  /点(?:个|一下)?赞/u,
  /赞一下/u,
  /帮忙.*赞/u,
  /求赞/u,
  /投(?:一)?票/u,
  /帮忙.*投/u,
  /助力/u,
  /支持一下/u,
  /帮我点/u,
  /麻烦.*点/u,
];

const NEGATIVE_PATTERNS = [
  /不(?:用|要|必).*赞/u,
  /无需.*赞/u,
  /别.*赞/u,
  /已经.*赞/u,
  /已点赞/u,
  /点过了/u,
  /已经.*投/u,
];

export const SAMPLE_CHAT = `小林 10:22
麻烦大家帮忙点个赞，谢谢～
https://example.com/activity/123?utm_source=wechat

阿宁 11:06
帮孩子投一票，感谢支持
https://example.org/vote/88

周周 11:42
分享一篇不错的文章
https://news.example.net/article/7`;

function cleanUrl(rawUrl) {
  return rawUrl.replace(TRAILING_PUNCTUATION, "");
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function canonicalUrl(value) {
  const url = new URL(value);
  url.hash = "";

  for (const key of [...url.searchParams.keys()]) {
    if (
      key.toLowerCase().startsWith("utm_") ||
      ["from", "share", "share_source", "source"].includes(key.toLowerCase())
    ) {
      url.searchParams.delete(key);
    }
  }

  return url.toString().replace(/\/$/u, "");
}

function classifyIntent(context) {
  if (NEGATIVE_PATTERNS.some((pattern) => pattern.test(context))) {
    return { score: -10, label: "无需处理", kind: "ignored" };
  }

  if (/投(?:一)?票|帮忙.*投/u.test(context)) {
    return { score: 5, label: "投票", kind: "vote" };
  }

  if (/助力/u.test(context)) {
    return { score: 5, label: "助力", kind: "assist" };
  }

  if (POSITIVE_PATTERNS.some((pattern) => pattern.test(context))) {
    return { score: 5, label: "点赞", kind: "like" };
  }

  return { score: 0, label: "普通链接", kind: "link" };
}

function contextAround(lines, lineIndex, rawUrl) {
  const start = Math.max(0, lineIndex - 2);
  const end = Math.min(lines.length, lineIndex + 2);

  const context = lines
    .slice(start, end)
    .map((line) => line.replace(rawUrl, "").trim())
    .filter(Boolean)
    .join(" · ");

  return context || "仅包含链接，未找到说明文字";
}

export function parseChatRecords(text, { onlyLikeRequests = true } = {}) {
  const lines = String(text ?? "").split(/\r?\n/u);
  const seen = new Set();
  const items = [];
  let totalUrls = 0;

  lines.forEach((line, lineIndex) => {
    const matches = line.matchAll(URL_PATTERN);

    for (const match of matches) {
      const rawUrl = match[0];
      const url = cleanUrl(rawUrl);
      if (!isHttpUrl(url)) continue;

      totalUrls += 1;
      const canonical = canonicalUrl(url);
      if (seen.has(canonical)) continue;
      seen.add(canonical);

      const context = contextAround(lines, lineIndex, rawUrl);
      const intent = classifyIntent(context);

      if (onlyLikeRequests && intent.score < 1) continue;

      const parsed = new URL(url);
      items.push({
        url,
        canonical,
        context,
        hostname: parsed.hostname.replace(/^www\./u, ""),
        intent: intent.label,
        intentKind: intent.kind,
        selected: intent.score > 0 || !onlyLikeRequests,
      });
    }
  });

  return {
    items,
    totalUrls,
    duplicateCount: Math.max(0, totalUrls - seen.size),
  };
}

export function summarizeTasks(tasks) {
  const selected = tasks.filter((task) => task.selected).length;
  const sites = new Set(tasks.map((task) => task.hostname)).size;
  return { total: tasks.length, selected, sites };
}
