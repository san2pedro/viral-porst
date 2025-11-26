import React from 'react';
import { ThumbsUp, MessageCircle, Share2, Globe, MoreHorizontal, Copy, Check, ExternalLink } from 'lucide-react';
import { QueueItem } from '../types';

interface FacebookPreviewProps {
  item: QueueItem | null;
}

const FacebookPreview: React.FC<FacebookPreviewProps> = ({ item }) => {
  const [copied, setCopied] = React.useState(false);

  if (!item) {
    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 h-full flex flex-col items-center justify-center text-gray-400">
            <p>Select a scheduled post to preview</p>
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

  const formatText = (text: string) => {
    return text.split('\n').map((line, i) => {
      // Logic to preserve spaces but also split words for linking
      const words = line.split(' ');
      return (
        <div key={i} className={`min-h-[1.2em] ${line.trim() === '' ? 'mb-2' : ''}`}>
          {words.map((part, j) => {
             // Check if the part contains a URL
             if (part.startsWith('http') || part.startsWith('https')) {
                 return <a key={j} href={part} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline break-all mr-1">{part}</a>
             }
             // Check if hashtag
             if (part.startsWith('#')) {
                 return <span key={j} className="text-blue-600 hover:underline cursor-pointer font-normal mr-1">{part}</span>;
             }
             return <span key={j} className="mr-1">{part}</span>;
          })}
        </div>
      );
    });
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 h-full flex flex-col">
       <div className="flex justify-between items-center mb-4">
        <div>
            <h2 className="text-xl font-bold text-gray-800">Preview</h2>
            <p className="text-xs text-gray-500">Scheduled: {item.scheduledTime.toLocaleString()}</p>
        </div>
        <div className="flex gap-2">
            {product.affiliateLink && (
                <a 
                    href={product.affiliateLink} 
                    target="_blank" 
                    rel="noreferrer"
                    className="p-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-600"
                    title="Visit Product Link"
                >
                    <ExternalLink size={16} />
                </a>
            )}
            {generatedContent && (
                <button 
                    onClick={handleCopy}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                        copied ? 'bg-green-100 text-green-700' : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                    }`}
                >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? 'Copied' : 'Copy'}
                </button>
            )}
        </div>
       </div>

      <div className="bg-white border border-gray-300 rounded-lg shadow-sm flex-1 overflow-hidden flex flex-col max-w-md mx-auto w-full">
        {/* Header */}
        <div className="p-3 flex justify-between items-start">
          <div className="flex gap-2">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-yellow-400 to-red-500 flex items-center justify-center text-white font-bold text-lg">
                S
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 leading-tight hover:underline cursor-pointer">The Sunshine Channel</h3>
              <div className="flex items-center text-gray-500 text-xs gap-1">
                <span>Just now</span>
                <span>•</span>
                <Globe size={10} />
              </div>
            </div>
          </div>
          <button className="text-gray-500 hover:bg-gray-100 p-1 rounded-full">
            <MoreHorizontal size={20} />
          </button>
        </div>

        {/* Content Body */}
        <div className="px-3 pb-2 text-sm text-gray-900 font-normal whitespace-pre-wrap overflow-y-auto max-h-[300px] scrollbar-thin">
          {formatText(content)}
        </div>

        {/* Image Display */}
        {product.imageUrl && (
          <div className="bg-gray-100 w-full relative group">
            <img 
              src={product.imageUrl} 
              alt="Post Content" 
              className="w-full h-auto object-cover max-h-[400px]"
              onError={(e) => {
                  (e.target as HTMLImageElement).src = 'https://via.placeholder.com/400?text=Image+Load+Error';
              }}
            />
            {product.price && product.originalPrice && (
                 <div className="absolute top-4 right-4 bg-red-600 text-white font-bold px-3 py-1 shadow-lg rounded transform rotate-2">
                    {Math.round(((parseFloat(product.originalPrice) - parseFloat(product.price))/parseFloat(product.originalPrice)) * 100)}% OFF
                 </div>
            )}
          </div>
        )}

        {/* Action Bar */}
        <div className="px-3 py-2 border-t border-gray-200 mt-auto">
            <div className="flex justify-between text-gray-500 text-sm mb-2">
                <div className="flex items-center gap-1">
                    <div className="bg-blue-500 rounded-full p-0.5">
                        <ThumbsUp size={10} className="text-white fill-current" />
                    </div>
                    <span>1.2K</span>
                </div>
            </div>
            <div className="border-t border-gray-200 pt-1 flex justify-between">
                <button className="flex-1 flex items-center justify-center gap-2 py-1 hover:bg-gray-100 rounded-lg text-gray-600 font-medium text-sm">
                    <ThumbsUp size={18} /> Like
                </button>
                <button className="flex-1 flex items-center justify-center gap-2 py-1 hover:bg-gray-100 rounded-lg text-gray-600 font-medium text-sm">
                    <MessageCircle size={18} /> Comment
                </button>
                <button className="flex-1 flex items-center justify-center gap-2 py-1 hover:bg-gray-100 rounded-lg text-gray-600 font-medium text-sm">
                    <Share2 size={18} /> Share
                </button>
            </div>
        </div>
      </div>
    </div>
  );
};

export default FacebookPreview;