import React, { useRef, useState } from 'react';
import { Upload, FileSpreadsheet, AlertCircle, Download, Loader2, PlayCircle, Clock } from 'lucide-react';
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
    
    await new Promise(resolve => setTimeout(resolve, 100));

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

        console.log("Parsed JSON row 0:", json[0]);
        const rowKeys = Object.keys(json[0]);

        // Define search strategies
        const nameKey = findKey(rowKeys, ['product title', 'title', 'product name', 'item name', 'name', 'subject'], ['id', 'code', 'link', 'url', 'price', 'sku']);
        const priceKey = findKey(rowKeys, ['sale price', 'price', 'discount price', 'offer price', 'amount', 'cost'], ['original', 'old', 'msrp']);
        const originalPriceKey = findKey(rowKeys, ['original price', 'regular price', 'msrp', 'old price', 'market price']);
        const linkKey = findKey(rowKeys, ['promotion url', 'affiliate link', 'product url', 'link', 'href', 'url'], ['image', 'img', 'photo', 'picture']);
        const imageKey = findKey(rowKeys, ['image url', 'main image', 'picture', 'photo', 'img'], []);
        const descKey = findKey(rowKeys, ['description', 'details', 'features', 'summary'], []);

        console.log("Mapped Keys:", { nameKey, priceKey, linkKey });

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
      const demoItems: QueueItem[] = Array.from({ length: 5 }).map((_, i) => ({
        id: Math.random().toString(36).substr(2, 9),
        product: {
            productName: `Viral Gadget #${i + 1}`,
            price: `$${(19.99 + i * 10).toFixed(2)}`,
            originalPrice: `$${(39.99 + i * 10).toFixed(2)}`,
            affiliateLink: 'https://s.click.aliexpress.com/e/_example',
            description: 'This is an amazing product that solves all your problems. High quality and durable.',
            imageUrl: null
        },
        scheduledTime: new Date(Date.now() + (i * intervalHours * 60 * 60 * 1000)),
        status: 'pending'
      }));
      onDataLoaded(demoItems);
  };

  const downloadTemplate = () => {
     const wb = XLSX.utils.book_new();
     const ws = XLSX.utils.json_to_sheet([
         { 
             "Product Name": "Stitch Pillow Case", 
             "Sale Price": "19.99", 
             "Original Price": "49.99", 
             "Affiliate Link": "https://s.click.aliexpress.com/...", 
             "Description": "Cute blue stitch pillow case soft...",
             "Image URL": "https://example.com/image.jpg"
         }
     ]);
     XLSX.utils.book_append_sheet(wb, ws, "Template");
     XLSX.writeFile(wb, "viral_post_template.xlsx");
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center h-full flex flex-col justify-center items-center relative overflow-hidden">
        {isLoading && (
            <div className="absolute inset-0 bg-white/80 z-10 flex flex-col items-center justify-center">
                <Loader2 className="animate-spin text-blue-600 h-10 w-10 mb-2" />
                <p className="text-gray-600 font-medium">Processing file...</p>
            </div>
        )}

        <div className="bg-blue-50 p-4 rounded-full mb-4">
            <FileSpreadsheet className="text-blue-600 h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-gray-800 mb-2">Upload Product Catalog</h2>
        <p className="text-gray-500 mb-6 max-w-sm">
            Upload an Excel (.xlsx) or CSV file. <br/>
            <span className="text-xs">Required columns: Title, Price, Link.</span>
        </p>

        {/* Frequency Selector */}
        <div className="mb-6 w-full max-w-xs text-left">
            <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
                <Clock size={14} /> Posting Schedule
            </label>
            <select 
                value={postsPerDay}
                onChange={(e) => setPostsPerDay(Number(e.target.value))}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            >
                <option value={24}>24 posts/day (Every 1 hour)</option>
                <option value={12}>12 posts/day (Every 2 hours)</option>
                <option value={8}>8 posts/day (Every 3 hours)</option>
                <option value={6}>6 posts/day (Every 4 hours)</option>
                <option value={4}>4 posts/day (Every 6 hours)</option>
                <option value={1}>1 post/day (Every 24 hours)</option>
            </select>
            <p className="text-xs text-gray-400 mt-1">
                *Applies to newly uploaded files
            </p>
        </div>

        <div 
            className={`w-full max-w-md border-2 border-dashed rounded-xl p-8 transition-colors cursor-pointer mb-4 ${
                dragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-400'
            }`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
        >
            <Upload className="mx-auto h-10 w-10 text-gray-400 mb-2" />
            <p className="text-sm font-medium text-gray-700">Drop your file here</p>
            <p className="text-xs text-gray-400 mt-1">Supports XLSX, CSV</p>
            <input 
                ref={fileInputRef}
                type="file" 
                accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel" 
                className="hidden" 
                onChange={handleFileChange} 
            />
        </div>

        {error && (
            <div className="flex items-center gap-2 text-red-600 bg-red-50 px-4 py-2 rounded-lg text-sm mb-4 max-w-md text-left">
                <AlertCircle size={16} className="shrink-0" />
                {error}
            </div>
        )}

        <div className="flex gap-4 mt-2">
            <button 
                onClick={downloadTemplate}
                className="text-gray-500 text-sm font-medium hover:text-gray-700 hover:underline flex items-center gap-1"
            >
                <Download size={14} /> Download Template
            </button>
            <span className="text-gray-300">|</span>
            <button 
                onClick={loadDemoData}
                className="text-blue-600 text-sm font-medium hover:underline flex items-center gap-1"
            >
                <PlayCircle size={14} /> Load Demo Data
            </button>
        </div>
    </div>
  );
};

export default FileUploader;