import BigNumber from "bignumber.js";

// Raw cycle totals cannot be divided by one budget after an asset switch.
export function differentPaymentAssets(cycle) {
  if (!cycle?.paidByAsset) return false;

  const { registeredPaid, unRegisteredPaid } = cycle.paidByAsset;
  const values = [registeredPaid, unRegisteredPaid];
  const total = {
    unresolved: values.flatMap((v) => v.unresolved || []),
  };
  let different = total.unresolved.length > 0;

  for (const key of ["usdt", "hollar"]) {
    const sum = new BigNumber(registeredPaid[key]).plus(unRegisteredPaid[key]);
    total[key] = sum.toFixed();
    if (sum.gt(0) && key !== cycle.salaryConfig?.symbol?.toLowerCase()) {
      different = true;
    }
  }

  return different ? total : false;
}
