<div align="center">
  <img src="frontend/public/favicon.svg" alt="APEX GRID logo" width="88" />
  <h1>APEX GRID</h1>
  <p><strong>Formula 1 Prediction Intelligence &amp; F1 Academy</strong></p>
  <p>Predict the race. Understand the strategy. Explore the engineering.</p>
  <a href="https://apex-grid-six.vercel.app/"><strong>Live application</strong></a> · <a href="https://apex-grid-backend.onrender.com/docs">API documentation</a> · <a href="https://apex-grid-backend.onrender.com/api/health">API health</a>

  ![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white&labelColor=17191e) ![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white) ![FastAPI](https://img.shields.io/badge/FastAPI-Python-009688?logo=fastapi&logoColor=white) ![scikit--learn](https://img.shields.io/badge/ML-scikit--learn-F7931E?logo=scikitlearn&logoColor=white) ![XGBoost](https://img.shields.io/badge/Model-XGBoost-E10600) ![Vercel](https://img.shields.io/badge/Frontend-Vercel-000000?logo=vercel) ![Render](https://img.shields.io/badge/Backend-Render-46E3B7?logo=render&logoColor=black)
</div>

---

## Contents

[Overview](#overview) · [Features](#features) · [Architecture](#system-architecture) · [ML pipeline](#machine-learning-pipeline) · [Dataset](#dataset-and-input-format) · [Getting started](#getting-started) · [API](#api-reference) · [Deployment](#deployment) · [Testing](#testing-and-troubleshooting) · [Limitations](#limitations-and-roadmap)

## Overview

APEX GRID is a full-stack academic motorsport analytics project that combines historical Formula 1 data, machine learning regression, race-result visualization and beginner-friendly motorsport education. It estimates finishing positions from information available before a race, converts the estimates into a ranked classification, and calculates projected driver and constructor points. The F1 Academy explains the concepts behind those results.

The project addresses two related needs: making predictive motorsport analytics approachable and helping new fans understand how Formula 1 works. It is a learning and experimentation platform, not an official Formula 1 timing or forecasting service.

## Features

| Module | Functionality | Backend required? |
| --- | --- | --- |
| Overview | Dataset upload, model selection and entry points to predictions | For new predictions |
| Race Prediction | Season/round filters, predicted podium, ranked results and CSV export | No for saved demo; yes for new predictions |
| Championship | Projected driver and constructor points and cumulative points charts | No for saved demo; yes for new simulation |
| Model Lab | Linear Regression, MLP Regressor and XGBoost; evaluation and Excel export | Yes |
| Data Explorer | Dataset dimensions, schema and validation | Yes for uploaded data |
| Learn F1 | Nine lessons, searchable glossary, flag reference, points reference, quiz, interactive tyres and car explorer | No |
| Team | Project team information | No |

The responsive interface uses a black-and-red racing visual identity, F1 photography, readable educational cards and a custom APEX GRID favicon.

### Two ways to explore

- **Saved offline demo:** use the bundled 2024 round 14 prediction outputs for Linear Regression and MLP, representing a 20-driver input race. These are saved estimates, not fresh inference or actual race results. No offline XGBoost output is bundled.
- **Live ML mode:** upload a CSV/XLSX input, validate it, choose a model and request a new prediction or championship simulation from FastAPI.

## System architecture

```mermaid
flowchart LR
    U["User / browser"] --> F["React + Vite frontend (Vercel)"]
    F -->|"HTTPS / multipart upload"| A["FastAPI backend (Render)"]
    A --> V["Input validation"]
    V --> P["scikit-learn preprocessing"]
    D[("Historical CSV")] --> P
    P --> M["Regression model"]
    M --> R["Race ranking and points"]
    R -->|"JSON / XLSX"| F
    F --> C["Podium, charts and standings"]
    S["Bundled saved predictions"] --> F
    L["F1 Academy content"] --> F
```

The frontend and API are deployed independently. APEX GRID does not require a separate database in its current implementation: historical training records are read from a repository CSV, and the saved offline results are bundled in the frontend. Browser requests are restricted by the API CORS configuration; CORS itself is not authentication.

### Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, Vite 5, CSS, Recharts, Framer Motion, Lucide React |
| API | Python, FastAPI, Uvicorn, python-multipart |
| Data | pandas, NumPy, openpyxl |
| Machine learning | scikit-learn, XGBoost |
| Hosting | Vercel (frontend), Render (backend) |
| Version control | Git, GitHub |

## Machine learning pipeline

### Prediction workflow

```mermaid
flowchart TD
    A["Upload race CSV or XLSX"] --> B["Read file and normalize column names"]
    B --> C{"Required fields valid?"}
    C -->|No| E["Return validation error"]
    C -->|Yes| D["Load bundled historical data"]
    D --> F["Keep races before earliest requested season and round"]
    F --> G{"At least 30 historical rows and valid target?"}
    G -->|No| E
    G -->|Yes| H["Scale numeric features and one-hot encode categories"]
    H --> I{"Selected model"}
    I --> J["Linear Regression"]
    I --> K["MLP Regressor"]
    I --> L["XGBoost Regressor"]
    J --> M["Predict finishing-position scores"]
    K --> M
    L --> M
    M --> N["Clip and round scores; rank within each season and round"]
    N --> O["Assign Grand Prix points"]
    O --> P["Return predicted order, charts and export options"]
```

The backend trains on demand; the bundled offline predictions are not serialized versions of the current estimators. The live pipeline uses a conservative pre-race feature allowlist to avoid directly feeding current-race outcome fields or post-race standings into the model.

| Model | Implementation | Role |
| --- | --- | --- |
| Linear Regression | `LinearRegression()` | Interpretable baseline for numerical regression |
| MLP Regressor | Hidden layers (96, 48), ReLU, early stopping, seed 42 | Learns nonlinear relationships |
| XGBoost Regressor | 300 estimators, depth 5, learning rate 0.035, seed 42 | Gradient-boosted tree ensemble |

Numeric inputs (`season`, `round`, `grid`) use `StandardScaler`. Categorical inputs (`driver`, `constructor`) use `OneHotEncoder(handle_unknown="ignore")`. A scikit-learn pipeline fits preprocessing and the selected estimator together.

The target, `podium`, is treated by the implementation as an ordinal finishing position, not a yes/no podium label. Predictions are numerical scores; smaller scores rank higher. Scores are clipped to the number of drivers in the input race and rounded to three decimals before ranking. Equal scores are resolved by input order.

### Time-aware model evaluation

```mermaid
flowchart LR
    A["Historical upload with podium target"] --> B{"Multiple seasons?"}
    B -->|Yes| C["Train on earlier seasons"]
    B -->|Yes| D["Hold out latest season"]
    B -->|No| E["Train on earlier rounds"]
    B -->|No| F["Hold out later rounds"]
    C --> G["Fit preprocessing and model"]
    E --> G
    D --> H["Predict holdout scores"]
    F --> H
    G --> H
    H --> I["Compare scores against actual ordinal targets"]
    I --> J["MAE / RMSE / R²"]
```

| Metric | Interpretation |
| --- | --- |
| MAE | Average absolute error in finishing-position units; lower is better |
| RMSE | Root mean squared error; penalizes larger misses more heavily |
| R² | Fit relative to a mean-target baseline; can be negative |

Evaluation requires labeled historical data and at least two races (or multiple seasons). Metrics are calculated from numerical predictions, not ranked classification accuracy. No fixed accuracy claim is made because results depend on the data, split and model.

### Championship simulation

```mermaid
flowchart TD
    A["Ranked predictions for uploaded races"] --> B["Assign points to each position"]
    B --> C["Sum points by driver"]
    B --> D["Sum points by constructor"]
    C --> E["Sort driver standings"]
    D --> F["Sort constructor standings"]
    E --> G["Championship view"]
    F --> G
    G --> H["Season filter and cumulative points chart"]
```

Standard full-distance Grand Prix points used by the app:

| Finish | P1 | P2 | P3 | P4 | P5 | P6 | P7 | P8 | P9 | P10 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Points | 25 | 18 | 15 | 12 | 10 | 8 | 6 | 4 | 2 | 1 |

Positions beyond P10 receive zero points. The raw simulation API aggregates all submitted rows; the frontend provides season-specific views. Submit complete race fields and interpret a one-race demo as a points preview, not a full championship forecast.

## Dataset and input format

Historical data is supplied in [`data/df_f1.csv`](data/df_f1.csv). The frontend bundled summary describes 10,779 records, 78 fields and seasons 1983–2022; use `/api/demo` to obtain the actual deployed dataset statistics.

### Required input columns

| Column | Type | Meaning |
| --- | --- | --- |
| `season` | Positive integer | Championship year |
| `round` | Positive integer | Race number within the season |
| `driver` | Nonempty string | Consistent historical driver identifier |
| `constructor` | Nonempty string | Consistent historical constructor identifier |
| `grid` | Nonnegative integer | Starting grid position (zero accepted by validator) |
| `podium` | Positive ordinal integer | Finishing-position target; required for training/evaluation, not inference |

Example input (illustrative subset only; use the full driver field for meaningful race results):

```csv
season,round,driver,constructor,grid
2024,14,leclerc,ferrari,1
2024,14,perez,red_bull,2
2024,14,hamilton,mercedes,3
```

Validation rejects missing required fields, incomplete values, invalid numeric identifiers, empty driver/constructor identifiers and duplicate drivers within a race. Extra columns can be present but do not enter the current model. Keep identifiers consistent with the historical CSV. The original prediction spreadsheets are represented by saved outputs in `frontend/src/savedRace.js`.

## F1 Academy

The educational section provides nine independent lessons and 36 key concepts:

| Lesson | Subject |
| --- | --- |
| 01 | F1 fundamentals |
| 02 | Race weekend and qualifying |
| 03 | Points and championships |
| 04 | Flags and safety |
| 05 | Race strategy |
| 06 | Tyres and pit stops |
| 07 | Car technology |
| 08 | Circuits and conditions |
| 09 | F1 data and predictions |

Users can search racing terms, navigate lessons, explore car components and tyre choices, and complete a beginner knowledge check. Rules are explained at a general level; consult the [FIA regulations](https://www.fia.com/regulations) for the relevant season.

## Project structure

```text
apex-grid/
├── backend/
│   ├── main.py              # API, validation, training, evaluation and export
│   └── requirements.txt     # Python dependencies
├── data/
│   └── df_f1.csv            # Historical training data
├── frontend/
│   ├── public/
│   │   ├── favicon.svg      # Project identity
│   │   └── images/          # Existing local visual assets
│   ├── src/
│   │   ├── main.jsx         # Dashboard and F1 Academy
│   │   ├── savedRace.js     # Bundled offline predictions
│   │   └── styles.css       # Styling and responsive layouts
│   ├── .env.example         # API URL configuration
│   ├── index.html
│   ├── package.json
│   └── package-lock.json
├── .gitignore
└── README.md
```

## Getting started

### Prerequisites

- Git
- Python 3.12 recommended (the deployed service uses 3.12.12)
- Node.js 20 or 22 and npm recommended

```bash
git clone https://github.com/Ankur-akr/apex-grid.git
cd apex-grid
```

### 1. Start the backend

From the repository root:

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:

```powershell
# Windows PowerShell
.\.venv\Scripts\Activate.ps1
```

```bash
# macOS / Linux / Git Bash on Windows (adjust path for OS)
source .venv/bin/activate
# Git Bash on Windows: source .venv/Scripts/activate
```

```bash
pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8000
```

Backend: <http://localhost:8000> · API docs: <http://localhost:8000/docs>

### 2. Start the frontend

Open a second terminal at the repository root:

```bash
cd frontend
npm ci
npm run dev
```

Open <http://localhost:5173>. The local frontend defaults to `http://localhost:8000`; for a custom backend copy `.env.example` to `.env.local` and set:

```dotenv
VITE_API_URL=http://localhost:8000
```

Restart Vite after changing the environment file. For the offline demo and learning content, only the frontend is required.

## API reference

Production base URL: `https://apex-grid-backend.onrender.com`

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Returns API status and dataset filename |
| GET | `/api/demo` | Historical dataset metadata and column names |
| POST | `/api/validate` | Validate uploaded race or historical data |
| POST | `/api/predict?model=linear` | Generate new ranked predictions |
| POST | `/api/simulate?model=mlp` | Generate predictions and aggregate standings |
| POST | `/api/evaluate?model=xgboost` | Evaluate labeled historical upload |
| POST | `/api/export?model=linear` | Return an XLSX prediction workbook |

POST endpoints accept `multipart/form-data` with a `file` field. Model names are `linear`, `mlp`, and `xgboost` (default where supported: `xgboost`). Use CSV or XLSX. Input errors are returned as HTTP 400 with an explanatory detail.

```bash
curl https://apex-grid-backend.onrender.com/api/health
curl https://apex-grid-backend.onrender.com/api/demo
curl -F "file=@predict-race.csv" "https://apex-grid-backend.onrender.com/api/predict?model=linear"
curl -F "file=@predict-race.csv" "https://apex-grid-backend.onrender.com/api/export?model=mlp" -o predictions.xlsx
```

Replace `predict-race.csv` with the path to your own valid input file. On Windows PowerShell use `curl.exe` if `curl` resolves to a PowerShell alias.

### Request/response sequence

```mermaid
sequenceDiagram
    actor User
    participant UI as Vercel frontend
    participant API as Render API
    participant CSV as Historical CSV
    User->>UI: Upload race dataset
    UI->>API: POST /api/validate
    API-->>UI: Validation metadata or error
    User->>UI: Select model and run
    UI->>API: POST /api/predict?model=linear
    API->>CSV: Read earlier historical races
    CSV-->>API: Training records
    Note over API: Fit model, predict, rank, score
    API-->>UI: JSON predictions
    UI-->>User: Podium, classification and points
```

## Deployment

| Service | Production URL |
| --- | --- |
| Frontend (Vercel) | [apex-grid-six.vercel.app](https://apex-grid-six.vercel.app/) |
| Backend (Render) | [apex-grid-backend.onrender.com](https://apex-grid-backend.onrender.com/) |
| Interactive API docs | [Swagger UI](https://apex-grid-backend.onrender.com/docs) |
| Health endpoint | [/api/health](https://apex-grid-backend.onrender.com/api/health) |

Both services use the `main` branch. The production frontend deployment was reported READY and the Render backend live when the configuration was last checked; individual prediction requests still require functional verification.

### Render backend settings

| Setting | Value |
| --- | --- |
| Runtime | Python |
| Root directory | Repository root (leave blank) |
| Region / plan | Singapore / Free |
| Build command | `pip install -r backend/requirements.txt` |
| Start command | `uvicorn main:app --app-dir backend --host 0.0.0.0 --port $PORT` |
| Recommended HTTP health-check path | `/api/health` |

Keep the repository root as the working directory so the sibling `data/` folder remains available.

```dotenv
PYTHON_VERSION=3.12.12
CORS_ORIGINS=https://apex-grid-six.vercel.app,http://localhost:5173,http://127.0.0.1:5173
OMP_NUM_THREADS=1
OPENBLAS_NUM_THREADS=1
MKL_NUM_THREADS=1
NUMEXPR_NUM_THREADS=1
```

### Vercel frontend settings

Use the React/Vite frontend directory as the build root for a fresh setup, with `npm run build` and `dist` as the build output. The existing Vercel project is already configured to build successfully. Set this production environment variable and rebuild:

```dotenv
VITE_API_URL=https://apex-grid-backend.onrender.com
```

Vite embeds public `VITE_` values at build time. Never store secrets in these variables. Backend CORS origins must match the frontend origin exactly, without a trailing slash.

## Testing and troubleshooting

```bash
# From backend/
python -m compileall main.py
# From frontend/
npm run build
```

These commands check syntax/build output and do not substitute for functional testing.

Manual smoke test:

- [ ] Open the hosted frontend; confirm the backend health indicator.
- [ ] Open `/api/health` and `/api/demo`; verify dataset availability.
- [ ] Try the saved offline demo and switch between Linear Regression and MLP.
- [ ] Upload a valid race file and run each live model individually.
- [ ] Check that each race has unique consecutive ranks and appropriate points.
- [ ] Test multiple race rounds and season filters.
- [ ] Evaluate labeled historical data and verify numerical metrics.
- [ ] Download CSV and XLSX output and compare with the displayed results.
- [ ] Test F1 Academy, glossary search, car explorer and mobile navigation.

| Symptom | What to check |
| --- | --- |
| Backend offline | Render service status, cold start, network and health endpoint |
| Failed to fetch | HTTPS API URL, frontend rebuild, browser CORS errors and allowed origin |
| HTTP 400 | Required columns, data types, duplicate drivers, ordinal target, earlier training rows |
| Training timeout or memory error | Render logs, model complexity, concurrent requests and compute limits |
| Incorrect championship totals | Complete uploaded race field, season filters and scoring assumptions |

Render Free services can sleep during inactivity, and on-demand model training may exceed free-tier CPU/memory limits. A healthy API response is not proof that every model can complete training within the hosting limits.

## Limitations and roadmap

**Current limitations:**

- Predictions are estimates based on a limited five-feature model, not live telemetry or calibrated win probabilities.
- Historical coverage, target semantics and dataset provenance should be verified for academic evaluation. The current model excludes potentially leaky standings and outcome fields, but this is not a complete feature-provenance audit.
- Historical/sprint/shortened-race scoring and official tie-break rules are not fully reproduced.
- Model fitting occurs on request, and the public API does not currently implement an application-level authentication, upload-size limit or persistent model cache.
- The saved demo is a single race and is not directly comparable to a newly trained model without reproducing the original training configuration.
- External photographs depend on availability of their sources.

**Future improvements:**

- [ ] Versioned, pre-trained models and reproducible experiments.
- [ ] Additional verified pre-race circuit, weather, qualifying and performance features.
- [ ] Rolling-origin validation, ranking metrics and uncertainty estimates.
- [ ] Season-specific sporting regulations and complete championship scenarios.
- [ ] Upload limits, request throttling, automated regression tests and monitoring.
- [ ] More efficient inference and improved mobile accessibility.

## Credits and disclaimer

Developed as an academic Formula 1 analytics and learning project. See the in-app Team page and [repository contributors](https://github.com/Ankur-akr/apex-grid/graphs/contributors) for project contributions. Photographs are attributed in the interface where displayed; retain source credits and verify individual asset licenses before redistribution.

APEX GRID is an independent educational project and is not affiliated with Formula 1, the FIA or any racing team. Formula 1 names, team marks and imagery belong to their respective owners. Results should not be interpreted as official classifications or guaranteed outcomes.

---

<div align="center">
  <strong>APEX GRID — Where motorsport meets machine learning.</strong><br/>
  <a href="https://apex-grid-six.vercel.app/">Explore the application</a> · <a href="https://github.com/Ankur-akr/apex-grid/issues">Report an issue</a>
</div>
