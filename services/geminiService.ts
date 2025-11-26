import { GoogleGenAI } from "@google/genai";
import { ProductData, GenerationConfig } from "../types";

const getSystemInstruction = () => `
You are an expert Facebook Administrator for a viral "Daily Deals & Hidden Finds" page. 
Your goal is to write posts that go viral, drive clicks to the link, and GET PEOPLE TO FOLLOW THE PAGE.

Copy the style of top "Glitch Deal" groups: High energy, very short, huge urgency.

STRICT POST STRUCTURE:
1. [Emoji] [Short, Hype Headline - e.g. "RUN! PRICE DROP! 🏃‍♂️" or "Omg look at this! 😍"]
2. [Empty Line]
3. 🔥 Deal: [Price] (Was: [Original Price])
4. ✂️ Save: [Discount]% OFF!
5. [Empty Line]
6. 👉 LINK: [Link]
7. [Empty Line]
8. [1-2 sentences of "Run don't walk" urgency. Mention why it's cool. Keep it punchy.]
9. [Empty Line]
10. 👇 Follow our page @[The Sunshine Channel] for more daily steals! We post 10x a day! 👇
11. [Empty Line]
12. [HASHTAG BLOCK - SEE RULES BELOW]

HASHTAG RULES (CRITICAL):
You must generate a UNIQUE set of 15-20 hashtags for this specific product. 
DO NOT simply repeat the same list for every post.

Combine these 3 types of tags:
1. **PRODUCT SPECIFIC (5-7 tags):** Describe the item (e.g., if it's a vacuum: #cleaninghacks #homecleaning #vacuum).
2. **AUDIENCE (3-4 tags):** Who is this for? (e.g., #momlife #gamer #techlover #fashionista #giftideas).
3. **VIRAL / DEAL (5-7 tags):** Pick a RANDOM mix from this list (rotate them, do not use all of them):
   #glitch #priceerror #amazonfinds #clearance #sale #discount #couponcommunity #run #neverpayfullprice #stealsAndDeals #flashsale #founditonamazon #musthave #trending #fyp

CRITICAL CONTENT RULES:
- YOU MUST INCLUDE THE LINK provided.
- YOU MUST INCLUDE THE PRICE.
- YOU MUST INCLUDE THE "FOLLOW US" CTA.
- Do not output markdown. Just raw text.
`;

// Helper to calculate discount
const calculateDiscount = (price: string, original: string): string | null => {
    try {
        const p = parseFloat(price.replace(/[^0-9.]/g, ''));
        const o = parseFloat(original.replace(/[^0-9.]/g, ''));
        if (!isNaN(p) && !isNaN(o) && o > p) {
            return Math.round(((o - p) / o) * 100).toString();
        }
    } catch(e) {}
    return null;
}

export const testGeminiConnection = async (): Promise<boolean> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { parts: [{ text: 'ping' }] },
    });
    return true;
  } catch (error) {
    console.error("Gemini Connection Test Failed:", error);
    return false;
  }
};

export const generatePostContent = async (
  product: ProductData, 
  config: GenerationConfig
): Promise<string> => {
  const discount = calculateDiscount(product.price, product.originalPrice);
  const hasDiscount = discount && parseInt(discount) > 0;
  
  // Fallback Template Generator
  // Used if AI fails or returns empty text
  const generateFallback = () => {
     let template = `RUN! PRICE DROP! 🏃‍♂️\n\n`;
     template += `🔥 Deal: ${product.price} ${product.originalPrice ? `(Was: ${product.originalPrice})` : ''}\n`;
     if (hasDiscount) template += `✂️ Save: ${discount}% OFF!\n`;
     template += `\n👉 LINK: ${product.affiliateLink || '(Link in bio)'}\n\n`;
     template += `Grab this ${product.productName} before it's gone! Such a steal.\n\n`;
     template += `👇 Follow our page @The Sunshine Channel for more daily steals! 👇\n\n`;
     // Fallback tags are generic but safe
     template += `#viral #deal #followus #musthave #sale #glitch #clearance #amazondeals #savings #shopping`;
     return template;
  };

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    let promptText = `Write a viral Facebook post for:\n`;
    promptText += `Product: ${product.productName}\n`;
    promptText += `Price: ${product.price}\n`;
    promptText += `Original: ${product.originalPrice || (hasDiscount ? 'Higher' : '')}\n`;
    if (hasDiscount) promptText += `Discount: ${discount}% OFF\n`;
    promptText += `Affiliate Link: ${product.affiliateLink}\n`;
    
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: { parts: [{ text: promptText }] },
      config: {
        systemInstruction: getSystemInstruction(),
        temperature: 0.9, // High creativity for varied hashtags
        maxOutputTokens: 800,
      }
    });

    let text = "";
    try {
        text = response.text || "";
    } catch(e) {
        // .text getter might throw if safety filters triggered
        console.warn("Gemini safety filter likely triggered.");
    }
    
    text = text.trim();

    if (!text || text.length < 50) {
        console.warn("AI returned empty or too short text. Using fallback.");
        return generateFallback();
    }

    // Safety check: Ensure Link exists in output
    if (product.affiliateLink && !text.includes(product.affiliateLink)) {
        text += `\n\n👉 Grab it here: ${product.affiliateLink}`;
    }

    return text;
  } catch (error) {
    console.error("Gemini Generation Error:", error);
    // On API error (e.g. 503, 429, or network), return fallback so the queue doesn't stall
    return generateFallback();
  }
};