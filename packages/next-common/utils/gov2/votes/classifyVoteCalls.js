function splitPart(call, balance) {
  return { ...call, vote: { balance, vote: { conviction: 0 } } };
}

export function classifyVoteCalls(calls) {
  const allAye = [];
  const allNay = [];
  const allAbstain = [];

  for (const call of calls) {
    if (call.isStandard) {
      const group = call.vote.vote.isAye ? allAye : allNay;
      group.push(call);
    } else if (call.isSplit || call.isSplitAbstain) {
      allAye.push(splitPart(call, call.vote.aye));
      allNay.push(splitPart(call, call.vote.nay));
      if (!call.isSplit) {
        allAbstain.push(splitPart(call, call.vote.abstain));
      }
    }
  }

  return { allAye, allNay, allAbstain };
}
