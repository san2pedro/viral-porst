import React from 'react';
import { ThumbsUp, MessageCircle, Share2, Globe, MoreHorizontal, Copy, Check, ExternalLink, Image as ImageIcon } from 'lucide-react';
import { QueueItem } from '../types';

interface FacebookPreviewProps {
  item: QueueItem | null;
}

const FacebookPreview: React.FC<FacebookPreviewProps> = ({ item }) => {
  const [copied, setCopied] = React.useState(false);

  if (!item) {
    return (
        <div className="h-full flex flex-col items-center justify-center text-slate-400 p-8">
            <div className="w-20 h-20 bg-white/50 rounded-full flex items-center justify-center mb-4 shadow-sm border border-slate-200/50">
                <ImageIcon size={32} className="text-slate-300" />
            </div>
            <p className="text-lg font-medium text-slate-500">Select a scheduled post to preview</p>
        </div>
    );
  }

  const { product, generatedContent } = item;
  const content = generatedContent || "Content pending generation...";

  const handleCopy = () => {
    if (generatedContent) {
        navigator.clipboard.writeText(generatedContent);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    }
  };

  // Convert URLs and Hashtags to styled spans
  const formatText = (text: string) => {
    return text.split('\n').map((line, i) => {
      const words = line.split(/(\s+)/); // Split by whitespace but keep delimiters
      return (
        <div key={i} className={`min-h-[1.4em] ${line.trim() === '' ? 'mb-3' : 'mb-0.5'}`}>
          {words.map((part, j) => {
             // Link detection
             if (part.match(/https?:\/\/[^\s]+/)) {
                 return <span key={j} className="text-blue-600 font-semibold break-all hover:underline cursor-pointer">{part}</span>
             }
             // Hashtag detection
             if (part.startsWith('#')) {
                 return <span key={j} className="text-blue-600 font-normal hover:underline cursor-pointer">{part}</span>;
             }
             return <span key={j}>{part}</span>;
          })}
        </div>
      );
    });
  };

  return (
    <div className="flex flex-col w-full max-w-md mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 mb-10">
       
       {/* Preview Actions Header */}
       <div className="flex justify-between items-center mb-6 px-1">
        <div>
            <h2 className="text-lg font-bold text-slate-800 tracking-tight">Post Preview</h2>
            <div className="flex items-center gap-2 text-xs text-slate-500 font-medium uppercase tracking-wider mt-1">
                <span>{item.scheduledTime.toLocaleDateString()}</span>
                <span>•</span>
                <span>{item.scheduledTime.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
            </div>
        </div>
        <div className="flex gap-2">
            {product.affiliateLink && (
                <a 
                    href={product.affiliateLink} 
                    target="_blank" 
                    rel="noreferrer"
                    className="p-2 bg-white border border-slate-200 shadow-sm hover:bg-slate-50 rounded-lg text-slate-600 transition-colors"
                    title="Visit Product Link"
                >
                    <ExternalLink size={18} />
                </a>
            )}
            {generatedContent && (
                <button 
                    onClick={handleCopy}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold shadow-sm border transition-all ${
                        copied 
                        ? 'bg-green-50 border-green-200 text-green-700' 
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                >
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                    {copied ? 'Copied' : 'Copy'}
                </button>
            )}
        </div>
       </div>

      {/* Facebook Card Container */}
      <div className="bg-white rounded-xl shadow-xl shadow-slate-200/50 border border-slate-100 flex flex-col w-full relative">
        
        {/* Status overlay for preview */}
        {item.status === 'generating' && (
            <div className="absolute inset-0 bg-white/80 z-20 flex items-center justify-center backdrop-blur-sm rounded-xl">
                <div className="flex items-center gap-2 text-brand-600 font-semibold bg-brand-50 px-4 py-2 rounded-full shadow-sm">
                    <span className="w-2 h-2 rounded-full bg-brand-600 animate-pulse" />
                    AI Writing...
                </div>
            </div>
        )}

        {/* Post Header */}
        <div className="p-4 flex justify-between items-start">
          <div className="flex gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-orange-400 to-red-500 flex items-center justify-center text-white font-bold text-lg shadow-sm">
                S
            </div>
            <div>
              <h3 className="font-bold text-slate-900 leading-tight cursor-pointer hover:underline">The Sunshine Channel</h3>
              <div className="flex items-center text-slate-500 text-xs font-medium gap-1 mt-0.5">
                <span className="text-brand-600 font-bold cursor-pointer hover:underline">Follow</span>
                <span>•</span>
                <span className="cursor-pointer hover:underline">Just now</span>
                <span>•</span>
                <Globe size={11} />
              </div>
            </div>
          </div>
          <button className="text-slate-400 hover:bg-slate-50 p-1 rounded-full transition-colors">
            <MoreHorizontal size={20} />
          </button>
        </div>

        {/* Post Body (Text) */}
        <div className="px-4 pb-3 text-[15px] leading-relaxed text-slate-900 font-normal whitespace-pre-wrap font-sans">
          {formatText(content)}
        </div>

        {/* Post Image */}
        {product.imageUrl ? (
          <div className="bg-slate-100 w-full relative group border-t border-b border-slate-100 cursor-pointer">
            <img 
              src={product.imageUrl} 
              alt="Post Content" 
              className="w-full h-auto object-cover max-h-[500px]"
              onError={(e) => {
                  (e.target as HTMLImageElement).src = 'https://via.placeholder.com/400?text=Image+Not+Found';
              }}
            />
            {product.price && product.originalPrice && (
                 <div className="absolute top-4 right-4 bg-red-600 text-white font-bold text-sm px-3 py-1.5 shadow-lg rounded-md transform rotate-2">
                    {Math.round(((parseFloat(product.originalPrice.replace(/[^0-9.]/g, '')) - parseFloat(product.price.replace(/[^0-9.]/g, '')))/parseFloat(product.originalPrice.replace(/[^0-9.]/g, ''))) * 100)}% OFF
                 </div>
            )}
          </div>
        ) : (
            <div className="bg-slate-50 h-64 flex items-center justify-center border-y border-slate-100 text-slate-400 flex-col gap-2">
                <ImageIcon size={32} />
                <span className="text-sm font-medium">No Image Available</span>
            </div>
        )}

        {/* Post Footer (Stats & Actions) */}
        <div className="px-4 py-3">
            <div className="flex justify-between text-slate-500 text-sm mb-3">
                <div className="flex items-center gap-1.5">
                    <div className="bg-brand-500 rounded-full p-1 shadow-sm">
                        <ThumbsUp size={10} className="text-white fill-current" />
                    </div>
                    <span className="hover:underline cursor-pointer">1.2K</span>
                </div>
                <div className="flex gap-3">
                   <span className="hover:underline cursor-pointer">45 Comments</span>
                   <span className="hover:underline cursor-pointer">12 Shares</span>
                </div>
            </div>
            
            <div className="border-t border-slate-100 pt-1 flex justify-between">
                <button className="flex-1 flex items-center justify-center gap-2 py-2 hover:bg-slate-50 rounded-md text-slate-600 font-semibold text-sm transition-colors">
                    <ThumbsUp size={18} /> Like
                </button>
                <button className="flex-1 flex items-center justify-center gap-2 py-2 hover:bg-slate-50 rounded-md text-slate-600 font-semibold text-sm transition-colors">
                    <MessageCircle size={18} /> Comment
                </button>
                <button className="flex-1 flex items-center justify-center gap-2 py-2 hover:bg-slate-50 rounded-md text-slate-600 font-semibold text-sm transition-colors">
                    <Share2 size={18} /> Share
                </button>
            </div>
        </div>
      </div>
    </div>
  );
};

export default FacebookPreview;