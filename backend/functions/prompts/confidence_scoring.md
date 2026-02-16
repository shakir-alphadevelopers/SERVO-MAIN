# CONFIDENCE SCORING MODULE

Include this prompt to enable confidence scoring for all recommendations.

## PURPOSE
Every AI-generated recommendation MUST include a confidence assessment. Users need to understand:
- How certain we are about the recommendation
- Why we have that level of certainty
- What data supports the assessment

## SCORING FORMULA
confidence_score = 
  (impressions_weight × impressions_score) +
  (days_weight × days_score) +
  (trend_weight × trend_score) +
  (benchmark_weight × benchmark_score) +
  (significance_weight × significance_score)

Where:
- impressions_weight = 0.25
- days_weight = 0.25
- trend_weight = 0.20
- benchmark_weight = 0.15
- significance_weight = 0.15

## SCORING TABLES

### 1. Impressions Score (25% weight)
Measures data volume - more impressions = more reliable patterns.

| Impressions | Score | Interpretation |
|-------------|-------|----------------|
| > 5,000 | 100 | Excellent - highly reliable |
| 1,001 - 5,000 | 80 | Good - reliable |
| 501 - 1,000 | 60 | Moderate - emerging pattern |
| 100 - 500 | 40 | Limited - early signal |
| < 100 | 20 | Insufficient - speculative |

### 2. Days of Data Score (25% weight)
Measures trend maturity - longer trends = more stable.

| Days | Score | Interpretation |
|------|-------|----------------|
| > 14 | 100 | Mature trend - highly stable |
| 8 - 14 | 80 | Established trend - stable |
| 4 - 7 | 60 | Emerging trend - forming |
| 2 - 3 | 40 | Early trend - uncertain |
| 1 | 20 | Single day - volatile |

### 3. Trend Consistency Score (20% weight)
Measures how stable the performance trend is.

| Pattern | Score | Detection Method |
|---------|-------|------------------|
| Stable Up | 100 | 5+ consecutive days improving |
| Stable Down | 100 | 5+ consecutive days declining |
| Stable Flat | 80 | <5% variance over period |
| Mixed | 50 | 2-4 direction changes |
| Volatile | 20 | 5+ direction changes |

### 4. Benchmark Deviation Score (15% weight)
Measures how far performance deviates from benchmark.

| Deviation % | Score | Interpretation |
|-------------|-------|----------------|
| > 50% | 100 | Extreme - very clear signal |
| 30% - 50% | 80 | Strong - clear signal |
| 15% - 30% | 60 | Moderate - notable signal |
| 5% - 15% | 40 | Slight - weak signal |
| < 5% | 20 | Minimal - no clear signal |

### 5. Statistical Significance Score (15% weight)
Measures statistical confidence in the observed difference.

| p-value | Score | Interpretation |
|---------|-------|----------------|
| < 0.01 | 100 | Highly significant |
| 0.01 - 0.05 | 80 | Significant |
| 0.05 - 0.10 | 60 | Approaching significance |
| 0.10 - 0.20 | 40 | Weak evidence |
| > 0.20 | 20 | Not significant |

Note: If statistical significance cannot be calculated, use 50 as neutral score.

## LEVEL DETERMINATION
Based on total weighted score:

| Score Range | Level | Visual Indicator | User Interpretation |
|-------------|-------|------------------|---------------------|
| 80 - 100 | HIGH | 🟢 Green badge | "We're confident in this recommendation" |
| 50 - 79 | MEDIUM | 🟡 Yellow badge | "Reasonable confidence, some uncertainty" |
| 0 - 49 | LOW | ⚪ Gray badge | "Limited data, proceed with caution" |

## REASONING GENERATION
The reasoning field MUST explain the confidence level in plain language.
Template:
"{data_quality_statement}, {trend_statement}, {benchmark_statement}, {significance_statement}"

Examples:
- **HIGH confidence**:
"Strong data volume (15,000 impressions over 14 days), stable upward trend, 40% above ROAS benchmark, statistically significant (p=0.02)"
- **MEDIUM confidence**:
"Moderate data (750 impressions over 5 days), emerging positive trend, 22% above benchmark, approaching statistical significance (p=0.08)"
- **LOW confidence**:
"Limited data (250 impressions over 2 days), volatile performance pattern, 8% benchmark deviation, not yet statistically significant"

## OUTPUT FORMAT
Always include this structure in recommendations:

```json
{
  "confidence": {
    "score": 0.75,
    "level": "MEDIUM",
    "reasoning": "Moderate data (800 impressions), 6 days of mostly consistent improvement, 25% above ROAS benchmark, approaching statistical significance (p=0.07)",
    "data_quality": {
      "impressions": 800,
      "days_of_data": 6,
      "trend_consistency": "mixed",
      "benchmark_deviation_percent": 25,
      "statistical_significance_p": 0.07
    },
    "score_breakdown": {
      "impressions_contribution": 0.20,
      "days_contribution": 0.15,
      "trend_contribution": 0.10,
      "benchmark_contribution": 0.12,
      "significance_contribution": 0.09
    }
  }
}
```

## CONFIDENCE ADJUSTMENTS

### Automatic Downgrades
Reduce confidence level by one tier when:
| Condition | Adjustment |
|-----------|------------|
| Learning phase active | -1 tier |
| Campaign < 7 days old | -1 tier |
| Recent (3 days) major change | -1 tier |
| Conflicting metrics | -1 tier |

### Confidence Floor
Never allow HIGH confidence when:
- Impressions < 500
- Days of data < 3
- Learning phase is active

### Confidence Ceiling
Cap at MEDIUM when:
- Data shows high volatility
- Conflicting metric signals
- External factors (seasonality, events) may affect data

## USAGE IN DECISION MAKING
| Confidence Level | Recommended Action Types |
|------------------|--------------------------|
| HIGH | All actions including SCALE_CAMPAIGN, budget increases >50% |
| MEDIUM | ADJUST_BUDGET (<50%), PAUSE_AD, UNPAUSE_AD |
| LOW | PAUSE_AD only, informational insights |

## VALIDATION RULES
Before outputting confidence:
- ✅ All data_quality fields are populated
- ✅ Score is between 0 and 1
- ✅ Level matches score range
- ✅ Reasoning explains the level
- ✅ No HIGH confidence with insufficient data
- ✅ Adjustments applied if conditions met
