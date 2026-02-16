import React, { useState } from 'react';
import { AnalysisLanguage, GeneratedCampaign, GenAd, GenerationConfig } from '@/types';
import { generateCampaignStructure, generateMarketingImage, generateMarketingVideo, editMarketingImage } from '@/services/api/geminiService';
import { useUserProfile } from '@/hooks/useUserProfile';
import { ArrowLeft, Sparkles, Layout, Users, FileText, CheckCircle2, Copy, Send, Loader2, Edit3, Image as ImageIcon, Video, Wand2, RefreshCw } from 'lucide-react';
import "@/styles/liquid-glass.css";

interface CampaignBuilderProps {
  language: AnalysisLanguage;
  onBack: () => void;
}

type CreativeMode = 'COPY' | 'IMAGE_GEN' | 'VIDEO_GEN' | 'EDIT_IMAGE';

export const CampaignBuilder: React.FC<CampaignBuilderProps> = ({ language, onBack }) => {
  const { profile } = useUserProfile();
  const [step, setStep] = useState<'INPUT' | 'GENERATING' | 'REVIEW'>('INPUT');
  const [inputs, setInputs] = useState({
    product: '',
    goal: 'Sales',
    audience: '',
    tone: 'Professional & Persuasive'
  });
  const [campaign, setCampaign] = useState<GeneratedCampaign | null>(null);

  // Review State
  const [activeAdSetIndex, setActiveAdSetIndex] = useState(0);
  const [activeAdIndex, setActiveAdIndex] = useState(0);
  const [activeMode, setActiveMode] = useState<CreativeMode>('COPY');

  // Generation State
  const [isGeneratingAsset, setIsGeneratingAsset] = useState(false);
  const [genConfig, setGenConfig] = useState<GenerationConfig>({ aspectRatio: '1:1', resolution: '1K' });
  const [editPrompt, setEditPrompt] = useState('');

  const [isPublishing, setIsPublishing] = useState(false);
  const [isPublished, setIsPublished] = useState(false);

  const handleGenerate = async () => {
    if (!inputs.product || !inputs.audience) return;
    // Use defaultWorkspaceId as fallback if activeWorkspaceId not yet set
    const workspaceId = profile?.activeWorkspaceId || profile?.defaultWorkspaceId;
    if (!profile?.uid || !workspaceId) return;
    setStep('GENERATING');
    try {
      const res = await generateCampaignStructure(profile.uid, workspaceId, inputs, language);
      setCampaign(res);
      setStep('REVIEW');
    } catch (e) {
      console.error(e);
      setStep('INPUT');
    }
  };

  const updateAdAsset = (url: string, type: 'IMAGE' | 'VIDEO') => {
    if (!campaign) return;
    const newCampaign = { ...campaign };
    const ad = newCampaign.ad_sets[activeAdSetIndex].ads[activeAdIndex];
    ad.generated_asset_url = url;
    ad.generated_asset_type = type;
    setCampaign(newCampaign);
  };

  const handleImageGen = async () => {
    if (!campaign) return;
    // Use defaultWorkspaceId as fallback if activeWorkspaceId not yet set
    const workspaceId = profile?.activeWorkspaceId || profile?.defaultWorkspaceId;
    if (!profile?.uid || !workspaceId) return;
    const ad = campaign.ad_sets[activeAdSetIndex].ads[activeAdIndex];
    setIsGeneratingAsset(true);
    try {
      const res = await generateMarketingImage({
        uid: profile.uid,
        workspaceId: workspaceId,
        prompt: ad.creative_concept,
        language,
        aspectRatio: genConfig.aspectRatio
      });
      if (res.imageDataUrl) updateAdAsset(res.imageDataUrl, 'IMAGE');
    } catch (e) { console.error(e); }
    finally { setIsGeneratingAsset(false); }
  };

  const handleVideoGen = async () => {
    if (!campaign) return;
    // Use defaultWorkspaceId as fallback if activeWorkspaceId not yet set
    const workspaceId = profile?.activeWorkspaceId || profile?.defaultWorkspaceId;
    if (!profile?.uid || !workspaceId) return;
    const ad = campaign.ad_sets[activeAdSetIndex].ads[activeAdIndex];
    setIsGeneratingAsset(true);
    try {
      // Use generated image as base if available for Animate feature, otherwise text-to-video
      const baseImage = ad.generated_asset_type === 'IMAGE' && ad.generated_asset_url
        ? ad.generated_asset_url.split(',')[1]
        : undefined;

      const res = await generateMarketingVideo(
        profile.uid,
        workspaceId,
        ad.creative_concept,
        { ...genConfig, resolution: '720p', aspectRatio: '16:9' },
        baseImage
      );
      const videoSrc = res.videoUrl || res.videoBase64;
      if (videoSrc) updateAdAsset(videoSrc, 'VIDEO');
    } catch (e) { console.error(e); }
    finally { setIsGeneratingAsset(false); }
  };

  const handleImageEdit = async () => {
    if (!campaign) return;
    // Use defaultWorkspaceId as fallback if activeWorkspaceId not yet set
    const workspaceId = profile?.activeWorkspaceId || profile?.defaultWorkspaceId;
    if (!profile?.uid || !workspaceId) return;
    const ad = campaign.ad_sets[activeAdSetIndex].ads[activeAdIndex];
    if (ad.generated_asset_type !== 'IMAGE' || !ad.generated_asset_url) return;

    setIsGeneratingAsset(true);
    try {
      const mimeType = ad.generated_asset_url.split(';')[0].split(':')[1];
      const base64 = ad.generated_asset_url.split(',')[1];
      const res = await editMarketingImage({
        uid: profile.uid,
        workspaceId: workspaceId,
        imageBase64: base64,
        mimeType,
        prompt: editPrompt,
        language
      });
      if (res.imageDataUrl) updateAdAsset(res.imageDataUrl, 'IMAGE');
    } catch (e) { console.error(e); }
    finally { setIsGeneratingAsset(false); }
  };

  const handleAdUpdate = (field: keyof GenAd, value: string) => {
    if (!campaign) return;
    const newCampaign = { ...campaign };
    newCampaign.ad_sets[activeAdSetIndex].ads[activeAdIndex] = {
      ...newCampaign.ad_sets[activeAdSetIndex].ads[activeAdIndex],
      [field]: value
    };
    setCampaign(newCampaign);
  };

  const handlePublish = () => {
    setIsPublishing(true);
    setTimeout(() => {
      setIsPublishing(false);
      setIsPublished(true);
    }, 2500);
  };

  if (step === 'INPUT') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 animate-in fade-in duration-700">
        <button onClick={onBack} className="flex items-center gap-2 text-slate-400 font-bold uppercase tracking-widest text-xs mb-8 hover:text-slate-600 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </button>

        <div className="liquid-glass-premium rounded-[3rem] p-12 shadow-2xl border border-white/20 text-center">
          <div className="w-20 h-20 bg-indigo-600 rounded-[2rem] flex items-center justify-center mx-auto mb-8 shadow-xl shadow-indigo-200">
            <Sparkles className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-4xl font-black text-slate-900 mb-4 tracking-tight">Campaign Architect</h1>
          <p className="text-slate-500 font-medium mb-12 max-w-lg mx-auto">
            AI will design your full account structure, write high-converting copy, and define creative concepts in seconds.
          </p>

          <div className="space-y-6 text-left max-w-xl mx-auto">
            <div>
              <label className="text-xs font-black text-slate-900 uppercase tracking-widest block mb-2">What are you promoting?</label>
              <textarea
                value={inputs.product}
                onChange={e => setInputs(prev => ({ ...prev, product: e.target.value }))}
                placeholder="e.g. A new line of organic coffee beans..."
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium h-24 resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div>
                <label className="text-xs font-black text-slate-900 uppercase tracking-widest block mb-2">Target Audience</label>
                <input
                  type="text"
                  value={inputs.audience}
                  onChange={e => setInputs(prev => ({ ...prev, audience: e.target.value }))}
                  placeholder="e.g. Coffee lovers, 25-45"
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                />
              </div>
              <div>
                <label className="text-xs font-black text-slate-900 uppercase tracking-widest block mb-2">Brand Tone</label>
                <select
                  value={inputs.tone}
                  onChange={e => setInputs(prev => ({ ...prev, tone: e.target.value }))}
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium cursor-pointer"
                >
                  <option>Professional & Persuasive</option>
                  <option>Friendly & Casual</option>
                  <option>Urgent & Direct</option>
                  <option>Luxury & Minimalist</option>
                </select>
              </div>
            </div>

            <button
              onClick={handleGenerate}
              disabled={!inputs.product || !inputs.audience}
              className="w-full py-6 bg-slate-900 text-white font-black rounded-2xl uppercase tracking-[0.2em] text-sm hover:bg-indigo-600 transition-all shadow-xl disabled:opacity-50 disabled:cursor-not-allowed mt-4"
            >
              Generate Structure
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (step === 'GENERATING') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 animate-in fade-in duration-1000">
        <Loader2 className="w-16 h-16 text-indigo-600 animate-spin mb-8" />
        <h2 className="text-2xl font-black text-slate-900 mb-2">Architecting Campaign...</h2>
        <p className="text-slate-500 font-medium">Generating audiences, writing copy, and designing creatives.</p>
      </div>
    );
  }

  if (!campaign) return null;

  const activeAdSet = campaign.ad_sets[activeAdSetIndex];
  const activeAd = activeAdSet.ads[activeAdIndex];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <div className="liquid-glass-premium border-b border-white/10 px-8 py-4 flex justify-between items-center sticky top-0 z-50 backdrop-blur-xl">
        <div className="flex items-center gap-4">
          <button onClick={() => setStep('INPUT')} className="p-2 hover:bg-slate-100 rounded-full transition-colors"><ArrowLeft className="w-5 h-5 text-slate-400" /></button>
          <div>
            <h2 className="text-lg font-black text-slate-900 leading-none">{campaign.campaign_name}</h2>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{campaign.objective} • {language}</span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {isPublished ? (
            <div className="flex items-center gap-2 text-emerald-600 font-black uppercase text-xs tracking-widest px-4 py-2 bg-emerald-50 rounded-xl">
              <CheckCircle2 className="w-4 h-4" /> Published to Ad Manager
            </div>
          ) : (
            <button onClick={handlePublish} disabled={isPublishing} className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white font-black rounded-xl uppercase tracking-widest text-xs hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200">
              {isPublishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {isPublishing ? 'Publishing...' : 'Publish to Meta'}
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar: Structure Tree */}
        <div className="w-80 liquid-glass-premium border-r border-white/10 overflow-y-auto custom-scrollbar p-6 space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-black text-slate-400 uppercase tracking-widest px-2">
              <Layout className="w-4 h-4" /> Campaign Structure
            </div>

            {campaign.ad_sets.map((adset, idx) => (
              <div key={idx} className="space-y-2">
                <button
                  onClick={() => { setActiveAdSetIndex(idx); setActiveAdIndex(0); }}
                  className={`w-full text-left p-3 rounded-xl border transition-all hover-lift ${activeAdSetIndex === idx ? 'bg-indigo-50 border-indigo-200 shadow-sm' : 'liquid-glass border-slate-100 hover:border-slate-200'}`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Users className={`w-3 h-3 ${activeAdSetIndex === idx ? 'text-indigo-600' : 'text-slate-400'}`} />
                    <span className={`text-xs font-bold ${activeAdSetIndex === idx ? 'text-indigo-900' : 'text-slate-700'}`}>{adset.name}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 pl-5">{adset.budget_allocation}% Budget</div>
                </button>

                {activeAdSetIndex === idx && (
                  <div className="pl-4 space-y-1 border-l-2 border-slate-100 ml-4">
                    {adset.ads.map((ad, adIdx) => (
                      <button
                        key={adIdx}
                        onClick={() => setActiveAdIndex(adIdx)}
                        className={`w-full text-left p-2 rounded-lg text-xs font-medium transition-all flex items-center gap-2 ${activeAdIndex === adIdx ? 'bg-slate-100 text-slate-900 font-bold' : 'text-slate-500 hover:text-slate-700'}`}
                      >
                        <FileText className="w-3 h-3" />
                        <span className="truncate">Ad {adIdx + 1}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Main Content: Ad Editor & Preview */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-12">
          <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12">

            {/* Editor Column */}
            <div className="space-y-8">
              <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl w-fit">
                {[
                  { id: 'COPY', icon: Edit3, label: 'Text Copy' },
                  { id: 'IMAGE_GEN', icon: ImageIcon, label: 'Gen Image' },
                  { id: 'VIDEO_GEN', icon: Video, label: 'Gen Video' },
                  { id: 'EDIT_IMAGE', icon: Wand2, label: 'Edit Asset' }
                ].map(mode => (
                  <button
                    key={mode.id}
                    onClick={() => setActiveMode(mode.id as CreativeMode)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wide transition-all ${activeMode === mode.id ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
                  >
                    <mode.icon className="w-4 h-4" /> {mode.label}
                  </button>
                ))}
              </div>

              {activeMode === 'COPY' && (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Primary Text</label>
                    <textarea
                      value={activeAd.primary_text}
                      onChange={(e) => handleAdUpdate('primary_text', e.target.value)}
                      className="w-full p-4 liquid-glass border border-slate-200 rounded-2xl outline-none focus:border-indigo-500 transition-all font-medium text-sm text-slate-700 h-32 resize-none leading-relaxed shadow-sm hover-lift"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Headline</label>
                    <input
                      type="text"
                      value={activeAd.headline}
                      onChange={(e) => handleAdUpdate('headline', e.target.value)}
                      className="w-full p-4 liquid-glass border border-slate-200 rounded-2xl outline-none focus:border-indigo-500 transition-all font-bold text-slate-900 shadow-sm hover-lift"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Call to Action</label>
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-500 text-sm">
                      {activeAd.call_to_action.replace('_', ' ')}
                    </div>
                  </div>
                </div>
              )}

              {activeMode === 'IMAGE_GEN' && (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2">
                  <div className="bg-indigo-50 border border-indigo-100 p-6 rounded-3xl space-y-3">
                    <div className="flex items-center gap-2 text-indigo-600 font-black text-xs uppercase tracking-widest">
                      <ImageIcon className="w-4 h-4" /> Auto-Concept
                    </div>
                    <p className="text-sm text-indigo-900 font-medium leading-relaxed italic">"{activeAd.creative_concept}"</p>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Aspect Ratio</label>
                      <select
                        value={genConfig.aspectRatio}
                        onChange={(e) => setGenConfig(prev => ({ ...prev, aspectRatio: e.target.value as any }))}
                        className="w-full p-3 liquid-glass border border-slate-200 rounded-xl outline-none font-bold text-xs hover-lift"
                      >
                        {['1:1', '16:9', '9:16', '4:3', '3:4'].map(r => <option key={r}>{r}</option>)}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Quality</label>
                      <select
                        value={genConfig.resolution}
                        onChange={(e) => setGenConfig(prev => ({ ...prev, resolution: e.target.value as any }))}
                        className="w-full p-3 liquid-glass border border-slate-200 rounded-xl outline-none font-bold text-xs hover-lift"
                      >
                        {['1K', '2K', '4K'].map(r => <option key={r}>{r}</option>)}
                      </select>
                    </div>
                  </div>
                  <button onClick={handleImageGen} disabled={isGeneratingAsset} className="w-full py-4 bg-slate-900 text-white font-black rounded-2xl uppercase tracking-widest text-xs hover:bg-indigo-600 transition-all flex items-center justify-center gap-2 disabled:opacity-50">
                    {isGeneratingAsset ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    Generate Image (Gemini 3 Pro)
                  </button>
                </div>
              )}

              {activeMode === 'VIDEO_GEN' && (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2">
                  <div className="bg-indigo-50 border border-indigo-100 p-6 rounded-3xl space-y-3">
                    <div className="flex items-center gap-2 text-indigo-600 font-black text-xs uppercase tracking-widest">
                      <Video className="w-4 h-4" /> Prompt
                    </div>
                    <p className="text-sm text-indigo-900 font-medium leading-relaxed italic">"{activeAd.creative_concept}"</p>
                  </div>
                  <div className="p-4 bg-white border border-slate-200 rounded-2xl flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5" />
                    <div className="text-xs text-slate-500 font-medium">
                      <span className="font-bold text-slate-900">Animate Mode:</span> If an image is present, Veo will animate it. Otherwise, it will generate from text.
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Aspect Ratio</label>
                      <select
                        value={genConfig.aspectRatio}
                        onChange={(e) => setGenConfig(prev => ({ ...prev, aspectRatio: e.target.value as any }))}
                        className="w-full p-3 liquid-glass border border-slate-200 rounded-xl outline-none font-bold text-xs hover-lift"
                      >
                        {['16:9', '9:16'].map(r => <option key={r}>{r}</option>)}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Resolution</label>
                      <select
                        value={genConfig.resolution}
                        onChange={(e) => setGenConfig(prev => ({ ...prev, resolution: e.target.value as any }))}
                        className="w-full p-3 liquid-glass border border-slate-200 rounded-xl outline-none font-bold text-xs hover-lift"
                      >
                        {['720p', '1080p'].map(r => <option key={r}>{r}</option>)}
                      </select>
                    </div>
                  </div>
                  <button onClick={handleVideoGen} disabled={isGeneratingAsset} className="w-full py-4 bg-slate-900 text-white font-black rounded-2xl uppercase tracking-widest text-xs hover:bg-indigo-600 transition-all flex items-center justify-center gap-2 disabled:opacity-50">
                    {isGeneratingAsset ? <Loader2 className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />}
                    Generate Video (Veo 3.1)
                  </button>
                </div>
              )}

              {activeMode === 'EDIT_IMAGE' && (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2">
                  {!activeAd.generated_asset_url || activeAd.generated_asset_type !== 'IMAGE' ? (
                    <div className="p-8 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-3xl">
                      Generate an image first to enable editing.
                    </div>
                  ) : (
                    <>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Edit Instruction</label>
                        <input
                          type="text"
                          value={editPrompt}
                          onChange={(e) => setEditPrompt(e.target.value)}
                          placeholder="e.g. Add a retro filter, remove background..."
                          className="w-full p-4 liquid-glass border border-slate-200 rounded-2xl outline-none focus:border-indigo-500 transition-all font-medium text-sm hover-lift"
                        />
                      </div>
                      <button onClick={handleImageEdit} disabled={isGeneratingAsset || !editPrompt} className="w-full py-4 bg-slate-900 text-white font-black rounded-2xl uppercase tracking-widest text-xs hover:bg-indigo-600 transition-all flex items-center justify-center gap-2 disabled:opacity-50">
                        {isGeneratingAsset ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                        Apply Edit (Nano Banana)
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Preview Column */}
            <div className="relative">
              <div className="sticky top-0">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-3 bg-white border border-slate-100 rounded-xl shadow-sm">
                    <Layout className="w-5 h-5 text-indigo-600" />
                  </div>
                  <h3 className="text-xl font-black text-slate-900">Live Preview</h3>
                </div>

                <div className="liquid-glass-premium rounded-xl border border-white/20 shadow-lg max-w-[380px] mx-auto overflow-hidden">
                  {/* FB Header */}
                  <div className="p-4 flex items-center gap-3">
                    <div className="w-10 h-10 bg-slate-200 rounded-full flex-shrink-0" />
                    <div>
                      <div className="text-sm font-bold text-slate-900">Your Brand Page</div>
                      <div className="text-xs text-slate-500">Sponsored</div>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="px-4 pb-3 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {activeAd.primary_text}
                  </div>

                  {/* Media Asset (Generated or Placeholder) */}
                  <div className="bg-slate-100 relative overflow-hidden flex items-center justify-center w-full" style={{ aspectRatio: genConfig.aspectRatio === '16:9' ? '16/9' : genConfig.aspectRatio === '9:16' ? '9/16' : '1/1' }}>
                    {activeAd.generated_asset_url ? (
                      activeAd.generated_asset_type === 'VIDEO' ? (
                        <video src={activeAd.generated_asset_url} controls className="w-full h-full object-cover" />
                      ) : (
                        <img src={activeAd.generated_asset_url} alt="Ad Creative" className="w-full h-full object-cover" />
                      )
                    ) : (
                      <img
                        src={`https://source.unsplash.com/800x800/?${activeAd.image_keyword_for_mock}`}
                        alt="Ad Placeholder"
                        className="w-full h-full object-cover opacity-80"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      />
                    )}

                    {isGeneratingAsset && (
                      <div className="absolute inset-0 bg-white/80 backdrop-blur-sm z-10 flex flex-col items-center justify-center gap-3">
                        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
                        <span className="text-xs font-black uppercase tracking-widest text-indigo-900">Creating Asset...</span>
                      </div>
                    )}
                  </div>

                  {/* Footer */}
                  <div className="bg-slate-50 p-4 flex justify-between items-center border-t border-slate-100">
                    <div className="flex-1 pr-4">
                      <div className="text-xs text-slate-500 uppercase">yourwebsite.com</div>
                      <div className="text-base font-bold text-slate-900 leading-tight line-clamp-1">{activeAd.headline}</div>
                    </div>
                    <button className="px-4 py-2 bg-slate-200 text-slate-800 text-xs font-bold rounded border border-slate-300">
                      {activeAd.call_to_action.replace('_', ' ')}
                    </button>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};
