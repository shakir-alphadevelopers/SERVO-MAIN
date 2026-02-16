# Legacy Prompts

These prompt files are **no longer used** in the current architecture.

## Replaced By

### csv_analysis.md
**Replaced by**: Chain-based approach
- `_rules.md` (global rules)
- `performance_analysis_core.md` (core analysis)
- `csv_context_overrides.md` (CSV-specific context)

### meta_analysis.md
**Replaced by**: Chain-based approach
- `_rules.md` (global rules)
- `performance_analysis_core.md` (core analysis)
- `meta_context_overrides.md` (Meta-specific context)

## Why Changed?

The old single-prompt approach had limitations:
- No global rules consistency
- Duplicate logic across prompts
- Harder to maintain
- No composability

The new chain-based system:
- ✅ Always includes global rules
- ✅ Reuses core analysis logic
- ✅ Context-specific overrides
- ✅ Easy to extend

## Reference

See parent `README.md` for current architecture documentation.

**Kept for historical reference only.**
