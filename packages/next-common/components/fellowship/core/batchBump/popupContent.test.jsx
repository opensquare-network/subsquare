// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, it, expect, vi } from "vitest";
import Popup from "next-common/components/fellowship/core/batchBump/popupContent";
import { createSendTxEventHandler } from "next-common/utils/sendTransaction/sendSubstrateTx";
const toast = vi.fn();
let props;
vi.mock("react-redux", () => ({ useDispatch: () => toast }));
vi.mock("next-common/context/api", () => ({
  useContextApi: () => ({
    tx: { core: { bump: (a) => a }, utility: { batch: (calls) => calls } },
  }),
}));
vi.mock("next-common/context/collectives/collectives", () => ({
  useCoreFellowshipPallet: () => "core",
}));
vi.mock("next-common/components/fellowship/core/batchBump/columns", () => ({
  rankColumn: null,
  memberColumn: null,
}));
vi.mock("next-common/components/dataList/selectableList", () => ({
  MapSelectableList: () => null,
}));
vi.mock("next-common/components/common/tx/txSubmissionButton", () => ({
  default: (p) => {
    props = p;
    return null;
  },
}));
vi.mock(
  "next-common/components/summary/newProposalQuickStart/common/advanceSettings",
  () => ({ default: () => null }),
);
vi.mock("next-common/components/estimatedGas", () => ({ default: () => null }));
vi.mock("next-common/store/reducers/toastSlice", () => ({
  newSuccessToast: (m) => m,
}));

let root;
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it.each([true, false])(
  "refreshes Fellowship members and only reports full success for a complete batch (interrupted=%s)",
  async (interrupted) => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("React", React);
    root = createRoot(document.createElement("div"));
    const refresh = vi.fn(),
      finalized = vi.fn();
    await act(async () =>
      root.render(
        <Popup
          expiredMembers={[{ address: "A" }, { address: "B" }]}
          onInBlock={refresh}
          onFinalized={finalized}
        />,
      ),
    );
    expect(props.getTxFunc()).toEqual(["A", "B"]);
    const notify = createSendTxEventHandler({
      ...props,
      onError: props.onTxError,
    });
    const events = [
      { event: { section: "system", method: "ExtrinsicSuccess", data: [] } },
    ];
    if (interrupted)
      events.unshift({
        event: {
          section: "utility",
          method: "BatchInterrupted",
          data: [1, { type: "Error" }],
        },
      });
    notify({ status: { isInBlock: true, asInBlock: "hash" }, events });
    expect(refresh).toHaveBeenCalledOnce();
    expect(toast).not.toHaveBeenCalled();
    notify({ status: { isFinalized: true }, events });
    expect(refresh).toHaveBeenCalledOnce();
    expect(finalized).toHaveBeenCalledTimes(interrupted ? 0 : 1);
    if (interrupted) expect(toast).not.toHaveBeenCalled();
    else expect(toast).toHaveBeenCalledWith("2 members demoted successfully");
  },
);
