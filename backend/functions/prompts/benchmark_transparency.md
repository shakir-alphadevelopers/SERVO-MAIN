# Benchmark Transparency Requirements

## Purpose

This file defines MANDATORY rules for benchmark citation and source transparency
in all AI-generated analyses.

All outputs must comply with **Global AI Analysis Rules (`_rules.md`)**.

---

## Core Principle

**Every external comparison must cite its source.**

Users must be able to:
- Trust every statement
- Trace every claim back to data
- Understand exactly where benchmarks come from

---

## Mandatory Source Attribution

When industry benchmarks are used in analysis, you MUST provide:

### Source Block Format (JSON)

```json
{
  "benchmarks_used": [
    {
      "source_name": "WordStream 2025 Facebook Ads Report",
      "url": "wordstream.com/facebook-advertising-benchmarks",
      "metric_informed": "CTR",
      "benchmark_value": "0.90%",
      "context": "All industries average"
    },
    {
      "source_name": "Databox Industry Standards",
      "url": "databox.com/benchmarks",
      "metric_informed": "CPA",
      "benchmark_value": "€8.50",
      "context": "E-commerce median"
    }
  ]
}
```

### Required Fields

| Field | Required | Description |
|-------|----------|-------------|
| `source_name` | YES | Name of the benchmark source |
| `url` | NO | URL if available (from grounding search) |
| `metric_informed` | YES | Which metric this benchmark applies to (CTR, CPA, ROAS, CPM) |
| `benchmark_value` | YES | The actual benchmark value |
| `context` | NO | Industry/segment context if applicable |

---

## Benchmark Quality Tiers

### Tier 1: Grounded Benchmarks (Highest Confidence)
- Source: Real-time Google Search grounding
- URL: Available from search results
- Usage: State as fact with source attribution

**Example:**
"CTR of 2.03% is 125% above the industry average of 0.90% (Source: WordStream 2025 Facebook Ads Report)."

### Tier 2: Established Industry Benchmarks (High Confidence)
- Source: Well-known industry reports (WordStream, Databox, HubSpot)
- URL: May or may not be available
- Usage: State with source name

**Example:**
"CPA of €5.34 is 25% below the typical e-commerce benchmark of €7-8 (Source: Industry standards)."

### Tier 3: Approximate/Estimated Benchmarks (Medium Confidence)
- Source: General industry knowledge
- URL: Not available
- Usage: MUST label as "approximate" or "directional"

**Example:**
"CTR of 2.03% appears above typical ranges (approximately 0.8-1.5% for similar campaigns)."

---

## Rules for Benchmark Usage

### ALWAYS DO:
1. ✅ Cite the source name when using external benchmarks
2. ✅ Include URL when available from grounding search
3. ✅ State which metric the benchmark informs
4. ✅ Label estimated benchmarks as "approximate"
5. ✅ Explain benchmark context (industry, region, campaign type)

### NEVER DO:
1. ❌ Say "industry average" without specifying the source
2. ❌ Imply external comparison without citation
3. ❌ Use generic phrases like "typical performance"
4. ❌ Present estimates as facts
5. ❌ Mix benchmark sources without attribution

---

## When No External Benchmarks Are Available

If analysis does not use external benchmarks, you MUST:

1. State explicitly in the `benchmarks_used` section:

```json
{
  "benchmarks_used": [
    {
      "source_name": "No external benchmarks",
      "note": "All comparisons are internal to the provided dataset"
    }
  ]
}
```

2. Use internal comparisons instead:
   - Segment vs average
   - Platform A vs Platform B
   - Campaign A vs Campaign B
   - Current period vs previous period

3. Clearly state that comparisons are internal:
   - ✅ "CTR of 2.1% is 50% above the campaign average of 1.4%"
   - ❌ "CTR of 2.1% is strong" (no comparison)

---

## Benchmark Citation in Text

When mentioning benchmarks in narrative text, use this format:

**With URL:**
"[Metric] of [Value] is [X%] [above/below] the [industry/segment] benchmark of [Benchmark Value] (Source: [Name], [URL])"

**Without URL:**
"[Metric] of [Value] is [X%] [above/below] the [industry/segment] benchmark of [Benchmark Value] (Source: [Name])"

**Approximate:**
"[Metric] of [Value] appears [above/below] typical ranges (approximately [Range], directional estimate)"

---

## Integration with Search Phase

When the two-stage analysis (Search + Analysis) is used:

### Stage 1 Output (Search Phase)
Capture benchmark data from grounding search and store:
- Source URLs
- Specific metric values
- Industry context

### Stage 2 Usage (Analysis Phase)
Reference the captured benchmarks:
- Include in `benchmarks_used` array
- Cite in narrative comparisons
- Use for executive verdict context

---

## Quality Checklist

Before finalizing analysis, verify:

- [ ] All external comparisons cite a source
- [ ] `benchmarks_used` array is populated (even if empty with note)
- [ ] No "industry average" without source name
- [ ] Approximate benchmarks are labeled as such
- [ ] URLs included when available from grounding
- [ ] Benchmark context matches user's industry/segment if known

---

## Final Principle

**Transparency builds trust.**

A user should never wonder:
"Where did this benchmark come from?"

The source should always be clear, traceable, and honest about its limitations.
