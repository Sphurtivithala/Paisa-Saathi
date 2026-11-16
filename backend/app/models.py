from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Float, Integer, String
from .database import Base


class TransactionRecord(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    transaction_id = Column(String(64), unique=True, index=True, nullable=False)
    date = Column(String(16), index=True, nullable=False)
    timestamp = Column(String(16), default="12:00")
    description = Column(String(255), nullable=False)
    amount = Column(Float, nullable=False)
    type = Column(String(16), nullable=False)  # Credit | Debit
    upi_ref_id = Column(String(64), index=True, nullable=False)
    status = Column(String(24), default="Success")
    source = Column(String(32), default="uploaded_statement", nullable=False)
    anomaly_score = Column(Float, nullable=True)
    is_anomaly = Column(Boolean, default=False)
    anomaly_reason = Column(String(512), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class BankSettlementEntry(Base):
    __tablename__ = "bank_settlements"

    id = Column(Integer, primary_key=True, index=True)
    transaction_id = Column(String(64), unique=True, index=True, nullable=False)
    date = Column(String(16), nullable=False)
    description = Column(String(255), nullable=False)
    amount = Column(Float, nullable=False)
    type = Column(String(16), nullable=False)
    upi_ref_id = Column(String(64), index=True, nullable=False)
    status = Column(String(24), default="Settled")
    source = Column(String(32), default="uploaded_statement", nullable=False)
