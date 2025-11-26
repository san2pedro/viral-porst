import React, { useState, useEffect } from 'react';
import { Zap, Play, Pause, RefreshCw, Trash2, Clock, CheckCircle, Calendar, Settings, X, Wifi, ExternalLink, Sparkles, AlertTriangle, Facebook, ChevronRight, Loader2, Send, Search, LayoutDashboard, Square } from 'lucide-react';
import FileUploader from './components/InputForm';
import FacebookPreview from './components/FacebookPreview';
import { generatePostContent, testGeminiConnection } from './services/geminiService';
import { verifyFacebookToken, postToFacebook, getFacebookPages, FacebookPage, sendTestPost } from './services/facebookService';
import { QueueItem, FacebookConfig } from './types';

const App: React.FC = () => {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [autoPostEnabled, setAutoPostEnabled] = useState(false);
  
  // Facebook Config
  const [showSettings, setShowSettings] = useState(false);
  const [fbConfig, setFbConfig] = useState<FacebookConfig>({ pageId: '', accessToken: '', isValid: false });
  
  // Facebook Discovery
  const [userToken, setUserToken] = useState('');
  const [availablePages, setAvailablePages] = useState<FacebookPage[]>([]);
  const [isLoadingPages, setIsLoadingPages] = useState(false);
  const [pageFetchError, setPageFetchError] = useState<string | null>(null);
  const [testPostStatus, setTestPostStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');

  // AI Status
  const [aiConnected, setAiConnected] = useState<boolean | null>(null);

  // Stats
  const pendingCount = queue.filter(i => i.status === 'pending').length;
  const readyCount = queue.filter(i => i.status === 'ready').length;
  const postedCount = queue.filter(i => i.status === 'posted').length;

  useEffect(() => {
    testGeminiConnection().then(setAiConnected);
    const savedConfig = localStorage.getItem('viralpost_fb_config');
    if (savedConfig) {
        try {
            const parsed = JSON.parse(savedConfig);
            setFbConfig(parsed);
            if (parsed.pageId && parsed.accessToken) {
                verifyFacebookToken(parsed.pageId, parsed.accessToken).then(isValid => {
                    setFbConfig(prev => ({ ...prev, isValid }));
                });
            }
        } catch (e) {
            console.error("Error parsing saved config", e);
        }
    }
  }, []);

  const handleDataLoaded = (items: QueueItem[]) => {
    setQueue(items);
    if(items.length > 0) setSelectedItemId(items[0].id);
  };

  // Generation Loop
  useEffect(() => {
    if (!isProcessing) return;
    const isAnyGenerating = queue.some(item => item.status === 'generating');
    if (isAnyGenerating) return;

    const processNextItem = async () => {
        const pendingItems = queue.filter(item => item.status === 'pending');
        if (pendingItems.length === 0) {
            setIsProcessing(false);
            return;
        }
        const item = pendingItems[0];
        setQueue(prev => prev.map(i => i.id === item.id ? { ...i, status: 'generating' } : i));

        try {
            const content = await generatePostContent(item.product, { tone: 'excited', includeHashtags: true });
            setQueue(prev => prev.map(i => i.id === item.id ? { ...i, status: 'ready', generatedContent: content } : i));
        } catch (error: any) {
            setQueue(prev => prev.map(i => i.id === item.id ? { ...i, status: 'error', error: error.message } : i));
        }
    };
    const timer = setTimeout(processNextItem, 1000);
    return () => clearTimeout(timer);
  }, [queue, isProcessing]);

  // Posting Loop
  useEffect(() => {
    if (!autoPostEnabled) return;
    const processPosting = async () => {
        const now = new Date();
        const readyItem = queue.find(item => item.status === 'ready' && new Date(item.scheduledTime) <= now);
        if (readyItem) {
            setQueue(prev => prev.map(i => i.id === readyItem.id ? { ...i, status: 'posting' } : i));
            let result;
            if (fbConfig.isValid) {
                result = await postToFacebook(readyItem, fbConfig);
            } else {
                console.log(`[Sim] Posting ${readyItem.id}`);
                await new Promise(resolve => setTimeout(resolve, 1500));
                result = { success: true, id: 'sim_' + Date.now() };
            }
            setQueue(prev => prev.map(i => {
                if (i.id === readyItem.id) {
                    return result.success ? { ...i, status: 'posted', facebookPostId: result.id } : { ...i, status: 'error', error: result.error };
                }
                return i;
            }));
        }
    };
    const interval = setInterval(processPosting, 10000); 
    return () => clearInterval(interval);
  }, [autoPostEnabled, queue, fbConfig]);

  const clearQueue = () => {
      if(confirm('Clear all items?')) {
          setQueue([]);
          setSelectedItemId(null);
      }
  };

  const handleFetchPages = async () => {
      setPageFetchError(null);
      if(!userToken) return;
      setIsLoadingPages(true);
      try {
          const pages = await getFacebookPages(userToken.trim());
          setAvailablePages(pages);
          if(pages.length === 0) setPageFetchError("No pages found.");
      } catch (e: any) {
          setPageFetchError("Error: " + e.message);
      } finally {
          setIsLoadingPages(false);
      }
  };

  const handleSelectPage = (page: FacebookPage) => {
      const newConfig: FacebookConfig = {
          pageId: page.id,
          pageName: page.name,
          accessToken: page.access_token,
          isValid: true
      };
      setFbConfig(newConfig);
      localStorage.setItem('viralpost_fb_config', JSON.stringify(newConfig));
      setAvailablePages([]);
  };

  const handleTestPost = async () => {
      if(!fbConfig.isValid) return;
      setTestPostStatus('sending');
      const res = await sendTestPost(fbConfig.pageId, fbConfig.accessToken);
      if(res.success) {
          setTestPostStatus('success');
          setTimeout(() => setTestPostStatus('idle'), 3000);
      } else {
          setTestPostStatus('error');
          alert("Test failed: " + res.error);
      }
  };

  const selectedItem = queue.find(i => i.id === selectedItemId) || null;

  return (
    <>
      {/* Navbar */}
      <nav className="fixed w-full z-40 top-0 start-0 glass border-b border-white/20 shadow-sm transition-all">
         <div className="max-w-[1920px] mx-auto px-6 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
               <div className="bg-gradient-to-tr from-brand-600 to-indigo-600 p-2 rounded-xl shadow-lg shadow-brand-500/30">
                   <Zap className="text-white h-5 w-5" fill="currentColor" />
               </div>
               <div>
                   <h1 className="text-lg font-bold text-slate-900 tracking-tight leading-none">ViralPost AI</h1>
                   <div className="flex items-center gap-2 mt-0.5">
                       {/* AI Status */}
                       <div className={`w-1.5 h-1.5 rounded-full ${aiConnected ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]' : 'bg-red-500'}`}></div>
                       <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest">{aiConnected ? 'System Online' : 'System Offline'}</p>
                   </div>
               </div>
            </div>

            <div className="flex items-center gap-4">
               {/* Stats Pills */}
               <div className="hidden md:flex bg-white/50 rounded-full border border-white/50 px-1 py-1 shadow-sm backdrop-blur-sm">
                   <div className="flex items-center gap-2 px-3 py-1 text-xs font-semibold text-slate-600 border-r border-slate-200">
                       <Clock size={14} className="text-amber-500" /> Pending: {pendingCount}
                   </div>
                   <div className="flex items-center gap-2 px-3 py-1 text-xs font-semibold text-slate-600 border-r border-slate-200">
                       <Sparkles size={14} className="text-brand-500" /> Ready: {readyCount}
                   </div>
                   <div className="flex items-center gap-2 px-3 py-1 text-xs font-semibold text-slate-600">
                       <CheckCircle size={14} className="text-green-500" /> Posted: {postedCount}
                   </div>
               </div>

               <div className="h-6 w-px bg-slate-300/50 mx-1"></div>
               
               <button 
                   onClick={() => setShowSettings(true)}
                   className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all shadow-sm border ${
                       fbConfig.isValid 
                       ? 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300' 
                       : 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100 animate-pulse'
                   }`}
               >
                   {fbConfig.isValid ? (
                        <div className="flex items-center gap-2">
                             <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                             </span>
                             {fbConfig.pageName}
                        </div>
                   ) : (
                        <>Connect Page</>
                   )}
               </button>

               <button 
                   onClick={() => setAutoPostEnabled(!autoPostEnabled)}
                   disabled={queue.length === 0}
                   className={`flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-bold transition-all shadow-md transform active:scale-95 ${
                       autoPostEnabled 
                       ? 'bg-emerald-500 text-white shadow-emerald-500/30 hover:bg-emerald-600' 
                       : 'bg-slate-900 text-white shadow-slate-900/20 hover:bg-slate-800'
                   } ${queue.length === 0 ? 'opacity-50 cursor-not-allowed grayscale' : ''}`}
               >
                   {autoPostEnabled ? <><Pause size={16} fill="currentColor"/> Running</> : <><Play size={16} fill="currentColor"/> Auto-Pilot</>}
               </button>
            </div>
         </div>
      </nav>

      {/* Main Layout */}
      <div className="flex h-screen pt-[74px] overflow-hidden">
          
          {/* Sidebar */}
          <aside className="w-[400px] flex flex-col glass-dark border-r border-slate-200/50 relative z-30 shadow-2xl shadow-slate-300/20">
             
             {/* Toolbar */}
             <div className="p-4 border-b border-white/10 flex justify-between items-center bg-white/50 backdrop-blur-md sticky top-0 z-10">
                <div className="flex items-center gap-2 text-slate-700">
                    <LayoutDashboard size={18} />
                    <span className="font-bold text-sm">Queue</span>
                    <span className="bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded text-xs font-bold">{queue.length}</span>
                </div>
                <div className="flex gap-1">
                    <button 
                        onClick={() => setIsProcessing(!isProcessing)}
                        disabled={pendingCount === 0 && !isProcessing}
                        className={`p-2 rounded-lg transition-all flex items-center gap-2 text-xs font-bold ${
                            isProcessing 
                            ? 'bg-red-50 text-red-600 hover:bg-red-100' 
                            : 'bg-brand-50 text-brand-600 hover:bg-brand-100'
                        } disabled:opacity-50 disabled:cursor-not-allowed`}
                        title={isProcessing ? "Stop Generation" : "Start Generation"}
                    >
                        {isProcessing ? (
                            <><Square size={14} fill="currentColor" /> Stop</>
                        ) : (
                            <><RefreshCw size={14} /> Generate</>
                        )}
                    </button>
                    <button 
                        onClick={clearQueue} 
                        className="p-2 hover:bg-red-50 hover:text-red-600 hover:shadow-sm rounded-lg text-slate-400 transition-all"
                        title="Clear Queue"
                    >
                        <Trash2 size={18} />
                    </button>
                </div>
             </div>
             
             {/* Queue List */}
             <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-slate-50/50">
                {queue.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-400 pb-20">
                        <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                            <Search size={24} className="text-slate-300" />
                        </div>
                        <p className="font-medium">Queue is empty</p>
                    </div>
                ) : (
                    queue.map((item) => (
                        <div 
                            key={item.id}
                            onClick={() => setSelectedItemId(item.id)}
                            className={`group relative p-3 rounded-xl border transition-all duration-200 cursor-pointer flex gap-3 ${
                                selectedItemId === item.id 
                                ? 'bg-white border-brand-500/50 shadow-md ring-1 ring-brand-100' 
                                : 'bg-white border-transparent hover:border-slate-200 shadow-sm hover:shadow-md'
                            }`}
                        >
                            {/* Thumbnail */}
                            <div className="w-16 h-16 shrink-0 bg-slate-100 rounded-lg overflow-hidden border border-slate-100 relative">
                                {item.product.imageUrl ? (
                                    <img src={item.product.imageUrl} alt="" className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-slate-300">
                                        <div className="w-2 h-2 rounded-full bg-current" />
                                    </div>
                                )}
                                <div className="absolute bottom-0 inset-x-0 bg-black/50 text-[9px] text-white text-center py-0.5 font-medium backdrop-blur-sm">
                                    {item.product.price}
                                </div>
                            </div>

                            {/* Info */}
                            <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                                <div>
                                    <div className="flex justify-between items-start">
                                        <h4 className={`text-sm font-semibold truncate pr-2 ${selectedItemId === item.id ? 'text-brand-700' : 'text-slate-700'}`}>
                                            {item.product.productName}
                                        </h4>
                                    </div>
                                    <div className="flex items-center gap-1.5 mt-1 text-[11px] text-slate-400 font-medium">
                                        <Clock size={10} />
                                        <span>
                                            {item.scheduledTime.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex justify-between items-end">
                                     <StatusBadge status={item.status} />
                                     {item.error && <AlertTriangle size={12} className="text-red-500" />}
                                </div>
                            </div>
                            
                            {/* Active Indicator */}
                            {selectedItemId === item.id && (
                                <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-brand-500 rounded-l-full" />
                            )}
                        </div>
                    ))
                )}
             </div>
          </aside>

          {/* Main Content Area */}
          <main className="flex-1 relative flex flex-col bg-slate-50/30">
                {/* Background Pattern */}
                <div className="absolute inset-0 opacity-40 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>

                <div className="relative z-10 flex-1 overflow-y-auto p-8 flex flex-col">
                    {queue.length === 0 ? (
                        <div className="flex-1 flex flex-col items-center justify-center">
                            <FileUploader onDataLoaded={handleDataLoaded} />
                        </div>
                    ) : (
                        // Changed from items-center/justify-center to allow natural scrolling for long posts
                        <div className="flex-1 flex flex-col items-center justify-start min-h-[500px] my-10">
                            <FacebookPreview item={selectedItem} />
                        </div>
                    )}
                </div>
          </main>
      </div>

      {/* Settings Modal */}
      {showSettings && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all">
              <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-white/20 animate-in fade-in zoom-in-95 duration-200">
                  <div className="bg-slate-900 p-6 text-white flex justify-between items-center">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-white/10 rounded-lg">
                            <Facebook size={24} />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold">Connect Facebook</h2>
                            <p className="text-slate-400 text-xs font-medium">Manage API Permissions</p>
                        </div>
                      </div>
                      <button onClick={() => setShowSettings(false)} className="text-white/50 hover:text-white transition-colors">
                          <X size={24} />
                      </button>
                  </div>
                  
                  <div className="p-8">
                      {!fbConfig.isValid && availablePages.length === 0 && (
                        <div className="space-y-6">
                            <div className="bg-brand-50 border border-brand-100 rounded-xl p-5 text-sm text-brand-900">
                                <p className="font-bold mb-2 flex items-center gap-2"><Sparkles size={14}/> Quick Setup</p>
                                <ol className="list-decimal ml-4 space-y-1.5 text-brand-800">
                                    <li>Go to Graph API Explorer.</li>
                                    <li>Add: <code className="bg-white/50 px-1.5 py-0.5 rounded font-mono text-xs">pages_manage_posts</code></li>
                                    <li>Generate User Token & Paste below.</li>
                                </ol>
                                <a href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-700 font-bold mt-3 text-xs hover:underline uppercase tracking-wider">
                                    Open Graph Explorer <ExternalLink size={10}/>
                                </a>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">User Access Token</label>
                                <div className="flex gap-2">
                                    <input 
                                        type="password" 
                                        value={userToken}
                                        onChange={(e) => {
                                            setUserToken(e.target.value);
                                            setPageFetchError(null);
                                        }}
                                        className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none text-sm transition-all"
                                        placeholder="Paste Token here..."
                                    />
                                    <button 
                                        onClick={handleFetchPages}
                                        disabled={isLoadingPages || !userToken}
                                        className="bg-brand-600 text-white px-6 py-2 rounded-xl font-semibold hover:bg-brand-700 disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-brand-500/30 transition-all active:scale-95"
                                    >
                                        {isLoadingPages ? <Loader2 className="animate-spin" size={18} /> : 'Load'}
                                    </button>
                                </div>
                                {pageFetchError && (
                                    <div className="mt-3 text-sm text-red-600 bg-red-50 p-3 rounded-lg border border-red-100 flex items-start gap-2">
                                        <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                                        <span>{pageFetchError}</span>
                                    </div>
                                )}
                            </div>
                        </div>
                      )}

                      {availablePages.length > 0 && (
                          <div className="space-y-4">
                              <h3 className="font-bold text-slate-800">Select Page</h3>
                              <div className="max-h-64 overflow-y-auto border border-slate-100 rounded-xl divide-y divide-slate-50 shadow-inner bg-slate-50/50">
                                  {availablePages.map(page => (
                                      <button 
                                        key={page.id}
                                        onClick={() => handleSelectPage(page)}
                                        className="w-full text-left px-5 py-4 hover:bg-white hover:shadow-sm flex justify-between items-center group transition-all"
                                      >
                                          <div className="flex items-center gap-4">
                                            <div className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-brand-600 font-bold shadow-sm">
                                                {page.name.charAt(0)}
                                            </div>
                                            <div>
                                                <div className="font-bold text-slate-900 group-hover:text-brand-600 transition-colors">{page.name}</div>
                                                <div className="text-xs text-slate-400 font-mono">ID: {page.id}</div>
                                            </div>
                                          </div>
                                          <ChevronRight size={18} className="text-slate-300 group-hover:text-brand-500 group-hover:translate-x-1 transition-all" />
                                      </button>
                                  ))}
                              </div>
                          </div>
                      )}

                      {fbConfig.isValid && (
                          <div className="space-y-6">
                              <div className="flex items-center gap-5 bg-green-50/50 border border-green-100 p-5 rounded-2xl">
                                  <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center text-green-600 shadow-sm border border-green-200">
                                      <CheckCircle size={28} />
                                  </div>
                                  <div>
                                      <h3 className="font-bold text-slate-900 text-lg">{fbConfig.pageName}</h3>
                                      <p className="text-sm text-slate-500 font-medium">Successfully Connected</p>
                                  </div>
                              </div>

                              <div className="pt-2">
                                  <div className="flex gap-3">
                                      <button 
                                        onClick={handleTestPost}
                                        disabled={testPostStatus === 'sending' || testPostStatus === 'success'}
                                        className={`flex-1 py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 shadow-sm ${
                                            testPostStatus === 'success' ? 'bg-green-600 text-white' : 
                                            testPostStatus === 'error' ? 'bg-red-50 text-red-700 border border-red-100' :
                                            'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                        }`}
                                      >
                                          {testPostStatus === 'sending' ? <Loader2 className="animate-spin" size={18} /> : 
                                           testPostStatus === 'success' ? <><CheckCircle size={18}/> Sent!</> : 
                                           <><Send size={18}/> Send Test Post</>}
                                      </button>

                                      <button 
                                        onClick={() => {
                                            if(confirm("Disconnect account?")) {
                                                setFbConfig({ pageId: '', accessToken: '', isValid: false });
                                                setUserToken('');
                                                setAvailablePages([]);
                                                setPageFetchError(null);
                                            }
                                        }}
                                        className="px-6 py-3 border border-slate-200 rounded-xl text-slate-500 hover:text-red-600 hover:bg-red-50 hover:border-red-100 font-semibold text-sm transition-all"
                                      >
                                          Disconnect
                                      </button>
                                  </div>
                              </div>
                          </div>
                      )}
                  </div>
              </div>
          </div>
      )}
    </>
  );
};

const StatusBadge = ({ status }: { status: string }) => {
    const baseClasses = "flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wide border";
    
    switch(status) {
        case 'pending': 
            return <span className={`${baseClasses} bg-slate-100 text-slate-500 border-slate-200`}><Clock size={10} /> Pending</span>;
        case 'generating': 
            return <span className={`${baseClasses} bg-amber-50 text-amber-700 border-amber-200`}><Loader2 size={10} className="animate-spin" /> Writing</span>;
        case 'ready': 
            return <span className={`${baseClasses} bg-blue-50 text-brand-700 border-brand-200 shadow-sm`}><Sparkles size={10} /> Ready</span>;
        case 'posting': 
            return <span className={`${baseClasses} bg-purple-50 text-purple-700 border-purple-200 animate-pulse`}><Send size={10} /> Posting</span>;
        case 'posted': 
            return <span className={`${baseClasses} bg-green-50 text-green-700 border-green-200`}><CheckCircle size={10} /> Posted</span>;
        case 'error': 
            return <span className={`${baseClasses} bg-red-50 text-red-700 border-red-200`}><AlertTriangle size={10} /> Error</span>;
        default: return null;
    }
}

export default App;