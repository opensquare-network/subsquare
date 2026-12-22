import assert from "node:assert/strict";

export const salePath = "/coretime/sales/30";

export function healthPaths(chain) {
  if (!["polkadot", "kusama"].includes(chain)) return [];
  return [
    "/coretime",
    salePath,
    "/coretime/sales",
    "/coretime/cores",
    "/coretime/pool",
    "/coretime/regions",
    "/people",
  ];
}

export function checkData({ chain, build }, path, data) {
  assert(!data.err, "Next reported a page error");
  assert.equal(data.buildId, build);
  assert.equal(data.page, path === salePath ? "/coretime/sales/[id]" : path);
  const props = data.props.pageProps;
  assert.equal(props.chain, chain);
  if (path === salePath) {
    assert.equal(Number(props.pageProperties.props.coretimeSale?.id), 30);
  }
}

export async function checkRoute(target, path, read = fetch) {
  const response = await read(target.origin + path, {
    redirect: "error",
    signal: AbortSignal.timeout(40000),
  });
  assert.equal(response.status, 200, `HTTP ${response.status}`);
  const html = await response.text();
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s);
  assert(match, "Missing __NEXT_DATA__");
  checkData(target, path, JSON.parse(match[1]));
}
