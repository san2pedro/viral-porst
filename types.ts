export interface ProductData {
  productName: string;
  price: string;
  originalPrice: string;
  affiliateLink: string;
  description: string;
  imageUrl: string | null;
}

export type PostStatus = 'pending' | 'generating' | 'ready' | 'posting' | 'posted' | 'error';

export interface QueueItem {
  id: string;
  product: ProductData;
  scheduledTime: Date;
  status: PostStatus;
  generatedContent?: string;
  error?: string;
  facebookPostId?: string;
}

export interface GenerationConfig {
  tone: 'excited' | 'professional' | 'urgent';
  includeHashtags: boolean;
}

export interface FacebookConfig {
  pageId: string;
  pageName?: string;
  accessToken: string;
  isValid: boolean;
}