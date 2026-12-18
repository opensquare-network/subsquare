import { beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import getChainSettings from "next-common/utils/consts/settings";
import normalizePolkadotForumTopicListItem from "next-common/utils/viewfuncs/discussion/normalizePolkadotForumTopicListItem";
import { fetchForumCategories, fetchForumLatestTopics } from "./forum";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/consts/settings", () => ({ default: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
  getChainSettings.mockReturnValue({
    integrations: { discourseForum: { link: "https://forum.example.org/" } },
  });
});

it("keeps topic order, links, categories and activity times without post bodies", async () => {
  const topic = {
    topic_id: 42,
    topic_title: "Treasury report",
    topic_slug: "treasury-report",
    category_id: 0,
    created_at: "2026-01-01T00:00:00Z",
  };
  const update = { ...topic, updated_at: "2026-01-02T00:00:00Z" };
  backendApi.fetch.mockResolvedValue({
    result: [
      { ...update, id: 2, cooked: "<p>Reply</p>", raw: "Reply", reactions: [] },
      { ...topic, id: 1, excerpt: "Preview", username: "user" },
    ],
  });

  const { items } = await fetchForumLatestTopics();
  expect(items).toStrictEqual([update, topic]);
  const rows = items.map(normalizePolkadotForumTopicListItem);
  expect(rows[0]).toMatchObject({
    title: topic.topic_title,
    detailLink: "https://forum.example.org/t/treasury-report/42",
    category_id: 0,
    time: update.updated_at,
  });
  expect(rows[1].time).toBe(topic.created_at);
});

it("keeps only category IDs and names, including ID zero", async () => {
  backendApi.fetch.mockResolvedValue({
    result: [
      { id: 0, name: "General", topics: [{ id: 42 }], description: "About" },
      { id: 3, name: "Governance", custom_fields: { color: "blue" } },
    ],
  });
  expect(await fetchForumCategories()).toStrictEqual({
    items: [
      { id: 0, name: "General" },
      { id: 3, name: "Governance" },
    ],
  });
});

it("skips both requests on chains without a forum", async () => {
  getChainSettings.mockReturnValue({});
  expect(await fetchForumLatestTopics()).toEqual({ items: [] });
  expect(await fetchForumCategories()).toEqual({ items: [] });
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("falls back to empty lists for unavailable or malformed responses", async () => {
  backendApi.fetch.mockResolvedValueOnce({ error: { status: 503 } });
  backendApi.fetch.mockResolvedValueOnce({ result: { topics: [] } });
  expect(await fetchForumLatestTopics()).toEqual({ items: [] });
  expect(await fetchForumCategories()).toEqual({ items: [] });
});
