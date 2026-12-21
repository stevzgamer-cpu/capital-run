// Pool of dynamic market events triggered deterministically by tick cadence
const EVENT_POOL = [
  {
    title: 'Viral Social Mention',
    description: 'An influencer featured your product. Demand surges temporarily.',
    demandMultiplier: 1.35,
    costMultiplier: 1.0,
    capacityMultiplier: 1.0,
    duration: 2
  },
  {
    title: 'Supply Chain Bottleneck',
    description: 'Regional shipping delays raise operating costs and limit throughput.',
    demandMultiplier: 1.0,
    costMultiplier: 1.15,
    capacityMultiplier: 0.8,
    duration: 3
  },
  {
    title: 'Competitor Price War',
    description: 'A rival slashed prices, pulling demand away from your brand.',
    demandMultiplier: 0.78,
    costMultiplier: 1.0,
    capacityMultiplier: 1.0,
    duration: 2
  },
  {
    title: 'Efficiency Breakthrough',
    description: 'Streamlined vendor contracts reduce your total cost base.',
    demandMultiplier: 1.0,
    costMultiplier: 0.88,
    capacityMultiplier: 1.1,
    duration: 3
  }
];

function computeTick(sim, activeEvents) {
  const nextTick = sim.tickCount + 1;
  const { rd, staffing, marketing, operations } = sim.allocations;

  // 1. Apply active event multipliers
  let demandMult = 1.0;
  let costMult = 1.0;
  let capMult = 1.0;

  for (const ev of activeEvents) {
    demandMult *= ev.demandMultiplier;
    costMult *= ev.costMultiplier;
    capMult *= ev.capacityMultiplier;
  }

  // 2. Grow internal multipliers with diminishing returns
  const newQuality = Number((sim.productQuality + (rd / 50000) * 0.15).toFixed(3));
  const newAwareness = Number((sim.brandAwareness * 0.92 + (marketing / 25000) * 0.35 + 0.08).toFixed(3));
  const newCapacity = Math.round(sim.opsCapacity * 0.9 + ((operations + staffing * 0.6) / 10000) * 180);

  // 3. Deterministic seasonal wave + demand formula
  const seasonalWave = 1 + 0.08 * Math.sin(nextTick * 0.7);
  const priceFactor = Math.max(0.4, 1.5 - sim.pricePerUnit / 100);
  const baseDemand = 320 * newQuality * newAwareness * priceFactor * seasonalWave * demandMult;
  const demand = Math.round(Math.max(20, baseDemand));

  // 4. Production cap & financials
  const effectiveCapacity = Math.round(newCapacity * capMult);
  const unitsSold = Math.min(demand, effectiveCapacity);
  const revenue = Math.round(unitsSold * sim.pricePerUnit);

  const fixedOverhead = 4000;
  const totalCosts = Math.round((rd + staffing + marketing + operations + fixedOverhead) * costMult);
  const netProfit = revenue - totalCosts;
  const endingCash = Math.round(sim.cash + netProfit);

  // 5. Cash runway (ticks remaining at current burn rate)
  const runwayTicks = netProfit < 0
    ? Number((Math.max(0, endingCash) / Math.abs(netProfit)).toFixed(1))
    : null; // null indicates profitable / sustainable

  // 6. Deterministic event trigger (every 3 ticks)
  let newEventSpec = null;
  if (nextTick % 3 === 0) {
    const idx = Math.floor(nextTick / 3 - 1) % EVENT_POOL.length;
    newEventSpec = EVENT_POOL[idx];
  }

  return {
    tickNumber: nextTick,
    demand,
    unitsSold,
    revenue,
    totalCosts,
    netProfit,
    endingCash,
    runwayTicks,
    newQuality,
    newAwareness,
    newCapacity,
    newEventSpec
  };
}

module.exports = { computeTick };
