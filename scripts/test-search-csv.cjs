const fs = require('fs');
const path = require('path');

async function main() {
    console.log('Reading CSV...');
    const csvPath = path.join(__dirname, '../CSV - TEST/1.csv');
    const content = fs.readFileSync(csvPath, 'utf8');

    const lines = content.split('\n');
    let firstLine = lines[0];
    if (firstLine.charCodeAt(0) === 0xFEFF) {
        firstLine = firstLine.slice(1);
    }

    // Define logic first
    const parseLine = (line) => {
        const res = [];
        let current = '';
        let inQuote = false;
        for (let i = 0; i < line.length; i++) {
            const char = line[i];
            if (char === '"') {
                inQuote = !inQuote;
            } else if (char === ',' && !inQuote) {
                res.push(current);
                current = '';
            } else {
                current += char;
            }
        }
        res.push(current);
        return res.map(s => s.replace(/^"|"$/g, '').trim());
    };

    // Now parse headers correctly
    const headers = parseLine(firstLine);

    const spendIdx = headers.indexOf('Amount spent (EUR)');
    const leadsIdx = headers.indexOf('Leads');
    const purchasesIdx = headers.indexOf('Purchases');
    const clicksIdx = headers.indexOf('Clicks (all)');
    const impressionsIdx = headers.indexOf('Impressions');

    console.log('Found indices:', { spendIdx, leadsIdx, purchasesIdx, clicksIdx, impressionsIdx });

    let totalSpend = 0;
    let totalConversions = 0;
    let totalClicks = 0;
    let totalImpressions = 0;

    for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const row = parseLine(lines[i]);

        // Safety check for row length (approximate)
        if (row.length < 5) continue;

        const spend = parseFloat(row[spendIdx]) || 0;
        const leads = parseFloat(row[leadsIdx]) || 0;
        const purchases = parseFloat(row[purchasesIdx]) || 0;
        const clicks = parseFloat(row[clicksIdx]) || 0;
        const impressions = parseFloat(row[impressionsIdx]) || 0;

        totalSpend += spend;
        totalConversions += (leads + purchases);
        totalClicks += clicks;
        totalImpressions += impressions;
    }

    const truthMetrics = {
        spend: parseFloat(totalSpend.toFixed(2)),
        conversions: totalConversions,
        cpa: totalConversions > 0 ? parseFloat((totalSpend / totalConversions).toFixed(2)) : 0,
        ctr: totalImpressions > 0 ? parseFloat(((totalClicks / totalImpressions) * 100).toFixed(2)) : 0,
        impressions: totalImpressions,
        clicks: totalClicks
    };

    console.log('Calculated Metrics:', truthMetrics);

    const payload = {
        reports: [{
            truthMetrics,
            fileName: "1.csv"
        }],
        options: {
            enableSearch: true,
            region: "Latvia"
        }
    };

    console.log('\n--- CURL COMMAND ---\n');
    // Use a simplified single line for the data to avoid shell escaping issues with newlines
    const jsonStr = JSON.stringify(payload);
    console.log(`curl -X POST https://us-central1-gen-lang-client-0164773555.cloudfunctions.net/geminiSynthesizeReport \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $(gcloud auth print-identity-token)" \\
  -d '${jsonStr}' | jq '._meta, .executive_verdict.benchmarks_used[0]'`);
}

main();
