
import React, { useState, useEffect, useRef } from 'react';
import { getAuth } from 'firebase/auth';
import { getLibraryItems, deleteReport, saveAnalysisReport, uploadBannerImage, deleteBannerCollection } from '@/services/core/dbService';
import { StorageService } from '@/services/storage/storageService';
import { LibraryItem } from '@/types';
import {
  ArrowLeft, Search, Filter, LayoutGrid, List, FileText,
  Image as ImageIcon, BarChart3, Zap, Download, Trash2,
  MoreHorizontal, Calendar, ArrowUpRight, FolderOpen, Loader2, Check, Layers,
  ChevronDown, ChevronUp, AlertCircle, Clock, UploadCloud, Eye
} from 'lucide-react';
import "@/styles/liquid-glass.css";
import { showToast } from '@/utils/toast';
import { BannerCollection, BannerSizeItem } from '@/types/bannerCollection';
import { CreativeCard } from '@/components/creatives/CreativeCard';
import { prepareImageForGemini, base64ToBlob } from '@/utils/imageHelper';
import { analyzeAdCreative } from '@/services/api/geminiService';
import { useUserProfile } from '@/hooks/useUserProfile'; // Need profile for workspace

interface LibraryViewProps {
  onBack: () => void;
  onSelectItem: (item: LibraryItem) => void;
  onOpenCreativeStudio?: (tab: 'audit' | 'upload' | 'gallery') => void;
}


type TabType = 'ALL' | 'ANALYSES' | 'PDFS' | 'ASSETS' | 'BANNER_SETS';

export const LibraryView: React.FC<LibraryViewProps> = ({ onBack, onSelectItem, onOpenCreativeStudio }) => {
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [expandedCollections, setExpandedCollections] = useState<Set<string>>(new Set());
  const [isDeleting, setIsDeleting] = useState(false);


  useEffect(() => {
    const fetchItems = async () => {
      const user = getAuth().currentUser;
      if (user) {
        try {
          const library = await getLibraryItems(user.uid);
          setItems(library);
        } catch (e) {
          console.error("Failed to fetch library", e);
        }
      }
      setLoading(false);
    };
    fetchItems();
  }, []);

  const toggleSelection = (itemId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    const newSelected = new Set(selectedItems);
    if (newSelected.has(itemId)) {
      newSelected.delete(itemId);
    } else {
      newSelected.add(itemId);
    }
    setSelectedItems(newSelected);
  };

  const toggleSelectAll = () => {
    if (selectedItems.size === filteredItems.length) {
      setSelectedItems(new Set());
    } else {
      setSelectedItems(new Set(filteredItems.map(i => i.id)));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedItems.size === 0) return;
    if (!window.confirm(`Are you sure you want to delete ${selectedItems.size} items? This action cannot be undone.`)) return;

    setIsDeleting(true);
    const user = getAuth().currentUser;
    if (user) {
      try {
        const deletePromises = Array.from(selectedItems).map(async (id) => {
          const item = items.find(i => i.id === id);
          if (!item) return; // Should not happen

          if (item.type === 'BANNER_COLLECTION') {
            // For collections we need to call deleteBannerCollection
            // And we need the collectionData if possible, or just ID
            // deleteBannerCollection requires ID and userId.
            await deleteBannerCollection(id, user.uid);
          } else {
            // For reports, assets, csvs
            await deleteReport(id, user.uid);
          }
        });

        await Promise.all(deletePromises);

        setItems(prev => prev.filter(i => !selectedItems.has(i.id)));
        setSelectedItems(new Set());
        showToast.success(`Deleted items successfully`);
      } catch (e) {
        console.error("Bulk delete failed", e);
        showToast.error("Failed to delete some items. Check permissions.");
      }
    }
    setIsDeleting(false);
  };

  const handleDelete = async (itemId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this item? This action cannot be undone.")) return;

    const user = getAuth().currentUser;
    if (user) {
      try {
        await deleteReport(itemId, user.uid);
        setItems(prev => prev.filter(i => i.id !== itemId));

        // Also remove from selection if it was selected
        if (selectedItems.has(itemId)) {
          const newSelected = new Set(selectedItems);
          newSelected.delete(itemId);
          setSelectedItems(newSelected);
        }
      } catch (e) {
        console.error("Delete failed", e);
        alert("Failed to delete item. Please try again.");
      }
    }
  };

  const toggleCollection = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setExpandedCollections(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDownloadSize = async (size: any) => {
    const url = size.imageUrl || size.url;
    if (!url) return;

    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.href = blobUrl;
      const ext = size.dimensions?.format || 'jpg';
      a.download = `banner_${size.width}x${size.height}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);

      showToast.success('Download started');
    } catch (e) {
      console.error('Download failed', e);
      showToast.error('Download failed. Opening in new tab...');
      window.open(url, '_blank');
    }
  };

  const handleDownloadCollection = async (collection: BannerCollection, explicitItems?: any[]) => {
    // Check for both imageUrl and url. Be lenient on status if url exists.
    // Also handle 'banners' property for BannerSet (uploaded sets)
    const rawItems = explicitItems || collection.sizes || (collection as any).banners || [];
    const items = rawItems;
    const completedSizes = items.filter((s: any) => s.imageUrl || s.url) || []; // Removed strict status check
    if (completedSizes.length === 0) {
      showToast.error('No images to download');
      return;
    }

    const toastId = showToast.loading('Preparing ZIP...');

    try {
      // Dynamic import to avoid initial load weight
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();

      for (const size of completedSizes) {
        try {
          const fileUrl = size.imageUrl || size.url;
          if (!fileUrl) continue;

          const response = await fetch(fileUrl);
          const blob = await response.blob();
          const idPart = size.id || `img${items.indexOf(size) + 1}`;
          const fileName = `${idPart}_${size.width}x${size.height}.jpg`;
          zip.file(fileName, blob);
        } catch (e) {
          console.warn(`Failed to fetch ${size.id}:`, e);
        }
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${collection.name.replace(/[^a-z0-9]/gi, '_')}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      showToast.success('Download complete!');
      showToast.dismiss(toastId);
    } catch (e) {
      console.error('ZIP generation failed:', e);
      showToast.error('Failed to create ZIP');
      showToast.dismiss(toastId);
    }
  };

  const handleDeleteCollection = async (collection: any, e: React.MouseEvent) => {
    e.stopPropagation();
    const user = getAuth().currentUser;
    if (!user?.uid) return;

    if (!window.confirm(`Delete "${collection.name}" and all ${collection.sizes?.length || 0} sizes? This cannot be undone.`)) return;

    const toastId = showToast.loading('Deleting...');

    try {
      await deleteBannerCollection(collection.id, user.uid);
      setItems(prev => prev.filter(i => i.id !== collection.id));
      showToast.success('Collection deleted');
      showToast.dismiss(toastId);
    } catch (e) {
      console.error('Failed to delete collection:', e);
      showToast.error('Failed to delete');
      showToast.dismiss(toastId);
    }
  };


  const filteredItems = items.filter(item => {
    // 1. Tab Filter
    if (activeTab === 'ANALYSES' && !['CSV', 'CREATIVE', 'STRATEGY'].includes(item.type)) return false;
    if (activeTab === 'PDFS' && item.type !== 'PDF') return false;
    if (activeTab === 'ASSETS' && item.type !== 'ASSET') return false;
    if (activeTab === 'BANNER_SETS' && item.type !== 'BANNER_COLLECTION') return false;

    // 2. Search Filter
    if (searchQuery && !item.title.toLowerCase().includes(searchQuery.toLowerCase())) return false;

    return true;
  });

  const getTypeBadge = (type: LibraryItem['type']) => {
    switch (type) {
      case 'CSV': return <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border border-slate-200">CSV Analysis</span>;
      case 'CREATIVE': return <span className="bg-rose-50 text-rose-600 px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border border-rose-100">Creative</span>;
      case 'STRATEGY': return <span className="bg-indigo-50 text-indigo-600 px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border border-indigo-100">Strategy</span>;
      case 'PDF': return <span className="bg-amber-50 text-amber-600 px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border border-amber-100">PDF Report</span>;
      default: return <span className="bg-slate-100 text-slate-500 px-2 py-1 rounded-md text-[10px] font-bold uppercase">Asset</span>;
    }
  };

  const getSourceBadge = (source?: string) => {
    if (source === 'AUDIT_SEARCH') return <span className="bg-purple-50 text-purple-600 px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border border-purple-100">Performance Intelligence</span>;
    return null;
  };

  const getTypeIcon = (type: LibraryItem['type']) => {
    switch (type) {
      case 'CSV': return <BarChart3 className="w-5 h-5 text-slate-500" />;
      case 'CREATIVE': return <ImageIcon className="w-5 h-5 text-rose-500" />;
      case 'STRATEGY': return <Zap className="w-5 h-5 text-indigo-500" />;
      case 'PDF': return <FileText className="w-5 h-5 text-amber-500" />;
      case 'BANNER_COLLECTION': return <Layers className="w-5 h-5 text-blue-500" />;
      default: return <FileText className="w-5 h-5 text-slate-400" />;
    }
  };

  // Asset Upload Logic
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  // We need profile for workspaceId, but LibraryView might not have it context.
  // We can fetch it or pass it. existing code uses getAuth().currentUser.
  // We need workspaceId for uploadBannerImage.
  // Let's use a simple fetch for profile or assume default/active from a hook if available.
  // LibraryView doesn't seem to use useUserProfile yet. I'll add it.
  const { profile } = useUserProfile();

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleAssetUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    // Handling new asset upload without duplication
    const file = e.target.files?.[0];
    if (!file) return;

    const user = getAuth().currentUser;
    if (!user || !profile) {
      showToast.error("User profile not ready");
      return;
    }

    // Reset input
    e.target.value = '';

    setIsUploading(true);
    const toastId = showToast.loading('Analyzing & saving asset...');

    try {
      const workspaceId = profile.activeWorkspaceId || profile.defaultWorkspaceId;
      if (!workspaceId) throw new Error("No workspace found");

      // 1. Prepare
      const { base64, mimeType } = await prepareImageForGemini(file);

      // 2. Upload Image
      const assetId = `asset_${Date.now()}`;
      const { imageUrl, metadata: baseMetadata } = await uploadBannerImage(workspaceId, "uploads", assetId, file);

      // 3. Analyze (Simplified context)
      const userContext = {
        product: "General",
        audience: "General",
        offer: "General",
        calibration: {
          targetLanguage: "lv",
          market: "Latvia",
          goal: "Conversion",
          approved: true
        }
      };

      // Run analysis, context detection, AND color extraction in parallel
      // We import dynamic helper for colors to avoid top-level dependency if possible, or just standard import
      const { extractDominantColors } = await import('@/utils/imageHelper');

      const [dominantColors, analysisResult, contextResult] = await Promise.all([
        extractDominantColors(file),
        analyzeAdCreative(
          user.uid,
          workspaceId,
          base64,
          mimeType,
          userContext,
          "LV"
        ) as any,
        // Also detect context for better DNA (text density etc)
        import('@/services/api/geminiService').then(m => m.detectCreativeContext(user.uid, workspaceId, base64, mimeType))
      ]);

      // 3b. Save Full Creative DNA
      // Map analysis result to CreativeDNA structure

      // Map text density from 'low'|'medium'|'high' to 0.1|0.4|0.7
      let textRatio = 0.1;
      if (contextResult?.textDensity === 'medium') textRatio = 0.4;
      if (contextResult?.textDensity === 'high') textRatio = 0.7;

      const fullDNA: any = {
        ...baseMetadata,
        source: 'user_upload',
        visual_dna: {
          dominant_colors: dominantColors,
          // Use extractVisualDNA placeholder only for structure if needed, but we build manually for accuracy
          // We can assume 0 faces if not detected by backend, or parse from notes if needed.
          faces_detected: (analysisResult.key_observations && analysisResult.key_observations.some((o: string) => o.toLowerCase().includes('face') || o.toLowerCase().includes('person'))) ? 1 : 0,
          text_ratio: textRatio,
          composition: 'center_focused', // Fallback, could be inferred from analysis keywords
          style: 'modern', // Fallback
          emotion: 'neutral'
        },
        content_tags: {
          tone: 'neutral',
          keywords: analysisResult.key_observations || []
        },
        brand_compliance: {
          uses_brand_colors: true,
          uses_brand_fonts: true,
          logo_present: true,
          compliance_score: analysisResult.score / 100
        },
        // Store the full analysis result
        analysis_summary: analysisResult.summary
      };

      await StorageService.saveCreativeDNA(workspaceId, assetId, fullDNA);

      // 4. Save Report
      await saveAnalysisReport(user.uid, {
        name: file.name || 'Uploaded Asset',
        source: 'CREATIVE_ASSET',
        id: assetId,
        files: []
      } as any, {
        verified_result: {
          creative_url: imageUrl,
          score: analysisResult.score
        },
        score: analysisResult.score,
        executiveSummary: { period: "Quick Upload" },
        detailed_verdict: analysisResult
      } as any);

      showToast.dismiss(toastId);
      showToast.success('Asset uploaded & analyzed!');

      // Refresh
      const library = await getLibraryItems(user.uid);
      setItems(library);

    } catch (err: any) {
      console.error(err);
      showToast.dismiss(toastId);
      showToast.error('Upload failed: ' + (err.message || 'Unknown error'));
    } finally {
      setIsUploading(false);
    }
  };

  const formatDate = (val: any) => {
    if (!val) return '';
    const d = val.seconds ? new Date(val.seconds * 1000) : new Date(val);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const handleAddTestAsset = async () => {
    const user = getAuth().currentUser;
    if (!user) return;

    const toastId = showToast.loading('Adding test asset...');
    try {
      await saveAnalysisReport(user.uid, {
        name: 'Test Creative Asset',
        source: 'CREATIVE_ASSET',
        id: `test_${Date.now()}`,
        files: []
      } as any, {
        verified_result: {
          creative_url: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b',
          score: { value: 85 }
        },
        score: { value: 85 },
        executiveSummary: { period: "Test Asset" }
      } as any);

      showToast.dismiss(toastId);
      showToast.success('Test asset added!');

      // Refresh items manually or wait for effect? Effect runs on mount.
      // We can manually fetch and update state.
      const library = await getLibraryItems(user.uid);
      setItems(library);

    } catch (e) {

      console.error(e);
      showToast.dismiss(toastId);
      showToast.error('Failed to add test asset');
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto px-6 py-12 animate-in fade-in duration-500 min-h-screen flex flex-col">
      {/* Header */}
      <div className="flex items-end justify-between mb-10">
        <div>
          <button onClick={onBack} className="flex items-center gap-2 text-slate-400 font-bold uppercase tracking-widest text-xs mb-4 hover:text-slate-600 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </button>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-2">Library</h1>
          <p className="text-slate-500 font-medium">Your centralized hub for saved analyses, exported reports, and creative assets.</p>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-4">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search reports..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4 py-3 liquid-glass border border-slate-200 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500 transition-all w-64 shadow-sm hover-lift"
            />
          </div>
          {/* Placeholder for View Toggle or Filter */}
          {(activeTab === 'ASSETS' || activeTab === 'BANNER_SETS') && (
            <button
              onClick={activeTab === 'BANNER_SETS' ? () => onOpenCreativeStudio?.('upload') : handleUploadClick}
              disabled={isUploading && activeTab === 'ASSETS'}
              className="px-4 py-3 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 hover-lift"
            >
              {isUploading && activeTab === 'ASSETS' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <UploadCloud className="w-4 h-4" />
                  {activeTab === 'BANNER_SETS' ? 'Upload Set' : 'Upload'}
                </>
              )}
            </button>
          )}
          <button className="p-3 liquid-glass border border-slate-200 rounded-xl text-slate-500 hover:text-slate-900 shadow-sm transition-all hover-lift"><Filter className="w-4 h-4" /></button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-8 border-b border-slate-200 mb-8 overflow-x-auto">
        {['ALL', 'ANALYSES', 'PDFS', 'ASSETS', 'BANNER_SETS'].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab as TabType)}
            className={`pb-4 text-xs font-black uppercase tracking-widest transition-all relative whitespace-nowrap ${activeTab === tab ? 'text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
          >
            {tab === 'ALL' ? 'All Items' : tab === 'PDFS' ? 'PDF Exports' : tab === 'ASSETS' ? 'Creative Assets' : tab === 'BANNER_SETS' ? 'Banner Sets' : 'Analyses'}
            {activeTab === tab && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-indigo-600 rounded-full" />}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 liquid-glass-premium rounded-[2.5rem] shadow-sm overflow-hidden flex flex-col border border-white/20">
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center p-20">
            <Loader2 className="w-10 h-10 text-indigo-600 animate-spin mb-4" />
            <p className="text-slate-400 font-bold text-sm">Loading Library...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-20 text-center">
            <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-6">
              <FolderOpen className="w-8 h-8 text-slate-300" />
            </div>
            <h3 className="text-lg font-black text-slate-900 mb-2">No items found</h3>
            <p className="text-slate-500 text-sm font-medium mb-8 max-w-sm">
              {activeTab === 'ALL' ? "You haven't saved any analyses or assets yet." : `No ${activeTab.toLowerCase()} found in your library.`}
            </p>
            {activeTab === 'ASSETS' ? (
              <button
                onClick={handleUploadClick}
                disabled={isUploading}
                className="px-6 py-3 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <UploadCloud className="w-4 h-4" />
                    Upload New Asset
                  </>
                )}
              </button>
            ) : activeTab !== 'PDFS' && (
              <button
                onClick={
                  activeTab === 'BANNER_SETS'
                    ? () => onOpenCreativeStudio?.('upload')
                    : onBack
                }
                className="px-6 py-3 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-slate-800 transition-all"
              >
                {activeTab === 'BANNER_SETS' ? 'Upload New Set' : 'Start New Analysis'}
              </button>
            )}
          </div>
        ) : (
          filteredItems.length > 0 && activeTab === 'ASSETS' ? (
            // GRID VIEW FOR ASSETS
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {filteredItems.map(item => (
                <div key={item.id} className="h-[320px] relative group">
                  {/* Selection Overlay */}
                  <div className="absolute top-2 left-2 z-20">
                    <div
                      onClick={(e) => toggleSelection(item.id, e)}
                      className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center cursor-pointer transition-all shadow-sm ${selectedItems.has(item.id)
                        ? 'bg-indigo-600 border-indigo-600 text-white scale-100'
                        : 'bg-white/80 backdrop-blur border-slate-300 hover:border-indigo-400 opacity-0 group-hover:opacity-100 scale-90 hover:scale-100'
                        }`}
                    >
                      {selectedItems.has(item.id) && <Check className="w-4 h-4 text-white" />}
                    </div>
                  </div>

                  <CreativeCard
                    creative={{
                      id: item.id,
                      name: item.title,
                      thumbnail_url: item.thumbnailUrl || '',
                      performance_status: 'testing',
                      ctr: 0,
                      conversions: 0
                    }}
                    onDelete={(id) => handleDelete(id, { stopPropagation: () => { } } as any)}
                    onDownload={(url) => {
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `creative_${item.id}.jpg`;
                      a.click();
                    }}
                    onPreview={(url) => window.open(url, '_blank')}
                  />
                </div>
              ))}
            </div>
          ) : (
            // LIST VIEW FOR OTHERS (Analysis, PDF, etc)
            <div className="divide-y divide-slate-100">
              {/* Header Row */}
              <div className="grid grid-cols-12 gap-4 p-6 bg-slate-50/50 text-[10px] font-black text-slate-400 uppercase tracking-widest sticky top-0 z-10 backdrop-blur-sm">
                <div className="col-span-5 flex items-center gap-4">
                  <div
                    onClick={toggleSelectAll}
                    className={`w-5 h-5 rounded-md border flex items-center justify-center cursor-pointer transition-all ${selectedItems.size > 0 && selectedItems.size === filteredItems.length
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : 'border-slate-300 bg-white hover:border-indigo-400'
                      }`}
                  >
                    {selectedItems.size > 0 && selectedItems.size === filteredItems.length && <Check className="w-3 h-3 text-white" />}
                  </div>
                  <span>Name</span>
                </div>
                <div className="col-span-2">Type</div>
                <div className="col-span-2">Date Created</div>
                <div className="col-span-2">Status</div>
                <div className="col-span-1 text-right">Actions</div>
              </div>

              {filteredItems.map((item) => {
                // ... (Existing row rendering for other types)
                const isSelected = selectedItems.has(item.id);

                // Special logic for Banner Collections (existing)
                if (item.type === 'BANNER_COLLECTION') {
                  // ... (Existing Collection Rendering Logic)
                  return (
                    <div key={item.id} className="group">
                      {/* Collection Header Row */}
                      <div
                        onClick={(e) => toggleCollection(item.id, e)}
                        className={`grid grid-cols-12 gap-4 p-6 items-center transition-all cursor-pointer border-l-4 ${expandedCollections.has(item.id)
                          ? 'bg-indigo-50/50 border-indigo-500'
                          : 'hover:bg-slate-50 border-transparent hover:border-slate-200'
                          }`}
                      >
                        <div className="col-span-5 flex items-center gap-4">
                          <div
                            onClick={(e) => toggleSelection(item.id, e)}
                            className={`w-5 h-5 rounded-md border flex items-center justify-center cursor-pointer transition-all ${isSelected
                              ? 'bg-indigo-600 border-indigo-600 text-white'
                              : 'border-slate-300 bg-white hover:border-indigo-400'
                              }`}
                          >
                            {isSelected && <Check className="w-3 h-3 text-white" />}
                          </div>

                          <div className={`p-3 rounded-xl transition-colors ${expandedCollections.has(item.id) ? 'bg-indigo-100 text-indigo-600' : 'bg-blue-50 text-blue-500'
                            }`}>
                            {item.thumbnailUrl ? (
                              <div className="relative w-5 h-5">
                                <img src={item.thumbnailUrl} className="w-full h-full object-cover rounded shadow-sm absolute top-0 left-0" />
                                <FolderOpen className="w-5 h-5 absolute -bottom-2 -right-2 text-indigo-600 drop-shadow-md bg-white rounded-full p-0.5" />
                              </div>
                            ) : (
                              <FolderOpen className="w-5 h-5" />
                            )}
                          </div>
                          <div>
                            <h4 className={`text-sm font-bold mb-1 transition-colors ${expandedCollections.has(item.id) ? 'text-indigo-700' : 'text-slate-900'}`}>
                              {item.title}
                            </h4>
                            <p className="text-xs text-slate-400 font-medium flex items-center gap-2">
                              <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-500">{item.itemCount || 0} sizes</span>
                              <span>•</span>
                              <span>{formatDate(item.createdAt)}</span>
                            </p>
                          </div>
                        </div>

                        <div className="col-span-2">
                          <span className="bg-blue-50 text-blue-600 px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border border-blue-100">Banner Set</span>
                        </div>

                        <div className="col-span-2 text-xs font-bold text-slate-400">
                          <span className="capitalize">{item.collectionData.sourceType || 'Original'}</span>
                        </div>

                        <div className="col-span-2">
                          {item.status === 'completed' ? (
                            <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-emerald-50 text-emerald-600 text-[10px] font-black uppercase tracking-widest border border-emerald-100">
                              <Check className="w-3 h-3" /> Ready
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-amber-50 text-amber-600 text-[10px] font-black uppercase tracking-widest border border-amber-100">
                              <Loader2 className="w-3 h-3 animate-spin" /> Processing
                            </span>
                          )}
                        </div>

                        <div className="col-span-1 flex justify-end items-center gap-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              // Use item.sizes if available, as it's the most reliable source for the view
                              const sizesToUse = item.sizes && item.sizes.length > 0 ? item.sizes : undefined;
                              handleDownloadCollection(item.collectionData, sizesToUse);
                            }}
                            className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                            title="Download All (ZIP)"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={(e) => handleDeleteCollection(item.collectionData, e)}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                            title="Delete Collection"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); onSelectItem(item); }}
                            className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                            title="View Set Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={(e) => toggleCollection(item.id, e)}
                            className={`p-2 rounded-lg transition-all ${expandedCollections.has(item.id) ? 'text-indigo-600 bg-indigo-50' : 'text-slate-400 hover:text-indigo-600 hover:bg-indigo-50'}`}
                          >
                            {expandedCollections.has(item.id) ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {/* Expanded Content for Banner Sets */}
                      {expandedCollections.has(item.id) && (item.sizes || item.collectionData?.sizes || (item.collectionData as any)?.banners) && (
                        <div className="bg-slate-50/50 border-t border-slate-100 pl-20 pr-6 p-6 animate-in slide-in-from-top-2 duration-200">
                          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                            {(item.sizes || item.collectionData.sizes || (item.collectionData as any).banners).map((size: any) => (
                              <div key={size.id} className="group/card relative bg-white rounded-xl border border-slate-200 overflow-hidden hover:shadow-md hover:border-indigo-200 transition-all">
                                <div
                                  className="aspect-square bg-slate-100 relative cursor-pointer"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectItem(item);
                                  }}
                                >
                                  {size.imageUrl || size.url ? (
                                    <img src={size.imageUrl || size.url} className="w-full h-full object-contain p-2" />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center text-slate-300">
                                      <ImageIcon className="w-8 h-8" />
                                    </div>
                                  )}
                                  <div className="absolute inset-0 bg-slate-900/0 group-hover/card:bg-slate-900/10 transition-all flex items-center justify-center opacity-0 group-hover/card:opacity-100 gap-2">
                                    <button
                                      onClick={(e) => { e.stopPropagation(); handleDownloadSize(size); }}
                                      className="w-8 h-8 bg-white rounded-full flex items-center justify-center text-slate-700 hover:text-indigo-600 hover:scale-110 transition-all shadow-lg"
                                      title="Download"
                                    >
                                      <Download className="w-4 h-4" />
                                    </button>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        const url = size.imageUrl || size.url;
                                        if (url) window.open(url, '_blank');
                                      }}
                                      className="w-8 h-8 bg-white rounded-full flex items-center justify-center text-slate-700 hover:text-indigo-600 hover:scale-110 transition-all shadow-lg"
                                      title="View Large"
                                    >
                                      <Eye className="w-4 h-4" />
                                    </button>
                                  </div>
                                  <div className="absolute top-2 right-2">
                                    <span className="bg-white/90 backdrop-blur text-[10px] font-bold px-1.5 py-0.5 rounded shadow-sm text-slate-600">
                                      {size.ratio}
                                    </span>
                                  </div>
                                </div>
                                <div className="p-3 border-t border-slate-100">
                                  <div className="flex justify-between items-start mb-1">
                                    <div className="font-bold text-xs text-slate-700 truncate pr-2">{size.label}</div>
                                    {size.status === 'done' && <Check className="w-3 h-3 text-emerald-500 shrink-0" />}
                                  </div>
                                  <div className="text-[10px] text-slate-400 font-mono">{size.width}x{size.height} • {size.platform}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                          <div className="mt-4 flex justify-end">
                            <button
                              onClick={() => {
                                const sizesToUse = item.sizes && item.sizes.length > 0 ? item.sizes : undefined;
                                handleDownloadCollection(item.collectionData, sizesToUse);
                              }}
                              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                            >
                              <Download className="w-3 h-3" /> Download All as ZIP
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                }

                // Non-collection Items (Standard List Row)
                return (
                  <div key={item.id} className="group grid grid-cols-12 gap-4 p-6 items-center hover:bg-slate-50 transition-all cursor-pointer border-l-4 border-transparent hover:border-slate-200"
                    onClick={() => onSelectItem(item)}
                  >
                    <div className="col-span-5 flex items-center gap-4">
                      <div
                        onClick={(e) => toggleSelection(item.id, e)}
                        className={`w-5 h-5 rounded-md border flex items-center justify-center cursor-pointer transition-all ${isSelected
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : 'border-slate-300 bg-white group-hover:border-indigo-400'
                          }`}
                      >
                        {isSelected && <Check className="w-3 h-3 text-white" />}
                      </div>
                      <div className="p-3 bg-white border border-slate-100 rounded-xl shadow-sm text-slate-500">
                        {/* Simple icon fallback since thumbnails are handled in Assets view mainly */}
                        {getTypeIcon(item.type)}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 mb-1 group-hover:text-indigo-600 transition-colors">
                          {item.title}
                        </h4>
                        <p className="text-xs text-slate-400 font-medium">
                          {item.itemCount ? `${item.itemCount} items` : 'Single File'}
                        </p>
                      </div>
                    </div>

                    <div className="col-span-2">
                      {getTypeBadge(item.type)}
                    </div>

                    <div className="col-span-2 text-xs font-bold text-slate-400">
                      {formatDate(item.createdAt)}
                    </div>

                    <div className="col-span-2">
                      {getSourceBadge(item.source) || <span className="text-slate-400 text-[10px] font-bold uppercase">--</span>}
                    </div>

                    <div className="col-span-1 flex justify-end">
                      <button
                        onClick={(e) => handleDelete(item.id, e)}
                        className="p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}
      </div>

      {/* Floating Bulk Action Bar */}
      {
        selectedItems.size > 0 && (
          <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-6 animate-in slide-in-from-bottom-6 fade-in duration-300 z-50">
            <div className="flex items-center gap-3 pr-6 border-r border-slate-700">
              <div className="w-6 h-6 rounded-lg bg-indigo-500 flex items-center justify-center text-xs font-bold">
                {selectedItems.size}
              </div>
              <span className="text-sm font-bold">Selected</span>
            </div>

            <button
              onClick={() => {
                // Implement bulk download or just alert for now if multiple download not easy via browser
                alert("Bulk download coming soon!");
              }}
              className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide hover:text-indigo-400 transition-colors"
            >
              <Download className="w-4 h-4" /> Download
            </button>

            <button
              onClick={handleBulkDelete}
              disabled={isDeleting}
              className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide hover:text-red-400 transition-colors disabled:opacity-50"
            >
              {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />} Delete
            </button>
          </div>
        )
      }
      {/* Hidden Upload Input */}
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="image/png, image/jpeg, image/jpg"
        onChange={handleAssetUpload}
      />
    </div>
  );
};
