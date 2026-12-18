# VITALS — cardiovascular risk estimator

Flask API + React (Vite) dashboard that estimates the probability of cardiovascular
disease from vitals and lifestyle. Educational use only; not a medical device.

## Run locally

```bash
# Backend (Python 3.12 — scikit-learn 1.8 has no wheels for newer Pythons yet)
cd backend
uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -r requirements-dev.txt
.venv/bin/python app.py               # http://127.0.0.1:5001  (5000 is taken by macOS AirPlay)
.venv/bin/python -m pytest -q         # 19 tests: validation + medically sensible directions

# Frontend
cd frontend
npm ci
VITE_API_URL=http://127.0.0.1:5001 npm run dev   # http://localhost:5173/vitals-frontend/
```

The frontend retries for up to ~75 s when the hosted API is asleep (Render free tier) and
shows "Waking up the server…". CI (`.github/workflows/ci.yml`) runs the backend tests and the
frontend build on every push.

`frontend/.env` points `VITE_API_URL` at the deployed Render backend; the inline
variable above overrides it for local work.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness + model name |
| GET | `/metadata` | Real test metrics, ROC/calibration curves, importances, model comparison |
| POST | `/predict` | Risk for one person (400 with per-field errors on bad input) |

`/predict` body: `age`, `gender` (1 male / 0 female), `bmi`, `blood_pressure` (systolic) are
required; `diastolic`, `cholesterol`, `glucose` (mg/dL), `smoking_status` (0–2),
`physical_activity` (0–4), `alcohol_intake` (0–2) are optional. The response includes
`factors`: how much the risk would drop if each modifiable factor were in the healthy range.

## Model

Retrain with `backend/.venv/bin/python ml/train.py` (reads `../Minor Work/data/cardio.csv`,
writes `backend/model.joblib` + `backend/model_metadata.json`).

* **Data:** Cardiovascular Disease dataset, 70,000 patients, 68,490 after removing
  implausible records (e.g. BP of −150 or 16,020) and duplicates. Every model input was
  actually measured, so nothing is synthesised.
* **Selection:** 5 candidates compared by 5-fold CV on the training split. Histogram gradient
  boosting with **monotonic constraints** was chosen. It is within CV noise of the best AUC and
  guarantees risk never falls when BP, cholesterol, glucose, BMI, age, smoking or alcohol rise.
* **Calibration:** isotonic, so a predicted 70% means about 70% observed.
* **Threshold:** picked from out-of-fold predictions; the 15% test split is used once.
* **Feature importance:** mean |SHAP| (exact TreeSHAP) on 4,000 test patients, with inputs grouped
  as the user enters them (systolic + diastolic + pulse pressure = "Blood pressure"). It is
  computed on each of the 5 CV models, so the UI shows a ± spread. Permutation importance was
  dropped: the smaller features varied by about 30% between random seeds and correlated BP features
  masked each other.
* **Held-out test:** accuracy 73.9%, ROC-AUC 0.803, precision 76.0%, recall 69.1%,
  Brier 0.179. Low/Moderate/High tiers had 22% / 48% / 82% observed disease rates.

### Why the old model was replaced

The previous pipeline (`Minor Work/preprocess.py`) merged six datasets whose labels meant
different diseases and filled most clinical columns with random numbers. In the UCI heart data,
glucose was generated from the label itself. 70k of the 129k rows had glucose of 1–3. Its
reported 83.5% accuracy came largely from recognising which dataset a row came from. On real
patients with realistic lab values it scored **54.9% accuracy / 0.675 AUC**.

Known limitation: smoking and alcohol are self-reported in this dataset and show almost no
independent effect. The UI says so and still gives lifestyle advice.
