import { detailPageCategory } from "next-common/utils/consts/business/category";

// Only pages that still use a bare PostProvider may infer their API path.
const legacyTypes = new Set([
  detailPageCategory.POST,
  detailPageCategory.FELLOWSHIP_APPLICATION,
  detailPageCategory.FELLOWSHIP_EVIDENCE,
  detailPageCategory.FELLOWSHIP_SALARY_CYCLES,
  detailPageCategory.AMBASSADOR_SALARY_CYCLES,
  detailPageCategory.SECRETARY_SALARY_CYCLES,
  detailPageCategory.CORETIME_SALES,
]);

export default function resolvePostApiPath(resource, detailType) {
  if (resource?.apiPath) {
    return resource.apiPath;
  }

  if (!Object.values(detailPageCategory).includes(detailType)) {
    throw new Error(`Unknown detail page type: ${detailType}`);
  }

  if (detailType === detailPageCategory.PA_POST)
    return "polkassembly-discussions";
  if (legacyTypes.has(detailType)) return detailType;
  throw new Error(
    `API path must be provided by post resource for ${detailType}`,
  );
}
