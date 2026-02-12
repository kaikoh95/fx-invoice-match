#!/usr/bin/env node

const fs = require('fs');
const https = require('https');
const path = require('path');

// Parse command-line arguments
function parseArgs() {
  const args = process.argv.slice(2);
  const config = {
    invoices: null,
    payments: null,
    tolerance: 2
  };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--invoices' && args[i + 1]) {
      config.invoices = args[i + 1];
      i++;
    } else if (args[i] === '--payments' && args[i + 1]) {
      config.payments = args[i + 1];
      i++;
    } else if (args[i] === '--tolerance' && args[i + 1]) {
      config.tolerance = parseFloat(args[i + 1]);
      i++;
    } else if (args[i] === '--help' || args[i] === '-h') {
      console.log(`
FX Invoice Match - Multi-currency invoice reconciliation tool

Usage:
  node index.js --invoices <file> --payments <file> [--tolerance <percent>]

Options:
  --invoices    Path to invoices CSV file (required)
  --payments    Path to payments CSV file (required)
  --tolerance   Matching tolerance percentage (default: 2)
  --help, -h    Show this help message

Example:
  node index.js --invoices invoices.csv --payments payments.csv --tolerance 2
      `);
      process.exit(0);
    }
  }

  if (!config.invoices || !config.payments) {
    console.error('Error: Both --invoices and --payments are required\n');
    console.log('Use --help for usage information');
    process.exit(1);
  }

  return config;
}

// Read and parse CSV file
function parseCSV(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.trim().split('\n');
  const headers = lines[0].split(',').map(h => h.trim());
  
  return lines.slice(1).map(line => {
    const values = line.split(',').map(v => v.trim());
    const obj = {};
    headers.forEach((header, index) => {
      obj[header] = values[index];
    });
    return obj;
  });
}

// Fetch FX rates from frankfurter.app
function fetchFXRates() {
  return new Promise((resolve, reject) => {
    https.get('https://api.frankfurter.app/latest?from=USD', (res) => {
      let data = '';
      
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          // Convert to a format where we can look up any currency pair
          const rates = { USD: 1, ...parsed.rates };
          resolve(rates);
        } catch (e) {
          reject(new Error('Failed to parse FX rates'));
        }
      });
    }).on('error', reject);
  });
}

// Convert amount from one currency to another
function convertCurrency(amount, fromCurrency, toCurrency, rates) {
  if (fromCurrency === toCurrency) return amount;
  
  // Convert to USD first, then to target currency
  const amountInUSD = amount / rates[fromCurrency];
  return amountInUSD * rates[toCurrency];
}

// Normalize string for matching (lowercase, remove special chars)
function normalizeString(str) {
  return str.toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Check if two strings match (fuzzy)
function stringsMatch(str1, str2) {
  const normalized1 = normalizeString(str1);
  const normalized2 = normalizeString(str2);
  
  // Exact match
  if (normalized1 === normalized2) return true;
  
  // Contains match (one contains the other)
  if (normalized1.includes(normalized2) || normalized2.includes(normalized1)) {
    return true;
  }
  
  return false;
}

// Check if amounts match within tolerance
function amountsMatch(amount1, amount2, tolerance) {
  const diff = Math.abs(amount1 - amount2);
  const percentDiff = (diff / amount1) * 100;
  return percentDiff <= tolerance;
}

// Main matching logic
function matchInvoicesAndPayments(invoices, payments, rates, tolerance) {
  const matched = [];
  const unmatchedInvoices = [...invoices];
  const unmatchedPayments = [...payments];
  
  for (let i = 0; i < invoices.length; i++) {
    const invoice = invoices[i];
    
    for (let j = 0; j < payments.length; j++) {
      const payment = payments[j];
      
      // Skip if already matched
      if (!unmatchedInvoices.includes(invoice) || !unmatchedPayments.includes(payment)) {
        continue;
      }
      
      // Check if reference/description matches
      const referenceMatch = stringsMatch(
        invoice.description || '',
        payment.reference || ''
      );
      
      if (!referenceMatch) continue;
      
      // Convert payment amount to invoice currency
      const invoiceAmount = parseFloat(invoice.amount);
      const paymentAmount = parseFloat(payment.amount);
      const convertedPaymentAmount = convertCurrency(
        paymentAmount,
        payment.currency,
        invoice.currency,
        rates
      );
      
      // Check if amounts match within tolerance
      if (amountsMatch(invoiceAmount, convertedPaymentAmount, tolerance)) {
        const fxDiff = Math.abs(invoiceAmount - convertedPaymentAmount);
        const fxDiffPercent = (fxDiff / invoiceAmount) * 100;
        
        matched.push({
          invoice,
          payment,
          invoiceAmount,
          paymentAmount,
          convertedPaymentAmount,
          fxDiff,
          fxDiffPercent
        });
        
        // Remove from unmatched
        const invIdx = unmatchedInvoices.indexOf(invoice);
        const payIdx = unmatchedPayments.indexOf(payment);
        if (invIdx !== -1) unmatchedInvoices.splice(invIdx, 1);
        if (payIdx !== -1) unmatchedPayments.splice(payIdx, 1);
        
        break; // Move to next invoice
      }
    }
  }
  
  return { matched, unmatchedInvoices, unmatchedPayments };
}

// Format output
function displayResults(results) {
  console.log('\n========================================');
  console.log('FX INVOICE MATCH RESULTS');
  console.log('========================================\n');
  
  // Matched pairs
  console.log(`✓ MATCHED PAIRS: ${results.matched.length}`);
  console.log('----------------------------------------');
  results.matched.forEach((match, idx) => {
    console.log(`\n${idx + 1}. Invoice ${match.invoice.id} ↔ Payment ${match.payment.id}`);
    console.log(`   Description: ${match.invoice.description}`);
    console.log(`   Reference: ${match.payment.reference}`);
    console.log(`   Invoice: ${match.invoiceAmount} ${match.invoice.currency}`);
    console.log(`   Payment: ${match.paymentAmount} ${match.payment.currency} → ${match.convertedPaymentAmount.toFixed(2)} ${match.invoice.currency}`);
    console.log(`   FX Diff: ${match.fxDiff.toFixed(2)} ${match.invoice.currency} (${match.fxDiffPercent.toFixed(2)}%)`);
  });
  
  // Unmatched invoices
  console.log('\n\n✗ UNMATCHED INVOICES: ' + results.unmatchedInvoices.length);
  console.log('----------------------------------------');
  results.unmatchedInvoices.forEach(inv => {
    console.log(`  • Invoice ${inv.id}: ${inv.amount} ${inv.currency} - ${inv.description}`);
  });
  
  // Unmatched payments
  console.log('\n\n✗ UNMATCHED PAYMENTS: ' + results.unmatchedPayments.length);
  console.log('----------------------------------------');
  results.unmatchedPayments.forEach(pay => {
    console.log(`  • Payment ${pay.id}: ${pay.amount} ${pay.currency} - ${pay.reference}`);
  });
  
  // Summary
  console.log('\n========================================');
  console.log('SUMMARY');
  console.log('----------------------------------------');
  console.log(`Total Invoices: ${results.matched.length + results.unmatchedInvoices.length}`);
  console.log(`Total Payments: ${results.matched.length + results.unmatchedPayments.length}`);
  console.log(`Matched: ${results.matched.length}`);
  console.log(`Unmatched Invoices: ${results.unmatchedInvoices.length}`);
  console.log(`Unmatched Payments: ${results.unmatchedPayments.length}`);
  console.log('========================================\n');
}

// Main function
async function main() {
  try {
    const config = parseArgs();
    
    console.log('Loading data...');
    const invoices = parseCSV(config.invoices);
    const payments = parseCSV(config.payments);
    
    console.log(`Loaded ${invoices.length} invoices and ${payments.length} payments`);
    console.log('Fetching FX rates...');
    
    const rates = await fetchFXRates();
    console.log('FX rates fetched successfully');
    console.log(`Matching with ${config.tolerance}% tolerance...\n`);
    
    const results = matchInvoicesAndPayments(invoices, payments, rates, config.tolerance);
    displayResults(results);
    
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

main();
