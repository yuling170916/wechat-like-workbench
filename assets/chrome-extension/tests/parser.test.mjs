import test from "node:test";
import assert from "node:assert/strict";
import { parseChatRecords, summarizeTasks } from "../lib/parser.js";

test("extracts an explicit like request", () => {
  const result = parseChatRecords(`小林 10:22\n麻烦帮忙点个赞\nhttps://example.com/work/1`);
  assert.equal(result.totalUrls, 1);
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].intent, "点赞");
  assert.equal(result.items[0].hostname, "example.com");
});

test("filters ordinary links by default", () => {
  const result = parseChatRecords(`分享一篇文章\nhttps://example.com/article/1`);
  assert.equal(result.totalUrls, 1);
  assert.equal(result.items.length, 0);
});

test("keeps ordinary links when filtering is disabled", () => {
  const result = parseChatRecords(`分享一篇文章\nhttps://example.com/article/1`, {
    onlyLikeRequests: false,
  });
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].intent, "普通链接");
});

test("deduplicates tracking variants", () => {
  const result = parseChatRecords(`帮忙点赞\nhttps://example.com/a?utm_source=wechat\nhttps://example.com/a`);
  assert.equal(result.totalUrls, 2);
  assert.equal(result.items.length, 1);
  assert.equal(result.duplicateCount, 1);
});

test("recognizes negative context", () => {
  const result = parseChatRecords(`这个我已经点赞了，不用再点\nhttps://example.com/a`);
  assert.equal(result.items.length, 0);
});

test("summarizes selected tasks and sites", () => {
  const summary = summarizeTasks([
    { selected: true, hostname: "a.example" },
    { selected: false, hostname: "a.example" },
    { selected: true, hostname: "b.example" },
  ]);
  assert.deepEqual(summary, { total: 3, selected: 2, sites: 2 });
});
