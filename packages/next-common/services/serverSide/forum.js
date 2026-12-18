import { pick } from "lodash-es";
import getChainSettings from "next-common/utils/consts/settings";
import { backendApi } from "../nextApi";

async function fetchForumItems(path, fields) {
  const { integrations } = getChainSettings(process.env.CHAIN);
  if (!integrations?.discourseForum) {
    return { items: [] };
  }

  const { result } = await backendApi.fetch(path);
  return {
    items: Array.isArray(result)
      ? result.map((item) => pick(item, fields))
      : [],
  };
}

export function fetchForumLatestTopics() {
  // The Forum tab links out to Discourse. Keep post bodies out of page props.
  return fetchForumItems("forum/posts", [
    "topic_title",
    "topic_slug",
    "topic_id",
    "updated_at",
    "created_at",
    "category_id",
  ]);
}

export function fetchForumCategories() {
  return fetchForumItems("forum/categories", ["id", "name"]);
}
