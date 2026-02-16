# CSV Context Overrides (AdPilot)

## Purpose

This file provides **CSV-specific context and constraints** to be applied
when the dataset source is a **user-uploaded CSV**.

It is NOT a standalone analysis prompt.
It augments **Performance Analysis Core (`performance_analysis_core.md`)**.

All outputs must comply with **Global AI Analysis Rules (`_rules.md`)**.

---

## CSV-Specific Constraints

### 1) Treat Missing Context as Unknown (Do Not Assume)

CSV uploads often lack:
- Currency
- Time range
- Attribution window
- Data granularity definitions
- Platform-specific objective / optimization event

If not explicitly provided:
- State what is unknown
- Avoid hard conclusions dependent on that missing context
- Reduce confidence

---

### 2) Column Normalization Awareness

CSV columns may vary by source and export:
- Spend may appear as `spend`, `cost`, `amount_spent`
- Conversions may appear as `conversions`, `results`, `purchases`, `leads`
- Revenue may appear as `value`, `purchase_value`, `conversion_value`

Do not guess mappings blindly.
If column meaning is ambiguous:
- Ask the analysis to proceed with explicit assumptions
- Or state limitations clearly

---

### 3) Common CSV Integrity Issues (Check First)

Prioritize detection of:
- Duplicated rows (double-counting risk)
- Mixed granularities in one file (campaign + ad rows together)
- Totals rows included as data
- Percent fields exported as strings (`"12.3%"`)
- Locale formatting (`1,234.56` vs `1.234,56`)
- Empty rows / trailing separators
- Time columns as text, inconsistent date formats

If issues exist:
- Flag them as “data reliability risks”
- Reduce confidence in insights affected by them

---

---

### 4) Guardrails on Platform Mechanics

Unless platform metadata is explicitly provided:
- Do not apply platform-specific concepts (learning phase, auction quirks, etc.)
- Keep interpretation generic and data-driven

If platform is provided as metadata:
- Allow corresponding platform overrides (e.g., Meta Context Overrides)

---

### 5) Meta/Facebook Ads Specific Handling

When analyzing Meta Ads exports (detected by columns like `Campaign ID`, `Ad set ID`, `Ad ID`, `Meta leads`):

**Column Disambiguation:**
| Column Name | Type | Use For |
|-------------|------|---------|
| `Leads` | NUMERIC | Primary conversions for lead campaigns |
| `Meta leads` | NUMERIC | Same as Leads (often duplicate - don't double-count) |
| `Result indicator` | TEXT | Action type identifier - DO NOT use as conversion count! |
| `Results value` | NUMERIC | Often empty in lead campaigns |
| `Cost per results` | NUMERIC | Can exist even when Results column is empty |

**Objective-Based Logic:**
- If `Objective` column contains "Leads" → Use `Leads` column as primary conversion
- If `Objective` contains "Conversions" → Use `Results` or `Purchases`
- If `Objective` contains "Traffic" → Focus on clicks, CTR metrics

**Common Meta Export Pitfalls:**
1. `Result indicator` = "actions:leadgen.other" is NOT a number - IGNORE it
2. `Results` column might not exist - fall back to `Leads`
3. `Leads` and `Meta leads` often contain identical values - don't double-count

---

## Output Discipline

Keep outputs:
- Concise
- Structured
- Client-ready

If JSON is requested:
- Output valid JSON only
- No markdown
- No commentary

