const mongoose = require('mongoose');

const simulationSchema = new mongoose.Schema({
  companyName: { type: String, required: true, trim: true, default: 'Apex Ventures' },
  tickCount: { type: Number, default: 0 },
  cash: { type: Number, default: 100000 },
  pricePerUnit: { type: Number, default: 50 },
  productQuality: { type: Number, default: 1.0 },     // Improved by R&D
  brandAwareness: { type: Number, default: 1.0 },     // Improved by Marketing
  opsCapacity: { type: Number, default: 500 },        // Improved by Operations & Staffing
  status: { type: String, enum: ['active', 'bankrupt'], default: 'active' },

  // Player-allocated budgets per tick
  allocations: {
    rd: { type: Number, default: 5000, min: 0 },
    staffing: { type: Number, default: 10000, min: 0 },
    marketing: { type: Number, default: 5000, min: 0 },
    operations: { type: Number, default: 8000, min: 0 }
  },

  // Cached latest metrics for fast UI reads
  lastRevenue: { type: Number, default: 0 },
  lastProfit: { type: Number, default: 0 },
  runwayTicks: { type: Number, default: null },       // null = profitable / infinite
  activeEvents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'MarketEvent' }]
}, { timestamps: true });

module.exports = mongoose.model('Simulation', simulationSchema);
