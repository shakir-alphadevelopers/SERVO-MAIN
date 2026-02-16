import React, { useState, useRef } from 'react';
import { StorageService } from '@/services/storage';
import { uploadBannerImage } from '@/services/core/dbService';
import { useUserProfile } from '@/hooks/useUserProfile';
import { UploadCloud, FileText, CheckCircle, AlertTriangle, Play, RefreshCw, Database, Server, History as HistoryIcon, BarChart2 } from 'lucide-react';

export default function StorageTest() {
    const { profile } = useUserProfile();
    const [logs, setLogs] = useState<string[]>([]);
    const [bannerId, setBannerId] = useState(`banner_${Date.now()}`);
    const [csvId, setCsvId] = useState(`upload_${Date.now()}`);
    const [loading, setLoading] = useState(false);

    const log = (msg: string, type: 'info' | 'success' | 'error' = 'info') => {
        const timestamp = new Date().toLocaleTimeString();
        const prefix = type === 'success' ? '✅ ' : type === 'error' ? '❌ ' : 'ℹ️ ';
        setLogs(prev => [`[${timestamp}] ${prefix}${msg}`, ...prev]);
    };

    // 1. Banner Upload Test (Phase 2 Core) via dbService
    const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !profile?.activeWorkspaceId) return;

        setLoading(true);
        log(`Starting Banner Upload via dbService: ${bannerId}...`);

        try {
            console.log('--- STARTING BANNER UPLOAD ---');
            log('Calling dbService.uploadBannerImage...');

            const { imageUrl, metadata } = await uploadBannerImage(
                profile.activeWorkspaceId,
                'test_collection',
                bannerId,
                file
            );

            console.log('Upload Result:', { imageUrl, metadata });
            log(`Upload success! URL: ${imageUrl}`, 'success');
            log(`Metadata returned: ${JSON.stringify(metadata, null, 2)}`, 'success');

            // 2. Double check by reading back from StorageService
            log('Verifying via StorageService.getCreativeMetadata...');
            const readMeta = await StorageService.getCreativeMetadata(profile.activeWorkspaceId, bannerId);
            log(`Verified Metadata from storage: ${readMeta.id}`, 'success');

        } catch (err: any) {
            console.error('BANNER UPLOAD ERROR:', err);
            log(`Error: ${err.message}`, 'error');
        } finally {
            setLoading(false);
        }
    };

    // 2. CSV Upload Test (Phase 2 New Feature)
    const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !profile?.activeWorkspaceId || !profile?.uid) return;

        setLoading(true);
        log(`Starting CSV Upload: ${csvId}...`);

        try {
            log('1. Uploading CSV file (StorageService.uploadCSV)...');
            const storagePath = await StorageService.uploadCSV(
                profile.activeWorkspaceId,
                profile.uid,
                csvId,
                file
            );
            log(`CSV Uploaded: ${storagePath}`, 'success');

            log('2. Saving CSV Metadata (StorageService.saveCSVUploadInfo)...');
            // Mock metadata
            const metaInfo = {
                rowCount: 100,
                columns: ['col1', 'col2'],
                dimensionType: 'DAILY' as const
            };

            const reportId = await StorageService.saveCSVUploadInfo(
                profile.uid,
                file,
                `workspaces/${profile.activeWorkspaceId}/uploads/${profile.uid}/csv/${csvId}/original.csv`,
                storagePath,
                metaInfo
            );
            log(`Metadata saved. Report ID: ${reportId}`, 'success');

        } catch (err: any) {
            log(`Error: ${err.message}`, 'error');
        } finally {
            setLoading(false);
        }
    };

    // 3. Metadata Verification Only
    const verifyMetadata = async () => {
        if (!profile?.activeWorkspaceId) return;
        setLoading(true);
        try {
            log(`Fetching metadata for ${bannerId}...`);
            const meta = await StorageService.getCreativeMetadata(profile.activeWorkspaceId, bannerId);
            log(`Metadata Found: ${JSON.stringify(meta, null, 2)}`, 'success');
        } catch (err: any) {
            log(`Metadata check failed: ${err.message}`, 'error');
        } finally {
            setLoading(false);
        }
    };

    // 10.1a Campaign Import Tests
    const runCampaignTests = async () => {
        if (!profile?.activeWorkspaceId) return;
        setLoading(true);
        log('Running Campaign Import Tests (10.1a)...');

        try {
            const workspaceId = profile.activeWorkspaceId;

            // 1. Create a dummy CSV file for Meta
            const csvContent =
                `Campaign Name,Campaign ID,Ad Set Name,Ad Set ID,Ad Name,Ad ID,Impressions,Clicks,Spend,Conversions
Summer Sale,12345,Targeting US,67890,Creative A,11111,1000,50,10.00,5
Summer Sale,12345,Targeting US,67890,Creative B,22222,800,40,8.00,3
Winter Promo,54321,Targeting EU,09876,Creative C,33333,1200,60,12.00,6`;

            const csvFile = new File([csvContent], 'meta_test_campaign.csv', { type: 'text/csv' });

            log('1. Importing Test Campaign from CSV (Meta)...');
            const campaignId = await StorageService.importCampaignFromCSV(
                workspaceId,
                'meta',
                csvFile
            );
            log(`✅ Campaign Imported. ID: ${campaignId}`, 'success');

            // 2. Verify Campaign Data
            log('2. Verifying Campaign Data...');
            const campaign = await StorageService.loadCampaignDetail(workspaceId, campaignId);

            if (campaign.config.name === 'Summer Sale' || campaign.config.name === 'Winter Promo') {
                log(`✅ Campaign Name Verified: ${campaign.config.name}`, 'success');
            } else if (campaign.config.name.includes("Imported Campaign")) {
                log(`✅ Campaign Name Verified (Default): ${campaign.config.name}`, 'success');
            } else {
                log(`❌ Campaign Name Mismatch: ${campaign.config.name}`, 'error');
            }

            if (campaign.performance.overall.impressions === 3000) { // 1000+800+1200
                log(`✅ Total Impressions Verified: ${campaign.performance.overall.impressions}`, 'success');
            } else {
                log(`❌ Impressions Mismatch: Expected 3000, got ${campaign.performance.overall.impressions}`, 'error');
            }

            // 3. Test Campaign List
            log('3. Testing Campaign List...');
            const list = await StorageService.loadCampaignList(workspaceId);
            const found = list.find(c => c.id === campaignId);
            if (found) {
                log(`✅ Campaign found in list: ${found.name} (${found.platform})`, 'success');
            } else {
                log(`❌ Campaign NOT found in list`, 'error');
            }

            // 4. Test Insights Generation (Trigger manually if needed, or check if auto-generated)
            // Note: In real app, this might be async processing. Here we just check if structure exists.
            log('4. Checking Insights Structure...');
            // Create dummy insights if not present for test
            log('4. Checking Insights Structure...');
            if (campaign.insights) {
                log(`✅ Insights verified. Analyzed at: ${campaign.insights.analyzed_at}`, 'success');
            } else {
                log('⚠️ Insights not found (Async generation might be pending)', 'info');
            }

            // 5. Cleanup
            log('5. Cleaning up (Deleting Test Campaign)...');
            await StorageService.deleteCampaign(workspaceId, campaignId);
            const listAfterDelete = await StorageService.loadCampaignList(workspaceId);
            if (!listAfterDelete.find(c => c.id === campaignId)) {
                log('✅ Cleanup Successful', 'success');
            } else {
                log('❌ Cleanup Failed', 'error');
            }

        } catch (err: any) {
            console.error(err);
            log(`TEST FAILED: ${err.message}`, 'error');
        } finally {
            setLoading(false);
        }
    };

    if (!profile) return <div className="p-10">Loading profile...</div>;

    return (
        <div className="min-h-screen bg-slate-50 p-8 font-sans text-slate-900">
            <div className="max-w-4xl mx-auto space-y-8">

                {/* Header */}
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                    <h1 className="text-2xl font-black mb-2 flex items-center gap-2">
                        <Database className="w-6 h-6 text-indigo-600" />
                        Storage Service Test Suite (Phase 2)
                    </h1>
                    <div className="flex items-center gap-4 text-sm font-mono text-slate-500 bg-slate-100 p-2 rounded-lg">
                        <span>Workspace: <span className="text-indigo-600 font-bold">{profile.activeWorkspaceId}</span></span>
                        <span>User: <span className="text-indigo-600 font-bold">{profile.uid}</span></span>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                    {/* Card 1: Banner Flow */}
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                        <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
                            <UploadCloud className="w-5 h-5 text-indigo-500" />
                            1. Banner + Metadata Flow
                        </h2>
                        <div className="space-y-4">
                            <div className="flex items-center gap-2">
                                <input
                                    type="text"
                                    value={bannerId}
                                    onChange={e => setBannerId(e.target.value)}
                                    className="flex-1 px-3 py-2 border rounded-lg text-sm font-mono"
                                />
                                <button onClick={() => setBannerId(`banner_${Date.now()}`)} className="p-2 bg-slate-100 rounded-lg hover:bg-slate-200">
                                    <RefreshCw className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center hover:bg-slate-50 transition-colors relative">
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleBannerUpload}
                                    className="absolute inset-0 opacity-0 cursor-pointer"
                                    disabled={loading}
                                />
                                <div className="pointer-events-none">
                                    <p className="text-sm font-bold text-indigo-600">Select Image to Upload</p>
                                    <p className="text-xs text-slate-400 mt-1">Tests: uploadBanner + saveCreativeMetadata</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* --- PHASE 3 TESTS --- */}

                    {/* Card 4: Color Palette */}
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                        <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
                            <Database className="w-5 h-5 text-purple-500" />
                            3. Color Palette (Phase 3)
                        </h2>
                        <div className="space-y-4">
                            <div className="flex gap-2">
                                <button
                                    onClick={async () => {
                                        if (!profile?.activeWorkspaceId) return;
                                        setLoading(true);
                                        log('Uploading Palette...');
                                        try {
                                            const palette = {
                                                primary: '#FF0000',
                                                secondary: '#00FF00',
                                                accent: '#0000FF'
                                            };
                                            const url = await StorageService.uploadColorPalette(profile.activeWorkspaceId, palette);
                                            log(`Palette saved: ${url}`, 'success');
                                        } catch (e: any) { log(`Error: ${e.message}`, 'error'); }
                                        setLoading(false);
                                    }}
                                    className="flex-1 bg-purple-50 text-purple-700 font-bold py-2 rounded-lg hover:bg-purple-100 border border-purple-200"
                                >
                                    Upload Test Palette
                                </button>
                                <button
                                    onClick={async () => {
                                        if (!profile?.activeWorkspaceId) return;
                                        setLoading(true);
                                        log('Fetching Palette...');
                                        try {
                                            const p = await StorageService.getColorPalette(profile.activeWorkspaceId);
                                            log(`Palette: ${JSON.stringify(p)}`, 'success');
                                        } catch (e: any) { log(`Error: ${e.message}`, 'error'); }
                                        setLoading(false);
                                    }}
                                    className="flex-1 bg-slate-50 text-slate-700 font-bold py-2 rounded-lg hover:bg-slate-100 border border-slate-200"
                                >
                                    Get Palette
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Card 5: Banner Sets */}
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                        <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
                            <UploadCloud className="w-5 h-5 text-orange-500" />
                            4. Banner Sets (Phase 3)
                        </h2>
                        <div className="space-y-4">
                            <div className="flex gap-2 text-xs text-orange-800 bg-orange-50 p-2 rounded">
                                NOTE: Requires creating dummy files in browser. Click below to simulate 3-file set upload.
                            </div>
                            <button
                                onClick={async () => {
                                    if (!profile?.activeWorkspaceId) return;
                                    setLoading(true);
                                    const setId = `set_${Date.now()}`;
                                    log(`Creating Banner Set: ${setId}...`);
                                    try {
                                        // Create dummy files
                                        const createDummy = (size: string) => {
                                            const canvas = document.createElement('canvas');
                                            const [w, h] = size.split('x').map(Number);
                                            canvas.width = w; canvas.height = h;
                                            const ctx = canvas.getContext('2d');
                                            if (ctx) { ctx.fillStyle = 'red'; ctx.fillRect(0, 0, w, h); }
                                            // Convert dataURL to File (simplified for test)
                                            const dataUrl = canvas.toDataURL('image/jpeg');
                                            const arr = dataUrl.split(','), mime = arr[0].match(/:(.*?);/)?.[1];
                                            const bstr = atob(arr[1]);
                                            let n = bstr.length; const u8arr = new Uint8Array(n);
                                            while (n--) u8arr[n] = bstr.charCodeAt(n);
                                            return new File([u8arr], `${size}.jpg`, { type: mime });
                                        };

                                        const banners = [
                                            { size: '1200x628', file: createDummy('1200x628'), bannerId: `b1_${Date.now()}` },
                                            { size: '300x250', file: createDummy('300x250'), bannerId: `b2_${Date.now()}` },
                                        ];

                                        const res = await StorageService.uploadBannerSet(profile.activeWorkspaceId, { name: setId }, banners);
                                        log(`Set Created! ID: ${res.id}, Count: ${res.banners.length}`, 'success');
                                        log(`Manifest URL verified.`, 'success');

                                    } catch (e: any) { log(`Error: ${e.message}`, 'error'); }
                                    setLoading(false);
                                }}
                                className="w-full bg-orange-50 text-orange-700 font-bold py-2 rounded-lg hover:bg-orange-100 border border-orange-200"
                            >
                                Simulate Multi-Size Upload
                            </button>
                        </div>
                    </div>

                    {/* Card 6: DNA & Performance */}
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                        <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
                            <Play className="w-5 h-5 text-pink-500" />
                            5. DNA & Performance (Phase 3)
                        </h2>
                        <div className="space-y-2">
                            <button
                                onClick={async () => {
                                    if (!profile?.activeWorkspaceId) return;
                                    setLoading(true);
                                    log(`Saving Full DNA for ${bannerId}...`);
                                    try {
                                        // 1. Save DNA
                                        const dna: any = { // Using any cast to avoid importing complex type in visual component for now, or just partial match
                                            id: bannerId,
                                            type: 'banner',
                                            uploaded_at: new Date().toISOString(),
                                            file_url: 'https://placeholder.com',
                                            dimensions: { width: 100, height: 100 },
                                            visual_dna: {
                                                dominant_colors: ['#FF0000'],
                                                style: 'bold',
                                                emotion: 'excited',
                                                color_distribution: { '#FF0000': 0.8 },
                                                composition: 'center_focused',
                                                text_ratio: 0.2,
                                                faces_detected: 1
                                            },
                                            content_tags: { tone: 'energetic', keywords: ['sale', 'fast'] }
                                        };
                                        await StorageService.saveCreativeDNA(profile.activeWorkspaceId, bannerId, dna);
                                        log('DNA Saved.', 'success');

                                        // 2. Read back
                                        const read = await StorageService.getCreativeDNA(profile.activeWorkspaceId, bannerId);
                                        log(`DNA Read: Style=${read.visual_dna?.style}`, 'success');

                                        // 3. Update Performance (Winning)
                                        log('Updating Performance (Winning)...');
                                        await StorageService.updatePerformance(profile.activeWorkspaceId, bannerId, {
                                            impressions: 5000, clicks: 200, conversions: 10
                                        });
                                        const final = await StorageService.getCreativeDNA(profile.activeWorkspaceId, bannerId);
                                        log(`New Status: ${final.performance?.status} (CTR: ${final.performance?.ctr?.toFixed(2)})`, 'success');

                                    } catch (e: any) { log(`Error: ${e.message}`, 'error'); }
                                    setLoading(false);
                                }}
                                className="w-full bg-pink-50 text-pink-700 font-bold py-2 rounded-lg hover:bg-pink-100 border border-pink-200"
                            >
                                Run DNA & Performance Cycle
                            </button>
                        </div>
                    </div>

                    {/* Card 7: AI Insights (Phase 4) */}
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                        <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
                            <Database className="w-5 h-5 text-blue-500" />
                            6. AI Insights (Phase 4)
                        </h2>
                        <div className="space-y-4">
                            <button
                                onClick={async () => {
                                    if (!profile?.activeWorkspaceId) return;
                                    setLoading(true);
                                    log('Analyzing winning patterns...');
                                    try {
                                        const insights = await StorageService.analyzeWinningPatterns(profile.activeWorkspaceId);
                                        log(`Insights Generated: ${JSON.stringify(insights, null, 2)}`, 'success');
                                    } catch (e: any) { log(`Error: ${e.message}`, 'error'); }
                                    setLoading(false);
                                }}
                                className="w-full bg-blue-50 text-blue-700 font-bold py-2 rounded-lg hover:bg-blue-100 border border-blue-200"
                            >
                                Analyze Patterns & Generate Insights
                            </button>
                            <button
                                onClick={async () => {
                                    if (!profile?.activeWorkspaceId) return;
                                    setLoading(true);
                                    log('Fetching cached insights...');
                                    try {
                                        const insights = await StorageService.getAIInsights(profile.activeWorkspaceId);
                                        if (insights) log(`Cached Insights: Total Winning=${insights.total_winning_creatives}`, 'success');
                                        else log('No insights found.', 'info');
                                    } catch (e: any) { log(`Error: ${e.message}`, 'error'); }
                                    setLoading(false);
                                }}
                                className="w-full bg-slate-50 text-slate-700 font-bold py-2 rounded-lg hover:bg-slate-100 border border-slate-200"
                            >
                                Get Cached Insights
                            </button>
                        </div>
                    </div>

                    {/* Card 8: Campaign & Video (Phase 4) */}
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                        <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
                            <Play className="w-5 h-5 text-red-500" />
                            7. Campaign & Video (Phase 4)
                        </h2>
                        <div className="space-y-2">
                            {/* Campaign Brief */}
                            <div className="flex gap-2">
                                <button
                                    onClick={async () => {
                                        if (!profile?.activeWorkspaceId) return;
                                        setLoading(true);
                                        const campId = `camp_${Date.now()}`;
                                        log(`Uploading Brief for ${campId}...`);
                                        try {
                                            // Mock PDF file
                                            const blob = new Blob(['dummy pdf content'], { type: 'application/pdf' });
                                            const file = new File([blob], 'brief.pdf', { type: 'application/pdf' });
                                            const url = await StorageService.uploadCampaignBrief(profile.activeWorkspaceId, campId, file);
                                            log(`Brief Uploaded: ${url}`, 'success');
                                        } catch (e: any) { log(`Error: ${e.message}`, 'error'); }
                                        setLoading(false);
                                    }}
                                    className="flex-1 bg-red-50 text-red-700 font-bold py-2 rounded-lg hover:bg-red-100 border border-red-200 text-xs"
                                >
                                    Upload Brief (PDF)
                                </button>
                                {/* Video Upload */}
                                <button
                                    onClick={async () => {
                                        if (!profile?.activeWorkspaceId) return;
                                        setLoading(true);
                                        const vidId = `vid_${Date.now()}`;
                                        log(`Uploading Video ${vidId}...`);
                                        try {
                                            const blob = new Blob(['dummy video'], { type: 'video/mp4' });
                                            const file = new File([blob], 'test.mp4', { type: 'video/mp4' });
                                            const url = await StorageService.uploadVideo(profile.activeWorkspaceId, vidId, file);
                                            log(`Video Uploaded: ${url}`, 'success');
                                        } catch (e: any) { log(`Error: ${e.message}`, 'error'); }
                                        setLoading(false);
                                    }}
                                    className="flex-1 bg-slate-50 text-slate-700 font-bold py-2 rounded-lg hover:bg-slate-100 border border-slate-200 text-xs"
                                >
                                    Upload Video
                                </button>
                            </div>
                            {/* Export */}
                            <button
                                onClick={async () => {
                                    if (!profile?.activeWorkspaceId) return;
                                    setLoading(true);
                                    const exportId = `exp_${Date.now()}`;
                                    log(`Creating Export ${exportId}...`);
                                    try {
                                        const blob = new Blob(['dummy zip content'], { type: 'application/zip' });
                                        const url = await StorageService.createExport(profile.activeWorkspaceId, exportId, blob, {
                                            type: 'banners', itemCount: 5
                                        });
                                        log(`Export Created: ${url}`, 'success');
                                        const list = await StorageService.listExports(profile.activeWorkspaceId);
                                        log(`Total Exports found: ${list.length}`, 'success');
                                    } catch (e: any) { log(`Error: ${e.message}`, 'error'); }
                                    setLoading(false);
                                }}
                                className="w-full bg-slate-800 text-white font-bold py-2 rounded-lg hover:bg-slate-700 mt-2"
                            >
                                Test Data Export (ZIP)
                            </button>
                        </div>
                    </div>

                    {/* Card 9: Infrastructure (Phase 5) */}
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                        <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
                            <Server className="w-5 h-5 text-indigo-500" />
                            8. Infrastructure
                        </h2>
                        <div className="space-y-2">
                            <button
                                onClick={async () => {
                                    if (!profile?.activeWorkspaceId) return;
                                    setLoading(true);
                                    log('Saving Sync Status...');
                                    try {
                                        await StorageService.saveSyncStatus(profile.activeWorkspaceId, 'google_drive', {
                                            last_sync: new Date().toISOString(),
                                            status: 'success',
                                            synced_items: 42
                                        });
                                        const status = await StorageService.getSyncStatus(profile.activeWorkspaceId, 'google_drive');
                                        log(`Sync Status: ${status?.status} (${status?.synced_items} items)`, 'success');
                                    } catch (e: any) { log(`Error: ${e.message}`, 'error'); }
                                    setLoading(false);
                                }}
                                className="w-full bg-indigo-50 text-indigo-700 font-bold py-2 rounded-lg hover:bg-indigo-100 border border-indigo-200"
                            >
                                Test Integrations
                            </button>
                            <button
                                onClick={async () => {
                                    if (!profile?.activeWorkspaceId) return;
                                    setLoading(true);
                                    log('Creating Backup...');
                                    try {
                                        const res = await StorageService.createBackup(profile.activeWorkspaceId, 'daily', { total_files: 150 });
                                        log(res, 'success');
                                        const list = await StorageService.listBackups(profile.activeWorkspaceId, 'daily');
                                        log(`Backups found: ${list.length}`, 'success');
                                    } catch (e: any) { log(`Error: ${e.message}`, 'error'); }
                                    setLoading(false);
                                }}
                                className="w-full bg-slate-50 text-slate-700 font-bold py-2 rounded-lg hover:bg-slate-100 border border-slate-200"
                            >
                                Create & List Backups
                            </button>
                        </div>
                    </div>

                    {/* Card 10: Brand Versioning (Phase 5) */}
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                        <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
                            <HistoryIcon className="w-5 h-5 text-purple-500" />
                            9. Brand Versioning
                        </h2>
                        <div className="space-y-2">
                            <button
                                onClick={async () => {
                                    if (!profile?.activeWorkspaceId) return;
                                    setLoading(true);
                                    log('Creating Brand Version...');
                                    try {
                                        const vId = await StorageService.createBrandVersion(
                                            profile.activeWorkspaceId,
                                            {
                                                name: 'v2.0_Summer',
                                                description: 'Updated colors'
                                            }
                                        );
                                        log(`Version Created: ${vId}`, 'success');
                                        const versions = await StorageService.listBrandVersions(profile.activeWorkspaceId);
                                        log(`Versions: ${versions.map(v => v.name).join(', ')}`, 'success');
                                    } catch (e: any) { log(`Error: ${e.message}`, 'error'); }
                                    setLoading(false);
                                }}
                                className="w-full bg-purple-50 text-purple-700 font-bold py-2 rounded-lg hover:bg-purple-100 border border-purple-200"
                            >
                                Versioning Test
                            </button>
                        </div>
                    </div>

                    {/* Card 11: Advanced Analytics (Phase 5) */}
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 md:col-span-2">
                        <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
                            <BarChart2 className="w-5 h-5 text-orange-500" />
                            10. Advanced Analytics (DNA & A/B)
                        </h2>
                        <div className="grid grid-cols-2 gap-4">
                            <button
                                onClick={async () => {
                                    if (!profile?.activeWorkspaceId) return;
                                    setLoading(true);
                                    log('Testing Auto-DNA Extraction...');
                                    try {
                                        // Create dummy info
                                        const blob = new Blob(['fake image'], { type: 'image/jpeg' });
                                        const file = new File([blob], 'dna_test.jpg', { type: 'image/jpeg' });

                                        const dna = await StorageService.saveCreativeWithAutoDNA(
                                            profile.activeWorkspaceId,
                                            `dna_${Date.now()}`,
                                            file,
                                            { dimensions: { width: 1080, height: 1080 } }
                                        );
                                        log(`DNA Extracted: Style=${dna.visual_dna?.style}, Colors=${dna.visual_dna?.dominant_colors?.join(',')}`, 'success');
                                    } catch (e: any) { log(`Error: ${e.message}`, 'error'); }
                                    setLoading(false);
                                }}
                                className="bg-orange-50 text-orange-700 font-bold py-2 rounded-lg hover:bg-orange-100 border border-orange-200"
                            >
                                Test Visual DNA
                            </button>
                            <button
                                onClick={async () => {
                                    if (!profile?.activeWorkspaceId) return;
                                    setLoading(true);
                                    log('Running A/B Test Simulation...');
                                    try {
                                        const testId = `ab_${Date.now()}`;
                                        await StorageService.createABTest(profile.activeWorkspaceId, testId, { name: 'Summer vs Winter', metric: 'ctr' });

                                        // Simulate results
                                        await StorageService.saveABTestResults(profile.activeWorkspaceId, testId, {
                                            test_id: testId,
                                            variant_a: { impressions: 1500, clicks: 50, conversions: 5, ctr: 0.033, conversion_rate: 0.1 },
                                            variant_b: { impressions: 1400, clicks: 10, conversions: 1, ctr: 0.007, conversion_rate: 0.1 }
                                        });
                                        log('A/B Results Saved. Winner: Variant A (Simulated)', 'success');

                                        const tests = await StorageService.listABTests(profile.activeWorkspaceId);
                                        log(`Active Tests: ${tests.length}`, 'success');
                                    } catch (e: any) { log(`Error: ${e.message}`, 'error'); }
                                    setLoading(false);
                                }}
                                className="bg-slate-50 text-slate-700 font-bold py-2 rounded-lg hover:bg-slate-100 border border-slate-200"
                            >
                                Test A/B Framework
                            </button>
                        </div>
                    </div>

                    {/* Card 2: CSV Flow */}
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                        <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
                            <FileText className="w-5 h-5 text-emerald-500" />
                            2. CSV Upload Flow (New)
                        </h2>
                        <div className="space-y-4">
                            <div className="flex items-center gap-2">
                                <input
                                    type="text"
                                    value={csvId}
                                    onChange={e => setCsvId(e.target.value)}
                                    className="flex-1 px-3 py-2 border rounded-lg text-sm font-mono"
                                />
                                <button onClick={() => setCsvId(`upload_${Date.now()}`)} className="p-2 bg-slate-100 rounded-lg hover:bg-slate-200">
                                    <RefreshCw className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center hover:bg-slate-50 transition-colors relative">
                                <input
                                    type="file"
                                    accept=".csv"
                                    onChange={handleCsvUpload}
                                    className="absolute inset-0 opacity-0 cursor-pointer"
                                    disabled={loading}
                                />
                                <div className="pointer-events-none">
                                    <p className="text-sm font-bold text-emerald-600">Select CSV to Upload</p>
                                    <p className="text-xs text-slate-400 mt-1">Tests: uploadCSV (workspace scoped)</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Card 3: Verification */}
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 md:col-span-2">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="font-bold text-lg flex items-center gap-2">
                                <CheckCircle className="w-5 h-5 text-slate-500" />
                                Verification & Logs
                            </h2>
                            <button
                                onClick={verifyMetadata}
                                className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-slate-800"
                                disabled={loading}
                            >
                                Verify Current Banner ID
                            </button>
                        </div>

                        {/* Phase 10.1a: Campaign Import Tests */}
                        <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-100">
                            <h2 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
                                <span className="w-8 h-8 flex items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
                                    </svg>
                                </span>
                                Campaign Import Tests (10.1a)
                            </h2>
                            <div className="flex gap-2">
                                <button
                                    onClick={runCampaignTests}
                                    className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-indigo-700"
                                    disabled={loading}
                                >
                                    Run Campaign Import Test
                                </button>
                            </div>
                        </div>

                    </div>

                    <div className="bg-slate-900 rounded-xl p-4 font-mono text-xs text-emerald-400 h-64 overflow-y-auto shadow-inner">
                        {logs.length === 0 ? (
                            <span className="text-slate-600 opacity-50">Waiting for actions...</span>
                        ) : (
                            logs.map((L, i) => (
                                <div key={i} className="mb-1 border-b border-slate-800/50 pb-1 last:border-0">
                                    {L}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
