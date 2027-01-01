import { defineConfig } from "vitest/config";
import { transformWithOxc } from "vite";

export default defineConfig({
  plugins: [
    {
      name: "next-common-jsx",
      enforce: "pre",
      transform(code, id) {
        // Next also handles JSX in these .js files.
        if (
          /\/next\/pages\/democracy\/(proposals|externals)\/\[id\]\.js$/.test(
            id,
          ) ||
          /\/next\/pages\/(council\/motions|techcomm\/proposals|democracy\/referenda|treasury\/(multi-asset-)?child-bounties)\/index\.js$/.test(
            id,
          ) ||
          id.endsWith(
            "/next-common/components/popup/fields/useTransferAmount.js",
          ) ||
          id.endsWith(
            "/next-common/components/preImages/createPreimagePopup/fields/useAddressComboField.js",
          ) ||
          id.endsWith("/next-common/components/emptyList.js") ||
          id.endsWith("/next-common/pages/fellowship/index.js") ||
          /\/next-common\/components\/popupWithSigner\/context\/(signer|params)\.js$/.test(
            id,
          ) ||
          /\/next-common\/components\/(summary\/delegation\/undelegateAllPopup|myvotes\/clearExpiredReferendaVotePopup)\/index\.js$/.test(
            id,
          ) ||
          id.endsWith(
            "/next-common/components/common/tx/txSubmissionButton.js",
          ) ||
          id.endsWith("/delegation/delegate/common/detailButtons.js") ||
          id.endsWith("/next-common/components/detail/common/labels.js") ||
          id.endsWith("/next-common/components/tags/business/index.js") ||
          /\/next-common\/components\/treasury\/(bounty|multiAssetBounty)\/bountyCardSection\/cardHeaderLabel\.js$/.test(
            id,
          ) ||
          id.endsWith(
            "/next-common/components/pages/components/bounty/childBountiesTable.js",
          ) ||
          /\/next-common\/components\/tags\/state\/.*\.js$/.test(id) ||
          /\/next-common\/(components|utils\/pages)\/timeline\/[^/]+\.js$/.test(
            id,
          ) ||
          id.endsWith(
            "/next-common/hooks/pages/timelineData/useReferendumTimelineData.js",
          ) ||
          id.endsWith("/next-common/components/myDeposits/democracy.js") ||
          id.endsWith("/next-common/components/myDeposits/treasury/tips.js") ||
          id.endsWith("/next-common/components/profile/treasury/column.js") ||
          id.endsWith("/next-common/components/profile/posted/index.js") ||
          id.endsWith(
            "/next-common/components/overview/accountInfo/components/accountUnlockBalancePrompt.js",
          ) ||
          id.endsWith(
            "/next-common/components/overview/recentProposals/fellowshipTreasury.js",
          ) ||
          /\/next-common\/context\/coretime\/.*\.js$/.test(id) ||
          /\/next-common\/components\/referenda\/trackPanel\/[^/]+\.js$/.test(
            id,
          ) ||
          id.endsWith(
            "/next-common/components/detail/common/openGov/track.js",
          ) ||
          id.endsWith("/next-common/components/gov2/trackTag.js") ||
          id.endsWith(
            "/next-common/components/gov2/delegatePopup/popupContent.js",
          ) ||
          /\/next-common\/components\/gov2\/referendum\/metadata\/(submissionDepositRefund|decisionDepositRefund|submissionDepositSlash)\/(index|popup)\.js$/.test(
            id,
          ) ||
          id.endsWith("/next-common/components/referenda/track/trackTag.js") ||
          /\/next-common\/components\/summary\/new(Fellowship)?Proposal(Popup|QuickStart)\/.*\.js$/.test(
            id,
          ) ||
          /\/next-common\/components\/popup\/fields\/(detailedTrackField|autoSelectTreasuryTrack)\.js$/.test(
            id,
          ) ||
          id.endsWith(
            "/next-common/components/treasury/bounty/proposeCurator/popup.js",
          ) ||
          /\/next-common\/components\/summary\/new(Fellowship)?ProposalButton\/(submitProposalPopup|createFromPreImage)\.js$/.test(
            id,
          ) ||
          /\/next-common\/context\/(stepContainer|forwardPopup)\/index\.js$/.test(
            id,
          ) ||
          id.endsWith("/next-common/context/collectives/collectives.js") ||
          id.endsWith(
            "/next-common/hooks/useNewReferendumMultiStepButton.js",
          ) ||
          id.endsWith("/next-common/context/singleton.js") ||
          id.endsWith("/next-common/components/preImages/preImagesList.js")
        ) {
          return transformWithOxc(code, id, { lang: "jsx" });
        }
      },
    },
  ],
  test: {
    env: {
      CHAIN: "polkadot",
      NEXT_PUBLIC_CHAIN: "polkadot",
    },
  },
});
