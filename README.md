# APEX GRID

F1 Prediction Intelligence & Beginner Guide.

## Stack
- Frontend: React + Vite + Recharts + Framer Motion
- Backend: FastAPI + pandas + scikit-learn + XGBoost
- Models: Linear Regression, MLPRegressor, XGBRegressor

## Run backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

## Run frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend defaults to `http://localhost:8000` for the API. Set `VITE_API_URL` if the backend is deployed elsewhere.

## Dataset
`data/df_f1.csv` is the supplied historical dataset and is used as the demo training dataset. The model treats `podium` as the target and aligns inference columns by name.

## Important
For a production ML study, create a strict time-aware training/evaluation pipeline where all point/standing features are guaranteed to be pre-race snapshots. The app includes a visible leakage note because columns such as current points/standings can leak future information if constructed from post-race data.

## V3: frontend-only deployment and local testing
Use **Try offline demo** to explore illustrative sample results without an API. These are not trained-model outputs. To run real predictions locally, start both servers using the commands above, upload a validated CSV or XLSX, then select a model. For hosted deployment set `VITE_API_URL` to the HTTPS API origin before building the frontend and set the backend's `CORS_ORIGINS` to the comma-separated allowed frontend origins.

Required input fields: season, round, driver, constructor, grid. Use a complete driver field for each race. Evaluation additionally requires an ordinal finishing-position target called podium. The conservative model feature set uses only the five required fields. Predictions train on historical rows before the earliest requested race; early races may lack sufficient training data. Championship points use modern Grand Prix scoring, not historical regulations or sprint/tie-break rules. Validate the target definition against the dataset documentation before making scientific claims.

Run `npm run build` in frontend and `python -m compileall main.py` in backend before deployment. These checks do not replace integration testing.

## Deploy backend on Render

Create a Python Web Service from this repository, branch main. Keep Root Directory empty so the sibling data/ directory remains available. Build command: `pip install -r backend/requirements.txt`. Start command: `uvicorn main:app --app-dir backend --host 0.0.0.0 --port $PORT`. Health check path: `/api/health`. Set PYTHON_VERSION to 3.12.12 and CORS_ORIGINS to the actual HTTPS frontend origin (no trailing slash). Use one worker initially. The free tier can sleep and may not have sufficient resources for model training; test actual requests and review memory usage before relying on it. Set VITE_API_URL to the resulting HTTPS service origin in the existing frontend host's build environment and rebuild. Do not commit secrets.
