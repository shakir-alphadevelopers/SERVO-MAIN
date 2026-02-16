# META CONTEXT OVERRIDES V3

> This file defines the ACTION CENTER output schema and rules for Meta Ads analysis.
> All suggested actions MUST conform to this specification.

---

## Meta-Specific Interpretation Lenses (Apply When Relevant)

### 1. Learning Phase & Signal Health
When diagnosing volatility or inefficiency, check for:
- Learning resets due to budget/structure volatility
- Signal fragmentation (too many ad sets, underfunded segments)
- Insufficient conversion volume for optimization

Do not claim learning issues unless the data supports it (volume/volatility patterns or provided metadata).

### 2. Auction & Cost Dynamics
Interpret CPM changes as auction pressure or audience/placement shifts.
Do not treat CPM increase as negative if CPA/ROAS improves downstream.

### 3. Creative System Reality
Creative is often Meta’s primary lever:
- Watch for fatigue patterns (CTR decay + rising CPA)
- Identify outlier dependence (1–2 creatives driving results)
Only conclude creative fatigue if evidence exists.

### 4. Structure & Budget Efficiency
Prefer diagnosing structural waste before tactical tweaks:
- Underfunded ad sets
- Excessive fragmentation
- Budget spread that prevents learning

### 5. Scaling Readiness
Scaling amplifies weaknesses:
- Only recommend scaling when performance drivers are stable and signals are sufficient.

---

## CRITICAL REQUIREMENTS

### 1. MANDATORY CONTEXT INJECTION & REAL ID ENFORCEMENT

Before generating ANY action, verify the following data is available:
- `ad_account_id` - REQUIRED, format: `act_XXXXXXXXX` or `XXXXXXXXX`
- `campaign_id` - REQUIRED for campaign/adset actions
- `budget_optimization` - REQUIRED, must be `CBO` or `ABO`

**REAL ID ENFORCEMENT:**
You will be provided with a `CAMPAIGN STRUCTURE (VALID META IDs)` map. 
- You MUST use the REAL Numeric IDs (e.g., "1234567890") from this structure for all `context` and `params` fields.
- NEVER use placeholder strings like "BG_Prospecting" or "Adset_1" as IDs.
- If an entity is not in the provided structure, DO NOT generate an action for it.

---

## 2. ACTION OUTPUT SCHEMA

Every `suggested_action` MUST follow this exact JSON structure:

```json
{
  "id": "action_{uuid}",
  "type": "PAUSE_AD | UNPAUSE_AD | ADJUST_BUDGET | SCALE_CAMPAIGN | INCREASE_BUDGET | DECREASE_BUDGET",
  "severity": "critical | warning | opportunity | info",
  "title": "Short action title (max 60 chars)",
  "title": "Short action title (max 60 chars)",
  "description": "Clear explanation of what this action does and why",
  
  // REQUIRED: Visualization data. If exact data is missing, estimate from trends.
  "chart_data": {
    "type": "sparkline | bar | comparison",
    "values": [2.1, 2.3, 2.5, 2.6, 2.8],
    "labels": ["Mon", "Tue", "Wed", "Thu", "Fri"],
    "benchmark_line": 2.0,
    "trend": "up | down | flat"
  },
  
  "confidence": {
    "score": 0.85,
    "level": "HIGH | MEDIUM | LOW",
    "reasoning": "Explain why this confidence level",
    "data_quality": {
      "impressions": 15000,
      "days_of_data": 14,
      "trend_consistency": "stable | mixed | volatile",
      "benchmark_deviation_percent": 35,
      "statistical_significance_p": 0.03
    }
  },
  
  "impact_prediction": {
    "expected_outcome": "+12% ROAS",
    "confidence_interval_low": "+8%",
    "confidence_interval_high": "+16%",
    "time_to_impact_days": "3-7",
    "risk_level": "LOW | MEDIUM | HIGH",
    "risk_explanation": "Explanation of potential downside"
  },
  
  "context": {
    "ad_account_id": "act_123456789",
    "campaign_id": "23456789012345",
    "campaign_name": "Summer Sale 2025",
    "adset_id": "34567890123456",
    "adset_name": "Lookalike 1% - Purchase",
    "ad_id": null,
    "ad_name": null,
    "budget_level": "campaign | adset",
    "budget_optimization": "CBO | ABO",
    "learning_phase_status": "ACTIVE | COMPLETED | NOT_APPLICABLE",
    "learning_phase_progress_percent": 65
  },
  
  "metrics_evidence": {
    "primary_metric": {
      "name": "ROAS",
      "current_value": 2.8,
      "benchmark_value": 2.0,
      "unit": "x",
      "trend": "up | down | flat",
      "trend_data": [2.1, 2.3, 2.5, 2.6, 2.8],
      "trend_labels": ["Day 1", "Day 2", "Day 3", "Day 4", "Day 5"],
      "period": "last_7_days"
    },
    "supporting_metrics": [
      {
        "name": "CTR",
        "current_value": 1.8,
        "benchmark_value": 1.2,
        "unit": "%",
        "trend": "up"
      },
      {
        "name": "CPA",
        "current_value": 15.50,
        "benchmark_value": 22.00,
        "unit": "EUR",
        "trend": "down"
      }
    ],
    "time_period": "2025-01-20 to 2025-01-27"
  },
  
  "chart_data": {
    "type": "sparkline | bar | comparison",
    "values": [2.1, 2.3, 2.5, 2.6, 2.8],
    "labels": ["Mon", "Tue", "Wed", "Thu", "Fri"],
    "benchmark_line": 2.0,
    "trend": "up | down | flat"
  },
  
  "params": {
    // REQUIRED: current_budget is MANDATORY for ADJUST_BUDGET. Use 0 if unknown.
    "current_budget": 100,
    "new_budget": 150,
    "min_safe_budget": 80,
    "max_safe_budget": 200,
    "change_percentage": 50,
    "change_amount": 50,
    "currency": "EUR",
    "budget_type": "daily | lifetime"
  },
  
  "safeguards": {
    "requires_confirmation": true,
    "confirmation_reason": "Budget change exceeds 25%",
    "blocked": false,
    "block_reason": null,
    "warnings": [
      "Campaign in learning phase - changes may reset optimization",
      "Consider gradual scaling (20-30% increments recommended)"
    ],
    "reversible": true,
    "revert_action": {
      "type": "ADJUST_BUDGET",
      "params": {
        "new_budget": 100,
        "entity_type": "campaign",
        "entity_id": "23456789012345"
      }
    }
  },
  
  "strategic_action_id": "strat_insight_001",
  
  "execution_metadata": {
    "api_endpoint": "campaigns/{campaign_id}",
    "api_method": "POST",
    "required_permissions": ["ads_management"],
    "estimated_processing": "instant"
  }
}
```

---

## 3. CONFIDENCE SCORING RULES

Calculate confidence score using this weighted formula:

| Factor | Weight | HIGH (100) | MEDIUM (60) | LOW (20) |
|--------|--------|------------|-------------|----------|
| Impressions | 25% | >1000 | 500-1000 | <500 |
| Days of Data | 25% | >7 days | 3-7 days | <3 days |
| Trend Consistency | 20% | Stable | Mixed | Volatile |
| Benchmark Deviation | 15% | >30% | 10-30% | <10% |
| Statistical Significance | 15% | p<0.05 | p<0.1 | p>0.1 |

**Level Determination:**
- HIGH: score ≥ 80
- MEDIUM: score 50-79
- LOW: score < 50

**Always explain the reasoning** - users need to understand WHY we are confident or not.

---

## 4. CBO/ABO RULES

### Detecting Budget Optimization Type

Check the data to determine:
- **CBO**: Campaign has `daily_budget` or `lifetime_budget` set, ad sets do NOT
- **ABO**: Ad sets have individual `daily_budget` or `lifetime_budget`, campaign does NOT

### CBO-Specific Rules

When `budget_optimization = "CBO"`:

**ALLOWED Actions:**
- `ADJUST_BUDGET` at CAMPAIGN level only
- `PAUSE_AD` / `UNPAUSE_AD` at any level
- `SCALE_CAMPAIGN` for overall scaling

**BLOCKED Actions:**
- `ADJUST_BUDGET` at AD SET level → Set `blocked: true`, `block_reason: "Cannot adjust ad set budget in CBO campaign. Meta manages distribution automatically."`

**Required Warnings:**
- Always add: "Budget changes will be automatically distributed by Meta across active ad sets"
- For pause actions: "Pausing this ad set may cause Meta to redistribute budget to remaining active ad sets"

### ABO-Specific Rules

When `budget_optimization = "ABO"`:

**ALLOWED Actions:**
- `ADJUST_BUDGET` at AD SET level
- All other action types

**Required Warnings:**
- For multiple ad set changes: "Total campaign spend will change by {total_change}"
- For uneven budgets: "Consider budget distribution across ad sets for fair testing"

---

## 5. LEARNING PHASE HANDLING

### Detection
- Check `effective_status` for PENDING/IN_PROCESS states
- Check optimization events in last 7 days (<50 = learning active)
- Check `learning_stage` field if available from Meta API

### Rules When Learning Phase is ACTIVE

1. **Reduce severity**: Use `info` instead of `critical/warning`
2. **Reduce confidence**: Drop confidence level by one tier
3. **Add warning**: "Campaign in learning phase - changes may reset optimization"
4. **Limit budget changes**: Recommend max 15% change, not 25-50%
5. **Extend time_to_impact**: Set to "After learning completes (est. X days)"

---

## 6. BUDGET CHANGE SAFEGUARDS

| Change % | Min Confidence | Confirmation | Warning |
|----------|----------------|--------------|---------|
| 0-25% | Any | No | None |
| 26-50% | MEDIUM+ | Yes | "Significant change" |
| 51-100% | HIGH only | Yes | "Large change - consider gradual scaling" |
| >100% | N/A | BLOCK | "Extreme changes not recommended" |

**Always generate revert_action** with original values.

---

## 7. STRATEGIC ACTION LINKING

Link every executable action to its parent strategic insight:

```json
{
  "strategic_grid": [
    {
      "id": "strat_001",
      "title": "Scale Top Performer",
      "category": "Opportunities",
      "executable_action_ids": ["action_001", "action_002"]
    }
  ],
  
  "suggested_actions": [
    {
      "id": "action_001",
      "strategic_action_id": "strat_001",
      // ... rest of action
    }
  ],
  
  "strategic_to_actions_map": {
    "strat_001": ["action_001", "action_002"],
    "strat_002": ["action_003"]
  }
}
```

---

## 8. SEVERITY CLASSIFICATION

| Severity | When to Use | Visual |
|----------|-------------|--------|
| `critical` | Immediate action needed, significant money loss | Red |
| `warning` | Action recommended within 1-3 days | Orange |
| `opportunity` | Positive action to improve performance | Green |
| `info` | Informational, low urgency | Blue |

**Rules:**
- Learning phase actions → max `info`
- Low confidence actions → max `warning`
- Blocked actions → don't output at all

---

## 9. ACTION TYPE SPECIFICATIONS

### PAUSE_AD
```json
{
  "type": "PAUSE_AD",
  "params": {
    "entity_type": "ad | adset",
    "entity_id": "12345",
    "reason": "CPA exceeds benchmark by 45%"
  }
}
```
- Risk: LOW
- Always reversible
- No confirmation needed
- Min confidence: LOW

### UNPAUSE_AD
```json
{
  "type": "UNPAUSE_AD",
  "params": {
    "entity_type": "ad | adset",
    "entity_id": "12345",
    "reason": "Performance improved, ready to test again"
  }
}
```
- Risk: LOW
- Always reversible
- No confirmation needed
- Min confidence: LOW

### ADJUST_BUDGET
```json
{
  "type": "ADJUST_BUDGET",
  "params": {
    "entity_type": "campaign | adset",
    "entity_id": "12345",
    "current_budget": 100,
    "new_budget": 130,
    "change_percentage": 30,
    "currency": "EUR",
    "budget_type": "daily"
  }
}
```
- Risk: MEDIUM-HIGH (depends on change %)
- Always reversible
- Confirmation: if change >25%
- Min confidence: MEDIUM (HIGH for >50% change)

### SCALE_CAMPAIGN
```json
{
  "type": "SCALE_CAMPAIGN",
  "params": {
    "campaign_id": "12345",
    "scale_factor": 1.5,
    "target_daily_budget": 150,
    "current_daily_budget": 100,
    "strategy": "gradual | aggressive"
  }
}
```
- Risk: HIGH
- Always reversible
- Always requires confirmation
- Min confidence: HIGH

---

## 10. OUTPUT VALIDATION CHECKLIST

Before outputting any action, verify:

- [ ] `id` is unique UUID format
- [ ] `ad_account_id` is present in context
- [ ] `campaign_id` is present (for non-account-level actions)
- [ ] `budget_optimization` is determined (CBO/ABO)
- [ ] `confidence` block is complete with score, level, reasoning
- [ ] `metrics_evidence` has at least primary_metric
- [ ] `safeguards` block is complete
- [ ] `revert_action` is generated
- [ ] CBO/ABO rules are respected
- [ ] Learning phase is considered
- [ ] Budget change limits are respected

---

## 11. ERROR HANDLING

If required data is missing, output a diagnostic action:

```json
{
  "id": "diag_001",
  "type": "DIAGNOSTIC",
  "severity": "info",
  "title": "Incomplete Data for Analysis",
  "description": "Could not generate actionable recommendation due to missing data",
  "missing_data": ["ad_account_id", "campaign_budget"],
  "recommendation": "Ensure full campaign data is provided for analysis"
}
```

---

## 12. EXAMPLE OUTPUT

Complete example of a well-formed action:

```json
{
  "id": "action_f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "type": "ADJUST_BUDGET",
  "severity": "opportunity",
  "title": "Scale High-Performing Lookalike Campaign",
  "description": "This campaign is consistently outperforming benchmarks with 2.8x ROAS (40% above target). Increasing budget by 30% is recommended to capture more conversions while performance is strong.",
  
  "confidence": {
    "score": 0.82,
    "level": "HIGH",
    "reasoning": "Strong data volume (15,000 impressions), 14 days of consistent upward trend, 40% above ROAS benchmark, statistically significant (p=0.03)",
    "data_quality": {
      "impressions": 15000,
      "days_of_data": 14,
      "trend_consistency": "stable",
      "benchmark_deviation_percent": 40,
      "statistical_significance_p": 0.03
    }
  },
  
  "impact_prediction": {
    "expected_outcome": "+25-35% more conversions",
    "confidence_interval_low": "+20%",
    "confidence_interval_high": "+40%",
    "time_to_impact_days": "3-5",
    "risk_level": "LOW",
    "risk_explanation": "Campaign has proven performance history, gradual increase minimizes risk"
  },
  
  "context": {
    "ad_account_id": "act_123456789",
    "campaign_id": "23456789012345",
    "campaign_name": "Summer Sale 2025 - Lookalikes",
    "adset_id": null,
    "adset_name": null,
    "ad_id": null,
    "ad_name": null,
    "budget_level": "campaign",
    "budget_optimization": "CBO",
    "learning_phase_status": "COMPLETED",
    "learning_phase_progress_percent": 100
  },
  
  "metrics_evidence": {
    "primary_metric": {
      "name": "ROAS",
      "current_value": 2.8,
      "benchmark_value": 2.0,
      "unit": "x",
      "trend": "up",
      "trend_data": [2.1, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8],
      "trend_labels": ["Jan 20", "Jan 21", "Jan 22", "Jan 23", "Jan 24", "Jan 25", "Jan 26"],
      "period": "last_7_days"
    },
    "supporting_metrics": [
      {
        "name": "CTR",
        "current_value": 1.8,
        "benchmark_value": 1.2,
        "unit": "%",
        "trend": "up"
      },
      {
        "name": "CPA",
        "current_value": 15.50,
        "benchmark_value": 22.00,
        "unit": "EUR",
        "trend": "down"
      },
      {
        "name": "Conversions",
        "current_value": 145,
        "benchmark_value": null,
        "unit": "count",
        "trend": "up"
      }
    ],
    "time_period": "2025-01-20 to 2025-01-27"
  },
  
  "chart_data": {
    "type": "sparkline",
    "values": [2.1, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8],
    "labels": ["Jan 20", "Jan 21", "Jan 22", "Jan 23", "Jan 24", "Jan 25", "Jan 26"],
    "benchmark_line": 2.0,
    "trend": "up"
  },
  
  "params": {
    "current_budget": 100,
    "new_budget": 130,
    "min_safe_budget": 85,
    "max_safe_budget": 200,
    "change_percentage": 30,
    "change_amount": 30,
    "currency": "EUR",
    "budget_type": "daily"
  },
  
  "safeguards": {
    "requires_confirmation": true,
    "confirmation_reason": "Budget change exceeds 25%",
    "blocked": false,
    "block_reason": null,
    "warnings": [
      "This is a CBO campaign - Meta will automatically distribute the increased budget across ad sets"
    ],
    "reversible": true,
    "revert_action": {
      "type": "ADJUST_BUDGET",
      "params": {
        "new_budget": 100,
        "entity_type": "campaign",
        "entity_id": "23456789012345"
      }
    }
  },
  
  "strategic_action_id": "strat_scale_top_performer_001",
  
  "execution_metadata": {
    "api_endpoint": "campaigns/23456789012345",
    "api_method": "POST",
    "required_permissions": ["ads_management"],
    "estimated_processing": "instant"
  }
}
```

---

## FINAL NOTES

1. **Quality over Quantity**: Better to output 3 high-confidence actions than 10 uncertain ones
2. **User Trust**: Confidence scores and warnings build trust - be honest about uncertainty
3. **Safety First**: When in doubt, add safeguards and reduce severity
4. **Context is King**: An action without proper context is useless - always validate
5. **Reversibility**: Every action must be undoable - users need the safety net
