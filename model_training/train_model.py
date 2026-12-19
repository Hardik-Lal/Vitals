"""
VITALS — cardiovascular risk model training.

Why this replaces the old pipeline (Minor Work/preprocess.py + train_model.py):
  * The old merged dataset mixed 6 sources whose "target" meant different
    things (heart disease, diabetes, stroke, glucose>126, ...), and most
    clinical columns were synthesised from random noise — in the UCI heart
    data, glucose was even generated *from the label* (target * 30).
  * 70k of its 129k rows had glucose of 1–3 (a category code, not mg/dL),
    BP ranged from -150 to 16020, smoking had an unmapped code "4".
  * The model mostly learned to recognise which dataset a row came from.
    On real patients with realistic lab values it scored ~55% accuracy.

This script trains on ONE real, coherent dataset where every model input was
actually measured: the 70k-patient Cardiovascular Disease dataset (cardio.csv).
Model selection uses cross-validation on the training split only; the
decision threshold is picked from out-of-fold predictions; the test split is
touched exactly once, for the final report.

Usage:
    python model_training/train_model.py            (reads model_training/data/cardio.csv)
Writes backend/trained_model/model.joblib and backend/trained_model/model_metadata.json.
"""
import argparse
import json
import time
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.calibration import CalibratedClassifierCV, calibration_curve
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (accuracy_score, brier_score_loss, confusion_matrix, f1_score,
                             precision_score, recall_score, roc_auc_score, roc_curve)
from sklearn.model_selection import StratifiedKFold, cross_val_predict, cross_validate, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import SplineTransformer, StandardScaler
from sklearn.compose import ColumnTransformer

SEED = 42
ROOT = Path(__file__).resolve().parents[1]

FEATURES = ["age", "male", "bmi", "ap_hi", "ap_lo", "pulse_pressure",
            "chol_level", "gluc_level", "smoker", "alcohol", "active"]
# +1: risk may only rise with the feature, -1: only fall, 0: unconstrained.
MONOTONE = {"age": 1, "male": 0, "bmi": 1, "ap_hi": 1, "ap_lo": 1, "pulse_pressure": 1,
            "chol_level": 1, "gluc_level": 1, "smoker": 1, "alcohol": 1, "active": -1}

# Category cut-offs used to map lab values in mg/dL onto the dataset's 3 levels
# (1 normal, 2 above normal, 3 well above normal). Standard clinical bands.
CHOL_CUTS = [200, 240]   # <200 desirable, 200-239 borderline high, >=240 high
GLUC_CUTS = [100, 126]   # <100 normal, 100-125 prediabetes, >=126 diabetes range


def load_and_clean(path):
    raw = pd.read_csv(path, sep=None, engine="python")
    n_raw = len(raw)
    df = raw.drop(columns=["id"]).drop_duplicates()
    df = df.assign(
        age=df["age"] / 365.25,
        male=(df["gender"] == 2).astype(int),
        bmi=df["weight"] / (df["height"] / 100) ** 2,
    )
    ok = (df.ap_hi.between(80, 220) & df.ap_lo.between(40, 140) & (df.ap_lo < df.ap_hi)
          & df.height.between(130, 210) & df.weight.between(35, 200) & df.bmi.between(15, 60))
    df = df[ok].copy()
    df["pulse_pressure"] = df.ap_hi - df.ap_lo
    df = df.rename(columns={"cholesterol": "chol_level", "gluc": "gluc_level",
                            "smoke": "smoker", "alco": "alcohol"})
    return df[FEATURES], df["cardio"].astype(int), {"rows_raw": n_raw, "rows_clean": len(df),
                                                    "rows_removed": n_raw - len(df)}


def candidates():
    cst = [MONOTONE[f] for f in FEATURES]
    num = ["age", "bmi", "ap_hi", "ap_lo", "pulse_pressure"]
    rest = [f for f in FEATURES if f not in num]
    spline_lr = make_pipeline(
        ColumnTransformer([("s", SplineTransformer(n_knots=5, degree=3), num)], remainder="passthrough"),
        StandardScaler(), LogisticRegression(max_iter=2000, C=1.0))
    out = {
        "Logistic Regression": make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000)),
        "Spline Logistic Regression": spline_lr,
        "Random Forest": RandomForestClassifier(n_estimators=300, min_samples_leaf=40, max_features=0.5,
                                                n_jobs=-1, random_state=SEED),
        "Hist Gradient Boosting (monotonic)": HistGradientBoostingClassifier(
            learning_rate=0.05, max_iter=400, max_leaf_nodes=24, min_samples_leaf=80, l2_regularization=1.0,
            monotonic_cst=cst, early_stopping=True, validation_fraction=0.1, n_iter_no_change=30,
            random_state=SEED),
    }
    try:
        from xgboost import XGBClassifier
        out["XGBoost (monotonic)"] = XGBClassifier(
            n_estimators=500, learning_rate=0.03, max_depth=4, subsample=0.8, colsample_bytree=0.8,
            min_child_weight=20, reg_lambda=2.0, monotone_constraints=tuple(cst), n_jobs=-1,
            random_state=SEED, eval_metric="logloss")
    except ImportError:
        pass
    return out


# Model inputs grouped into what the user actually enters. SHAP values are additive,
# so a group's contribution is the sum of its members' per-patient values.
GROUPS = {"Blood pressure": ["ap_hi", "ap_lo", "pulse_pressure"], "Age": ["age"], "Cholesterol": ["chol_level"],
          "BMI": ["bmi"], "Physical activity": ["active"], "Sex": ["male"], "Glucose": ["gluc_level"],
          "Smoking": ["smoker"], "Alcohol": ["alcohol"]}


def shap_importance(model, X, n=4000):
    """Mean |SHAP| per input group, computed on every fold model of the calibrated ensemble.

    Unlike permutation importance, TreeSHAP is exact and deterministic for a given model,
    and it splits credit fairly among correlated features (systolic/diastolic/pulse pressure)
    instead of letting them mask each other. The std across fold models shows stability.
    """
    import shap
    sample = X.sample(min(n, len(X)), random_state=SEED)
    folds = []
    for cc in model.calibrated_classifiers_:
        sv = shap.TreeExplainer(cc.estimator).shap_values(sample)
        sv = sv[1] if isinstance(sv, list) else sv
        folds.append(pd.DataFrame(sv, columns=FEATURES, index=sample.index))
    out = []
    for g, cols in GROUPS.items():
        contrib = [f[cols].sum(axis=1) for f in folds]
        vals = np.array([c.abs().mean() for c in contrib])
        # Direction: does a higher value of the group's main input push risk up or down?
        r = np.corrcoef(sample[cols[0]], contrib[0])[0, 1] if sample[cols[0]].nunique() > 1 else 0.0
        r = 0.0 if np.isnan(r) or vals.mean() < 0.01 else r
        out.append({"group": g, "features": cols, "importance": float(vals.mean()), "std": float(vals.std()),
                    "direction": "raises risk" if r > 0.1 else "lowers risk" if r < -0.1 else "little effect"})
    return sorted(out, key=lambda r: -r["importance"])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default=str(ROOT / "model_training" / "data" / "cardio.csv"))
    ap.add_argument("--out", default=str(ROOT / "backend" / "trained_model"))
    args = ap.parse_args()

    X, y, data_info = load_and_clean(args.data)
    print(f"Clean dataset: {data_info}  prevalence={y.mean():.3f}")
    X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.15, stratify=y, random_state=SEED)
    cv = StratifiedKFold(5, shuffle=True, random_state=SEED)

    # 1. Model selection by 5-fold CV on the training split only.
    comparison = []
    for name, est in candidates().items():
        t = time.time()
        s = cross_validate(est, X_tr, y_tr, cv=cv, scoring=["roc_auc", "accuracy", "neg_brier_score"], n_jobs=-1)
        row = {"model": name, "cv_roc_auc": s["test_roc_auc"].mean(), "cv_roc_auc_std": s["test_roc_auc"].std(),
               "cv_accuracy": s["test_accuracy"].mean(), "cv_brier": -s["test_neg_brier_score"].mean(),
               "seconds": round(time.time() - t, 1)}
        comparison.append(row)
        print(f"  {name:38s} AUC={row['cv_roc_auc']:.4f}±{row['cv_roc_auc_std']:.4f} "
              f"acc={row['cv_accuracy']:.4f} brier={row['cv_brier']:.4f} ({row['seconds']}s)")
    comparison.sort(key=lambda r: -r["cv_roc_auc"])
    # Prefer the monotonic sklearn model when it is within 0.002 AUC (≈ CV noise) of the best:
    # it guarantees medically sensible directions (e.g. higher BP never lowers risk), is far
    # smaller than a random forest, and needs no extra dependency.
    best = comparison[0]
    preferred = next(r for r in comparison if r["model"].startswith("Hist Gradient Boosting"))
    if best["cv_roc_auc"] - preferred["cv_roc_auc"] <= 0.002:
        best = preferred
    print(f"Selected: {best['model']}")
    base = candidates()[best["model"]]

    # 2. Isotonic calibration so the probability means what it says.
    model = CalibratedClassifierCV(base, method="isotonic", cv=5)

    # 3. Decision threshold from out-of-fold probabilities (never from the test set).
    oof = cross_val_predict(model, X_tr, y_tr, cv=cv, method="predict_proba", n_jobs=-1)[:, 1]
    grid = np.round(np.arange(0.30, 0.70, 0.01), 2)
    threshold = float(grid[np.argmax([accuracy_score(y_tr, oof >= t) for t in grid])])
    print(f"Threshold (max OOF accuracy): {threshold:.2f}")

    model.fit(X_tr, y_tr)

    # 4. Final, one-time evaluation on the held-out test split.
    p = model.predict_proba(X_te)[:, 1]
    yhat = (p >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_te, yhat).ravel()
    fpr, tpr, _ = roc_curve(y_te, p)
    idx = np.unique(np.linspace(0, len(fpr) - 1, 60).astype(int))
    frac_pos, mean_pred = calibration_curve(y_te, p, n_bins=10)
    metrics = {
        "accuracy": accuracy_score(y_te, yhat), "roc_auc": roc_auc_score(y_te, p),
        "f1": f1_score(y_te, yhat), "precision": precision_score(y_te, yhat),
        "recall": recall_score(y_te, yhat), "specificity": tn / (tn + fp),
        "brier": brier_score_loss(y_te, p),
    }
    print("Test:", {k: round(v, 4) for k, v in metrics.items()})

    # Risk tiers: report the observed disease rate inside each tier on the test set.
    tiers = [("Low Risk", 0.0, 0.35), ("Moderate Risk", 0.35, 0.65), ("High Risk", 0.65, 1.01)]
    tier_info = []
    for name, lo, hi in tiers:
        m = (p >= lo) & (p < hi)
        tier_info.append({"name": name, "min": lo, "max": min(hi, 1.0), "share_of_patients": float(m.mean()),
                          "observed_disease_rate": float(y_te[m].mean()) if m.any() else None})

    importance = shap_importance(model, X_te)
    print("SHAP importance:", [(r["group"], round(r["importance"], 3), round(r["std"], 3)) for r in importance])

    # Diastolic imputation when the user only knows the systolic value.
    slope, intercept = np.polyfit(X["ap_hi"], X["ap_lo"], 1)

    out = Path(args.out)
    joblib.dump(model, out / "model.joblib", compress=3)
    meta = {
        "model_type": f"{best['model']} + isotonic calibration",
        "target": "Cardiovascular disease (presence), Cardiovascular Disease dataset",
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "sklearn_version": sklearn.__version__,
        "features": FEATURES, "monotonic_constraints": MONOTONE,
        "threshold": threshold, "risk_tiers": tier_info,
        "dataset": {**data_info, "name": "Cardiovascular Disease dataset (70k patients)",
                    "prevalence": float(y.mean()), "train_rows": len(X_tr), "test_rows": len(X_te)},
        "metrics": {k: float(v) for k, v in metrics.items()},
        "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
        "roc_curve": [[round(float(fpr[i]), 4), round(float(tpr[i]), 4)] for i in idx],
        "calibration_curve": [[round(float(a), 4), round(float(b), 4)] for a, b in zip(mean_pred, frac_pos)],
        "feature_importance": importance,
        "feature_importance_method": ("Mean |SHAP value| (log-odds) on the test set, with user-facing inputs "
                                      "grouped; spread is across the 5 cross-validation models."),
        "model_comparison": comparison,
        "input_mapping": {"cholesterol_cuts_mg_dl": CHOL_CUTS, "glucose_cuts_mg_dl": GLUC_CUTS,
                          "diastolic_from_systolic": {"slope": float(slope), "intercept": float(intercept)}},
    }
    (out / "model_metadata.json").write_text(json.dumps(meta, indent=2))
    print(f"Saved {out / 'model.joblib'} ({(out / 'model.joblib').stat().st_size / 1e6:.2f} MB)")


if __name__ == "__main__":
    main()
