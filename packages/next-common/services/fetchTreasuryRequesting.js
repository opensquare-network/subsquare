import { backendApi } from "./nextApi";

export async function fetchTreasuryRequesting(signal) {
  const { result, error } = await backendApi.fetch(
    "/gov2/referenda/treasury-requesting",
    {},
    { signal },
  );
  if (error) {
    throw new Error(error.message || "Failed to load treasury requests");
  }
  if (
    !Array.isArray(result?.requestingSpends) ||
    !Array.isArray(result?.confirmingSpends)
  ) {
    throw new Error("Invalid treasury requests response");
  }
  return result;
}
