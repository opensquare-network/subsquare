import { detailPageCategory } from "next-common/utils/consts/business/category";
import { getExecutionArgs } from "next-common/utils/democracy/result";
import sortTimeline from "next-common/utils/timeline/sort";
import formatTime from "next-common/utils/viewfuncs/formatDate";

export function getReferendumTimeline(timeline) {
  const rows = (timeline ?? [])
    .filter((item) => item?.indexer)
    .map((item) => {
      const method = item.method ?? item.name;
      const status = {
        value: method,
        type: detailPageCategory.DEMOCRACY_REFERENDUM,
      };
      let data = item.args;
      if (method === "Finished") status.args = item.args;
      if (method === "Executed") {
        const result = item.args?.result;
        status.args = getExecutionArgs(result);
        // React renders boolean children as empty content.
        const label =
          result && typeof result === "object"
            ? Object.keys(result)[0]
            : result;
        data = label == null ? null : { result: String(label) };
      }
      return {
        time: formatTime(item.indexer.blockTime),
        indexer: item.indexer,
        status,
        data,
      };
    });
  return sortTimeline(rows);
}
