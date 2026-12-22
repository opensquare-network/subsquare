const getMultisigsQuery = (address, page, pageSize) => `query MyQuery {
  multisigs(
    limit: ${pageSize}
    offset: ${(page - 1) * pageSize}
    signatory: "${address}"
  ) {
    total
    offset
    limit
    multisigs {
      address
      approvals
      call
      callHash
      callHex
      depositor
      signatories
      threshold
      when {
        index
        height
      }
      state {
        name
        args
      }
      updateAt {
        blockHeight
        eventIndex
        extrinsicIndex
      }
    }
  }
}`;

export const getMultisigsCountQuery = (address) => `query MyQuery {
  multisigs(
    signatory: "${address}"
    multisigState: APPROVING
    limit: 10
    offset: 0
  ) {
    total
  }
}`;

export const getMultisigAddressTotalQuery = (address) => `query MyQuery {
  multisigAddresses(
    signatory: ${JSON.stringify(address)}
    limit: 1
    offset: 0
  ) {
    total
  }
}`;

export const getMultisigAddressesQuery = (
  address,
  page,
  pageSize,
) => `query MyQuery {
  multisigAddresses(
    signatory: ${JSON.stringify(address)}
    limit: ${pageSize}
    offset: ${(page - 1) * pageSize}
  ) {
    total
    offset
    multisigAddresses {
      address
      threshold
      signatories
    }
  }
}`;

export const PROFILE_MULTISIGS_QUERY = `query GetProfileMultisigs($address: String!) {
  multisigAddress(account: $address) {
    signatories
    threshold
  }
  asMultisig: multisigs(
    account: $address
    limit: 10
    offset: 0
    multisigState: APPROVING
  ) {
    total
  }
  asSignatory: multisigs(
    signatory: $address
    limit: 10
    offset: 0
    multisigState: APPROVING
  ) {
    total
  }
}`;

export const ALL_MULTISIGS_QUERY = `query GetAllMultisigs(
  $account: String
  $signatory: String
  $limit: Int!
  $offset: Int!
) {
  multisigs(
    account: $account
    signatory: $signatory
    limit: $limit
    offset: $offset
  ) {
    total
    offset
    limit
    multisigs {
      address
      approvals
      call
      callHash
      callHex
      signatories
      threshold
      when {
        index
        height
      }
      state {
        name
        args
      }
      updateAt {
        blockHeight
        eventIndex
        extrinsicIndex
      }
    }
  }
}`;

export function normalizeProfileMultisigSummary(multisigAddress) {
  if (!multisigAddress) {
    return {
      badge: "",
      signatories: [],
      threshold: undefined,
    };
  }

  const signatories = multisigAddress.signatories || [];
  const threshold = multisigAddress.threshold;
  const badge =
    threshold && signatories.length > 0
      ? `${threshold}/${signatories.length}`
      : "";

  return {
    badge,
    signatories,
    threshold,
  };
}

export default getMultisigsQuery;
