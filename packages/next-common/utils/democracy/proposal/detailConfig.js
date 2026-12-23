import { detailPageCategory } from "next-common/utils/consts/business/category";
import {
  democracyExternalBaseUrl,
  democracyProposalBaseUrl,
} from "next-common/utils/postBaseUrl";
import {
  anyOf,
  isBlockHashId,
  isBlockHeightHashId,
  isNumericId,
  isObjectId,
} from "next-common/utils/routeParams";
import hashEllipsis from "next-common/utils/hashEllipsis";
import createPolkassemblyLink from "next-common/utils/polkassembly/link";
import { publicProposalFinalStates } from "./state";
import {
  getPublicProposalIndex,
  getExternalProposalId,
  getExternalProposalHash,
  getExternalHash,
} from "./id";

export const publicProposalConfig = {
  detailType: detailPageCategory.DEMOCRACY_PROPOSAL,
  apiPath: "democracy/proposals",
  getPolkassemblyLink: createPolkassemblyLink(
    "proposal",
    getPublicProposalIndex,
  ),
  listPath: democracyProposalBaseUrl,
  listLabel: "Proposals",
  shareLabel: "Public proposal",
  getShareIndex: getPublicProposalIndex,
  validateId: anyOf(isNumericId, isObjectId),
  getId: (post) => getPublicProposalIndex(post) ?? post?._id,
  getBreadcrumbIndex: (post, id) => getPublicProposalIndex(post) ?? id,
  hasSeconds: true,
  finalStates: publicProposalFinalStates,
};

export const externalProposalConfig = {
  detailType: detailPageCategory.DEMOCRACY_EXTERNAL,
  apiPath: "democracy/externals",
  listPath: democracyExternalBaseUrl,
  listLabel: "Externals",
  shareLabel: "External proposal",
  validateId: anyOf(isBlockHeightHashId, isBlockHashId, isObjectId),
  getId: getExternalProposalId,
  getBreadcrumbIndex: (post, id) =>
    hashEllipsis(getExternalProposalHash(post) ?? getExternalHash(id) ?? id),
  hasSeconds: false,
  finalStates: ["Tabled", "Vetoed", "Removed"],
};
