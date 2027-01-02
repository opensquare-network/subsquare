// @vitest-environment jsdom
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import usePreimageLength from "next-common/hooks/usePreimageLength";
import PageProvider from "next-common/context/page";
import CollectivesProvider from "next-common/context/collectives/collectives";
import { useNewProposalInnerPopupContent } from ".";
import { NewFellowshipProposalInnerPopup } from "../newFellowshipProposalPopup";
import {
  NewRemarkReferendumInnerPopup,
  NewRemarkReferendumInnerPopupContent,
} from "../newProposalQuickStart/createSystemRemarkProposalPopup";
import SubmitProposalPopup from "../newProposalButton/submitProposalPopup";
import SubmitFellowshipProposalPopup from "../newFellowshipProposalButton/submitProposalPopup";
import Cancel, {
  CancelReferendumInnerPopupContent,
} from "../newProposalQuickStart/cancelReferendumInnerPopup";
import Kill, {
  KillReferendumInnerPopupContent,
} from "../newProposalQuickStart/killReferendumInnerPopup";
import Bounty from "../../treasury/bounty/proposeCurator/popup";
import MemberSubmitButton from "../newProposalQuickStart/createFellowshipCoreMemberProposalPopup/createFellowshipCoreMemberProposalSubmitButton";
import InsufficientBalanceTips from "../newProposalQuickStart/common/insufficientBalanceTips";

const { pass, empty } = vi.hoisted(() => ({
  pass: () => ({ default: ({ children }) => children }),
  empty: () => ({ default: () => null }),
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/viewfuncs", () => ({}));
vi.mock("next-common/utils/constants", () => ({}));
vi.mock("next-common/utils/consts/settings", () => ({}));
vi.mock("next-common/utils/extension/origin", empty);
vi.mock("next-common/utils/sendTransaction/wrap", () => ({
  wrapWithMultisig: vi.fn(),
  wrapWithProxy: vi.fn(),
}));
vi.mock("next-common/utils/sendTransaction/sendSubstrateTx", () => ({}));
vi.mock("next-common/utils/sendTransaction/sendSignetTx", () => ({}));
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/chain", () => ({
  useChain: () => chain,
  useChainSettings: () => settings,
}));
vi.mock("next-common/context/post", () => ({
  useOnchainData: () => ({ bountyIndex: 81, meta: { value: 500 } }),
}));
vi.mock("../newProposalButton/referendaProposalQuickStart", () => ({
  default: () => popupContent,
}));
vi.mock("../newFellowshipProposalButton/collectivesQuickStart", () => ({
  default: () => popupContent,
}));
vi.mock("../newProposalButton/common", () => ({
  NewPreimageButton: ({ onClick }) => <button id="new" onClick={onClick} />,
  NewProposalFromPreimageButton: ({ onClick }) => (
    <button id="existing" onClick={onClick} />
  ),
}));
vi.mock("next-common/components/preImages/newPreimagePopup", () => ({
  NewPreimageInnerPopup: ({ onCreated }) => (
    <button id="created" onClick={() => onCreated(hash, 23)} />
  ),
  useNewPreimageForm: () => ({
    encodedHash: hash,
    encodedLength: 23,
    notePreimageTx: note,
  }),
}));
vi.mock("next-common/context/popup", () => ({ usePopupOnClose: () => close }));
vi.mock("next/router", () => ({ useRouter: () => ({ push }) }));
vi.mock("react-redux", () => ({ useDispatch: () => dispatch }));
vi.mock("next-common/store/reducers/preImagesSlice", () => ({
  incPreImagesTrigger: () => "refresh",
}));
vi.mock("next-common/store/reducers/toastSlice", () => ({
  newSuccessToast: (message) => message,
}));
vi.mock("next-common/hooks/usePreimageHashes", () => ({
  useCombinedPreimageHashes: () => ({ hashes: [{ data: [hash] }] }),
  usePreimageWithHash: () => [],
}));
vi.mock("next-common/hooks/usePreimageLength", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/hooks/useBestNumber", () => ({ default: () => 555 }));
vi.mock("next-common/hooks/useCheckApiConnected", () => ({
  useCheckApiConnected: () => ({
    isConnected: true,
    component: ({ children }) => children,
  }),
}));
vi.mock("next-common/components/popupWithSigner/context", () => ({
  usePopupParams: () => ({}),
  useSignerAccount: () => ({ realAddress: signer }),
}));
vi.mock("next-common/components/popupWithSigner", pass);
vi.mock("next-common/components/popupWithSigner/signerPopupWrapper", pass);
vi.mock("next-common/components/popup/wrapper/Popup", pass);
vi.mock("../newProposalQuickStart/common/advanceSettings", pass);
vi.mock("next-common/components/common/withApi", pass);
vi.mock("next-common/components/styled/layout/divider", empty);
vi.mock("next-common/components/tooltip", pass);
vi.mock("@osn/icons/subsquare", () => ({
  SystemNo: () => null,
  SystemYes: () => null,
}));
vi.mock("next-common/hooks/useChainPreimageDeposit", () => ({
  default: () => ({}),
  usePreimageDeposit: () => 50,
}));
vi.mock("next-common/hooks/useAccountTransferrable", () => ({
  default: () => ({ transferrable: 150 }),
}));
let signer, memberRank, proposers;
vi.mock("next-common/hooks/common/useSubStorage", () => ({
  default: (pallet, storage, [key], { skip }) => {
    if (skip) return {};
    if (pallet === "fellowshipCollective") {
      expect(storage).toBe("members");
      expect(key).toBe(signer);
      const member =
        memberRank == null ? null : { rank: { toNumber: () => memberRank } };
      return { result: { unwrapOr: () => member } };
    }

    expect([pallet, storage, key]).toEqual([
      "parameters",
      "parameters",
      { fellowship: "AllowedProposers" },
    ]);
    return {
      result: {
        toJSON: () =>
          proposers && { fellowship: { allowedProposers: proposers } },
      },
    };
  },
}));
vi.mock("../newProposalQuickStart/common/signingTip", empty);
vi.mock("../newProposalButton/previousButton", empty);
vi.mock("../styled/errorInfoPanel", pass);
vi.mock("next-common/components/step", empty);
vi.mock("next-common/components/signerPopup/signerWithBalance", empty);
vi.mock("next-common/components/proposal/callTree", empty);
vi.mock("next-common/components/loading", empty);
vi.mock("next-common/components/estimatedGas", () => ({
  default: ({ getTxFunc }) => {
    estimate = getTxFunc;
    return null;
  },
}));
vi.mock("next-common/components/popup/label", empty);
vi.mock("next-common/lib/input/number", empty);
vi.mock("./preimageField", () => ({
  default: ({ preimageLength, setPreimageHash, setPreimageLength }) => (
    <button
      id="fill"
      value={preimageLength ?? ""}
      onClick={() => {
        setPreimageHash(hash);
        setPreimageLength("0023");
      }}
    />
  ),
}));
vi.mock("./blocknumberTips", empty);
vi.mock("next-common/components/tab", () => ({
  default: ({ setSelectedTabId }) => (
    <button id="at" onClick={() => setSelectedTabId("at")} />
  ),
}));
vi.mock("next-common/components/currencyInput", () => ({
  default: ({ value }) => <output>{value}</output>,
}));
vi.mock("next-common/components/popup/fields/commonDetailedTrack", () => ({
  default: (props) => {
    field = props;
    return null;
  },
}));
vi.mock("next-common/components/common/tx/txSubmissionButton", () => ({
  default: (props) => {
    submit = props;
    return null;
  },
  useTxSubmissionButton: (props) => {
    submit = props;
    return {
      component: <button id="confirm" onClick={() => props.onInBlock()} />,
      isLoading: false,
    };
  },
}));
vi.mock("next-common/lib/dynamic/popup", () => ({
  default: () => (props) => {
    cells = props.cells;
    return null;
  },
}));
vi.mock("next-common/lib/button/loadingPrimary", () => ({
  default: ({ onClick, disabled }) => (
    <button id="submit" disabled={disabled} onClick={onClick} />
  ),
}));
vi.mock(
  "next-common/components/preImages/createPreimagePopup/templates/newRemarkProposalPopup",
  () => ({
    useRemarkNotePreimageTx: () => ({
      encodedHash: hash,
      encodedLength: 23,
      notePreimageTx: note,
    }),
  }),
);
vi.mock(
  "next-common/components/preImages/createPreimagePopup/fields/useRemarkField",
  () => ({ default: () => ({ value: "remark" }) }),
);
vi.mock(
  "next-common/components/preImages/createPreimagePopup/fields/useReferendumIndexField",
  () => ({
    default: ({ defaultReferendumIndex = "34" }) => ({
      value: defaultReferendumIndex,
    }),
  }),
);
vi.mock(
  "next-common/components/preImages/createPreimagePopup/fields/useAddressComboField",
  () => ({ default: () => ({ value: "curator" }) }),
);
vi.mock(
  "next-common/components/treasury/childBounty/proposeCurator/useFeeAmount",
  () => ({ default: () => ({ getCheckedValue: () => "123" }) }),
);
vi.mock("next-common/utils/hooks/useSubAddressBalance", () => ({
  default: () => ({}),
}));
vi.mock("next-common/assets/imgs/icons/warning.svg", empty);
vi.mock("next-common/components/setting/styled", () => ({
  WarningMessage: "div",
}));

const hash = `0x${"42".repeat(32)}`;
const note = { method: "notePreimage" };
const push = vi.fn(),
  close = vi.fn(),
  dispatch = vi.fn();
const settings = {
  symbol: "DOT",
  decimals: 2,
  treasuryProposalTracks: [{ id: 2, max: 10 }],
};
const inline = { method: { toHex: () => "0x1234" } };
const api = {
  tx: {
    referenda: {
      submit: vi.fn(),
      cancel: vi.fn(() => inline),
      kill: vi.fn(() => ({ method: { toHex: () => "0x5678" } })),
    },
    fellowshipReferenda: {
      submit: vi.fn(() => "submitted"),
      placeDecisionDeposit: vi.fn(() => "deposit"),
    },
    fellowshipCore: {
      promote: vi.fn(() => inline),
      approve: vi.fn(() => inline),
    },
    fellowshipCollective: { vote: vi.fn(() => "vote") },
    utility: { batch: vi.fn() },
    ambassadorReferenda: { submit: vi.fn() },
    bounties: { proposeCurator: vi.fn(() => inline) },
  },
  query: {
    fellowshipReferenda: {
      referendumCount: async () => ({ toNumber: () => 81 }),
    },
  },
  consts: {
    referenda: { submissionDeposit: 100 },
    fellowshipReferenda: { submissionDeposit: 200 },
    ambassadorReferenda: { submissionDeposit: 300 },
  },
};
let root, container, chain, props, field, submit, estimate, cells, popupContent;

beforeEach(() => {
  vi.clearAllMocks();
  usePreimageLength.mockReset();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  field = submit = estimate = cells = popupContent = null;
  chain = "polkadot";
  signer = "me";
  memberRank = 3;
  proposers = null;
  const tracksDetail = [
    { id: 0, name: "root", origins: { system: "Root" }, minEnactmentPeriod: 7 },
    {
      id: 2,
      name: "wish_for_change",
      origins: { Origins: "WishForChange" },
      minEnactmentPeriod: 12,
    },
    {
      id: 3,
      name: "referendum_canceller",
      origins: { Origins: "ReferendumCanceller" },
      minEnactmentPeriod: 13,
    },
    {
      id: 4,
      name: "referendum_killer",
      origins: { Origins: "ReferendumKiller" },
      minEnactmentPeriod: 14,
    },
  ];
  const fellowshipTracksDetail = [
    {
      id: 3,
      name: "fellows",
      origin: "Fellows",
      origins: { FellowshipOrigins: "Fellows" },
      minEnactmentPeriod: 33,
    },
  ];
  const ambassadorTracksDetail = [
    {
      id: 6,
      name: "head_ambassadors",
      origins: { AmbassadorOrigins: "HeadAmbassadors" },
      minEnactmentPeriod: 43,
    },
  ];
  props = {
    tracksDetail,
    tracks: tracksDetail,
    fellowshipTracksDetail,
    fellowshipTracks: [{ id: 1, name: "members" }, ...fellowshipTracksDetail],
    ambassadorTracksDetail,
    ambassadorTracks: ambassadorTracksDetail,
  };
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

function render(view) {
  act(() =>
    root.render(<PageProvider pageProperties={{ props }}>{view}</PageProvider>),
  );
}

// Inject isolated templates in the quick start slot, or use the preimage buttons.
function renderProposal(view, section) {
  popupContent = view;
  render(
    section ? (
      <CollectivesProvider section={section}>
        <SubmitFellowshipProposalPopup />
      </CollectivesProvider>
    ) : (
      <SubmitProposalPopup />
    ),
  );
}

function checkEvents(button, pallet, path) {
  const event = (section, method, index) => ({
    event: { section, method, data: { toJSON: () => [index] } },
  });
  const unrelated = [
    event("other", "Submitted", 1),
    event(pallet, "Approved", 2),
  ];
  button.onInBlock({ events: unrelated });
  expect(push).not.toHaveBeenCalled();
  button.onInBlock({
    events: [
      ...unrelated,
      event(pallet, "Submitted", 0),
      event(pallet, "Submitted", 9),
    ],
  });
  expect(push).toHaveBeenCalledExactlyOnceWith(`${path}/0`);
}

function DirectContent(props) {
  submit = useNewProposalInnerPopupContent(props);
  return submit.component;
}

it("clears only automatic lengths and preserves edits when storage updates", () => {
  const track = { id: 0 };
  const show = (length) => {
    usePreimageLength.mockReturnValue(length);
    renderProposal(<DirectContent track={track} preimageHash={hash} />);
    return container.querySelector("#fill");
  };
  expect(show("23").value).toBe("23");
  expect.soft(show(undefined).value).toBe("");
  act(() => container.querySelector("#fill").click());
  expect(show("23").value).toBe("0023");
});

it("submits an existing OpenGov preimage with Root then explicit origins", () => {
  const origin = { custom: "explicit" };
  props.tracksDetail[1].origins = [origin, { other: 1 }];
  renderProposal(
    <DirectContent
      track={{ id: 0 }}
      preimageHash={hash}
      preimageLength="0023"
    />,
  );
  expect(submit.disabled).toBe(false);
  expect(container.querySelector("output").textContent).toBe("1");
  submit.getTxFunc();
  expect(api.tx.referenda.submit).toHaveBeenCalledExactlyOnceWith(
    { system: "Root" },
    { Lookup: { hash, len: 23 } },
    { after: 7 },
  );
  act(() => field.setTrackId(2));
  act(() => container.querySelector("#at").click());
  submit.getTxFunc();
  expect(api.tx.referenda.submit).toHaveBeenLastCalledWith(
    origin,
    { Lookup: { hash, len: 23 } },
    { at: 1555 },
  );
  checkEvents(submit, "referenda", "/referenda");
});

it.each([
  ["fellowship", "fellowshipReferenda", "2"],
  ["ambassador", "ambassadorReferenda", "3"],
])(
  "requires explicit direct %s origin and keeps its default delay",
  (section, pallet, deposit) => {
    const track = props[`${section}TracksDetail`][0];
    delete track.origins;
    const popup = (
      <NewFellowshipProposalInnerPopup
        track={track}
        preimageHash={hash}
        preimageLength="23"
      />
    );
    renderProposal(popup, section);
    expect(submit.disabled).toBe(true);
    expect(submit.getTxFunc()).toBeUndefined();
    expect(api.tx[pallet].submit).not.toHaveBeenCalled();
    expect(field.trackList).toEqual(props[`${section}TracksDetail`]);
    expect(container.querySelector("output").textContent).toBe(deposit);
    const origin = { custom: section };
    track.origins = origin;
    renderProposal(popup, section);
    submit.getTxFunc();
    expect(api.tx[pallet].submit).toHaveBeenCalledExactlyOnceWith(
      origin,
      { Lookup: { hash, len: 23 } },
      { after: 100 },
    );
    checkEvents(submit, pallet, `/${section}/referenda`);
  },
);

it.each([
  ["polkadot", undefined, 2, { Origins: "WishForChange" }, 12, "1"],
  ["kusama", undefined, 2, { Origins: "WishForChange" }, 12, "1"],
  ["bifrost", undefined, 0, { system: "Root" }, 7, "1"],
  ["collectives", "fellowship", 3, { FellowshipOrigins: "Fellows" }, 33, "2"],
  [
    "collectives",
    "ambassador",
    6,
    { AmbassadorOrigins: "HeadAmbassadors" },
    43,
    "3",
  ],
])(
  "preserves quick start on %s / %s",
  (network, section, id, origin, after, deposit) => {
    chain = network;
    const pallet = section ? `${section}Referenda` : "referenda";
    renderProposal(
      section ? (
        <NewRemarkReferendumInnerPopup />
      ) : (
        <NewRemarkReferendumInnerPopupContent />
      ),
      section,
    );
    expect(field.trackId).toBe(id);
    expect(container.querySelector("output").textContent).toBe(deposit);
    act(() => container.querySelector("#submit").click());
    const [preimage, referendum] = cells;
    expect(preimage.preimageExists).toBe(true);
    expect(preimage.label).toBe("Signing to create a preimage");
    expect(preimage.getTxFunc()).toBe(note);
    preimage.onInBlock();
    expect(dispatch.mock.calls).toEqual([["Preimage created"], ["refresh"]]);
    expect(referendum.label).toBe("Signing to submit a OpenGov referendum");
    referendum.getTxFunc();
    expect(api.tx[pallet].submit).toHaveBeenCalledExactlyOnceWith(
      origin,
      { Lookup: { hash, len: 23 } },
      { after },
    );
    referendum.onSubmitted();
    expect(close).toHaveBeenCalledOnce();
    checkEvents(
      referendum,
      pallet,
      section ? `/${section}/referenda` : "/referenda",
    );
  },
);

it("keeps retired tracks out of the selector and blocks a historical deep link", () => {
  const retired = props.tracksDetail[1];
  retired.isActive = false;
  renderProposal(
    <DirectContent track={retired} preimageHash={hash} preimageLength="23" />,
  );

  expect(field.trackList.map(({ id }) => id)).toEqual([0, 3, 4]);
  expect(props.tracksDetail).toContain(retired);
  expect(container.textContent).toContain("unavailable for new proposals");
  expect(submit.disabled).toBe(true);
  expect(estimate()).toBeUndefined();
  expect(api.tx.referenda.submit).not.toHaveBeenCalled();

  act(() => field.setTrackId(0));
  expect(submit.disabled).toBe(false);
});

it("checks runtime IDs for legacy page data before creating a preimage", () => {
  api.consts.referenda.tracks = [[0, {}], { id: 3, info: {} }];
  try {
    renderProposal(<NewRemarkReferendumInnerPopupContent />);
    expect(field.trackList.map(({ id }) => id)).toEqual([0, 3]);
    expect(container.querySelector("#submit").disabled).toBe(true);
    click("submit");
    expect(cells).toBeNull();
  } finally {
    delete api.consts.referenda.tracks;
  }
});

it.each([undefined, [], {}, { Origins: null }, "Root"])(
  "does not infer Root with origins %j",
  (origins) => {
    const track = props.tracksDetail[0];
    track.origins = origins;
    renderProposal(
      <DirectContent track={track} preimageHash={hash} preimageLength="23" />,
    );
    expect(submit.disabled).toBe(true);
    expect(container.textContent).toContain(
      "origin for this track is unavailable",
    );
    expect(submit.getTxFunc()).toBeUndefined();
    expect(api.tx.referenda.submit).not.toHaveBeenCalled();
  },
);

it("preserves a structured Signed origin without deriving it from the track name", () => {
  const track = props.tracksDetail[1];
  const origin = { system: { Signed: "0x" + "11".repeat(32) } };
  track.origins = origin;
  renderProposal(
    <DirectContent track={track} preimageHash={hash} preimageLength="23" />,
  );
  submit.getTxFunc();
  expect(api.tx.referenda.submit.mock.calls[0][0]).toEqual(origin);
});

it("blocks Quick Start before signing either step without a configured origin", () => {
  delete props.tracksDetail[1].origins;
  renderProposal(<NewRemarkReferendumInnerPopupContent />);
  expect(container.querySelector("#submit").disabled).toBe(true);
  click("submit");
  expect(cells).toBeNull();
});

it("blocks an auto-selected retired curator track", () => {
  props.tracksDetail[1].isActive = false;
  render(<Bounty />);
  expect(submit.disabled).toBe(true);
  expect(submit.getTxFunc()).toBeUndefined();
  expect(api.tx.bounties.proposeCurator).not.toHaveBeenCalled();
});

it("keeps summary tracks only as selector fallback when details are absent", () => {
  props.tracksDetail = null;
  renderProposal(<DirectContent />);
  expect(field.trackList).toEqual(props.tracks);
  expect(submit.disabled).toBe(true);
});

it("updates the estimate and submission when the preimage step supplies a new lookup", () => {
  const track = props.tracksDetail[0];
  renderProposal(<DirectContent track={track} preimageHash={hash} />);
  expect(submit.disabled).toBe(true);
  const nextHash = `0x${"31".repeat(32)}`;
  renderProposal(
    <DirectContent track={track} preimageHash={nextHash} preimageLength={57} />,
  );
  expect(submit.disabled).toBe(false);
  expect(estimate).toBe(submit.getTxFunc);
  estimate();
  expect(api.tx.referenda.submit).toHaveBeenCalledExactlyOnceWith(
    { system: "Root" },
    { Lookup: { hash: nextHash, len: 57 } },
    { after: 7 },
  );
});

it("keeps standalone preimage checks independent of a proposal", () => {
  render(<InsufficientBalanceTips preimageOnly byteLength={23} />);
  expect(container.textContent).toContain("0.5 DOT");
  expect(container.textContent).not.toContain("Submission Deposit");
});

it("requires strictly more than the combined deposits", () => {
  renderProposal(<InsufficientBalanceTips byteLength={23} />);
  expect(container.textContent).toContain("not enough");
  renderProposal(<InsufficientBalanceTips submissionOnly byteLength={23} />);
  expect(container.textContent).toContain("is enough");
});

it("blocks an unavailable rank origin before a Fellowship member action", async () => {
  props.fellowshipTracksDetail[0].isActive = false;
  renderProposal(
    <MemberSubmitButton
      who="member"
      rank={4}
      action="promote"
      trackName="Fellows"
    />,
    "fellowship",
  );
  expect(submit.disabled).toBe(true);
  await submit.getTxFunc();
  expect(api.tx.fellowshipCore.promote).not.toHaveBeenCalled();
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("loads explicit rank origins on pages without Fellowship track details", async () => {
  const tracks = props.fellowshipTracksDetail;
  delete props.fellowshipTracksDetail;
  backendApi.fetch.mockResolvedValueOnce({ result: tracks });
  await act(async () => {
    renderProposal(
      <MemberSubmitButton
        who="member"
        rank={4}
        action="approve"
        trackName="Fellows"
      />,
      "fellowship",
    );
  });
  expect(backendApi.fetch).toHaveBeenCalledExactlyOnceWith("fellowship/tracks");
  expect(submit.disabled).toBe(false);
  await submit.getTxFunc();
  expect(api.tx.fellowshipReferenda.submit).toHaveBeenCalledOnce();
});

it.each(["promote", "approve"])(
  "keeps Fellowship %s inline with the optional deposit and vote",
  async (action) => {
    renderProposal(
      <MemberSubmitButton
        who="member"
        rank={4}
        action={action}
        trackName="Fellows"
        enactment={{ after: 100 }}
        checkDecisionDeposit
        checkVoteAye
      />,
      "fellowship",
    );
    await submit.getTxFunc();
    expect(api.tx.fellowshipCore[action]).toHaveBeenCalledExactlyOnceWith(
      "member",
      4,
    );
    expect(api.tx.fellowshipReferenda.submit).toHaveBeenCalledExactlyOnceWith(
      { FellowshipOrigins: "Fellows" },
      { Inline: "0x1234" },
      { after: 100 },
    );
    expect(
      api.tx.fellowshipReferenda.placeDecisionDeposit,
    ).toHaveBeenCalledExactlyOnceWith(81);
    expect(api.tx.fellowshipCollective.vote).toHaveBeenCalledExactlyOnceWith(
      81,
      true,
    );
    expect(api.tx.utility.batch).toHaveBeenCalledExactlyOnceWith([
      "submitted",
      "deposit",
      "vote",
    ]);
    checkEvents(submit, "fellowshipReferenda", "/fellowship/referenda");
  },
);

it("proposes a curator inline on the auto-selected OpenGov track", () => {
  render(<Bounty />);
  expect(field.trackId).toBe(2);
  submit.getTxFunc();
  expect(api.tx.bounties.proposeCurator).toHaveBeenCalledExactlyOnceWith(
    81,
    "curator",
    "123",
  );
  expect(api.tx.referenda.submit).toHaveBeenCalledExactlyOnceWith(
    { Origins: "WishForChange" },
    { Inline: "0x1234" },
    { after: 12 },
  );
  checkEvents(submit, "referenda", "/referenda");
});

describe.each([
  {
    action: "cancel",
    Popup: Cancel,
    QuickStart: CancelReferendumInnerPopupContent,
    origin: "ReferendumCanceller",
    encoded: "0x1234",
    after: 13,
  },
  {
    action: "kill",
    Popup: Kill,
    QuickStart: KillReferendumInnerPopupContent,
    origin: "ReferendumKiller",
    encoded: "0x5678",
    after: 14,
  },
])(
  "referenda.$action",
  ({ action, Popup, QuickStart, origin, encoded, after }) => {
    async function checkSubmission(index) {
      expect(estimate).toBe(submit.getTxFunc);
      await submit.getTxFunc();
      expect(api.tx.referenda[action]).toHaveBeenCalledExactlyOnceWith(index);
      const other = action === "kill" ? "cancel" : "kill";
      expect(api.tx.referenda[other]).not.toHaveBeenCalled();
      expect(api.tx.referenda.submit).toHaveBeenCalledExactlyOnceWith(
        { Origins: origin },
        { Inline: encoded },
        { after },
      );
      checkEvents(submit, "referenda", "/referenda");
    }

    it("does not build the inline action without explicit origins", async () => {
      props.tracksDetail.forEach((track) => delete track.origins);
      renderProposal(<QuickStart />);
      expect(submit.disabled).toBe(true);
      await submit.getTxFunc();
      expect(api.tx.referenda[action]).not.toHaveBeenCalled();
      expect(api.tx.referenda.submit).not.toHaveBeenCalled();
    });

    it("submits the matching inline call from referendum #0", async () => {
      render(<Popup referendumIndex={0} />);
      await checkSubmission(0);
    });

    it("submits the matching inline call from Quick Start", async () => {
      renderProposal(<QuickStart />);
      await checkSubmission("34");
    });

    it("keeps the action when the user selects Root and a specific block", async () => {
      render(<Popup referendumIndex={82} />);
      act(() => field.setTrackId(0));
      act(() => container.querySelector("#at").click());
      await estimate();
      expect(api.tx.referenda[action]).toHaveBeenCalledExactlyOnceWith(82);
      expect(api.tx.referenda.submit).toHaveBeenCalledExactlyOnceWith(
        { system: "Root" },
        { Inline: encoded },
        { at: 1555 },
      );
    });
  },
);

function click(id) {
  act(() => container.querySelector(`#${id}`).click());
}

describe.each(["new", "existing"])("%s preimage entry", (entry) => {
  it.each([
    ["opengov", "referenda", "/referenda", 7, "1"],
    ["fellowship", "fellowshipReferenda", "/fellowship/referenda", 100, "2"],
    ["ambassador", "ambassadorReferenda", "/ambassador/referenda", 100, "3"],
  ])(
    "carries the selected track and preimage through %s",
    (section, pallet, path, after, deposit) => {
      const openGov = section === "opengov";
      const origin = openGov ? { system: "Root" } : { custom: section };
      props.period = openGov
        ? props.tracksDetail[0]
        : props[`${section}TracksDetail`][0];
      if (!openGov) {
        chain = "collectives";
        props.period.origins = [origin, { ignored: true }];
      }
      renderProposal(null, openGov ? undefined : section);
      click(entry);
      if (entry === "new") {
        expect(container.querySelector("#fill")).toBeNull();
        click(openGov ? "confirm" : "created");
      } else {
        expect(submit.disabled).toBe(true);
        click("fill");
      }
      expect(field.trackId).toBe(props.period.id);
      expect(container.querySelector("output").textContent).toBe(deposit);
      expect(submit.disabled).toBe(false);
      expect(estimate).toBe(submit.getTxFunc);
      submit.getTxFunc();
      expect(api.tx[pallet].submit).toHaveBeenCalledExactlyOnceWith(
        origin,
        { Lookup: { hash, len: 23 } },
        { after },
      );
      checkEvents(submit, pallet, path);
    },
  );
});

it("allows a listed non-member to submit but not vote and revokes on signer or list change", async () => {
  chain = "collectives";
  memberRank = null;
  proposers = ["me"];
  const proposal = (vote = false) =>
    renderProposal(
      <MemberSubmitButton
        who="member"
        rank={1}
        action="approve"
        trackName="Fellows"
        checkVoteAye={vote}
      />,
      "fellowship",
    );

  proposal();
  expect(submit.disabled).toBe(false);
  await submit.getTxFunc();
  expect(api.tx.fellowshipReferenda.submit).toHaveBeenCalledOnce();

  proposal(true);
  expect(submit.disabled).toBe(true);
  expect(await submit.getTxFunc()).toBeUndefined();
  expect(api.tx.fellowshipCollective.vote).not.toHaveBeenCalled();

  signer = "someone else";
  proposal();
  expect(submit.disabled).toBe(true);
  signer = "me";
  proposers = [];
  proposal();
  expect(submit.disabled).toBe(true);
  memberRank = 2;
  proposers = null;
  proposal();
  expect(submit.disabled).toBe(true);
  memberRank = 3;
  proposal();
  expect(submit.disabled).toBe(false);
});

it("checks the proposer list for Fellowship remarks without restricting Ambassador remarks", () => {
  chain = "collectives";
  memberRank = null;
  renderProposal(<NewRemarkReferendumInnerPopup />, "fellowship");
  expect(container.querySelector("#submit").disabled).toBe(true);

  proposers = ["me"];
  renderProposal(<NewRemarkReferendumInnerPopup />, "fellowship");
  expect(container.querySelector("#submit").disabled).toBe(false);

  proposers = [];
  render(null);
  renderProposal(<NewRemarkReferendumInnerPopup />, "ambassador");
  expect(container.querySelector("#submit").disabled).toBe(false);
});
