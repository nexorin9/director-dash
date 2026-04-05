# DirectorDash - Hospital Director Management Cockpit

## Project Overview

Hospital Director Management Cockpit — integrates three data sources: HIS operational metrics, quality control system scores, and patient satisfaction surveys. Uses radar charts, trend charts, and anomaly markers to help hospital directors quickly identify problem departments, with drill-down and historical comparison support.

## Tech Stack

- Backend: Node.js/TypeScript + Express
- Frontend: TypeScript + ECharts 5
- Data: CSV lightweight import
- Deployment: Docker + single-page HTML

## Core Modules

1. Data Adapter Layer (src/data-adapter/) — reads HIS/quality/satisfaction CSV files
2. API Service Layer (src/api/) — Express REST API
3. Frontend Visualization Layer (web/) — ECharts radar charts + trend charts
4. CLI Tool Layer (cli/) — data import

## Features

### Implemented
- Multi-department radar chart comparison
- Indicator trend line charts (last 12 months)
- Intelligent anomaly marking for departments (±2σ detection)
- Department drill-down detail page
- Data import CLI tool
- Responsive large-screen layout (adapted for director's office display)
- Real-time clock and data refresh
- Department rankings (Business Volume TOP5 / Quality Improvement TOP5 / Satisfaction TOP5)

### Planned
- Multi-language internationalization support
- Scheduled automatic data synchronization
- Mobile terminal adaptation optimization
- WeChat/DingTalk enterprise integration

## Quick Start

### Prerequisites

- Node.js 18+
- npm 9+

### Installation & Startup

```bash
# 1. After cloning the project, enter the project directory
cd director-dash

# 2. Install dependencies
npm install

# 3. Configure environment variables (optional, uses built-in config by default)
cp .env.example .env

# 4. Start API service (development mode, hot reload)
npm run api:dev
# API service address: http://localhost:3000

# 5. Start frontend (another terminal window)
npm run web:dev
# Frontend access address: http://localhost:8080

# 6. Open browser to http://localhost:8080 to view the cockpit
```

### Data Import

```bash
# Import sample data (for demo)
npm run cli:import -- --his data/his-metrics.csv --quality data/quality-scores.csv --satisfaction data/satisfaction.csv

# View imported data summary
npm run cli:import -- --list

# Import custom CSV files
npm run cli:import -- --his /path/to/your/his-data.csv --quality /path/to/your/quality-data.csv --satisfaction /path/to/your/satisfaction-data.csv
```

### Docker Deployment

```bash
# Build and start all services
docker-compose up -d

# Access the application
# API: http://localhost:3000
# Frontend: http://localhost:8080
```

### API Health Check

```bash
curl http://localhost:3000/api/health
```

Expected response:
```json
{"status":"ok","service":"DirectorDash API","timestamp":"2026-04-05T00:00:00.000Z"}
```

## Data Format

See `data/METRICS_SPEC.md`

## API Endpoints

### Basic Info

| Item | Description |
|------|-------------|
| Base URL | `http://localhost:3000/api` |
| Response Format | JSON |
| Authentication | None (for local deployment) |

### Endpoint List

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health check |
| GET | `/departments` | Get all department list |
| GET | `/metrics/all` | Get all department aggregate metrics (with anomaly markers) |
| GET | `/departments/:name` | Get single department drill-down details |
| GET | `/alerts` | Get current anomaly department alert list |
| GET | `/trends/:department` | Get department historical trends (last 12 months) |
| GET | `/export` | Export all data as CSV |

### Endpoint Details

#### GET /health
Health check endpoint, returns service status.

```bash
curl http://localhost:3000/api/health
```

Response:
```json
{
  "status": "ok",
  "service": "DirectorDash API",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

#### GET /departments
Returns list of all department names.

```bash
curl http://localhost:3000/api/departments
```

Response:
```json
{
  "departments": [
    "Internal Medicine",
    "Surgery",
    "Pediatrics",
    "Obstetrics & Gynecology",
    "Orthopedics",
    "Neurology",
    "Ophthalmology",
    "Stomatology",
    "Emergency",
    "ICU"
  ]
}
```

#### GET /metrics/all
Returns aggregate metrics for all departments (business volume + quality + satisfaction), with anomaly markers.

```bash
curl http://localhost:3000/api/metrics/all
```

Response (excerpt):
```json
{
  "departments": [
    {
      "department": "Internal Medicine",
      "period": "2024-01",
      "his": {
        "outpatientVisits": 8500,
        "inpatientVisits": 320,
        "avgCost": 385.5,
        "avgStayDays": 8.2,
        "bedOccupancyRate": 92.3
      },
      "quality": {
        "medicalRecordScore": 88.5,
        "drugRatio": 32.1,
        "materialRatio": 12.3,
        "infectionRate": 0.8
      },
      "satisfaction": {
        "satisfactionScore": 86.2,
        "complaintRate": 0.5
      },
      "alerts": [
        { "indicator": "drugRatio", "level": "warning", "sigma": 2.1 }
      ]
    }
  ],
  "generatedAt": "2024-01-15T10:30:00.000Z"
}
```

#### GET /departments/:name
Get drill-down details for specified department, including aggregate metrics and historical trends.

```bash
curl http://localhost:3000/api/departments/Internal%20Medicine
```

Response:
```json
{
  "department": "Internal Medicine",
  "current": {
    "his": { "outpatientVisits": 8500, "inpatientVisits": 320, ... },
    "quality": { "medicalRecordScore": 88.5, ... },
    "satisfaction": { "satisfactionScore": 86.2, ... }
  },
  "history": [
    { "month": "2023-02", "his": {...}, "quality": {...}, "satisfaction": {...} },
    ...
  ]
}
```

#### GET /alerts
Returns list of current anomalous departments and anomalous indicators.

```bash
curl http://localhost:3000/api/alerts
```

Response:
```json
{
  "alerts": [
    {
      "department": "Internal Medicine",
      "indicator": "drugRatio",
      "value": 35.2,
      "threshold": 32.5,
      "sigma": 2.3,
      "level": "warning",
      "direction": "high"
    }
  ],
  "summary": {
    "total": 1,
    "warning": 1,
    "critical": 0
  }
}
```

#### GET /trends/:department
Get trend data for each indicator of specified department over the last 12 months.

```bash
curl "http://localhost:3000/api/trends/Internal%20Medicine"
```

Response:
```json
{
  "department": "Internal Medicine",
  "periods": [
    { "month": "2023-02", "his": {...}, "quality": {...}, "satisfaction": {...} },
    { "month": "2023-03", "his": {...}, "quality": {...}, "satisfaction": {...} },
    ...
  ]
}
```

#### GET /export
Export all data as CSV format download.

```bash
curl -O http://localhost:3000/api/export?format=csv
```

Detailed API documentation in `docs/API.md`

## Directory Structure

```
director-dash/
├── src/
│   ├── data-adapter/    # Data adapter layer
│   └── api/             # API service layer
├── web/                 # Frontend visualization
├── cli/                 # CLI tools
├── data/                # Data and configuration
├── docs/                # Documentation
└── ...
```

## License

MIT

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
