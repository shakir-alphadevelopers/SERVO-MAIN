#!/bin/bash

# Script to update all import paths in the reorganized project

echo "Updating import paths in all TypeScript/TSX files..."

# Update imports in src/components directory
find src/components -type f \( -name "*.ts" -o -name "*.tsx" \) -exec sed -i '' \
  -e 's|from ['\''"]\.\.\/services\/|from "@/services/api/|g' \
  -e 's|from ['\''"]\.\.\/\.\.\/services\/|from "@/services/api/|g' \
  -e 's|from ['\''"]\.\.\/\.\.\/\.\.\/services\/|from "@/services/api/|g' \
  -e 's|from ['\''"]\.\.\/types|from "@/types|g' \
  -e 's|from ['\''"]\.\.\/\.\.\/types|from "@/types|g' \
  -e 's|from ['\''"]\.\.\/\.\.\/\.\.\/types|from "@/types|g' \
  -e 's|from ['\''"]\.\.\/utils\/|from "@/utils/|g' \
  -e 's|from ['\''"]\.\.\/\.\.\/utils\/|from "@/utils/|g' \
  -e 's|from ['\''"]\.\.\/\.\.\/\.\.\/utils\/|from "@/utils/|g' \
  -e 's|from ['\''"]\.\.\/hooks\/|from "@/hooks/|g' \
  -e 's|from ['\''"]\.\.\/\.\.\/hooks\/|from "@/hooks/|g' \
  -e 's|from ['\''"]\.\.\/\.\.\/\.\.\/hooks\/|from "@/hooks/|g' \
  -e 's|from ['\''"]\.\.\/config\/|from "@/config/|g' \
  -e 's|from ['\''"]\.\.\/\.\.\/config\/|from "@/config/|g' \
  -e 's|from ['\''"]\.\.\/\.\.\/\.\.\/config\/|from "@/config/|g' \
  -e 's|from ['\''"]\.\.\/styles\/|from "@/styles/|g' \
  -e 's|from ['\''"]\.\.\/\.\.\/styles\/|from "@/styles/|g' \
  -e 's|from ['\''"]\.\.\/\.\.\/\.\.\/styles\/|from "@/styles/|g' \
  -e 's|from ['\''"]\.\.\/components\/|from "@/components/|g' \
  -e 's|from ['\''"]\.\.\/\.\.\/components\/|from "@/components/|g' \
  -e 's|from ['\''"]\.\.\/\.\.\/\.\.\/components\/|from "@/components/|g' \
  {} \;

# Update imports in src/services directory
find src/services -type f \( -name "*.ts" -o -name "*.tsx" \) -exec sed -i '' \
  -e 's|from ['\''"]\.\.\/firebase|from "@/services/core/firebase|g' \
  -e 's|from ['\''"]\.\.\/dbService|from "@/services/core/dbService|g' \
  -e 's|from ['\''"]\.\.\/aiRunner|from "@/services/api/aiRunner|g' \
  -e 's|from ['\''"]\.\.\/geminiService|from "@/services/api/geminiService|g' \
  -e 's|from ['\''"]\.\.\/metaService|from "@/services/integrations/metaService|g' \
  -e 's|from ['\''"]\.\.\/types|from "@/types|g' \
  -e 's|from ['\''"]\.\.\/\.\.\/types|from "@/types|g' \
  {} \;

# Update CSS imports in AnalysisResults components
find src/components/features/analysis/AnalysisResults -type f \( -name "*.ts" -o -name "*.tsx" \) -exec sed -i '' \
  -e 's|import ['\''"]\.\.\/\.\.\/\.\.\/styles\/|import "@/styles/|g' \
  -e 's|import ['\''"]\.\.\/\.\.\/\.\.\/\.\.\/styles\/|import "@/styles/|g' \
  {} \;

echo "Import paths updated successfully!"
