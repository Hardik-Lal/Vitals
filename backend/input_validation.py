"""Checks the JSON sent to /predict and turns it into clean numbers.

Every problem is collected per field, so the frontend can show the message
next to the right input instead of a generic error.
"""
import math

# field name -> (min, max, required, default when left blank)
FIELDS = {
    "age":               (18, 100, True,  None),
    "gender":            (0, 1,    True,  None),   # 1 male, 0 female
    "bmi":               (12, 70,  True,  None),
    "blood_pressure":    (70, 250, True,  None),   # systolic, mmHg
    "diastolic":         (40, 150, False, None),   # mmHg; estimated from systolic if blank
    "cholesterol":       (80, 500, False, 180),    # total, mg/dL
    "glucose":           (40, 500, False, 90),     # fasting, mg/dL
    "smoking_status":    (0, 2,    False, 0),      # 0 never, 1 former, 2 current
    "physical_activity": (0, 4,    False, 2),      # 0 sedentary … 4 very active
    "alcohol_intake":    (0, 2,    False, 0),      # 0 none, 1 moderate, 2 high
}
WHOLE_NUMBER_FIELDS = {"gender", "smoking_status", "physical_activity", "alcohol_intake"}


class ValidationError(Exception):
    """Raised with a {field: message} dict when the input is not usable."""

    def __init__(self, fields):
        super().__init__("Invalid input")
        self.fields = fields


def validate_input(payload):
    """Return a dict of clean values, or raise ValidationError listing every bad field."""
    if not isinstance(payload, dict):
        raise ValidationError({"_": "Request body must be a JSON object."})

    clean, errors = {}, {}
    for name, (low, high, required, default) in FIELDS.items():
        raw = payload.get(name)

        if raw is None or raw == "":
            if required:
                errors[name] = "Required."
            else:
                clean[name] = default
            continue

        try:
            value = float(raw)
        except (TypeError, ValueError):
            errors[name] = "Must be a number."
            continue

        if not math.isfinite(value) or not low <= value <= high:
            errors[name] = f"Must be between {low} and {high}."
            continue

        if name in WHOLE_NUMBER_FIELDS:
            if value != int(value):
                errors[name] = "Must be a whole number."
                continue
            value = int(value)

        clean[name] = value

    if not errors and clean["diastolic"] is not None and clean["diastolic"] >= clean["blood_pressure"]:
        errors["diastolic"] = "Must be lower than systolic blood pressure."

    if errors:
        raise ValidationError(errors)
    return clean
