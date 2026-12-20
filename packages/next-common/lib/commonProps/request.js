import Cookies from "cookies";
import { CACHE_KEY } from "next-common/utils/constants";
import { getConnectedAccount } from "next-common/services/serverSide/getConnectedAccount";
import { hasMalformedRouteParam } from "next-common/utils/isMalformedRouteParam";
import { matchesRouteParams } from "next-common/utils/routeParams";
import {
  isBrowserCompatible,
  toBrowserIncompatible,
} from "next-common/utils/serverSideUtil";
import getListPageProperties from "../pages/list";
import getDetailPageProperties from "../pages/detail";

export function validateRequest(context, validateParams) {
  const { params } = context;
  if (hasMalformedRouteParam(params)) return { notFound: true };
  if (validateParams && !matchesRouteParams(validateParams, params, context)) {
    return { notFound: true };
  }
  if (!isBrowserCompatible(context)) return toBrowserIncompatible();
}

export function readPageContext(context) {
  const cookies = new Cookies(context.req, context.res);
  const connectedAccount = getConnectedAccount(cookies);
  return {
    hasViewerCookie: Boolean(
      cookies.get(CACHE_KEY.authToken) || connectedAccount?.address,
    ),
    pathname: context.resolvedUrl?.split("?")[0],
    connectedAccount: connectedAccount ?? null,
    themeMode: cookies.get(CACHE_KEY.themeMode) ?? null,
    navCollapsed: cookies.get(CACHE_KEY.navCollapsed) || "true",
    navSubmenuVisible: cookies.get(CACHE_KEY.navSubmenuVisible) || "{}",
    route: {
      ...getListPageProperties(context),
      ...getDetailPageProperties(context),
    },
  };
}
