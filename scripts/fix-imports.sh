#!/bin/bash

# Fix all remaining import path issues

echo "Fixing import paths..."

# Fix any remaining old-style component imports
find src -type f \( -name "*.ts" -o -name "*.tsx" \) -exec sed -i '' \
  -e "s|from './AnalysisResults/|from '@/components/features/analysis/AnalysisResults/|g" \
  -e "s|from '../AnalysisResults/|from '@/components/features/analysis/AnalysisResults/|g" \
  -e "s|from '../../AnalysisResults/|from '@/components/features/analysis/AnalysisResults/|g" \
  {} \;

# Fix PremiumAnimations import
find src -type f \( -name "*.ts" -o -name "*.tsx" \) -exec sed -i '' \
  -e "s|from '@/components/shared/ui/PremiumAnimations'|from '@/components/shared/ui/PremiumAnimations'|g" \
  -e "s|from './shared/PremiumAnimations'|from '@/components/shared/ui/PremiumAnimations'|g" \
  -e "s|from '../shared/PremiumAnimations'|from '@/components/shared/ui/PremiumAnimations'|g" \
  {} \;

# Fix AnimatedSparkline import  
find src -type f \( -name "*.ts" -o -name "*.tsx" \) -exec sed -i '' \
  -e "s|from './shared/AnimatedSparkline'|from '@/components/shared/charts/AnimatedSparkline'|g" \
  -e "s|from '../shared/AnimatedSparkline'|from '@/components/shared/charts/AnimatedSparkline'|g" \
  {} \;

echo "Import paths fixed!"
