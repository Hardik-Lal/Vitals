# VITALS — Heart Disease Risk Checker

A web app that estimates a person's risk of cardiovascular (heart) disease from their vitals
and lifestyle, and explains what would lower it.

* **Frontend:** React + Vite + Tailwind, animations with Framer Motion, charts with Chart.js
* **Backend:** Python Flask API
* **Machine learning:** scikit-learn gradient boosting, trained on 68,490 real patients

> Educational project. Not a medical diagnosis.

---

## Folder structure

```
vitals-app/
├── backend/                     Python API that makes the predictions
│   ├── app.py                   API routes: /predict, /metadata, /health
│   ├── input_validation.py      Checks what the user sent, returns friendly errors
│   ├── risk_model.py            Loads the model, converts input, predicts, "what-if" advice
│   ├── trained_model/           The saved model + its test results (made by model_training)
│   └── tests/test_api.py        19 automated tests
│
├── model_training/              How the model was built
│   ├── train_model.py           Cleans data, compares 5 models, calibrates, tests, saves
│   └── data/                    Put cardio.csv here (see data/README.md)
│
├── frontend/src/                React website
│   ├── App.jsx                  Page switching (sidebar → page)
│   ├── pages/                   One file per sidebar page
│   ├── components/
│   │   ├── interactions/        The 9 animated interactions (named after each effect)
│   │   ├── risk-form/           Input fields of the risk form
│   │   ├── risk-result/         Result panel (gauge, advice)
│   │   ├── model-metrics/       Score cards, confusion matrix, feature importance
│   │   ├── common/              Card layout pieces and the risk gauge
│   │   └── layout/              Sidebar and top bar
│   ├── services/                Talking to the backend + saving history in the browser
│   ├── hooks/                   useModelInfo (loads model results once)
│   └── utils/                   Risk tiers & advice text, chart setup, CSV download
│
└── .github/workflows/ci.yml     Runs tests + build on every push / pull request
```

## Where is…? (quick code map)

| If someone asks about… | Open this file |
|---|---|
| **The API / the predict endpoint** | `backend/app.py` |
| How bad input is rejected | `backend/input_validation.py` |
| How a prediction is made | `backend/risk_model.py` → `predict_risk()` |
| "What would lower my risk" | `backend/risk_model.py` → `build_what_if_scenarios()` |
| Backend tests | `backend/tests/test_api.py` |
| **How the model was trained** | `model_training/train_model.py` → `main()` |
| Data cleaning (removing BP of 16,020 etc.) | `model_training/train_model.py` → `load_and_clean()` |
| Comparing models (LR, RF, XGBoost, …) | `model_training/train_model.py` → `candidates()` |
| Monotonic constraints | `model_training/train_model.py` → `MONOTONE` |
| Feature importance (SHAP) | `model_training/train_model.py` → `shap_importance()` |
| Model test results (accuracy, AUC…) | `backend/trained_model/model_metadata.json` |
| **The risk form** | `frontend/src/pages/RiskPredictPage.jsx` |
| The result panel | `frontend/src/components/risk-result/RiskResult.jsx` |
| The risk gauge | `frontend/src/components/common/RiskGauge.jsx` |
| Advice / recommendation text | `frontend/src/utils/riskHelpers.js` → `recommendations()` |
| Calling the backend | `frontend/src/services/backendApi.js` |
| Saved history (localStorage) | `frontend/src/services/historyStorage.js` |
| Dashboard / Trends / History / Reports / Model Metrics | `frontend/src/pages/<Name>Page.jsx` |
| Sidebar / navigation | `frontend/src/components/layout/Sidebar.jsx` |

### The 9 interactions → `frontend/src/components/interactions/`

| Interaction | File | Used on |
|---|---|---|
| Toggle squash | `ToggleSquash.jsx` | Risk Predict (units, save, BMI calculator), Trends |
| Button to progress | `ButtonToProgress.jsx` | "Analyze health risk" button |
| Hold to confirm | `HoldToConfirm.jsx` | History → "Hold to clear all" |
| Origin-aware menu | `OriginAwareMenu.jsx` | "Load example", History row "⋯", Reports "Export" |
| Magnetic button | `MagneticButton.jsx` | Dashboard → "New assessment" |
| Search expand | `SearchExpand.jsx` | History search (press `/`) |
| Tap pill glide | `TapPillGlide.jsx` | Sex / smoking / activity / alcohol, History filter |
| Velocity tilt | `VelocityTilt.jsx` | Stat cards on Dashboard, Trends, Model Metrics |
| Skeleton handoff | `SkeletonHandoff.jsx` | Any loading data (results, metrics) |

---

## How to run it

```bash
# 1. Backend (needs Python 3.12)
cd backend
uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -r requirements-dev.txt
.venv/bin/python app.py                 # → http://127.0.0.1:5001
.venv/bin/python -m pytest              # run the tests

# 2. Frontend (new terminal)
cd frontend
npm ci
VITE_API_URL=http://127.0.0.1:5001 npm run dev   # → http://localhost:5173/vitals-frontend/

# 3. (Optional) Retrain the model, after putting cardio.csv in model_training/data/
backend/.venv/bin/python model_training/train_model.py
```

Port 5001 is used because macOS AirPlay takes port 5000. `frontend/.env` points at the
deployed Render backend; the `VITE_API_URL=…` above overrides it for local work. On the free
Render plan the server sleeps when idle, so the app retries for up to ~75 s and shows
"Waking up the server…".

## API

| Method | Path | What it does |
|---|---|---|
| GET | `/health` | Is the server up, which model is loaded |
| GET | `/metadata` | Real test results, ROC/calibration curves, importance, model comparison |
| POST | `/predict` | Risk for one person (400 with a message per field if input is bad) |

`/predict` needs `age`, `gender` (1 male / 0 female), `bmi` and `blood_pressure` (systolic).
Optional: `diastolic`, `cholesterol`, `glucose` (mg/dL), `smoking_status` (0–2),
`physical_activity` (0–4) and `alcohol_intake` (0–2).

## The model in short

* **Data:** Cardiovascular Disease dataset, 70,000 patients. 68,490 remain after removing
  impossible records (e.g. a blood pressure of −150 or 16,020) and duplicates.
* **Choosing a model:** 5 models compared with 5-fold cross-validation. Gradient boosting with
  **monotonic constraints** was picked: it scores as well as the best, and risk can never go
  *down* when blood pressure, cholesterol, glucose, BMI, age, smoking or alcohol go *up*.
* **Calibration:** a predicted 70% really means about 70% of such patients had the disease.
* **Fair testing:** 15% of patients are held back and used only once, for the final scores.
* **Results on unseen patients:** accuracy 73.9%, ROC-AUC 0.803, precision 76.0%,
  recall 69.1%. Low / Moderate / High risk groups had 22% / 48% / 82% real disease rates.
* **Feature importance:** SHAP values, which give the same result every run. Blood pressure
  matters most, then age, cholesterol, BMI and activity.

### Why the first version was replaced

The first model merged six datasets about different diseases and filled missing columns with
random numbers (in one dataset, glucose was even calculated *from the answer*). It reported 83.5%
accuracy, but on real patients it scored only **54.9%**. The current model's 73.9% is honest and
close to the best this dataset allows.

**Known limitation:** smoking and alcohol were self-reported in this dataset and show almost no
effect in the model. The app says so and still gives advice about them.
