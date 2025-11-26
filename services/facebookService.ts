import { FacebookConfig, QueueItem } from "../types";

const GRAPH_API_VERSION = 'v19.0';

export interface FacebookPage {
  access_token: string;
  category: string;
  name: string;
  id: string;
}

/**
 * Fetches the list of pages the user manages.
 * Requires 'pages_show_list' permission.
 * 
 * IMPROVED: If a Page Access Token is provided (instead of User Token), 
 * it gracefully falls back to fetching that single page's details.
 */
export const getFacebookPages = async (userAccessToken: string): Promise<FacebookPage[]> => {
  try {
    const response = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/me/accounts?access_token=${userAccessToken}`);
    const data = await response.json();
    
    if (data.error) {
      // Check for specific error: Node type (Page) cannot access "accounts" edge.
      // This means the user provided a Page Token.
      if (data.error.code === 100 || (data.error.message && data.error.message.includes('Page'))) {
          console.warn("Detected Page Token instead of User Token. Attempting to fetch single page details.");
          
          // Fetch details for "me" (which is the Page)
          const pageRes = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/me?fields=id,name,category&access_token=${userAccessToken}`);
          const pageData = await pageRes.json();

          if (pageData.id && pageData.name) {
              return [{
                  id: pageData.id,
                  name: pageData.name,
                  category: pageData.category || 'Page',
                  access_token: userAccessToken // The provided token IS the page token
              }];
          }
      }
      
      throw new Error(data.error.message);
    }
    
    return data.data || [];
  } catch (error: any) {
    console.error("Failed to fetch pages:", error);
    throw new Error(error.message || "Failed to fetch pages");
  }
};

export const verifyFacebookToken = async (pageId: string, accessToken: string): Promise<boolean> => {
  try {
    // We check the page details to verify access
    const response = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${pageId}?fields=name,id&access_token=${accessToken}`);
    const data = await response.json();
    return !!data.id;
  } catch (error) {
    console.error("Facebook Token Verification Failed", error);
    return false;
  }
};

export const sendTestPost = async (pageId: string, accessToken: string): Promise<{ success: boolean; error?: string }> => {
    try {
        const response = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${pageId}/feed`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: "🤖 This is a test post from ViralPost AI to confirm API connection.",
                access_token: accessToken
            })
        });
        const data = await response.json();
        if (data.id) return { success: true };
        return { success: false, error: data.error?.message };
    } catch (e: any) {
        return { success: false, error: e.message };
    }
}

export const postToFacebook = async (item: QueueItem, config: FacebookConfig): Promise<{ success: boolean; id?: string; error?: string }> => {
  if (!config.isValid) {
    return { success: false, error: "Invalid Configuration" };
  }

  try {
    const { product, generatedContent } = item;
    const message = generatedContent || `${product.productName} - Check it out!`;
    
    // Strategy:
    // 1. If we have an image URL, use the /photos endpoint for better engagement.
    // 2. If no image, use /feed (link post).

    let endpoint = `https://graph.facebook.com/${GRAPH_API_VERSION}/${config.pageId}/feed`;
    const formData = new FormData();
    formData.append('access_token', config.accessToken);
    formData.append('message', message);

    if (product.imageUrl) {
        endpoint = `https://graph.facebook.com/${GRAPH_API_VERSION}/${config.pageId}/photos`;
        formData.append('url', product.imageUrl);
        // For photos, the caption is passed as 'message' or 'caption'. API v19 uses 'message' commonly for captions on page posts.
        // We stick with 'message' appended above.
    } else if (product.affiliateLink) {
        formData.append('link', product.affiliateLink);
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      body: formData
    });

    const data = await response.json();

    if (data.id) {
        return { success: true, id: data.id };
    } else {
        // detailed error logging
        console.error("FB Post Error Response:", data);
        return { success: false, error: data.error?.message || 'Unknown Facebook API Error' };
    }

  } catch (error: any) {
    return { success: false, error: error.message };
  }
};