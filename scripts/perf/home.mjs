import { createServer } from "node:http";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";

export function pageData(html, buildId, chain) {
  const json = html.match(
    /<script\b[^>]*\bid="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/,
  )?.[1];
  if (!json) throw new Error("Missing __NEXT_DATA__");
  const data = JSON.parse(json);
  if (
    data.page !== "/" ||
    data.buildId !== buildId ||
    data.props.pageProps.chain !== chain
  ) {
    throw new Error("Unexpected homepage, build or chain");
  }
  return Buffer.byteLength(json);
}

// Record the anonymous response body and status only. Replay never falls back to the network.
export function traceBackend(base, responses, record, fetchLive) {
  const requests = [];
  const errors = [];
  let active = 0;
  let peak = 0;
  const start = performance.now();
  async function traced(input, init) {
    const url = new URL(input.url ?? input);
    const path = url.pathname + url.search;
    if (
      url.origin !== base.origin ||
      (init?.method ?? input.method ?? "GET") !== "GET"
    ) {
      errors.push(`Unexpected SSR request to ${url.pathname}`);
      throw new Error(errors.at(-1));
    }
    const request = { path, startMs: Math.round(performance.now() - start) };
    requests.push(request);
    peak = Math.max(peak, ++active);
    try {
      if (record) {
        const response = await fetchLive(url, {
          redirect: "error",
          signal: AbortSignal.timeout(20000),
        });
        responses[path] = {
          status: response.status,
          body: await response.json(),
        };
      } else {
        await delay(40);
      }
      const entry = responses[path];
      if (!entry) throw new Error(`Missing fixture for ${path}`);
      if (
        entry.status !== 200 &&
        !(entry.status === 401 && url.pathname.endsWith("/user/profile"))
      ) {
        throw new Error(`HTTP ${entry.status} for ${path}`);
      }
      return Response.json(entry.body, { status: entry.status });
    } catch (error) {
      // Api.fetch converts exceptions to result objects. Surface them to the runner as well.
      errors.push(error.message);
      throw error;
    } finally {
      active--;
      request.endMs = Math.round(performance.now() - start);
    }
  }
  return {
    traced,
    result() {
      if (errors.length) throw new Error(errors.join("\n"));
      if (!requests.length || active) throw new Error("Incomplete SSR trace");
      return { requests, peak };
    },
  };
}

export async function measureHome(app, fixture, record, buildId) {
  const backend = new URL(process.env.NEXT_PUBLIC_BACKEND_API_END_POINT);
  const handle = app.getRequestHandler();
  const server = createServer((req, res) => handle(req, res));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const fetchLive = globalThis.fetch;
  const url = `http://127.0.0.1:${server.address().port}/`;
  async function render(capture) {
    const trace = traceBackend(backend, fixture.responses, capture, fetchLive);
    globalThis.fetch = trace.traced;
    try {
      const response = await fetchLive(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(60000),
      });
      const html = await response.text();
      const result = trace.result();
      if (!response.ok) throw new Error(`Homepage HTTP ${response.status}`);
      return { ...result, dataBytes: pageData(html, buildId, fixture.chain) };
    } finally {
      globalThis.fetch = fetchLive;
    }
  }
  try {
    if (record) await render(true);
    return await render(false);
  } finally {
    server.close();
  }
}
