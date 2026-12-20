import { readPageContext, validateRequest } from "./commonProps/request";
import fetchCommonData from "./commonProps/fetchCommonData";
import { buildPageProps, getPageResponse } from "./commonProps/response";

async function defaultGetServerSideProps() {
  return { props: {} };
}

export function withCommonProps(
  getServerSideProps = defaultGetServerSideProps,
  { validateParams } = {},
) {
  return async function (context) {
    const invalid = validateRequest(context, validateParams);
    if (invalid) return invalid;

    const { hasViewerCookie, ...pageContext } = readPageContext(context);
    const [page, common] = await Promise.all([
      getServerSideProps(context),
      fetchCommonData(context, hasViewerCookie),
    ]);

    const response = getPageResponse(context, page, common.user);
    if (response) return response;

    return {
      ...page,
      props: buildPageProps(context, page?.props, pageContext, common),
    };
  };
}
