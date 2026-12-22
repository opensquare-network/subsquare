import { isKusamaChain } from "next-common/utils/chain";
import { NeutralPanel } from "../../styled/containers/neutralPanel";
import Divider from "../../styled/layout/divider";
import CoretimeSalePanelChart from "./chart";
import CoretimeSaleSummary from "./summary";
import useCoretimeSale from "next-common/context/coretime/sale/provider";
import { CHAIN } from "next-common/utils/constants";
import CoretimePurchaseButton from "../purchase";

const isKusama = isKusamaChain(CHAIN);

export default function CoretimeSalePanel() {
  const coretimeSale = useCoretimeSale();

  const showChart = isKusama ? coretimeSale.id >= 4 : true;

  return (
    <NeutralPanel className="p-6 text-textPrimary">
      <div className="flex items-center justify-between gap-4">
        <h3 className="text16Bold">Coretime Sale #{coretimeSale.id}</h3>
        <CoretimePurchaseButton />
      </div>
      <Divider className="my-4" />
      <CoretimeSaleSummary />

      {showChart && (
        <>
          <hr className="border-dashed border-neutral300 mt-4" />
          <CoretimeSalePanelChart key={coretimeSale.id} className="mt-2" />
        </>
      )}
    </NeutralPanel>
  );
}
