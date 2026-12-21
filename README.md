# CapitalRun — Business Simulation Game

A full-stack tick-based business simulation built with Node.js, Express, MongoDB Atlas, and vanilla HTML/CSS/JS.

## Local Setup
1. Run `npm install`
2. Copy `.env.example` to `.env` and fill in your `MONGO_URI`
3. Run `npm start`
4. Open `http://localhost:3000`

## Deployment (GitHub -> Render -> MongoDB Atlas -> UptimeRobot)
1. **GitHub:** Push this folder to a repository (ensure `.env` is ignored).
2. **MongoDB Atlas:** Under **Network Access**, allow `0.0.0.0/0` (so Render can connect). Copy your connection string.
3. **Render:** Create a **Web Service** connected to your GitHub repo:
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Environment Variable: `MONGO_URI` = your Atlas connection string
4. **UptimeRobot:** Add an **HTTP(s)** monitor pointing to `https://<your-render-app>.onrender.com/health`.
