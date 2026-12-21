const mongoose = require('mongoose');

const marketEventSchema = new mongoose.Schema({
  simulationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Simulation', required: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  demandMultiplier: { type: Number, default: 1.0 },
  costMultiplier: { type: Number, default: 1.0 },
  capacityMultiplier: { type: Number, default: 1.0 },
  remainingTicks: { type: Number, required: true },
  createdAtTick: { type: Number, required: true }
}, { timestamps: true });

module.exports = mongoose.model('MarketEvent', marketEventSchema);
