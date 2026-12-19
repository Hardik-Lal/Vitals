"""Loads the trained model and turns validated user input into a risk prediction.

Steps for one prediction:
  1. convert_to_model_features() — map what the user typed onto the model's inputs
  2. build_what_if_scenarios()   — copies of the patient with one habit made healthy
  3. predict_risk()              — score all of them in one batch and pick the risk tier
"""
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

MODEL_DIR = Path(__file__).resolve().parent / "trained_model"

MODEL = joblib.load(MODEL_DIR / "model.joblib")
METADATA = json.loads((MODEL_DIR / "model_metadata.json").read_text())

FEATURES = METADATA["features"]
THRESHOLD = METADATA["threshold"]
RISK_TIERS = METADATA["risk_tiers"]
INPUT_MAPPING = METADATA["input_mapping"]

TIER_LABELS = {
    "Low Risk": ("Healthy", "green"),
    "Moderate Risk": ("At Risk", "orange"),
    "High Risk": ("High Risk", "red"),
}


def lab_level(value, cut_offs):
    """Map a lab value in mg/dL onto the dataset's 1 / 2 / 3 scale (normal / above / well above)."""
    return 1 + int(value >= cut_offs[0]) + int(value >= cut_offs[1])


def estimate_diastolic(systolic):
    """Typical diastolic for a given systolic, learned from the training data."""
    fit = INPUT_MAPPING["diastolic_from_systolic"]
    return float(np.clip(round(fit["slope"] * systolic + fit["intercept"]), 40, systolic - 10))


def convert_to_model_features(values):
    """Turn validated user input into one row of model features. Returns (row, diastolic used)."""
    diastolic = values["diastolic"]
    if diastolic is None:
        diastolic = estimate_diastolic(values["blood_pressure"])

    row = {
        "age": values["age"],
        "male": values["gender"],
        "bmi": values["bmi"],
        "ap_hi": values["blood_pressure"],
        "ap_lo": diastolic,
        "pulse_pressure": values["blood_pressure"] - diastolic,
        "chol_level": lab_level(values["cholesterol"], INPUT_MAPPING["cholesterol_cuts_mg_dl"]),
        "gluc_level": lab_level(values["glucose"], INPUT_MAPPING["glucose_cuts_mg_dl"]),
        "smoker": int(values["smoking_status"] == 2),
        "alcohol": int(values["alcohol_intake"] >= 1),
        "active": int(values["physical_activity"] >= 2),
    }
    return row, diastolic


def build_what_if_scenarios(row):
    """For each unhealthy factor, a (key, label, changes) scenario where only that factor is healthy."""
    scenarios = []
    if row["ap_hi"] > 120 or row["ap_lo"] > 80:
        systolic, diastolic = min(row["ap_hi"], 120), min(row["ap_lo"], 80)
        scenarios.append(("blood_pressure", "Blood pressure at 120/80",
                          {"ap_hi": systolic, "ap_lo": diastolic, "pulse_pressure": systolic - diastolic}))
    if row["chol_level"] > 1:
        scenarios.append(("cholesterol", "Cholesterol below 200 mg/dL", {"chol_level": 1}))
    if row["gluc_level"] > 1:
        scenarios.append(("glucose", "Fasting glucose below 100 mg/dL", {"gluc_level": 1}))
    if row["bmi"] > 25:
        scenarios.append(("bmi", "BMI at 24.9", {"bmi": 24.9}))
    if not row["active"]:
        scenarios.append(("physical_activity", "Regular physical activity", {"active": 1}))
    if row["smoker"]:
        scenarios.append(("smoking_status", "Not smoking", {"smoker": 0}))
    if row["alcohol"]:
        scenarios.append(("alcohol_intake", "No alcohol", {"alcohol": 0}))
    return scenarios


def risk_tier_for(probability):
    for tier in RISK_TIERS:
        if tier["min"] <= probability < tier["max"]:
            return tier
    return RISK_TIERS[-1]


def predict_risk(values):
    """Full prediction for validated input: probability, tier, and what would lower the risk."""
    row, diastolic = convert_to_model_features(values)
    scenarios = build_what_if_scenarios(row)

    # Score the patient and every what-if scenario in a single model call.
    rows = [row] + [{**row, **changes} for _, _, changes in scenarios]
    probabilities = MODEL.predict_proba(pd.DataFrame(rows, columns=FEATURES))[:, 1]
    probability = float(probabilities[0])

    tier = risk_tier_for(probability)
    classification, color = TIER_LABELS[tier["name"]]
    factors = sorted(
        ({"factor": key, "label": label, "risk_if_changed": float(p), "delta": float(p - probability)}
         for (key, label, _), p in zip(scenarios, probabilities[1:])),
        key=lambda f: f["delta"],
    )

    return {
        "probability": probability,
        "risk_level": tier["name"],
        "classification": classification,
        "risk_color": color,
        "above_threshold": probability >= THRESHOLD,
        "threshold": THRESHOLD,
        "tier_observed_rate": tier["observed_disease_rate"],
        "factors": factors,
        "inputs_used": {**values, "diastolic": diastolic, "diastolic_estimated": values["diastolic"] is None},
    }
