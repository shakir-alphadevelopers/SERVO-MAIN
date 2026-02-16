# AdPilot Prompt Architecture

## Global Rules
- _rules.md (applies to all chains)

## Creative Studio Chain
_rules
→ creative_detect
→ human calibration
→ creative_audit
→ banner_upgrade

## Performance Analysis
_rules
→ performance_analysis_core
→ csv_context_overrides (optional)
→ meta_context_overrides (optional)

## Multi-Dimension Analysis
_rules
→ performance_analysis_core
→ csv_context_overrides (for each dimension)

## Strategy (Pre-Data)
_rules
→ strategy_analysis

## Legacy Files
See `legacy/` folder for old single-prompt files (no longer used).
