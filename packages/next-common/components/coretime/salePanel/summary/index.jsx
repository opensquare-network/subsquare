import SummaryLayout from "next-common/components/summary/layout/layout";
import { useContext } from "react";
import { SaleRefreshFailed } from "next-common/context/coretime/sale/useSalePolling";
import CurrentPrice from "./columns/currentPrice";
import AvailableCores from "./columns/availableCores";
import CurrentPhase from "./columns/currentPhase";
import TotalPeriod from "./columns/totalPeriod";
import Regions from "./columns/regions";

export default function CoretimeSaleSummary() {
  const refreshFailed = useContext(SaleRefreshFailed);
  return (
    <div>
      {refreshFailed && (
        <p role="status" className="mb-3 text14Medium text-orange500">
          Sale data may be out of date. Retrying automatically.
        </p>
      )}
      <SummaryLayout>
        <CurrentPrice />
        <AvailableCores />
        <CurrentPhase />
        <TotalPeriod />
        <Regions />
      </SummaryLayout>
    </div>
  );
}
