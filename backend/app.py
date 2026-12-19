"""VITALS backend — the API routes.

    GET  /           simple "running" message
    GET  /health     is the server up, which model is loaded
    GET  /metadata   real test metrics, charts data, model comparison
    POST /predict    cardiovascular risk for one person

Input checking lives in input_validation.py; the model logic lives in risk_model.py.
"""
import logging
import os

from flask import Flask, jsonify, request
from flask_cors import CORS

from input_validation import ValidationError, validate_input
from risk_model import METADATA, predict_risk

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("vitals")

app = Flask(__name__)
CORS(app)


@app.get("/")
def home():
    return "VITALS Backend running 🚀"


@app.get("/health")
def health():
    return jsonify(status="ok", model=METADATA["model_type"], trained_at=METADATA["trained_at"])


@app.get("/metadata")
def metadata():
    response = jsonify(METADATA)
    response.headers["Cache-Control"] = "public, max-age=3600"
    return response


@app.post("/predict")
def predict():
    try:
        values = validate_input(request.get_json(silent=True))
    except ValidationError as e:
        return jsonify(error="Invalid input", fields=e.fields), 400
    return jsonify(predict_risk(values))


@app.errorhandler(Exception)
def handle_error(e):
    code = getattr(e, "code", 500)
    if code == 500:
        log.exception("Unhandled error")
    return jsonify(error=getattr(e, "description", "Internal server error")), code


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5001)))
