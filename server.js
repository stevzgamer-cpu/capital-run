require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const apiRoutes = require('./routes/api');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  console.error('FATAL: MONGO_URI environment variable is not defined.');
  process.exit(1);
}

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Health check endpoint for Render & UptimeRobot
app.get('/health', async (req, res) => {
  const readyState = mongoose.connection.readyState; // 1 = connected
  if (readyState === 1) {
    try {
      await mongoose.connection.db.admin().ping();
      return res.status(200).json({ status: 'ok', db: 'connected', uptime: process.uptime() });
    } catch (err) {
      return res.status(503).json({ status: 'error', db: 'ping_failed', message: err.message });
    }
  }
  return res.status(503).json({ status: 'degraded', db: 'disconnected', readyState });
});

app.use('/api', apiRoutes);

// Fallback to frontend SPA
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

async function startServer() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB Atlas.');
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  }
}

startServer();
