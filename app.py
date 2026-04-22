from __future__ import annotations

from pathlib import Path
from typing import Dict, Any

import pandas as pd
from flask import Flask, jsonify, request
from flask_cors import CORS
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler

DATA_PATH = "social_media_vs_productivity.csv"
CSV_PATH = Path(DATA_PATH)

app = Flask(__name__)
CORS(app)

MODEL: LogisticRegression | None = None
SCALER: StandardScaler | None = None
FEATURE_COLUMNS: list[str] = []
DEFAULTS: Dict[str, Any] = {}
ENCODERS: Dict[str, LabelEncoder] = {}


# Conservative defaults keep request payload minimal while preserving the training schema.
USER_DEFAULTS = {
    "age": 21,
    "gender": "Male",
    "job_type": "Student",
    "daily_social_media_time": 6.0,
    "social_platform_preference": "Instagram",
    "number_of_notifications": 85,
    "work_hours_per_day": 7,
    "stress_level": 6,
    "sleep_hours": 7.0,
    "screen_time_before_sleep": 1.5,
    "breaks_during_work": 3,
    "uses_focus_apps": False,
    "has_digital_wellbeing_enabled": False,
    "coffee_consumption_per_day": 1,
    "days_feeling_burnout_per_month": 7,
    "weekly_offline_hours": 12,
    "job_satisfaction_score": 6,
}

CSV_COLUMNS = [
    "age",
    "gender",
    "job_type",
    "daily_social_media_time",
    "social_platform_preference",
    "number_of_notifications",
    "work_hours_per_day",
    "perceived_productivity_score",
    "actual_productivity_score",
    "stress_level",
    "sleep_hours",
    "screen_time_before_sleep",
    "breaks_during_work",
    "uses_focus_apps",
    "has_digital_wellbeing_enabled",
    "coffee_consumption_per_day",
    "days_feeling_burnout_per_month",
    "weekly_offline_hours",
    "job_satisfaction_score",
]


def load_and_train() -> None:
    global MODEL, SCALER, FEATURE_COLUMNS, DEFAULTS, ENCODERS

    file_df = pd.read_csv(DATA_PATH)

    numerical_cols = file_df.select_dtypes(include=["int64", "float64"]).columns
    categorical_cols = file_df.select_dtypes(include=["object"]).columns

    for col in numerical_cols:
        file_df[col] = file_df[col].fillna(file_df[col].mean())

    for col in categorical_cols:
        file_df[col] = file_df[col].fillna(file_df[col].mode()[0])

    # Encode each categorical column with its own encoder so inference can map string inputs safely.
    for col in categorical_cols:
        encoder = LabelEncoder()
        file_df[col] = encoder.fit_transform(file_df[col])
        ENCODERS[col] = encoder

    y_class = pd.cut(
        file_df["perceived_productivity_score"],
        bins=3,
        labels=["Low", "Medium", "High"],
    )

    X = file_df.drop(["perceived_productivity_score", "actual_productivity_score"], axis=1)

    FEATURE_COLUMNS = X.columns.tolist()
    DEFAULTS = {}
    for col in FEATURE_COLUMNS:
        if col in ENCODERS:
            default_label = str(USER_DEFAULTS.get(col, ENCODERS[col].classes_[0]))
            if default_label not in set(ENCODERS[col].classes_):
                default_label = str(ENCODERS[col].classes_[0])
            DEFAULTS[col] = int(ENCODERS[col].transform([default_label])[0])
        else:
            raw_default = USER_DEFAULTS.get(col, float(X[col].median()))
            try:
                DEFAULTS[col] = float(raw_default)
            except (TypeError, ValueError):
                DEFAULTS[col] = float(X[col].median())

    SCALER = StandardScaler()
    X_scaled = SCALER.fit_transform(X)

    X_train, _, y_train, _ = train_test_split(
        X_scaled,
        y_class,
        test_size=0.2,
        random_state=42,
    )

    MODEL = LogisticRegression(max_iter=1000)
    MODEL.fit(X_train, y_train)


def payload_to_features(payload: Dict[str, Any]) -> pd.DataFrame:
    data_row = DEFAULTS.copy()

    for col in FEATURE_COLUMNS:
        if col not in payload:
            continue

        value = payload[col]
        if col in ENCODERS:
            if isinstance(value, str):
                if value in set(ENCODERS[col].classes_):
                    data_row[col] = int(ENCODERS[col].transform([value])[0])
            else:
                try:
                    data_row[col] = int(value)
                except (TypeError, ValueError):
                    pass
        else:
            try:
                data_row[col] = float(value)
            except (TypeError, ValueError):
                pass

    return pd.DataFrame([data_row], columns=FEATURE_COLUMNS)


def parse_bool(value: Any, default: bool = False) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        normalized = value.strip().lower()
        if normalized in {"true", "1", "yes", "y"}:
            return True
        if normalized in {"false", "0", "no", "n"}:
            return False
    if isinstance(value, (int, float)):
        return bool(value)
    return default


def to_float(payload: Dict[str, Any], key: str, default: float) -> float:
    try:
        return float(payload.get(key, default))
    except (TypeError, ValueError):
        return float(default)


def to_int(payload: Dict[str, Any], key: str, default: int) -> int:
    try:
        return int(float(payload.get(key, default)))
    except (TypeError, ValueError):
        return int(default)


def clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def build_csv_row(payload: Dict[str, Any]) -> Dict[str, Any]:
    screen_time = to_float(payload, "daily_social_media_time", float(USER_DEFAULTS["daily_social_media_time"]))
    sleep_hours = to_float(payload, "sleep_hours", float(USER_DEFAULTS["sleep_hours"]))
    notifications = to_int(payload, "number_of_notifications", int(USER_DEFAULTS["number_of_notifications"]))
    stress_level = to_float(payload, "stress_level", float(USER_DEFAULTS["stress_level"]))
    job_satisfaction = to_float(payload, "job_satisfaction_score", float(USER_DEFAULTS["job_satisfaction_score"]))
    work_hours = to_float(payload, "work_hours_per_day", float(USER_DEFAULTS["work_hours_per_day"]))
    burnout_days = to_int(payload, "days_feeling_burnout_per_month", int(USER_DEFAULTS["days_feeling_burnout_per_month"]))
    screen_before_sleep = to_float(payload, "screen_time_before_sleep", float(USER_DEFAULTS["screen_time_before_sleep"]))

    perceived_score = clamp(
        8.8
        - (screen_time * 0.43)
        - (notifications * 0.008)
        + (sleep_hours * 0.34)
        - (stress_level * 0.19)
        + (job_satisfaction * 0.17),
        0.0,
        10.0,
    )
    actual_score = clamp(
        perceived_score
        - (burnout_days * 0.03)
        + (work_hours * 0.04)
        - (screen_before_sleep * 0.18),
        0.0,
        10.0,
    )

    row = {
        "age": to_int(payload, "age", int(USER_DEFAULTS["age"])),
        "gender": str(payload.get("gender", USER_DEFAULTS["gender"])),
        "job_type": str(payload.get("job_type", USER_DEFAULTS["job_type"])),
        "daily_social_media_time": screen_time,
        "social_platform_preference": str(payload.get("social_platform_preference", USER_DEFAULTS["social_platform_preference"])),
        "number_of_notifications": notifications,
        "work_hours_per_day": work_hours,
        "perceived_productivity_score": round(perceived_score, 6),
        "actual_productivity_score": round(actual_score, 6),
        "stress_level": stress_level,
        "sleep_hours": sleep_hours,
        "screen_time_before_sleep": screen_before_sleep,
        "breaks_during_work": to_int(payload, "breaks_during_work", int(USER_DEFAULTS["breaks_during_work"])),
        "uses_focus_apps": parse_bool(payload.get("uses_focus_apps", USER_DEFAULTS["uses_focus_apps"]), bool(USER_DEFAULTS["uses_focus_apps"])),
        "has_digital_wellbeing_enabled": parse_bool(
            payload.get("has_digital_wellbeing_enabled", USER_DEFAULTS["has_digital_wellbeing_enabled"]),
            bool(USER_DEFAULTS["has_digital_wellbeing_enabled"]),
        ),
        "coffee_consumption_per_day": to_int(payload, "coffee_consumption_per_day", int(USER_DEFAULTS["coffee_consumption_per_day"])),
        "days_feeling_burnout_per_month": burnout_days,
        "weekly_offline_hours": to_float(payload, "weekly_offline_hours", float(USER_DEFAULTS["weekly_offline_hours"])),
        "job_satisfaction_score": job_satisfaction,
    }
    return row


def csv_row_count() -> int:
    try:
        return max(sum(1 for _ in CSV_PATH.open("r", encoding="utf-8")) - 1, 0)
    except FileNotFoundError:
        return 0


def recent_warehouse_rows(limit: int = 6) -> list[Dict[str, Any]]:
    try:
        df = pd.read_csv(CSV_PATH)
    except FileNotFoundError:
        return []

    if df.empty:
        return []

    recent = df.tail(limit).iloc[::-1].reset_index(drop=True)
    records: list[Dict[str, Any]] = []
    total = len(df)

    for offset, row in recent.iterrows():
        row_index = total - offset
        records.append({
            "user_id": f"U{row_index:05d}",
            "job_type": str(row.get("job_type", "")),
            "platform": str(row.get("social_platform_preference", "")),
            "screen_time": float(row.get("daily_social_media_time", 0.0)),
            "sleep_hours": float(row.get("sleep_hours", 0.0)),
            "score": round(float(row.get("actual_productivity_score", 0.0)) * 10, 1),
        })

    return records


@app.get("/health")
def health():
    return jsonify({"status": "ok", "model": "LogisticRegression", "features": FEATURE_COLUMNS})


@app.get("/")
def index():
    return jsonify({
        "status": "ok",
        "message": "DMW Flask API is running",
        "routes": ["/health", "/predict", "/warehouse/add", "/warehouse/summary"],
    })


@app.post("/predict")
def predict():
    if MODEL is None or SCALER is None:
        return jsonify({"error": "Model unavailable"}), 500

    payload = request.get_json(silent=True) or {}
    row = payload_to_features(payload)
    row_scaled = SCALER.transform(row)

    predicted_class = str(MODEL.predict(row_scaled)[0])
    confidence = float(MODEL.predict_proba(row_scaled).max())

    return jsonify({
        "predicted_level": predicted_class,
        "confidence": confidence,
        "model": "LogisticRegression",
    })


@app.get("/warehouse/summary")
def warehouse_summary():
    return jsonify({
        "total_rows": csv_row_count(),
        "recent_rows": recent_warehouse_rows(),
    })


@app.post("/warehouse/add")
def add_to_warehouse():
    payload = request.get_json(silent=True) or {}

    row = build_csv_row(payload)
    row_df = pd.DataFrame([[row[column] for column in CSV_COLUMNS]], columns=CSV_COLUMNS)
    row_df.to_csv(CSV_PATH, mode="a", header=False, index=False)

    if MODEL is not None and SCALER is not None:
        load_and_train()

    return jsonify({
        "message": "Record added to warehouse",
        "total_rows": csv_row_count(),
        "record": {
            "job_type": row["job_type"],
            "platform": row["social_platform_preference"],
            "screen_time": row["daily_social_media_time"],
            "sleep_hours": row["sleep_hours"],
            "score": round(row["actual_productivity_score"] * 10, 1),
        },
    }), 201


if __name__ == "__main__":
    load_and_train()
    app.run(host="127.0.0.1", port=5000, debug=False)
