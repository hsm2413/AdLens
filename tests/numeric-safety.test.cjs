const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const filename = path.resolve(__dirname, '../artifacts/adlens/src/lib/numeric-safety.ts');
const js = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  fileName: filename,
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = module.paths;
loaded._compile(js, filename);
const {
  MAX_CAMPAIGN_VALUE, MAX_INPUT_DIGITS, limitNumericDigits, numericInputError, simulationBudgetError, percentInputError,
  isValidNumericInput, isSafeCampaignNumber,
  formatSafeCount, formatSafeMoney, formatSafePercent,
} = loaded.exports;

let passed = 0;
function check(name, fn) { fn(); console.log('PASS', name); passed++; }
check('reject exponent target ROAS',()=>assert.notEqual(percentInputError('1e6',0.01,100000),null));
check('reject >100 percent margin',()=>assert.notEqual(percentInputError('999',0,100,true),null));
check('accept decimal margin and empty optional',()=>{assert.equal(percentInputError('25.5',0,100,true),null);assert.equal(percentInputError('',0,100,true),null)});
check('allowed sample spend', () => assert.equal(numericInputError('500000','money'), null));
check('allowed zero and max amount', () => {assert.equal(numericInputError('0','money'),null); assert.equal(numericInputError(String(MAX_CAMPAIGN_VALUE),'money'),null);});
check('allowed decimal money', () => assert.equal(numericInputError('12345.67','money'), null));
check('reject more than 2 decimals in money', () => assert.match(numericInputError('100.123','money'), /2자리/));
check('reject max+1', () => assert.match(numericInputError('1000000000000','money'), /12자리|최대/));
check('12 digit limit constant', () => assert.equal(MAX_INPUT_DIGITS, 12));
check('typing stops at exactly 12 digits', () => {
  assert.equal(limitNumericDigits('1234567890123'), '123456789012');
  assert.equal(limitNumericDigits('123456789012'), '123456789012');
});
check('40 digit paste is cropped to 12 digits', () => assert.equal(limitNumericDigits('9'.repeat(40)), '9'.repeat(12)));
check('decimal point does not count as digit', () => assert.equal(limitNumericDigits('1234567890.1234'), '1234567890.12'));
check('max value can be entered exactly', () => assert.equal(numericInputError(limitNumericDigits('999999999999'), 'money'), null));
check('legacy 13-digit leading zero rejected', () => assert.match(numericInputError('0000000000000','count'), /12자리/));
check('percent input rejects more than 12 digits', () => assert.match(percentInputError('0000000000000', 0, 100, true), /12자리/));
check('reject huge exponent input', () => assert.notEqual(numericInputError('5e+43','money'),null));
check('reject extremely long pasted numbers', () => assert.notEqual(numericInputError('9'.repeat(99),'money'),null));
check('reject negative', () => assert.notEqual(numericInputError('-300','money'),null));
check('reject commas in raw input', () => assert.notEqual(numericInputError('10,000','money'),null));
check('reject decimal clicks', () => assert.notEqual(numericInputError('3.5','count'),null));
check('accept 2500 clicks', () => assert.equal(numericInputError('2500','count'),null));
check('blank draft allowed only when explicitly permitted', () => {assert.equal(isValidNumericInput('','count',true),true);assert.equal(isValidNumericInput('','count'),false);});
check('reject historic massive persisted campaign values',()=>assert.equal(isSafeCampaignNumber(5e43,'money'),false));
check('reject fractional impressions persisted',()=>assert.equal(isSafeCampaignNumber(3.5,'count'),false));
check('budget 1m from 500k allowed',()=>assert.equal(simulationBudgetError('1000000',500000),null));
check('budget 100x from 500k allowed',()=>assert.equal(simulationBudgetError('50000000',500000),null));
check('budget beyond 100x rejected',()=>assert.match(simulationBudgetError('50000001',500000),/100배/));
check('budget exponent rejected',()=>assert.notEqual(simulationBudgetError('5e+43',500000),null));
check('budget max rejects very large values even baseline 0',()=>assert.notEqual(simulationBudgetError('9'.repeat(40),0),null));
check('sample money formatting unchanged',()=>assert.equal(formatSafeMoney(2000000),'₩2,000,000'));
check('sample count formatting unchanged',()=>assert.equal(formatSafeCount(2500),'2,500'));
check('sample percent formatting unchanged',()=>assert.equal(formatSafePercent(400,0),'400%'));
check('large money compact Korean units',()=>assert.equal(formatSafeMoney(2000000000),'₩20억'));
check('large count compact Korean units',()=>assert.equal(formatSafeCount(100000000),'1억'));
check('large ratios never show scientific notation',()=>assert.doesNotMatch(formatSafePercent(1e15,0),/e\+/i));
check('negative signed budget changes safe',()=>assert.equal(formatSafePercent(-100,0,true),'-100%'));
check('no inf/nan output',()=>{assert.equal(formatSafeMoney(Infinity),'—');assert.equal(formatSafePercent(NaN,2),'—');});
console.log(`Passed ${passed} numeric safety checks.`);
