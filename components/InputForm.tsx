import React, { useRef, useState } from 'react';
import { Upload, FileSpreadsheet, AlertCircle, Download, Loader2, PlayCircle, Clock, Check, FileUp } from 'lucide-react';
import * as XLSX from 'xlsx';
import { QueueItem, ProductData } from '../types';

interface FileUploaderProps {
  onDataLoaded: (items: QueueItem[]) => void;
}

const FileUploader: React.FC<FileUploaderProps> = ({ onDataLoaded }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [postsPerDay, setPostsPerDay] = useState<number>(12);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  // Helper to normalize strings for comparison (remove special chars, lowercase)
  const normalize = (str: string) => str.toLowerCase().replace(/[^a-z0-9]/g, '');

  // Smart key finder
  const findKey = (rowKeys: string[], candidates: string[], antiPatterns: string[] = []) => {
    // 1. Exact match (normalized)
    for (const candidate of candidates) {
        const match = rowKeys.find(k => normalize(k) === normalize(candidate));
        if (match) return match;
    }
    // 2. Contains match (normalized), but respecting anti-patterns
    for (const candidate of candidates) {
        const match = rowKeys.find(k => {
            const normK = normalize(k);
            const normC = normalize(candidate);
            const hasAntiPattern = antiPatterns.some(ap => normK.includes(normalize(ap)));
            return normK.includes(normC) && !hasAntiPattern;
        });
        if (match) return match;
    }
    return null;
  };

  const processFile = async (file: File) => {
    setError(null);
    setIsLoading(true);
    
    await new Promise(resolve => setTimeout(resolve, 500)); // Slight delay for animation

    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        if (!data || !(data instanceof ArrayBuffer)) throw new Error("File is empty or invalid");

        const workbook = XLSX.read(new Uint8Array(data), { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json(sheet) as any[];

        if (json.length === 0) {
            setError("File appears empty or could not be parsed.");
            setIsLoading(false);
            return;
        }

        const rowKeys = Object.keys(json[0]);

        // Define search strategies
        const nameKey = findKey(rowKeys, ['product title', 'title', 'product name', 'item name', 'name', 'subject'], ['id', 'code', 'link', 'url', 'price', 'sku']);
        const priceKey = findKey(rowKeys, ['sale price', 'price', 'discount price', 'offer price', 'amount', 'cost'], ['original', 'old', 'msrp']);
        const originalPriceKey = findKey(rowKeys, ['original price', 'regular price', 'msrp', 'old price', 'market price']);
        const linkKey = findKey(rowKeys, ['promotion url', 'affiliate link', 'product url', 'link', 'href', 'url'], ['image', 'img', 'photo', 'picture']);
        const imageKey = findKey(rowKeys, ['image url', 'main image', 'picture', 'photo', 'img'], []);
        const descKey = findKey(rowKeys, ['description', 'details', 'features', 'summary'], []);

        const intervalHours = 24 / postsPerDay;

        const queueItems: QueueItem[] = json.map((row, index) => {
            const product: ProductData = {
                productName: (nameKey && row[nameKey]) ? String(row[nameKey]) : 'Unknown Product',
                price: (priceKey && row[priceKey]) ? String(row[priceKey]) : '0.00',
                originalPrice: (originalPriceKey && row[originalPriceKey]) ? String(row[originalPriceKey]) : '',
                affiliateLink: (linkKey && row[linkKey]) ? String(row[linkKey]) : '',
                description: (descKey && row[descKey]) ? String(row[descKey]) : '',
                imageUrl: (imageKey && row[imageKey]) ? String(row[imageKey]) : null
            };

            // Basic validation
            if (product.price === '0.00' && product.productName === 'Unknown Product') {
                return null; // Skip empty rows
            }

            const now = new Date();
            const scheduledTime = new Date(now.getTime() + (index * intervalHours * 60 * 60 * 1000));

            return {
                id: Math.random().toString(36).substr(2, 9),
                product,
                scheduledTime,
                status: 'pending'
            };
        }).filter(item => item !== null) as QueueItem[];

        if (queueItems.length > 0) {
            onDataLoaded(queueItems);
        } else {
            setError("Could not match columns. Please ensure your file has headers like 'Product Name', 'Price', and 'Link'.");
        }
      } catch (err: any) {
        console.error(err);
        setError("Failed to parse file. " + err.message);
      } finally {
          setIsLoading(false);
      }
    };

    reader.onerror = () => {
        setError("Error reading file.");
        setIsLoading(false);
    };

    reader.readAsArrayBuffer(file);
  };

  const loadDemoData = () => {
      const intervalHours = 24 / postsPerDay;
      const now = Date.now();
      
      const demoItems: QueueItem[] = [
          {
            id: 'demo_1',
            product: {
                productName: `Galaxy Star Projector 360°`,
                price: `$19.99`,
                originalPrice: `$59.99`,
                affiliateLink: 'https://amzn.to/example-link',
                description: 'Transform your room into a galaxy with this amazing projector.',
                imageUrl: 'https://images.unsplash.com/photo-1534234828569-1f3554d4b197?q=80&w=1000&auto=format&fit=crop'
            },
            scheduledTime: new Date(now),
            status: 'ready',
            generatedContent: `RUN! PRICE DROP! 🏃‍♂️🌌\n\n🔥 Deal: $19.99 (Was: $59.99)\n✂️ Save: 67% OFF!\n\n👉 LINK: https://amzn.to/example-link\n\nOmg run don't walk! This Galaxy Star Projector is literally insane for this price. Perfect for movie nights or just chilling. 🤩✨\n\n👇 Follow our page @The Sunshine Channel for more daily steals! We post 10x a day! 👇\n\n#viral #deal #followus #musthave #sale #glitch #clearance #amazondeals #savings #galaxyprojector #homedecor #aesthetic #roominspo`
          },
          {
            id: 'demo_2',
            product: {
                productName: `Wireless Noise Cancelling Buds`,
                price: `$12.50`,
                originalPrice: `$29.99`,
                affiliateLink: 'https://s.click.aliexpress.com/e/_example',
                description: 'High quality sound with active noise cancellation.',
                imageUrl: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?q=80&w=1000&auto=format&fit=crop'
            },
            scheduledTime: new Date(now + (intervalHours * 60 * 60 * 1000)),
            status: 'pending'
          },
          {
            id: 'demo_3',
            product: {
                productName: `Smart LED Strip Lights (100ft)`,
                price: `$8.99`,
                originalPrice: `$24.99`,
                affiliateLink: 'https://amzn.to/example-led',
                description: 'App controlled RGB lights.',
                imageUrl: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?q=80&w=1000&auto=format&fit=crop'
            },
            scheduledTime: new Date(now + (2 * intervalHours * 60 * 60 * 1000)),
            status: 'pending'
          }
      ];
      onDataLoaded(demoItems);
  };

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center p-8 animate-in fade-in duration-700">
        
        {/* Main Card */}
        <div className="w-full max-w-2xl bg-white/90 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/50 p-10 text-center relative overflow-hidden">
            
            {isLoading && (
                <div className="absolute inset-0 bg-white/95 z-20 flex flex-col items-center justify-center">
                    <Loader2 className="animate-spin text-brand-600 h-12 w-12 mb-4" />
                    <p className="text-slate-600 font-medium text-lg">Parsing catalog...</p>
                </div>
            )}

            <div className="mx-auto w-16 h-16 bg-gradient-to-tr from-brand-500 to-violet-500 rounded-2xl flex items-center justify-center shadow-lg mb-6">
                <FileSpreadsheet className="text-white h-8 w-8" />
            </div>

            <h2 className="text-3xl font-bold text-slate-800 mb-3 tracking-tight">Upload Catalog</h2>
            <p className="text-slate-500 mb-8 max-w-md mx-auto leading-relaxed">
                Drag & drop your product spreadsheet (XLSX, CSV) to generate viral content automatically.
            </p>

            {/* Config Section */}
            <div className="flex flex-col sm:flex-row gap-4 mb-8 justify-center items-stretch">
                <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex items-center gap-3 text-left min-w-[200px]">
                    <Clock className="text-slate-400" size={20} />
                    <div className="flex-1">
                        <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Frequency</label>
                        <select 
                            value={postsPerDay}
                            onChange={(e) => setPostsPerDay(Number(e.target.value))}
                            className="w-full bg-transparent border-none p-0 text-sm font-bold text-slate-800 focus:ring-0 cursor-pointer"
                        >
                            <option value={24}>Every 1 hour (24/day)</option>
                            <option value={12}>Every 2 hours (12/day)</option>
                            <option value={8}>Every 3 hours (8/day)</option>
                            <option value={6}>Every 4 hours (6/day)</option>
                            <option value={1}>Every 24 hours (1/day)</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Drop Zone */}
            <div 
                className={`group relative w-full border-2 border-dashed rounded-xl p-10 transition-all duration-300 cursor-pointer ${
                    dragActive 
                    ? 'border-brand-500 bg-brand-50 scale-[1.02] shadow-inner' 
                    : 'border-slate-300 hover:border-brand-400 hover:bg-slate-50'
                }`}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
            >
                <div className="absolute inset-0 bg-gradient-to-tr from-brand-50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity rounded-xl pointer-events-none" />
                
                <Upload className={`mx-auto h-12 w-12 mb-4 transition-transform duration-300 ${dragActive ? 'scale-110 text-brand-600' : 'text-slate-400 group-hover:-translate-y-1 group-hover:text-brand-500'}`} />
                
                <p className="text-lg font-semibold text-slate-700 mb-1">Drop your file here</p>
                <p className="text-sm text-slate-400">or click to browse</p>
                
                <input 
                    ref={fileInputRef}
                    type="file" 
                    accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel" 
                    className="hidden" 
                    onChange={handleFileChange} 
                />
            </div>

            {error && (
                <div className="mt-6 flex items-center gap-3 text-red-600 bg-red-50 border border-red-100 px-4 py-3 rounded-lg text-sm text-left animate-in fade-in slide-in-from-top-2">
                    <AlertCircle size={20} className="shrink-0" />
                    {error}
                </div>
            )}

            <div className="mt-8 flex justify-center gap-6 text-sm">
                <button onClick={onDataLoaded} className="hidden">Debug</button> 
                <button 
                    onClick={() => {
                        const wb = XLSX.utils.book_new();
                        const ws = XLSX.utils.json_to_sheet([{"Product Name": "Stitch Pillow", "Sale Price": "19.99", "Original Price": "49.99", "Link": "https://...", "Image URL": ""}]);
                        XLSX.utils.book_append_sheet(wb, ws, "Template");
                        XLSX.writeFile(wb, "viral_template.xlsx");
                    }}
                    className="text-slate-500 hover:text-brand-600 font-medium flex items-center gap-2 transition-colors"
                >
                    <Download size={16} /> Template
                </button>
                <button 
                    onClick={loadDemoData}
                    className="text-brand-600 hover:text-brand-700 font-semibold flex items-center gap-2 transition-colors"
                >
                    <PlayCircle size={16} /> Load Demo
                </button>
            </div>
        </div>
    </div>
  );
};

export default FileUploader;