import { adminsApi } from "next-common/services/url";
import { backendApi } from "next-common/services/nextApi";
import {
  fetchRelayScanHeight,
  fetchScanHeight,
} from "next-common/services/fetchScanHeight";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import fetchProfile from "../fetchProfile";
import fetchUserStatus from "../fetchUserStatus";

export default async function fetchCommonData(context) {
  const [profile, status, admins, scanHeight, relayScanHeight] =
    await Promise.all([
      fetchProfile(context.req),
      fetchUserStatus(context),
      backendApi.fetch(adminsApi),
      fetchScanHeight(),
      isAssetHubMigrated() ? fetchRelayScanHeight() : null,
    ]);

  return {
    user: profile.result ?? null,
    userStatus: status.result ?? null,
    admins: admins.result ?? [],
    scanHeight: scanHeight ?? null,
    relayScanHeight: relayScanHeight ?? null,
  };
}
