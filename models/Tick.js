const mongoose = require('mongoose');

const tickSchema = new mongoose.Schema({
  simulationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Simulation', required: true },
  tickNumber: { type: Number, required: true },
  demand: { type: Number, required: true },
  unitsSold: { type: Number, required: true },
  revenue: { type: Number, required: true },
  totalCosts: { type: Number, required: true },
  netProfit: { type: Number, required: true },
  endingCash: { type: Number, required: true },
  runwayTicks: { type: Number, default: null },
  allocations: {
    rd: Number,
    staffing: Number,
    marketing: Number,
    operations: Number
  },
  triggeredEventTitle: { type: String, default: null }
}, { timestamps: true });

tickSchema.index({ simulationId: 1, tickNumber: -1 });

module.exports = mongoose.model('Tick', tickSchema);
