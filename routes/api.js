const express = require('express');
const router = express.Router();
const Simulation = require('../models/Simulation');
const Tick = require('../models/Tick');
const MarketEvent = require('../models/MarketEvent');
const { computeTick } = require('../engine/simEngine');

// POST /api/simulations — Create a new simulation
router.post('/simulations', async (req, res) => {
  try {
    const { companyName, pricePerUnit } = req.body;
    const sim = await Simulation.create({
      companyName: companyName || 'Apex Ventures',
      pricePerUnit: Number(pricePerUnit) || 50
    });
    res.status(201).json({ simulation: sim, ticks: [], activeEvents: [] });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/simulations — List recent simulations (for resuming)
router.get('/simulations', async (req, res) => {
  try {
    const sims = await Simulation.find().sort({ updatedAt: -1 }).limit(10);
    res.json(sims);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/simulations/:id — Load simulation, tick history, and active events
router.get('/simulations/:id', async (req, res) => {
  try {
    const sim = await Simulation.findById(req.params.id);
    if (!sim) return res.status(404).json({ error: 'Simulation not found' });

    const [ticks, activeEvents] = await Promise.all([
      Tick.find({ simulationId: sim._id }).sort({ tickNumber: -1 }).limit(24),
      MarketEvent.find({ simulationId: sim._id, remainingTicks: { $gt: 0 } })
    ]);

    res.json({ simulation: sim, ticks, activeEvents });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/simulations/:id/allocations — Update capital budgets & price
router.patch('/simulations/:id/allocations', async (req, res) => {
  try {
    const sim = await Simulation.findById(req.params.id);
    if (!sim) return res.status(404).json({ error: 'Simulation not found' });

    const { rd, staffing, marketing, operations, pricePerUnit } = req.body;
    if (rd !== undefined) sim.allocations.rd = Math.max(0, Number(rd));
    if (staffing !== undefined) sim.allocations.staffing = Math.max(0, Number(staffing));
    if (marketing !== undefined) sim.allocations.marketing = Math.max(0, Number(marketing));
    if (operations !== undefined) sim.allocations.operations = Math.max(0, Number(operations));
    if (pricePerUnit !== undefined) sim.pricePerUnit = Math.max(10, Number(pricePerUnit));

    await sim.save();
    res.json({ simulation: sim });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/simulations/:id/tick — Advance the simulation by 1 tick
router.post('/simulations/:id/tick', async (req, res) => {
  try {
    const sim = await Simulation.findById(req.params.id);
    if (!sim) return res.status(404).json({ error: 'Simulation not found' });
    if (sim.status === 'bankrupt') {
      return res.status(400).json({ error: 'Company is bankrupt. Start a new simulation.' });
    }

    // Fetch active events before computing this tick
    const activeEvents = await MarketEvent.find({
      simulationId: sim._id,
      remainingTicks: { $gt: 0 }
    });

    const result = computeTick(sim, activeEvents);

    // Decrement remaining ticks on existing events
    await MarketEvent.updateMany(
      { simulationId: sim._id, remainingTicks: { $gt: 0 } },
      { $inc: { remainingTicks: -1 } }
    );

    // Trigger new deterministic market event if due
    let triggeredEventTitle = null;
    if (result.newEventSpec) {
      const ev = await MarketEvent.create({
        simulationId: sim._id,
        title: result.newEventSpec.title,
        description: result.newEventSpec.description,
        demandMultiplier: result.newEventSpec.demandMultiplier,
        costMultiplier: result.newEventSpec.costMultiplier,
        capacityMultiplier: result.newEventSpec.capacityMultiplier,
        remainingTicks: result.newEventSpec.duration,
        createdAtTick: result.tickNumber
      });
      triggeredEventTitle = ev.title;
    }

    // Record tick snapshot
    const tick = await Tick.create({
      simulationId: sim._id,
      tickNumber: result.tickNumber,
      demand: result.demand,
      unitsSold: result.unitsSold,
      revenue: result.revenue,
      totalCosts: result.totalCosts,
      netProfit: result.netProfit,
      endingCash: result.endingCash,
      runwayTicks: result.runwayTicks,
      allocations: { ...sim.allocations.toObject() },
      triggeredEventTitle
    });

    // Update simulation state
    sim.tickCount = result.tickNumber;
    sim.cash = result.endingCash;
    sim.productQuality = result.newQuality;
    sim.brandAwareness = result.newAwareness;
    sim.opsCapacity = result.newCapacity;
    sim.lastRevenue = result.revenue;
    sim.lastProfit = result.netProfit;
    sim.runwayTicks = result.runwayTicks;
    if (sim.cash <= 0) sim.status = 'bankrupt';

    const currentEvents = await MarketEvent.find({
      simulationId: sim._id,
      remainingTicks: { $gt: 0 }
    });
    sim.activeEvents = currentEvents.map(e => e._id);
    await sim.save();

    const ticks = await Tick.find({ simulationId: sim._id }).sort({ tickNumber: -1 }).limit(24);
    res.json({ simulation: sim, latestTick: tick, ticks, activeEvents: currentEvents });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
