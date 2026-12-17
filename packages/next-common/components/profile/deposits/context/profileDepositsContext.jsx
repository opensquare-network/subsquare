import { createContext, useContext, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { usePathname } from "next/navigation";
import { isAddress } from "@polkadot/util-crypto";
import { useChainSettings } from "next-common/context/chain";
import { useContextApi } from "next-common/context/api";
import { useContextPapi } from "next-common/context/papi";
import { usePageProps } from "next-common/context/page";
import { isPolkadotAddress } from "next-common/utils/viewfuncs/isPolkadotAddress";
import { tryConvertToEvmAddress } from "next-common/utils/mixedChainUtil";
import { preImagesTriggerSelector } from "next-common/store/reducers/preImagesSlice";
import { getIdentityDepositData } from "next-common/hooks/useMyIdentityDeposit";
import useSubscribeIdentityDeposit from "next-common/hooks/account/deposit/fetch/identity";
import queryAddressReferendaDeposits from "next-common/hooks/account/deposit/referenda/deposits";
import { queryAddressDeposits as queryDemocracyAddressDeposits } from "next-common/hooks/account/deposit/useFetchMyDemocracyDeposits";
import { queryAddressDeposits as queryTreasuryProposalAddressDeposits } from "next-common/hooks/account/deposit/useFetchMyTreasuryDeposits/useFetchMyTreasuryProposalDeposits";
import { queryAddressDeposits as queryBountyAddressDeposits } from "next-common/hooks/account/deposit/useFetchMyTreasuryDeposits/useFetchMyTreasuryBountyDeposits";
import { queryAddressDeposits as queryTipAddressDeposits } from "next-common/hooks/account/deposit/useFetchMyTreasuryDeposits/useFetchMyTreasuryTipDeposits";
import queryAddressPreimageDeposits from "next-common/hooks/account/deposit/fetch/preimage";
import queryAddressPreimageDepositsPapi from "next-common/hooks/account/deposit/fetch/preimage/papi";
import useProfileDepositQuery, {
  DEPOSIT_QUERY_STATUS,
} from "./useProfileDepositQuery";
import { getProfileDepositsCount } from "./count";

const ProfileDepositsContext = createContext(null);

const EMPTY_REFERENDA_DEPOSITS = {
  submissionDeposits: [],
  decisionDeposits: [],
};

const EMPTY_TREASURY_DEPOSITS = {
  proposalDeposits: [],
  bountyBonds: [],
  bountyCuratorDeposits: [],
  tipDeposits: [],
};

const EMPTY_PREIMAGE_DEPOSITS = {
  items: [],
  total: 0,
};

const EMPTY_PROXY_DEPOSITS = {
  items: [],
  total: 0,
  balance: 0,
};

function getEmptyIdentityDeposits(address) {
  return getIdentityDepositData(address, "", null, null, null);
}

async function queryReferendaDeposits(api, address, pallet) {
  if (!api?.query?.[pallet]?.referendumInfoFor) {
    return EMPTY_REFERENDA_DEPOSITS;
  }
  return queryAddressReferendaDeposits(api, address, pallet);
}

async function queryTreasuryDeposits(api, address, { hasBounties, hasTips }) {
  const [proposalDeposits, bounties, tipDeposits] = await Promise.all([
    api?.query?.treasury?.proposals
      ? queryTreasuryProposalAddressDeposits(api, address)
      : [],
    hasBounties && api?.query?.bounties?.bounties
      ? queryBountyAddressDeposits(api, address)
      : { bonds: [], curatorDeposits: [] },
    hasTips && api?.query?.tips?.tips
      ? queryTipAddressDeposits(api, address)
      : [],
  ]);

  return {
    proposalDeposits,
    bountyBonds: bounties.bonds,
    bountyCuratorDeposits: bounties.curatorDeposits,
    tipDeposits,
  };
}

async function queryProxyDeposits(api, address) {
  if (!api?.query?.proxy?.proxies) {
    return EMPTY_PROXY_DEPOSITS;
  }
  const result = await api.query.proxy.proxies(address);
  const proxies = result?.toJSON?.() || [];
  const items = Array.isArray(proxies[0]) ? proxies[0] : [];
  return {
    items,
    total: items.length,
    balance: proxies[1] ?? 0,
  };
}

export function ProfileDepositsProvider({ address, children }) {
  const pathname = usePathname();
  const { id } = usePageProps();
  const api = useContextApi();
  const { api: papi, checkPallet } = useContextPapi();
  const { modules, enablePapi } = useChainSettings();
  const preimagesTrigger = useSelector(preImagesTriggerSelector);

  const maybeEvmAddress = tryConvertToEvmAddress(id);
  const active =
    !!pathname && pathname.startsWith(`/user/${maybeEvmAddress}/deposits`);

  const isPolkadotAddr = isPolkadotAddress(address);
  const hasDemocracyModule = !!(
    modules?.democracy && !modules?.democracy?.archived
  );
  const hasTreasuryBounties = !!modules?.treasury?.bounties;
  const hasTreasuryTips =
    !!modules?.treasury?.tips && !modules?.treasury?.tips?.archived;

  const referenda = useProfileDepositQuery({
    active,
    applicable: isPolkadotAddr && !!modules?.referenda,
    ready: !!api,
    fallback: EMPTY_REFERENDA_DEPOSITS,
    deps: [api, address],
    load: () => queryReferendaDeposits(api, address, "referenda"),
  });

  const fellowship = useProfileDepositQuery({
    active,
    applicable: isPolkadotAddr && !!modules?.fellowship,
    ready: !!api,
    fallback: EMPTY_REFERENDA_DEPOSITS,
    deps: [api, address],
    load: () => queryReferendaDeposits(api, address, "fellowshipReferenda"),
  });

  const democracy = useProfileDepositQuery({
    active,
    applicable: hasDemocracyModule && !!address && isAddress(address),
    ready: !!api,
    fallback: [],
    deps: [api, address, hasDemocracyModule],
    load: () => {
      if (!api?.query?.democracy?.depositOf) {
        return [];
      }
      return queryDemocracyAddressDeposits(api, address);
    },
  });

  const treasury = useProfileDepositQuery({
    active,
    applicable: !!address && !!modules?.treasury,
    ready: !!api,
    fallback: EMPTY_TREASURY_DEPOSITS,
    deps: [api, address, hasTreasuryBounties, hasTreasuryTips],
    load: () =>
      queryTreasuryDeposits(api, address, {
        hasBounties: hasTreasuryBounties,
        hasTips: hasTreasuryTips,
      }),
  });

  const preimage = useProfileDepositQuery({
    active,
    applicable: !!address,
    ready: enablePapi ? !!papi : !!api,
    fallback: EMPTY_PREIMAGE_DEPOSITS,
    deps: [address, enablePapi, papi, api, checkPallet, preimagesTrigger],
    load: async () => {
      let deposits;
      if (enablePapi) {
        if (!checkPallet("Preimage")) {
          return EMPTY_PREIMAGE_DEPOSITS;
        }
        deposits = await queryAddressPreimageDepositsPapi(papi, address);
      } else {
        if (!api?.query?.preimage) {
          return EMPTY_PREIMAGE_DEPOSITS;
        }
        deposits = await queryAddressPreimageDeposits(api, address);
      }
      return {
        items: deposits.slice(0, 10),
        total: deposits.length,
      };
    },
  });

  const proxy = useProfileDepositQuery({
    active,
    applicable: !!address && !!modules?.proxy,
    ready: !!api,
    fallback: EMPTY_PROXY_DEPOSITS,
    deps: [api, address],
    load: () => queryProxyDeposits(api, address),
  });

  const [identityStarted, setIdentityStarted] = useState(false);
  const [identityAttempt, setIdentityAttempt] = useState(0);
  useEffect(() => {
    if (active && address) {
      setIdentityStarted(true);
    }
  }, [active, address]);

  const identitySubscription = useSubscribeIdentityDeposit(
    identityStarted ? address : null,
    identityAttempt,
  );

  let identity;
  if (!identityStarted) {
    identity = {
      status: DEPOSIT_QUERY_STATUS.IDLE,
      data: null,
      error: null,
      retry: () => setIdentityAttempt((value) => value + 1),
    };
  } else if (!address) {
    identity = {
      status: DEPOSIT_QUERY_STATUS.SUCCESS,
      data: getEmptyIdentityDeposits(address),
      error: null,
      retry: () => setIdentityAttempt((value) => value + 1),
    };
  } else if (!api) {
    identity = {
      status: DEPOSIT_QUERY_STATUS.LOADING,
      data: null,
      error: null,
      retry: () => setIdentityAttempt((value) => value + 1),
    };
  } else if (!api.query?.identity?.identityOf || !api.query?.identity?.subsOf) {
    identity = {
      status: DEPOSIT_QUERY_STATUS.SUCCESS,
      data: getEmptyIdentityDeposits(address),
      error: null,
      retry: () => setIdentityAttempt((value) => value + 1),
    };
  } else if (identitySubscription.error) {
    identity = {
      status: DEPOSIT_QUERY_STATUS.ERROR,
      data: null,
      error: identitySubscription.error,
      retry: () => setIdentityAttempt((value) => value + 1),
    };
  } else if (identitySubscription.loading) {
    identity = {
      status: DEPOSIT_QUERY_STATUS.LOADING,
      data: null,
      error: null,
      retry: () => setIdentityAttempt((value) => value + 1),
    };
  } else {
    identity = {
      status: DEPOSIT_QUERY_STATUS.SUCCESS,
      data: getIdentityDepositData(
        address,
        identitySubscription.identityName,
        identitySubscription.identityDeposit,
        identitySubscription.subsDeposit,
        identitySubscription.subs,
      ),
      error: null,
      retry: () => setIdentityAttempt((value) => value + 1),
    };
  }

  const value = {
    address,
    referenda,
    fellowship,
    democracy,
    treasury,
    preimage,
    identity,
    proxy,
  };
  value.count = getProfileDepositsCount(value);

  return (
    <ProfileDepositsContext.Provider value={value}>
      {children}
    </ProfileDepositsContext.Provider>
  );
}

export function useProfileDeposits() {
  const context = useContext(ProfileDepositsContext);
  if (!context) {
    throw new Error(
      "useProfileDeposits must be used within ProfileDepositsProvider",
    );
  }
  return context;
}

export function useProfileDepositsCount() {
  return useProfileDeposits().count;
}
