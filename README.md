<<<<<<< HEAD
# Paisa Saathi — UPI Copilot for Small Merchants and Gig Workers

Paisa Saathi is a financial analysis and transaction management dashboard built for small shopkeepers, local merchants, freelancers, and gig workers who receive digital payments via UPI.

> **Disclaimer:** Paisa Saathi is an analytical and bookkeeping companion tool. It is **not** a payment gateway, does not process real UPI payments, and never requests bank passwords, UPI PINs, or OTPs. Anomaly detection highlights potentially unusual transaction patterns and does not automatically confirm fraud.

## Key Capabilities

1. **Overview Dashboard**: KPI cards (Total Transactions, Total Money Received/Sent in ₹, Successful, Pending, Unmatched, Suspicious) and 4 interactive Recharts visualizations (Received vs Sent, Daily Activity, Status Distribution, Net Cashflow Trend).
2. **Upload Bank Statement (CSV)**: Drag-and-drop or browse `.csv` files with header validation, sample CSV download, preview table, and one-click import into the active ledger.
3. **Transactions Ledger**: Live search, Date/Type/Status filters, sortable columns, detailed transaction modal, and filtered CSV export.
4. **Transaction Reconciliation**: Compares merchant records against bank settlement records on Transaction ID, UPI Reference ID, Amount, and Date—categorizing entries as **Matched**, **Unmatched**, or **Mismatched** with discrepancy notes and CSV report export.
5. **Anomaly Detection (Isolation Forest)**: Multi-tree Isolation Forest model extracting amount, Z-score, off-hours timing, and daily frequency features, accompanied by a scatter plot and plain-English explanations for every flagged entry.

## Running the Interactive Full-Stack App (Node.js + Express + React)

```bash
# 1. Install dependencies
npm install

# 2. Start the full-stack development server on port 3000
npm run dev
```

Open `http://localhost:3000`.

### Production Build

```bash
npm run build
npm start
```

## Optional: Running the Python FastAPI + PostgreSQL + Scikit-learn Backend

A modular Python backend is included in `/backend` for PostgreSQL + Scikit-learn `IsolationForest` deployment:

```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt

# Configure PostgreSQL connection string
export DATABASE_URL="postgresql://postgres:postgres@localhost:5432/paisa_saathi"

# Start FastAPI server on port 8000
uvicorn app.main:app --reload --port 8000
```

To point the React frontend to the standalone FastAPI server, set `VITE_API_BASE_URL=http://localhost:8000/api` in `.env`.
=======
# Paisa-Saathi
AI-powered personal finance management and expense tracking application
>>>>>>> d1fcc96b1bf3a629002d7f18558f8a480cb3abca
