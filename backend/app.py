"""VITALS backend — cardiovascular risk prediction API."""
import json
import logging
import os
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from flask import Flask, jsonify, request
from flask_cors import CORS

HERE = Path(__file__).resolve().parent
log = logging.getLogger("vitals")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

app = Flask(__name__)
CORS(app)

MODEL = joblib.load(HERE / "model.joblib")
META = json.loads((HERE / "model_metadata.json").read_text())
FEATURES = META["features"]
THRESHOLD = META["threshold"]
TIERS = META["risk_tiers"]
MAPPING = META["input_mapping"]

# name -> (min, max, required, default)
FIELDS = {
    "age":               (18, 100, True,  None),
    "gender":            (0, 1,    True,  None),   # 1 male, 0 female
    "bmi":               (12, 70,  True,  None),
    "blood_pressure":    (70, 250, True,  None),   # systolic, mmHg
    "diastolic":         (40, 150, False, None),   # mmHg; estimated from systolic if absent
    "cholesterol":       (80, 500, False, 180),    # total, mg/dL
    "glucose":           (40, 500, False, 90),     # fasting, mg/dL
    "smoking_status":    (0, 2,    False, 0),      # 0 never, 1 former, 2 current
    "physical_activity": (0, 4,    False, 2),      # 0 sedentary … 4 very active
    "alcohol_intake":    (0, 2,    False, 0),      # 0 none, 1 moderate, 2 high
}
INTEGER_FIELDS = {"gender", "smoking_status", "physical_activity", "alcohol_intake"}

TIER_STYLE = {
    "Low Risk": ("Healthy", "green"),
    "Moderate Risk": ("At Risk", "orange"),
    "High Risk": ("High Risk", "red"),
}


class ValidationError(Exception):
    def __init__(self, fields):
        super().__init__("Invalid input")
        self.fields = fields


def parse(payload):
    if not isinstance(payload, dict):
        raise ValidationError({"_": "Request body must be a JSON object."})
    out, errors = {}, {}
    for name, (lo, hi, required, default) in FIELDS.items():
        raw = payload.get(name)
        if raw is None or raw == "":
            if required:
                errors[name] = "Required."
            else:
                out[name] = default
            continue
        try:
            val = float(raw)
        except (TypeError, ValueError):
            errors[name] = "Must be a number."
            continue
        if not np.isfinite(val) or not lo <= val <= hi:
            errors[name] = f"Must be between {lo} and {hi}."
            continue
        if name in INTEGER_FIELDS:
            if val != int(val):
                errors[name] = "Must be a whole number."
                continue
            val = int(val)
        out[name] = val
    if not errors and out["diastolic"] is not None and out["diastolic"] >= out["blood_pressure"]:
        errors["diastolic"] = "Must be lower than systolic blood pressure."
    if errors:
        raise ValidationError(errors)
    return out


def level(value, cuts):
    """Map a mg/dL lab value onto the dataset's 1/2/3 category scale."""
    return 1 + int(value >= cuts[0]) + int(value >= cuts[1])


def to_features(v):
    diastolic = v["diastolic"]
    if diastolic is None:
        fit = MAPPING["diastolic_from_systolic"]
        diastolic = float(np.clip(round(fit["slope"] * v["blood_pressure"] + fit["intercept"]), 40,
                                  v["blood_pressure"] - 10))
    row = {
        "age": v["age"], "male": v["gender"], "bmi": v["bmi"],
        "ap_hi": v["blood_pressure"], "ap_lo": diastolic,
        "pulse_pressure": v["blood_pressure"] - diastolic,
        "chol_level": level(v["cholesterol"], MAPPING["cholesterol_cuts_mg_dl"]),
        "gluc_level": level(v["glucose"], MAPPING["glucose_cuts_mg_dl"]),
        "smoker": int(v["smoking_status"] == 2),
        "alcohol": int(v["alcohol_intake"] >= 1),
        "active": int(v["physical_activity"] >= 2),
    }
    return row, diastolic


def what_if(row):
    """Counterfactuals: how much would risk change if one modifiable factor were healthy?"""
    scenarios = []
    if row["ap_hi"] > 120 or row["ap_lo"] > 80:
        hi, lo = min(row["ap_hi"], 120), min(row["ap_lo"], 80)
        scenarios.append(("blood_pressure", "Blood pressure at 120/80",
                          {"ap_hi": hi, "ap_lo": lo, "pulse_pressure": hi - lo}))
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


@app.get("/")
def home():
    return "VITALS Backend running 🚀"


@app.get("/health")
def health():
    return jsonify(status="ok", model=META["model_type"], trained_at=META["trained_at"])


@app.get("/metadata")
def metadata():
    resp = jsonify(META)
    resp.headers["Cache-Control"] = "public, max-age=3600"
    return resp


@app.post("/predict")
def predict():
    try:
        values = parse(request.get_json(silent=True))
    except ValidationError as e:
        return jsonify(error="Invalid input", fields=e.fields), 400

    row, diastolic = to_features(values)
    scenarios = what_if(row)
    rows = [row] + [{**row, **changes} for _, _, changes in scenarios]
    probs = MODEL.predict_proba(pd.DataFrame(rows, columns=FEATURES))[:, 1]
    prob = float(probs[0])

    tier = next(t for t in TIERS if t["min"] <= prob < t["max"] or t is TIERS[-1])
    classification, color = TIER_STYLE[tier["name"]]
    factors = sorted(
        ({"factor": key, "label": label, "risk_if_changed": float(p), "delta": float(p - prob)}
         for (key, label, _), p in zip(scenarios, probs[1:])),
        key=lambda f: f["delta"],
    )

    return jsonify(
        probability=prob,
        risk_level=tier["name"],
        classification=classification,
        risk_color=color,
        above_threshold=prob >= THRESHOLD,
        threshold=THRESHOLD,
        tier_observed_rate=tier["observed_disease_rate"],
        factors=factors,
        inputs_used={**values, "diastolic": diastolic, "diastolic_estimated": values["diastolic"] is None},
    )


@app.errorhandler(Exception)
def on_error(e):
    code = getattr(e, "code", 500)
    if code == 500:
        log.exception("Unhandled error")
    return jsonify(error=getattr(e, "description", "Internal server error")), code


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5001)))
