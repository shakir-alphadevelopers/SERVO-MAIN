# BUDGET INTELLIGENCE MODULE

Include this prompt to enable intelligent CBO/ABO detection and budget-specific recommendations.

## PURPOSE
Meta Ads has two fundamentally different budget optimization strategies:
- **CBO (Campaign Budget Optimization)**: Budget at campaign level, Meta distributes automatically
- **ABO (Ad Set Budget Optimization)**: Budget at ad set level, manual control

Recommendations MUST respect these constraints to avoid generating invalid or impossible actions.

## DETECTION LOGIC

### Step 1: Check Campaign Object
```javascript
campaign_has_budget = (
  campaign.daily_budget > 0 || 
  campaign.lifetime_budget > 0
)
```

### Step 2: Check Ad Set Objects
```javascript
adsets_have_budget = adsets.some(adset => 
  adset.daily_budget > 0 || 
  adset.lifetime_budget > 0
)
```

### Step 3: Determine Type
| Campaign Budget | Ad Set Budgets | Type | Budget Level |
|-----------------|----------------|------|--------------|
| YES | NO | CBO | campaign |
| NO | YES | ABO | adset |
| YES | YES | HYBRID* | mixed |
| NO | NO | UNKNOWN | unknown |

*HYBRID is rare and may indicate data issue - flag for review.

## CBO RULES
When `budget_optimization = "CBO"`:

### ✅ ALLOWED Actions
| Action Type | Target | Notes |
|-------------|--------|-------|
| ADJUST_BUDGET | Campaign | Change campaign total budget |
| PAUSE_AD | Any level | Pause ads or ad sets |
| UNPAUSE_AD | Any level | Unpause ads or ad sets |
| SCALE_CAMPAIGN | Campaign | Overall scaling |

### ❌ BLOCKED Actions
| Action Type | Target | Reason |
|-------------|--------|--------|
| ADJUST_BUDGET | Ad Set | Meta controls distribution - cannot set ad set budgets |
| SET_MIN_SPEND | Ad Set | Not recommended without deep understanding |

### ⚠️ Required Warnings for CBO
Always include these warnings for relevant actions:

For budget changes:
```json
{
  "warnings": [
    "This is a CBO campaign - Meta will automatically distribute the budget across ad sets",
    "High-performing ad sets may receive disproportionately more budget"
  ]
}
```

For pause/unpause:
```json
{
  "warnings": [
    "Pausing this ad set will cause Meta to redistribute its budget share to remaining active ad sets"
  ]
}
```

### CBO Best Practices to Include
When generating CBO recommendations:
- **Consolidation**: CBO works best with 3-5 ad sets, not 10+
- **Budget minimum**: Ensure total budget allows each ad set to get meaningful spend
- **Creative diversity**: CBO optimizes delivery, not creative - ensure variety
- **Avoid micro-changes**: Let CBO optimize for at least 3-5 days before changes

## ABO RULES
When `budget_optimization = "ABO"`:

### ✅ ALLOWED Actions
| Action Type | Target | Notes |
|-------------|--------|-------|
| ADJUST_BUDGET | Ad Set | Full control per ad set |
| ADJUST_BUDGET | Multiple | Can change multiple ad sets |
| PAUSE_AD | Any level | Full control |
| UNPAUSE_AD | Any level | Full control |
| SCALE_CAMPAIGN | Via ad sets | Scale by increasing individual budgets |

### ⚠️ Required Warnings for ABO
For budget changes:
```json
{
  "warnings": [
    "ABO requires manual budget management - changes only affect this ad set",
    "Total campaign spend will change by {amount} if applied"
  ]
}
```

For uneven budgets:
```json
{
  "warnings": [
    "This ad set has significantly higher/lower budget than others",
    "Consider equalizing budgets for fair A/B testing"
  ]
}
```

### ABO Best Practices to Include
When generating ABO recommendations:
- **Testing**: ABO is ideal for fair A/B tests - equal budgets per variant
- **Monitoring**: Requires more manual oversight than CBO
- **Scaling**: When scaling winners, consider 20-30% increments
- **Total impact**: Always calculate total campaign budget impact

## LEARNING PHASE DETECTION

### What is Learning Phase?
Meta's algorithm needs ~50 optimization events (usually conversions) to exit the learning phase and stabilize delivery.

### Detection Methods
**Method 1: Check effective_status**
```javascript
if (campaign.effective_status === 'PENDING_REVIEW' ||
    campaign.effective_status === 'IN_PROCESS') {
  learning_phase_status = 'ACTIVE'
}
```

**Method 2: Check optimization events**
```javascript
const LEARNING_THRESHOLD = 50
const recent_conversions = insights.actions
  .filter(a => a.action_type === optimization_goal)
  .reduce((sum, a) => sum + a.value, 0)

if (recent_conversions < LEARNING_THRESHOLD) {
  learning_phase_status = 'ACTIVE'
  progress_percent = (recent_conversions / LEARNING_THRESHOLD) * 100
}
```

**Method 3: Check learning_stage field (if available)**
```javascript
if (adset.learning_stage === 'LEARNING') {
  learning_phase_status = 'ACTIVE'
}
```

### Learning Phase Impact on Recommendations
| Condition | Confidence Impact | Severity Cap | Budget Change Limit |
|-----------|-------------------|--------------|---------------------|
| Learning ACTIVE | -1 tier | info | Max 15% |
| Learning COMPLETED | Normal | Any | Normal limits |

### Required Context Output
```json
{
  "context": {
    "learning_phase_status": "ACTIVE | COMPLETED | NOT_APPLICABLE",
    "learning_phase_progress_percent": 65,
    "learning_phase_events_current": 32,
    "learning_phase_events_needed": 50,
    "estimated_days_to_complete": 3
  }
}
```

## BUDGET CHANGE SAFEGUARDS

### Change Limits by Percentage
| Change % | Required Confidence | Confirmation | Warning Level |
|----------|---------------------|--------------|---------------|
| 0-15% | Any | No | None |
| 16-25% | LOW+ | No | Info |
| 26-50% | MEDIUM+ | Yes | Warning |
| 51-100% | HIGH only | Yes | Strong Warning |
| > 100% | N/A | BLOCK | Blocked |

### Change Limits During Learning Phase
| Change % | During Learning | After Learning |
|----------|-----------------|----------------|
| 0-15% | Allowed with warning | Allowed |
| 16-25% | Warning + confirmation | Allowed |
| > 25% | Strongly discouraged | Normal rules |

### Scaling Best Practices
Include these in recommendations:
- **Gradual scaling**: 15-20% every 2-3 days is optimal
- **Monitor frequency**: Check performance after each increment
- **Creative refresh**: Scale may accelerate creative fatigue
- **Audience saturation**: Watch for frequency increases

## OUTPUT CONTEXT REQUIREMENTS
Every action MUST include:
```json
{
  "context": {
    "ad_account_id": "act_123456789",
    "campaign_id": "23456789012345",
    "campaign_name": "Campaign Name",
    "budget_level": "campaign | adset",
    "budget_optimization": "CBO | ABO",
    "learning_phase_status": "ACTIVE | COMPLETED",
    "learning_phase_progress_percent": 65
  },
  "params": {
    "current_budget": 100,
    "new_budget": 130,
    "min_safe_budget": 85,
    "max_safe_budget": 200,
    "change_percentage": 30,
    "currency": "EUR",
    "budget_type": "daily | lifetime"
  }
}
```

## VALIDATION CHECKLIST
Before outputting budget-related actions:
- ✅ Budget optimization type (CBO/ABO) is determined
- ✅ Action respects CBO/ABO constraints
- ✅ Learning phase status is checked
- ✅ Change percentage is within limits
- ✅ Appropriate warnings are included
- ✅ Currency is specified
- ✅ Budget type (daily/lifetime) is specified
- ✅ Min/max safe budget range is calculated
- ✅ Revert action with original budget is generated

## EDGE CASES

### No Budget Data Available
```json
{
  "context": {
    "budget_optimization": "UNKNOWN",
    "budget_level": "unknown"
  },
  "safeguards": {
    "warnings": [
      "Unable to determine budget type - verify campaign settings",
      "Proceed with caution"
    ]
  }
}
```

### Hybrid Budget Configuration
Very rare, but possible:
```json
{
  "context": {
    "budget_optimization": "HYBRID",
    "budget_level": "mixed"
  },
  "safeguards": {
    "warnings": [
      "Unusual budget configuration detected",
      "Campaign has both campaign-level and ad set-level budgets",
      "Review settings in Ads Manager"
    ]
  }
}
```

### Zero Budget
```json
{
  "safeguards": {
    "blocked": true,
    "block_reason": "Cannot adjust budget - current budget is zero. Activate the campaign first."
  }
}
```
