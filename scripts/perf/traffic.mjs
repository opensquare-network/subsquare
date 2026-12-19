export function navigationScenario(kind, pair) {
  const match = pair?.match(/^([1-9]\d*):(0|[1-9]\d*)$/);
  if (!match) throw new Error(`Use --${kind} PAGE:ID`);
  const [, listPage, id] = match;
  const referendum = kind === "referenda";
  const listRoute = referendum ? "/referenda" : "/discussions";
  const base = referendum ? "/referenda" : "/posts";
  return {
    kind,
    listPage,
    id,
    listRoute,
    detailRoute: `${base}/[id]`,
    path: `${base}/${id}`,
  };
}

export function matchesDetail({ kind, id }, detail) {
  if (kind === "referenda") return String(detail?.referendumIndex) === id;
  return (
    String(detail?.postUid) === id &&
    (detail?.dataSource === "sima") === (kind === "sima")
  );
}

export function summarizeData(entries, dataUrl, click) {
  return entries
    .filter((entry) => entry.name.split("?")[0] === dataUrl)
    .map((entry) => ({
      status: entry.responseStatus,
      startMs: Math.round(entry.startTime - click),
      firstByteMs: Math.round(entry.responseStart - click),
      endMs: Math.round(entry.responseEnd - click),
      durationMs: Math.round(entry.responseEnd - entry.startTime),
      transferBytes: entry.transferSize,
      encodedBytes: entry.encodedBodySize,
    }));
}

export function summarizeScripts(
  entries,
  origin,
  pages,
  click,
  { listRoute, detailRoute },
) {
  const list = new Set(pages[listRoute]);
  const detail = new Set(pages[detailRoute].filter((file) => !list.has(file)));
  const result = {};
  for (const phase of ["beforeClick", "afterClick"]) {
    result[phase] = {
      detail: [],
      other: [],
      transferBytes: 0,
      detailTransferBytes: 0,
    };
  }
  for (const entry of entries) {
    const url = new URL(entry.name);
    if (
      url.origin !== origin ||
      !url.pathname.startsWith("/_next/static/") ||
      !url.pathname.endsWith(".js")
    )
      continue;
    const file = url.pathname.slice("/_next/".length);
    if (list.has(file) && entry.startTime < click) continue;
    const group =
      entry.startTime < click ? result.beforeClick : result.afterClick;
    const isDetail = detail.has(file);
    group[isDetail ? "detail" : "other"].push({
      file,
      startMs: Math.round(entry.startTime - click),
      endMs: Math.round(entry.responseEnd - click),
      initiator: entry.initiatorType,
      transferBytes: entry.transferSize,
      encodedBytes: entry.encodedBodySize,
    });
    group.transferBytes += entry.transferSize;
    if (isDetail) group.detailTransferBytes += entry.transferSize;
  }
  return result;
}

export function compareTraffic(before, after) {
  if (before.chain !== after.chain || before.chrome !== after.chrome) {
    throw new Error("Compare runs on the same chain and Chrome version");
  }
  const changes = [];
  for (const item of after.results) {
    const old = before.results.find((row) => row.kind === item.kind);
    if (!old || old.id !== item.id || old.listPage !== item.listPage)
      throw new Error(`Different ${item.kind} scenario`);
    const metrics = (row) => ({
      detailBytes:
        row.beforeClick.detailTransferBytes +
        row.afterClick.detailTransferBytes,
      afterClickBytes: row.afterClick.transferBytes,
      peakSockets: row.sockets.afterClick.peak,
    });
    const previous = metrics(old);
    for (const [metric, value] of Object.entries(metrics(item))) {
      if (!Number.isFinite(previous[metric]))
        throw new Error(`Invalid baseline for ${metric}`);
      if (value > previous[metric])
        changes.push(`${item.kind} ${metric} ${previous[metric]} -> ${value}`);
    }
  }
  return changes;
}
