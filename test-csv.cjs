// Test script to verify the fix works
const fs = require('fs');

// Parse CSV line respecting quoted values
function parseCsvLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') inQuotes = !inQuotes;
        else if (char === ',' && !inQuotes) { result.push(current.trim()); current = ''; }
        else current += char;
    }
    result.push(current.trim());
    return result;
}

// FIXED findColumnIndex - prioritize exact matches
const findColumnIndex = (headers, aliases) => {
    // First pass: exact match only
    for (const alias of aliases) {
        const idx = headers.findIndex(h => h === alias);
        if (idx !== -1) return idx;
    }
    // Second pass: partial match (header starts with alias)
    for (const alias of aliases) {
        const idx = headers.findIndex(h => h.startsWith(alias));
        if (idx !== -1) return idx;
    }
    // Third pass: broader partial match
    for (const alias of aliases) {
        const idx = headers.findIndex(h => h.includes(alias));
        if (idx !== -1) return idx;
    }
    return -1;
};

const csv = fs.readFileSync('./CSV - TEST/1.csv', 'utf8');
const lines = csv.split(/\r?\n/);

const headers = parseCsvLine(lines[0]).map(h => h.replace(/^"|"$/g, '').toLowerCase());

console.log('=== TESTING FIXED COLUMN MATCHING ===\n');

// Updated column mappings (removed 'results' from conversions)
const columnMappings = {
    spend: ['amount spent (eur)', 'amount spent', 'spend', 'cost'],
    conversions: ['leads', 'purchases', 'conversions', 'total conversions', 'meta leads'],
    clicks: ['clicks (all)', 'clicks'],
    impressions: ['impressions'],
    ctr: ['ctr (all)', 'ctr'],
    cpc: ['cpc (all) (eur)', 'cpc (all)', 'cpc'],
    roas: ['purchase roas (return on ad spend)', 'results roas', 'roas']
};

const indices = {};
for (const [metric, aliases] of Object.entries(columnMappings)) {
    indices[metric] = findColumnIndex(headers, aliases);
}

console.log('Column indices found:');
console.log(JSON.stringify(indices, null, 2));

console.log('\n=== VERIFICATION ===\n');
for (const [metric, idx] of Object.entries(indices)) {
    if (idx !== -1) {
        console.log(`✅ ${metric.toUpperCase()}: [${idx}] = "${headers[idx]}"`);
    } else {
        console.log(`❌ ${metric.toUpperCase()}: NOT FOUND`);
    }
}

// Now sum up values from all rows
const parseNum = (val) => {
    if (!val) return 0;
    const clean = String(val).replace(/^"|"$/g, '').replace(/[€$£]/g, '').trim();
    if (/,\d{2}$/.test(clean)) {
        return parseFloat(clean.replace(/\./g, '').replace(',', '.')) || 0;
    }
    return parseFloat(clean.replace(/,/g, '')) || 0;
};

let totalSpend = 0, totalConversions = 0, totalClicks = 0, totalImpressions = 0;
let rowCount = 0;

for (let i = 1; i < Math.min(lines.length, 100); i++) { // Check first 100 rows
    const row = parseCsvLine(lines[i]);
    if (row.length < 2) continue;

    if (indices.spend !== -1) totalSpend += parseNum(row[indices.spend]);
    if (indices.conversions !== -1) totalConversions += parseNum(row[indices.conversions]);
    if (indices.clicks !== -1) totalClicks += parseNum(row[indices.clicks]);
    if (indices.impressions !== -1) totalImpressions += parseNum(row[indices.impressions]);
    rowCount++;
}

console.log('\n=== EXTRACTED METRICS (first 100 rows) ===\n');
console.log(`Total Spend: ${totalSpend.toFixed(2)}`);
console.log(`Total Conversions: ${totalConversions}`);
console.log(`Total Clicks: ${totalClicks}`);
console.log(`Total Impressions: ${totalImpressions}`);
console.log(`Rows processed: ${rowCount}`);
