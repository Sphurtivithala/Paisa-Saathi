import io
import pandas as pd
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi import FastAPI
from sqlalchemy.orm import Session

from .database import Base, engine, get_db
from .ml.anomaly_detector import detect_anomalies_with_isolation_forest
from .models import BankSettlementEntry, TransactionRecord

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Paisa Saathi API",
    description="UPI transaction management, reconciliation, and Isolation Forest anomaly detection API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

router = APIRouter(prefix="/api")


@router.get("/dashboard")
def get_dashboard(db: Session = Depends(get_db)):
    txns = db.query(TransactionRecord).all()
    received = sum(t.amount for t in txns if t.type == "Credit" and t.status != "Failed")
    sent = sum(t.amount for t in txns if t.type == "Debit" and t.status != "Failed")
    return {
        "totalTransactions": len(txns),
        "totalReceived": received,
        "totalSent": sent,
        "successfulCount": sum(1 for t in txns if t.status == "Success"),
        "pendingCount": sum(1 for t in txns if t.status == "Pending"),
        "unmatchedCount": sum(1 for t in txns if t.status == "Unmatched"),
        "suspiciousCount": sum(1 for t in txns if t.is_anomaly or t.status == "Suspicious"),
    }


@router.post("/upload")
async def upload_csv(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only .csv files are supported.")
    content = await file.read()
    try:
        df = pd.read_csv(io.BytesIO(content))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid CSV format: {exc}") from exc

    required = {"Date", "Description", "Amount"}
    if not required.issubset(set(df.columns)):
        raise HTTPException(
            status_code=400,
            detail=f"CSV must contain columns: {', '.join(sorted(required))}",
        )

    inserted = 0
    for _, row in df.iterrows():
        txn_id = str(row.get("Transaction ID", f"UPL{inserted + 1}"))
        entry = BankSettlementEntry(
            transaction_id=txn_id,
            date=str(row["Date"]),
            description=str(row["Description"]),
            amount=float(row["Amount"]),
            type=str(row.get("Transaction Type", "Credit")),
            upi_ref_id=str(row.get("UPI Reference ID", f"UPI{txn_id}")),
            status=str(row.get("Status", "Settled")),
            source=str(row.get("Source", "uploaded_statement")),
        )
        db.merge(entry)
        inserted += 1
    db.commit()
    return {"success": True, "fileName": file.filename, "rowsParsed": inserted}


@router.get("/transactions")
def get_transactions(db: Session = Depends(get_db)):
    txns = db.query(TransactionRecord).order_by(TransactionRecord.date.desc()).all()
    return {"total": len(txns), "items": txns}


@router.get("/reconciliation")
@router.post("/reconciliation/run")
def run_reconciliation(db: Session = Depends(get_db)):
    merchant = db.query(TransactionRecord).all()
    bank = {b.transaction_id: b for b in db.query(BankSettlementEntry).all()}
    matched, unmatched, mismatched = 0, 0, 0
    items = []
    for m in merchant:
        b = bank.get(m.transaction_id)
        if not b:
            unmatched += 1
            status = "Unmatched"
        elif abs(m.amount - b.amount) > 0.01 or m.date != b.date:
            mismatched += 1
            status = "Mismatched"
        else:
            matched += 1
            status = "Matched"
        items.append({"transactionId": m.transaction_id, "status": status})

    total = len(items)
    return {
        "totalRecords": total,
        "matchedCount": matched,
        "unmatchedCount": unmatched,
        "mismatchedCount": mismatched,
        "reconciliationPercentage": round((matched / total) * 100, 1) if total else 0,
        "items": items,
    }


@router.get("/anomalies")
@router.post("/anomalies/run")
def run_anomalies(db: Session = Depends(get_db)):
    txns = db.query(TransactionRecord).all()
    records = [
        {
            "transaction_id": t.transaction_id,
            "date": t.date,
            "timestamp": t.timestamp,
            "amount": t.amount,
            "type": t.type,
        }
        for t in txns
    ]
    return detect_anomalies_with_isolation_forest(records)


app.include_router(router)
