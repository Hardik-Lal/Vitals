import pytest

from app import app

HEALTHY = dict(age=45, gender=1, bmi=23, blood_pressure=118, diastolic=76, cholesterol=180,
               glucose=90, smoking_status=0, physical_activity=3, alcohol_intake=0)


@pytest.fixture
def client():
    return app.test_client()


def risk(client, **changes):
    r = client.post("/predict", json={**HEALTHY, **changes})
    assert r.status_code == 200, r.get_json()
    return r.get_json()["probability"]


def test_health_and_metadata(client):
    assert client.get("/health").get_json()["status"] == "ok"
    meta = client.get("/metadata").get_json()
    assert 0.7 < meta["metrics"]["roc_auc"] < 0.9
    assert len(meta["roc_curve"]) > 10


def test_response_shape(client):
    body = client.post("/predict", json=HEALTHY).get_json()
    assert {"probability", "risk_level", "classification", "risk_color", "factors", "inputs_used"} <= body.keys()
    assert body["risk_level"] == "Low Risk"


@pytest.mark.parametrize("field,worse", [
    ("blood_pressure", 165), ("cholesterol", 260), ("glucose", 140), ("age", 64), ("bmi", 34),
    ("physical_activity", 0),
])
def test_risk_moves_in_medically_sensible_direction(client, field, worse):
    assert risk(client, **{field: worse}) > risk(client)


@pytest.mark.parametrize("field", ["smoking_status", "alcohol_intake"])
def test_lifestyle_never_lowers_risk(client, field):
    assert risk(client, **{field: 2}) >= risk(client)


def test_very_high_risk_profile(client):
    body = client.post("/predict", json=dict(age=64, gender=1, bmi=35, blood_pressure=175, diastolic=100,
                                             cholesterol=280, glucose=160, smoking_status=2,
                                             physical_activity=0, alcohol_intake=2)).get_json()
    assert body["risk_level"] == "High Risk"
    assert body["factors"] and all(f["delta"] <= 0 for f in body["factors"])


def test_diastolic_is_estimated_when_missing(client):
    body = client.post("/predict", json={**HEALTHY, "diastolic": None}).get_json()
    assert body["inputs_used"]["diastolic_estimated"] is True
    assert 40 <= body["inputs_used"]["diastolic"] < HEALTHY["blood_pressure"]


@pytest.mark.parametrize("payload,field", [
    ({**HEALTHY, "age": None}, "age"),
    ({**HEALTHY, "blood_pressure": 16020}, "blood_pressure"),
    ({**HEALTHY, "bmi": "abc"}, "bmi"),
    ({**HEALTHY, "gender": 0.5}, "gender"),
    ({**HEALTHY, "diastolic": 130}, "diastolic"),
])
def test_validation_errors(client, payload, field):
    r = client.post("/predict", json=payload)
    assert r.status_code == 400
    assert field in r.get_json()["fields"]


def test_string_numbers_accepted(client):
    r = client.post("/predict", json={k: str(v) for k, v in HEALTHY.items()})
    assert r.status_code == 200


def test_non_json_body(client):
    assert client.post("/predict", data="nope").status_code == 400
