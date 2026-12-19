# SupplyShield

**Supply Chain Risk Intelligence & Inventory Monitoring Platform**

SupplyShield helps businesses monitor inventory levels, evaluate supplier reliability, identify stockout risks, and generate intelligent reorder recommendations.

## Technology Stack

- **Frontend:** React.js (Vite), Tailwind CSS, Recharts, Axios
- **Backend:** Node.js, Express.js
- **Database:** MongoDB with Mongoose

## Project Structure

- `client/` — React + Vite frontend (`components`, `pages`, `services`, `assets`)
- `server/` — Node.js + Express backend (`config`, `models`, `controllers`, `routes`, `middleware`, `services`)

## Getting Started

### 1. Environment Variables

Copy the example environment files and update values as needed:

- `server/.env.example` → `server/.env`
- `client/.env.example` → `client/.env`

### 2. Run the Backend

```bash
cd server
npm install
npm run dev
```

Health check endpoint: `http://localhost:5000/api/v1/health`

### 3. Run the Frontend

```bash
cd client
npm install
npm run dev
```

Frontend app: `http://localhost:5173`
