import { adminsApi } from "next-common/services/url";
import { backendApi } from "next-common/services/nextApi";
import {
  fetchRelayScanHeight,
  fetchScanHeight,
} from "next-common/services/fetchScanHeight";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import fetchProfile from "../fetchProfile";
import fetchUserStatus from "../fetchUserStatus";

async function fetchViewer(context, hasViewerCookie) {
  if (!hasViewerCookie) {
    return {
      user: null,
      userStatus: { isLoggedIn: false, isSignedUp: false },
    };
  }

  const [profile, status] = await Promise.all([
    fetchProfile(context.req),
    fetchUserStatus(context),
  ]);
  return {
    user: profile.result ?? null,
    userStatus: status.result ?? null,
  };
}

export default async function fetchCommonData(context, hasViewerCookie) {
  const [viewer, admins, scanHeight, relayScanHeight] = await Promise.all([
    fetchViewer(context, hasViewerCookie),
    // In-page login can change the viewer without reloading the admin list.
    backendApi.fetch(adminsApi),
    fetchScanHeight(),
    isAssetHubMigrated() ? fetchRelayScanHeight() : null,
  ]);

  return {
    ...viewer,
    admins: admins.result ?? [],
    scanHeight: scanHeight ?? null,
    relayScanHeight: relayScanHeight ?? null,
  };
}
