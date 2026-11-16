import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  parseBankStatementCsv,
  SAMPLE_BANK_STATEMENT_CSV,
  serializeReconciliationCsv,
  serializeTransactionsCsv,
} from './server/services/csvParser.ts';
import { financeStore } from './server/store.ts';
import type { Transaction } from './src/types/finance.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT ?? 3000);

  app.use(express.json({ limit: '10mb' }));
  app.use(express.text({ type: 'text/csv', limit: '10mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'paisa-saathi-api' });
  });

  // GET /api/dashboard
  app.get('/api/dashboard', (_req, res) => {
    res.json(financeStore.getDashboardSummary());
  });

  // GET /api/transactions (with optional query filtering & sorting)
  app.get('/api/transactions', (req, res) => {
    const search = String(req.query.search ?? '').trim().toLowerCase();
    const type = String(req.query.type ?? 'All');
    const status = String(req.query.status ?? 'All');
    const dateFrom = String(req.query.dateFrom ?? '');
    const dateTo = String(req.query.dateTo ?? '');
    const sortBy = String(req.query.sortBy ?? 'date');
    const sortDir = String(req.query.sortDir ?? 'desc');

    let items: Transaction[] = [...financeStore.getTransactions()];

    if (search) {
      items = items.filter(
        (t) =>
          t.transactionId.toLowerCase().includes(search) ||
          t.description.toLowerCase().includes(search) ||
          t.upiRefId.toLowerCase().includes(search) ||
          (t.counterparty ?? '').toLowerCase().includes(search)
      );
    }

    if (type !== 'All') {
      items = items.filter((t) => t.type === type);
    }

    if (status !== 'All') {
      items = items.filter((t) => t.status === status);
    }

    if (dateFrom) {
      items = items.filter((t) => t.date >= dateFrom);
    }

    if (dateTo) {
      items = items.filter((t) => t.date <= dateTo);
    }

    items.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'amount') cmp = a.amount - b.amount;
      else if (sortBy === 'status') cmp = a.status.localeCompare(b.status);
      else if (sortBy === 'type') cmp = a.type.localeCompare(b.type);
      else {
        cmp = `${a.date} ${a.timestamp}`.localeCompare(`${b.date} ${b.timestamp}`);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    res.json({
      total: items.length,
      items,
    });
  });

  // POST /api/upload
  app.post('/api/upload', (req, res) => {
    const body = req.body as {
      fileName?: string;
      csvContent?: string;
      mode?: 'bank_statement' | 'merchant_ledger';
      previewOnly?: boolean;
    };

    const fileName = body?.fileName ?? 'uploaded_statement.csv';
    const csvContent =
      typeof req.body === 'string' ? req.body : body?.csvContent ?? '';

    if (!fileName.toLowerCase().endsWith('.csv')) {
      res.status(400).json({
        success: false,
        message: 'Invalid file format. Please upload a .csv file.',
      });
      return;
    }

    const parsed = parseBankStatementCsv(csvContent);
    if (parsed.errors.length > 0 && parsed.transactions.length === 0) {
      res.status(400).json({
        success: false,
        message: parsed.errors[0],
        errors: parsed.errors,
      });
      return;
    }

    const mode = body?.mode ?? 'bank_statement';
    if (!body?.previewOnly) {
      financeStore.importUploadedTransactions(parsed.transactions, fileName, mode);
    }

    res.json({
      success: true,
      fileName,
      rowsParsed: parsed.transactions.length,
      importedAs: mode,
      preview: parsed.transactions,
      warnings: parsed.errors,
      message: body?.previewOnly
        ? `Validated ${parsed.transactions.length} transactions from ${fileName}.`
        : `Successfully imported ${parsed.transactions.length} transactions from ${fileName} and updated reconciliation & anomaly models.`,
    });
  });

  // GET /api/reconciliation
  app.get('/api/reconciliation', (_req, res) => {
    res.json(financeStore.getReconciliation());
  });

  // POST /api/reconciliation/run
  app.post('/api/reconciliation/run', (_req, res) => {
    const summary = financeStore.runReconciliation();
    res.json(summary);
  });

  // GET /api/anomalies
  app.get('/api/anomalies', (_req, res) => {
    res.json(financeStore.getAnomalies());
  });

  // POST /api/anomalies/run
  app.post('/api/anomalies/run', (_req, res) => {
    const summary = financeStore.runAnomalyDetection();
    res.json(summary);
  });

  // GET /api/sample-csv
  app.get('/api/sample-csv', (_req, res) => {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="paisa_saathi_sample_statement.csv"'
    );
    res.send(SAMPLE_BANK_STATEMENT_CSV);
  });

  // GET /api/export/transactions
  app.get('/api/export/transactions', (_req, res) => {
    const csv = serializeTransactionsCsv(financeStore.getTransactions());
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="paisa_saathi_transactions_report.csv"'
    );
    res.send(csv);
  });

  // GET /api/export/reconciliation
  app.get('/api/export/reconciliation', (_req, res) => {
    const csv = serializeReconciliationCsv(
      financeStore.getReconciliation().items
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="paisa_saathi_reconciliation_report.csv"'
    );
    res.send(csv);
  });

  // POST /api/demo/reset
  app.post('/api/demo/reset', (_req, res) => {
    financeStore.resetToSeed();
    res.json({
      success: true,
      message: 'Demo dataset restored to initial synthetic UPI records.',
    });
  });

  // Mount Vite middleware in development or serve built dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Paisa Saathi server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Paisa Saathi server:', err);
  process.exit(1);
});
