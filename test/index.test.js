import assert from 'node:assert';
import { execSync } from 'node:child_process';

console.log('Testing fx-invoice-match...\n');

// Test 1: Help output
const help = execSync('node index.js 2>&1 || true', { encoding: 'utf8' });
assert(help.includes('FX Invoice') || help.includes('--invoices'), 'Help should show tool info');
console.log('✅ Test 1: Help output works');

// Test 2: Mentions required options
assert(help.includes('invoices') && help.includes('payments'), 'Should mention required files');
console.log('✅ Test 2: Required options documented');

console.log('\n✅ All tests passed!');
