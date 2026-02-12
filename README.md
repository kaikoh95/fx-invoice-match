# FX Invoice Match

A lightweight Node.js CLI tool for multi-currency invoice reconciliation. Match payments to invoices across different currencies using real-time FX rates.

## Features

- 🌍 **Multi-currency support** - Match invoices and payments in different currencies
- 💱 **Real-time FX rates** - Fetches live rates from [frankfurter.app](https://www.frankfurter.app/)
- 🎯 **Smart matching** - Combines reference/description matching with amount validation
- ⚙️ **Configurable tolerance** - Set acceptable variance percentage for amount matching
- 📦 **Zero dependencies** - Uses only Node.js built-in modules
- 📊 **Clear output** - Shows matched pairs, unmatched items, and FX discrepancies

## Installation

Clone the repository and navigate to the project directory:

```bash
git clone https://github.com/kaikoh95/fx-invoice-match.git
cd fx-invoice-match
```

No additional dependencies needed! Just Node.js (v14+ recommended).

## Usage

### Basic Command

```bash
node index.js --invoices invoices.csv --payments payments.csv
```

### With Custom Tolerance

```bash
node index.js --invoices invoices.csv --payments payments.csv --tolerance 2
```

### Options

- `--invoices <file>` - Path to invoices CSV file (required)
- `--payments <file>` - Path to payments CSV file (required)
- `--tolerance <percent>` - Matching tolerance percentage (default: 2)
- `--help, -h` - Show help message

## CSV File Format

### Invoices CSV

Required columns: `id`, `amount`, `currency`, `date`, `description`

```csv
id,amount,currency,date,description
INV-001,1000.00,USD,2024-01-15,Website Development
INV-002,2500.00,EUR,2024-01-20,Marketing Campaign Q1
```

### Payments CSV

Required columns: `id`, `amount`, `currency`, `date`, `reference`

```csv
id,amount,currency,date,reference
PAY-101,1005.00,USD,2024-01-16,Website Development INV001
PAY-102,2700.00,EUR,2024-01-21,Marketing Q1
```

## Sample Data

The repository includes sample CSV files (`invoices.csv` and `payments.csv`) demonstrating various scenarios:

- **Exact currency match** - Invoice and payment in same currency
- **Cross-currency match** - Invoice in EUR, payment in USD (or vice versa)
- **Fuzzy reference matching** - Flexible matching of descriptions and references
- **Amount tolerance** - Payments within tolerance range (e.g., 1005 matches 1000 within 2%)
- **Unmatched items** - Invoices with no corresponding payment and vice versa

### Sample Scenarios in Demo Data

1. **INV-001 ↔ PAY-101**: USD to USD match with 0.5% variance (1000 vs 1005)
2. **INV-002 ↔ PAY-102**: EUR to EUR match with ~8% variance (2500 vs 2700)
3. **INV-003 ↔ PAY-103**: GBP to USD cross-currency match
4. **INV-004 ↔ PAY-104**: Exact USD match with reference correlation
5. **INV-005 ↔ PAY-105**: JPY to USD match (very small JPY amount)
6. **INV-006 ↔ PAY-106**: AUD to USD cross-currency match
7. **INV-007**: Unmatched invoice (CAD Legal Services)
8. **INV-008 ↔ PAY-107**: EUR match with variance
9. **PAY-108**: Unmatched payment

## How It Works

1. **Load Data** - Parses invoice and payment CSV files
2. **Fetch FX Rates** - Gets latest exchange rates from frankfurter.app API
3. **Match Logic**:
   - Compares invoice descriptions with payment references (fuzzy matching)
   - Converts payment amounts to invoice currency
   - Checks if amounts match within tolerance
   - Pairs matched items and tracks unmatched ones
4. **Output Results** - Displays:
   - Matched pairs with FX conversion details
   - Unmatched invoices
   - Unmatched payments
   - Summary statistics

## Output Example

```
========================================
FX INVOICE MATCH RESULTS
========================================

✓ MATCHED PAIRS: 6
----------------------------------------

1. Invoice INV-001 ↔ Payment PAY-101
   Description: Website Development
   Reference: Website Development INV001
   Invoice: 1000 USD
   Payment: 1005 USD → 1005.00 USD
   FX Diff: 5.00 USD (0.50%)

...

✗ UNMATCHED INVOICES: 1
----------------------------------------
  • Invoice INV-007: 1200 CAD - Legal Services

✗ UNMATCHED PAYMENTS: 1
----------------------------------------
  • Payment PAY-108: 800 GBP - Unmatched Payment Reference

========================================
SUMMARY
----------------------------------------
Total Invoices: 7
Total Payments: 7
Matched: 6
Unmatched Invoices: 1
Unmatched Payments: 1
========================================
```

## Matching Algorithm

The tool uses a two-step matching process:

1. **Reference Matching**: Normalizes and compares invoice descriptions with payment references
   - Case-insensitive
   - Removes special characters
   - Supports substring matching

2. **Amount Validation**: Converts currencies and checks amounts
   - Fetches real-time FX rates
   - Converts payment amount to invoice currency
   - Validates within tolerance threshold

## Limitations

- Requires internet connection for FX rate API
- FX rates are USD-based (converts via USD as intermediate)
- Simple CSV parsing (doesn't handle quoted fields with commas)
- One-to-one matching only (no split payments)

## License

MIT

## Author

Built as a proof-of-concept for multi-currency invoice reconciliation.
