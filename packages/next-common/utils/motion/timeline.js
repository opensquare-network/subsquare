import { findLastIndex } from "lodash-es";

export function foldMotionVotes(rows) {
  if (!rows.some((row) => row.method === "Closed")) return rows;
  const firstVote = rows.findIndex((row) => row.method === "Voted");
  if (firstVote < 0) return rows;
  const lastVote = findLastIndex(rows, (row) => row.method === "Voted");
  // Keep the proposal visible when the voting history is collapsed.
  const start = Math.max(0, firstVote - 1);
  if (start === lastVote) return rows;
  return [
    ...rows.slice(0, start),
    rows.slice(start, lastVote + 1),
    ...rows.slice(lastVote + 1),
  ];
}
