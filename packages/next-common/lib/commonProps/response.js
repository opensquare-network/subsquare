import { redirect } from "next-common/utils/serverSideUtil";
import { getIdProperty } from "../pages/detail";

function markDetailUnavailable({ req, res }) {
  if (!res) return;
  res.setHeader("Cache-Control", "private, no-store");
  // Next's client router discards non-2xx data responses. Only HTML gets 503.
  if (!req.headers["x-nextjs-data"]) res.statusCode = 503;
}

export function getPageResponse(context, page, user) {
  if (page?.notFound || page?.redirect) return page;
  if (page?.props?.detailUnavailable) markDetailUnavailable(context);
  if (
    context.resolvedUrl?.startsWith("/settings/") &&
    !user &&
    !context.query.unsubscribe
  ) {
    return redirect("/");
  }
}

export function buildPageProps(context, props, pageContext, common) {
  const { route, ...preferences } = pageContext;
  const { scanHeight, relayScanHeight, ...viewer } = common;
  return {
    ...preferences,
    chain: process.env.CHAIN,
    ...viewer,
    ...route,
    pageProperties: {
      ...route,
      referenceTime: Date.now(),
      userAgent: context.req?.headers?.["user-agent"] ?? "",
      scanHeight,
      relayScanHeight,
      // AppShell restores component props from this single serialized copy.
      props: { ...getIdProperty(context), ...props },
    },
  };
}
