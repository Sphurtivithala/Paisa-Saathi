import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest


def detect_anomalies_with_isolation_forest(records: list[dict]) -> dict:
    """
    Runs Scikit-learn IsolationForest on UPI transaction records.
    Flags potentially unusual patterns (never auto-labels as confirmed fraud).
    """
    if not records:
        return {"totalAnalyzed": 0, "anomalyCount": 0, "normalCount": 0, "items": []}

    df = pd.DataFrame(records)
    df["amount"] = pd.to_numeric(df["amount"], errors="coerce").fillna(0.0)
    df["hour"] = (
        df.get("timestamp", pd.Series(["12:00"] * len(df)))
        .astype(str)
        .str.split(":")
        .str[0]
        .astype(int)
    )
    day_counts = df.groupby("date")["transaction_id"].transform("count")
    df["daily_frequency"] = day_counts
    df["log_amount"] = np.log1p(df["amount"])
    df["is_debit"] = (df["type"].str.lower() == "debit").astype(int)
    df["off_hours"] = ((df["hour"] < 6) | (df["hour"] >= 22)).astype(int)

    feature_cols = ["log_amount", "daily_frequency", "off_hours", "is_debit"]
    X = df[feature_cols].values

    model = IsolationForest(
        n_estimators=100,
        contamination=0.1,
        random_state=42,
    )
    preds = model.fit_predict(X)  # -1 = anomaly, 1 = normal
    raw_scores = -model.decision_function(X)
    # Normalize scores into [0.35, 0.90]
    min_s, max_s = raw_scores.min(), raw_scores.max()
    norm_scores = (
        0.35 + 0.50 * (raw_scores - min_s) / (max_s - min_s + 1e-9)
    )

    median_amt = max(float(df["amount"].median()), 1.0)
    avg_freq = max(float(df["daily_frequency"].mean()), 1.0)

    items = []
    for idx, row in df.iterrows():
        is_anom = bool(preds[idx] == -1)
        reasons = []
        ratio = row["amount"] / median_amt
        if ratio >= 6.0:
            reasons.append(
                f"Transaction amount (₹{row['amount']:,.0f}) is {ratio:.1f}x higher than median ticket ₹{median_amt:,.0f}."
            )
        if row["off_hours"] == 1:
            reasons.append(
                f"Occurred during off-business hours ({row.get('timestamp', '00:00')})."
            )
        if row["daily_frequency"] >= max(avg_freq * 1.65, 5):
            reasons.append(
                f"High daily activity burst ({int(row['daily_frequency'])} transactions on {row['date']})."
            )

        explanation = (
            " ".join(reasons)
            if is_anom and reasons
            else (
                "Unusual multi-feature combination isolated by Isolation Forest."
                if is_anom
                else "Within expected daily range for amount, timing, and frequency."
            )
        )

        items.append(
            {
                "transactionId": row["transaction_id"],
                "date": row["date"],
                "amount": float(row["amount"]),
                "anomalyScore": round(float(norm_scores[idx]), 3),
                "isAnomaly": is_anom,
                "classification": "Potentially Unusual" if is_anom else "Normal",
                "explanation": explanation,
            }
        )

    anom_count = sum(1 for i in items if i["isAnomaly"])
    return {
        "totalAnalyzed": len(items),
        "anomalyCount": anom_count,
        "normalCount": len(items) - anom_count,
        "modelName": "Scikit-learn IsolationForest (100 estimators)",
        "items": items,
    }
