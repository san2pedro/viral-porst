import React, { useState, useEffect } from 'react';
import { Zap, Play, Pause, RefreshCw, Trash2, Clock, CheckCircle, Calendar, Settings, X, Wifi, ExternalLink, Sparkles, AlertTriangle, Facebook, ChevronRight, Loader2, Send } from 'lucide-react';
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
  
  // Facebook Config State
  const [showSettings, setShowSettings] = useState(false);
  const [fbConfig, setFbConfig] = useState<FacebookConfig>({ pageId: '', accessToken: '', isValid: false });
  
  // Facebook Page Discovery State
  const [userToken, setUserToken] = useState('');
  const [availablePages, setAvailablePages] = useState<FacebookPage[]>([]);
  const [isLoadingPages, setIsLoadingPages] = useState(false);
  const [pageFetchError, setPageFetchError] = useState<string | null>(null);
  const [testPostStatus, setTestPostStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');

  // AI Service Status
  const [aiConnected, setAiConnected] = useState<boolean | null>(null);

  // Statistics
  const pendingCount = queue.filter(i => i.status === 'pending').length;
  const readyCount = queue.filter(i => i.status === 'ready').length;
  const postedCount = queue.filter(i => i.status === 'posted').length;

  // Initial Setup: Check AI & Load Config
  useEffect(() => {
    // 1. Check AI Connection
    testGeminiConnection().then(setAiConnected);

    // 2. Load FB Config
    const savedConfig = localStorage.getItem('viralpost_fb_config');
    if (savedConfig) {
        try {
            const parsed = JSON.parse(savedConfig);
            setFbConfig(parsed);
            // Verify silently in background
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

  // AI Generation Loop (Sequential Processing)
  useEffect(() => {
    if (!isProcessing) return;

    // Check if any item is currently being generated. If so, WAIT.
    const isAnyGenerating = queue.some(item => item.status === 'generating');
    if (isAnyGenerating) return;

    const processNextItem = async () => {
        const pendingItems = queue.filter(item => item.status === 'pending');
        
        if (pendingItems.length === 0) {
            setIsProcessing(false);
            return;
        }

        const item = pendingItems[0];
        
        // Mark as generating
        setQueue(prev => prev.map(i => i.id === item.id ? { ...i, status: 'generating' } : i));

        try {
            // Generate content (now robust with fallback)
            const content = await generatePostContent(item.product, { tone: 'excited', includeHashtags: true });
            
            // Mark as ready
            setQueue(prev => prev.map(i => 
                i.id === item.id ? { ...i, status: 'ready', generatedContent: content } : i
            ));
        } catch (error: any) {
            // This catch block might not be reached often due to fallback, but just in case
            setQueue(prev => prev.map(i => 
                i.id === item.id ? { ...i, status: 'error', error: error.message || 'Generation failed' } : i
            ));
        }
    };

    const timer = setTimeout(processNextItem, 1000);
    return () => clearTimeout(timer);
  }, [queue, isProcessing]);

  // Auto-Poster / Scheduler Loop
  useEffect(() => {
    if (!autoPostEnabled) return;

    const processPosting = async () => {
        const now = new Date();
        
        // Find the first item that is READY AND whose scheduled time has passed
        const readyItem = queue.find(item => 
            item.status === 'ready' && new Date(item.scheduledTime) <= now
        );

        if (readyItem) {
            // Mark as posting
            setQueue(prev => prev.map(i => i.id === readyItem.id ? { ...i, status: 'posting' } : i));

            // Call Facebook API (Real or Simulated)
            let result;
            if (fbConfig.isValid) {
                result = await postToFacebook(readyItem, fbConfig);
            } else {
                // Simulation Mode
                console.log(`[Simulation] Posting item ${readyItem.id} at ${new Date().toLocaleTimeString()}`);
                await new Promise(resolve => setTimeout(resolve, 1500));
                result = { success: true, id: 'simulated_id_' + Date.now() };
            }

            // Update status based on result
            setQueue(prev => prev.map(i => {
                if (i.id === readyItem.id) {
                    if (result.success) {
                        return { ...i, status: 'posted', facebookPostId: result.id };
                    } else {
                        return { ...i, status: 'error', error: result.error };
                    }
                }
                return i;
            }));
        }
    };

    // Check every 10 seconds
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
      if(!userToken) {
          setPageFetchError("Please enter a User Access Token first.");
          return;
      }
      setIsLoadingPages(true);
      try {
          const pages = await getFacebookPages(userToken.trim());
          setAvailablePages(pages);
          if(pages.length === 0) setPageFetchError("No pages found. Ensure you granted 'pages_show_list' permission.");
      } catch (e: any) {
          setPageFetchError("Error fetching pages: " + e.message);
      } finally {
          setIsLoadingPages(false);
      }
  };

  const handleSelectPage = (page: FacebookPage) => {
      const newConfig: FacebookConfig = {
          pageId: page.id,
          pageName: page.name,
          accessToken: page.access_token, // IMPORTANT: Use Page Token, not User Token
          isValid: true
      };
      setFbConfig(newConfig);
      localStorage.setItem('viralpost_fb_config', JSON.stringify(newConfig));
      setAvailablePages([]); // Clear selection UI
      // No alert needed, UI updates to show connected state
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
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans">
      {/* Navbar */}
      <nav className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-20">
         <div className="flex items-center gap-3">
            <div className="bg-gradient-to-tr from-blue-600 to-indigo-600 p-2 rounded-lg shadow-lg">
                <Zap className="text-white h-5 w-5" />
            </div>
            <div>
                <h1 className="text-xl font-bold text-gray-900 tracking-tight">ViralPost AI</h1>
                <div className="flex items-center gap-2">
                    <p className="text-xs text-gray-500 font-medium">Bulk Automation Suite</p>
                    {/* AI Status Badge */}
                    {aiConnected !== null && (
                         <div 
                            title={aiConnected ? "Google Gemini AI Connected" : "Connection Error - Check Console"}
                            className={`flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${
                                aiConnected ? 'bg-blue-50 text-blue-600' : 'bg-red-50 text-red-600'
                            }`}
                         >
                            <Sparkles size={10} /> {aiConnected ? 'AI Online' : 'AI Offline'}
                         </div>
                    )}
                </div>
            </div>
         </div>
         <div className="flex items-center gap-6">
            <div className="flex gap-4 text-sm font-medium">
                <div className="flex items-center gap-2 text-yellow-600">
                    <Clock size={16} /> Pending: {pendingCount}
                </div>
                <div className="flex items-center gap-2 text-blue-600">
                    <CheckCircle size={16} /> Ready: {readyCount}
                </div>
                <div className="flex items-center gap-2 text-green-600">
                    <Calendar size={16} /> Posted: {postedCount}
                </div>
            </div>
            <div className="h-6 w-px bg-gray-200"></div>
            
            <button 
                onClick={() => setShowSettings(true)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all shadow-sm ${
                    fbConfig.isValid 
                    ? 'bg-blue-50 text-blue-700 border border-blue-200' 
                    : 'bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 animate-pulse'
                }`}
            >
                {fbConfig.isValid ? <Wifi size={16} /> : <Settings size={16} />}
                {fbConfig.isValid ? fbConfig.pageName || 'Connected' : 'Setup Facebook API'}
            </button>

            <button 
                onClick={() => setAutoPostEnabled(!autoPostEnabled)}
                disabled={queue.length === 0}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold transition-all ${
                    autoPostEnabled 
                    ? 'bg-green-100 text-green-700 animate-pulse border border-green-200' 
                    : 'bg-gray-900 text-white hover:bg-gray-800'
                } ${queue.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
                {autoPostEnabled ? <><Pause size={14}/> Auto-Pilot ON</> : <><Play size={14}/> Start Auto-Pilot</>}
            </button>
         </div>
      </nav>

      {/* Main Layout */}
      <div className="flex-1 flex overflow-hidden">
          
          {/* Left Sidebar: Queue List */}
          <aside className="w-96 bg-white border-r border-gray-200 flex flex-col h-[calc(100vh-80px)]">
             <div className="p-4 border-b border-gray-200 flex justify-between items-center bg-gray-50">
                <h2 className="font-semibold text-gray-700">Scheduled Queue</h2>
                <div className="flex gap-2">
                    <button 
                        onClick={() => setIsProcessing(!isProcessing)}
                        disabled={pendingCount === 0 || isProcessing}
                        className={`p-2 rounded-md transition-colors ${isProcessing ? 'bg-blue-100 text-blue-600' : 'hover:bg-gray-200 text-gray-600'}`}
                        title={isProcessing ? "Processing..." : "Generate Content"}
                    >
                        <RefreshCw size={18} className={isProcessing ? 'animate-spin' : ''} />
                    </button>
                    <button onClick={clearQueue} className="p-2 hover:bg-red-100 hover:text-red-600 rounded-md text-gray-600 transition-colors">
                        <Trash2 size={18} />
                    </button>
                </div>
             </div>
             
             <div className="flex-1 overflow-y-auto">
                {queue.length === 0 ? (
                    <div className="p-8 text-center text-gray-400 mt-10">
                        <p>No items in queue.</p>
                        <p className="text-sm">Upload a file to start.</p>
                    </div>
                ) : (
                    <ul className="divide-y divide-gray-100">
                        {queue.map((item, idx) => (
                            <li 
                                key={item.id}
                                onClick={() => setSelectedItemId(item.id)}
                                className={`p-4 cursor-pointer transition-colors hover:bg-gray-50 ${selectedItemId === item.id ? 'bg-blue-50 border-l-4 border-blue-500' : ''}`}
                            >
                                <div className="flex justify-between items-start mb-1">
                                    <span className="font-semibold text-gray-800 text-sm line-clamp-1">{item.product.productName}</span>
                                    <StatusBadge status={item.status} />
                                </div>
                                <div className="flex justify-between items-center text-xs text-gray-500">
                                    <span className={`${new Date(item.scheduledTime) <= new Date() && item.status === 'ready' ? 'text-green-600 font-bold' : ''}`}>
                                        {item.scheduledTime.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} 
                                        {new Date(item.scheduledTime).getDate() !== new Date().getDate() ? ` (${new Date(item.scheduledTime).getDate()}/${new Date(item.scheduledTime).getMonth()+1})` : ''}
                                    </span>
                                    <span className="font-mono">{item.product.price}</span>
                                </div>
                                {item.error && (
                                    <div className="flex items-center gap-1 text-xs text-red-500 mt-1 font-medium">
                                        <AlertTriangle size={10} />
                                        <span className="truncate">{item.error}</span>
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
             </div>
          </aside>

          {/* Center: Workspace */}
          <main className="flex-1 bg-slate-50 p-8 overflow-y-auto">
                {queue.length === 0 ? (
                    <div className="max-w-2xl mx-auto mt-20">
                        <FileUploader onDataLoaded={handleDataLoaded} />
                    </div>
                ) : (
                    <div className="h-full max-w-4xl mx-auto flex gap-6">
                        <div className="flex-1 h-full">
                            <FacebookPreview item={selectedItem} />
                        </div>
                    </div>
                )}
          </main>
      </div>

      {/* Settings Modal - Redesigned for Page Discovery */}
      {showSettings && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
                  <div className="bg-gradient-to-r from-blue-600 to-indigo-700 p-6 text-white flex justify-between items-center">
                      <div className="flex items-center gap-3">
                        <Facebook size={28} />
                        <div>
                            <h2 className="text-xl font-bold">Connect Facebook</h2>
                            <p className="text-blue-100 text-sm">Grant permissions to automate posts</p>
                        </div>
                      </div>
                      <button onClick={() => setShowSettings(false)} className="text-white/80 hover:text-white">
                          <X size={24} />
                      </button>
                  </div>
                  
                  <div className="p-6">
                      {/* Step 1: User Token */}
                      {!fbConfig.isValid && availablePages.length === 0 && (
                        <div className="space-y-4">
                            <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 text-sm text-blue-800 mb-4">
                                <p className="font-semibold mb-1">How to connect:</p>
                                <ol className="list-decimal ml-4 space-y-1">
                                    <li>Go to Graph API Explorer.</li>
                                    <li>Add Permissions: <code className="bg-white px-1 rounded">pages_manage_posts</code>, <code className="bg-white px-1 rounded">pages_read_engagement</code>, <code className="bg-white px-1 rounded">pages_show_list</code>.</li>
                                    <li>Generate User Access Token and paste below.</li>
                                </ol>
                                <a href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noreferrer" className="flex items-center gap-1 text-blue-600 font-bold mt-2 hover:underline">
                                    Open Graph Explorer <ExternalLink size={12}/>
                                </a>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">User Access Token</label>
                                <div className="flex gap-2">
                                    <input 
                                        type="password" 
                                        value={userToken}
                                        onChange={(e) => {
                                            setUserToken(e.target.value);
                                            setPageFetchError(null);
                                        }}
                                        className="flex-1 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
                                        placeholder="Paste Token (User or Page)"
                                    />
                                    <button 
                                        onClick={handleFetchPages}
                                        disabled={isLoadingPages || !userToken}
                                        className="bg-blue-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
                                    >
                                        {isLoadingPages ? <Loader2 className="animate-spin" size={18} /> : 'Load Pages'}
                                    </button>
                                </div>
                                {pageFetchError && (
                                    <div className="mt-2 text-sm text-red-600 bg-red-50 p-2 rounded flex items-start gap-2">
                                        <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                                        <span>{pageFetchError}</span>
                                    </div>
                                )}
                            </div>
                        </div>
                      )}

                      {/* Step 2: Select Page */}
                      {availablePages.length > 0 && (
                          <div className="space-y-3 animate-in fade-in slide-in-from-bottom-4 duration-300">
                              <h3 className="font-medium text-gray-800">Select a Page to Manage:</h3>
                              <div className="max-h-60 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
                                  {availablePages.map(page => (
                                      <button 
                                        key={page.id}
                                        onClick={() => handleSelectPage(page)}
                                        className="w-full text-left px-4 py-3 hover:bg-blue-50 flex justify-between items-center group transition-colors"
                                      >
                                          <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold">
                                                {page.name.charAt(0)}
                                            </div>
                                            <div>
                                                <div className="font-medium text-gray-900">{page.name}</div>
                                                <div className="text-xs text-gray-500">ID: {page.id}</div>
                                            </div>
                                          </div>
                                          <ChevronRight size={18} className="text-gray-300 group-hover:text-blue-500" />
                                      </button>
                                  ))}
                              </div>
                              <button 
                                onClick={() => {
                                    setAvailablePages([]);
                                    setPageFetchError(null);
                                }}
                                className="text-sm text-gray-500 hover:text-gray-700 mt-2"
                              >
                                ← Back to Token Entry
                              </button>
                          </div>
                      )}

                      {/* Step 3: Connected State */}
                      {fbConfig.isValid && (
                          <div className="space-y-6">
                              <div className="flex items-center gap-4 bg-green-50 border border-green-200 p-4 rounded-xl">
                                  <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center text-green-600">
                                      <CheckCircle size={24} />
                                  </div>
                                  <div>
                                      <h3 className="font-bold text-gray-900">Connected to {fbConfig.pageName}</h3>
                                      <p className="text-sm text-gray-600">ID: {fbConfig.pageId}</p>
                                  </div>
                              </div>

                              <div className="border-t border-gray-100 pt-4">
                                  <h4 className="text-sm font-semibold text-gray-700 mb-3">Connection Tools</h4>
                                  <div className="flex gap-3">
                                      <button 
                                        onClick={handleTestPost}
                                        disabled={testPostStatus === 'sending' || testPostStatus === 'success'}
                                        className={`flex-1 py-2 rounded-lg font-medium transition-all flex items-center justify-center gap-2 ${
                                            testPostStatus === 'success' ? 'bg-green-600 text-white' : 
                                            testPostStatus === 'error' ? 'bg-red-100 text-red-700' :
                                            'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                        }`}
                                      >
                                          {testPostStatus === 'sending' ? <Loader2 className="animate-spin" size={16} /> : 
                                           testPostStatus === 'success' ? <><CheckCircle size={16}/> Test Sent!</> : 
                                           <><Send size={16}/> Send Test Post</>}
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
                                        className="px-4 py-2 border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50 font-medium"
                                      >
                                          Disconnect
                                      </button>
                                  </div>
                                  {testPostStatus === 'error' && (
                                      <p className="text-xs text-red-500 mt-2 text-center">Failed to send test post. Check token permissions.</p>
                                  )}
                              </div>
                          </div>
                      )}
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};

const StatusBadge = ({ status }: { status: string }) => {
    switch(status) {
        case 'pending': return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-gray-200 text-gray-600 uppercase">Pending</span>;
        case 'generating': return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-yellow-100 text-yellow-700 uppercase animate-pulse">AI Working</span>;
        case 'ready': return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-700 uppercase">Ready</span>;
        case 'posting': return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-700 uppercase animate-pulse">Posting...</span>;
        case 'posted': return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-green-100 text-green-700 uppercase">Posted</span>;
        case 'error': return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700 uppercase">Error</span>;
        default: return null;
    }
}

export default App;