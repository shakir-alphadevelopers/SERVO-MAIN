# Storage Service Integration Plan

## Overview
This document outlines the plan to migrate from scattered, direct Firebase Storage usage to the unified `StorageService`.

## Current Usage Audit

### 1. CreativeStudio (`src/components/features/creative/CreativeStudio.tsx`)
- **Usage**: Uploads generated banners.
- **Current Path**: `users/{userId}/creative_upgrades/{timestamp}.jpg`
- **Method**: Direct `uploadBytes` and `getDownloadURL`.
- **Migration Priority**: High (Phase 2, Step 2)
- **Target Path**: `workspaces/{workspaceId}/creatives/images/{bannerId}/assets/original.jpg`

### 2. Database Service (`src/services/core/dbService.ts`)
- **Usage**: Variable, primarily for `uploadBannerImage` function used in legacy uploads.
- **Current Path**: `banners/{userId}/{collectionId}/{sizeId}.jpg`
- **Method**: Direct `uploadBytes` and `getDownloadURL`.
- **Migration Priority**: Medium (Phase 2, Step 3)
- **Target Path**: `workspaces/{workspaceId}/creatives/images/{bannerId}/assets/original.jpg`

### 3. CSV Dashboard (`src/components/features/analysis/CsvDashboard.tsx`)
- **Usage**: Uploads CSV files for analysis.
- **Current Path**: `users/{userId}/csv-uploads/{fileId}`
- **Method**: Direct `uploadString` (or bytes) and `getDownloadURL`.
- **Migration Priority**: Medium (Phase 2, Step 4)
- **Target Path**: `workspaces/{workspaceId}/uploads/{userId}/csv/{uploadId}/original.csv`

### 4. Firebase Config (`src/services/core/firebase.ts`)
- **Usage**: Initializes storage instance.
- **Status**: Keep as is (source of truth).

## Migration Roadmap

### Phase 2: Core Components (Current)
1.  **CreativeStudio**: Migrate to `StorageService.uploadBanner` and metadata standards.
2.  **dbService**: Update helper functions to use `StorageService`.
3.  **CsvDashboard**: Add CSV support to `StorageService` and migrate component.

### Phase 3: Advanced Features (Future)
-   Migrate complex analytics storage.
-   Implement file management UI.
-   Data migration scripts for old content (if needed).

## Progress
- [x] Audit Codebase
- [x] Create Integration Plan
- [ ] Migrate CreativeStudio
- [ ] Migrate dbService
- [ ] Migrate CsvDashboard
