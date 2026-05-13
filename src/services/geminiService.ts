/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface AdVariant {
  id: string;
  audience: string;
  hobby?: string;
  adCopy: string;
  headline: string;
  cta: string;
  variantImage?: string;
}

export interface AdDetails {
  product: string;
  headline: string;
  copy: string;
  cta: string;
  sourceDemographic: string;
}

export async function extractAdInfo(base64Image: string): Promise<AdDetails> {
  const [mimeType, data] = base64Image.split(',');
  const actualMime = mimeType.split(':')[1].split(';')[0];

  const prompt = `
    Analyze this ad image and extract the following information:
    1. Product Name: The name of the product being advertised.
    2. Headline: The main marketing headline.
    3. Body Copy: The descriptive text or offer details.
    4. CTA: The call to action text (e.g., "Shop Now", "Sign Up").
    5. Source Demographic: Briefly describe who the original ad is currently targeting (age, gender, vibe).

    Return the result as JSON.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: {
      parts: [
        { inlineData: { mimeType: actualMime, data } },
        { text: prompt }
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          product: { type: Type.STRING },
          headline: { type: Type.STRING },
          copy: { type: Type.STRING },
          cta: { type: Type.STRING },
          sourceDemographic: { type: Type.STRING },
        },
        required: ["product", "headline", "copy", "cta", "sourceDemographic"],
      }
    }
  });

  return JSON.parse(response.text || "{}");
}

export interface Persona {
  audience: string;
  hobby: string;
}

export async function generateDiversePersonas(sourceAd: AdDetails): Promise<Persona[]> {
  const prompt = `
    The following ad for "${sourceAd.product}" is currently targeted at: ${sourceAd.sourceDemographic}.
    
    Task: Generate 10 wildly different target personas to morph this ad for. 
    Each persona MUST be fundamentally different from the source demographic and from each other.
    Vary them by:
    - Age (Gen Z, Millennials, Boomers, Seniors)
    - Gender/Identity
    - Primary Interest/Hobby (e.g. Chess, Woodworking, Extreme Sports, Gardening, High-frequency trading)
    - Socio-economic background
    - Life stage (new parents, retirees, college dropouts)

    Example: If source is "Young male gamers", generate "Senior bridge players", "Suburban soccer moms", "Rural farmers", etc.
    Keep the 'audience' and 'hobby' strings very short (2-4 words max).

    Return exactly 10 personas in JSON format.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            audience: { type: Type.STRING },
            hobby: { type: Type.STRING },
          },
          required: ["audience", "hobby"],
        }
      },
    }
  });

  return JSON.parse(response.text || "[]");
}

export async function generateAdVariant(
  originalAd: { headline: string; copy: string; cta: string; product: string; image: string | null },
  targetAudience: string,
  targetHobby: string | null
): Promise<AdVariant> {
  const prompt = `
    Original Product: ${originalAd.product}
    Original Headline: ${originalAd.headline}
    Original Copy: ${originalAd.copy}
    Original CTA: ${originalAd.cta}

    Target Audience: ${targetAudience}
    ${targetHobby ? `Target Hobby/Context: ${targetHobby}` : ""}

    Task: Morph this ad specifically for a ${targetAudience} audience${targetHobby ? ` who enjoy ${targetHobby}` : ""}. 
    
    CRITICAL REQUIREMENTS:
    1. Product Fidelity: Keep the product name and core utility EXACTLY the same.
    2. Demographic Resonance: The headline and copy MUST use language, slang, values, or pain points specific to this audience. 
    3. EXTREME CONTRAST: This variant MUST feel fundamentally decoupled from the original's marketing strategy. 
       - If source is Gen Z, go for Boomer or Academic.
       - If source is Professional, go for Hobbyist or Eccentric.
       - Use the specific cultural markers (chess, gardening, crypto, etc.) to drive the narrative.
    4. Headline Length: Max 10 words. Must be catchy.
    5. Copy Length: 30-50 words. Must be persuasive.
    
    The tone should be highly persuasive, natural (not robotic), and speak DIRECTLY to the person described.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          adCopy: { type: Type.STRING },
          cta: { type: Type.STRING },
        },
        required: ["headline", "adCopy", "cta"],
      },
      systemInstruction: "You are a world-class ad copywriter. Your goal is to completely rewrite the headline and copy for a specific audience while keeping the product name the same. Avoid generic marketing speak; use the specific vernacular and psychological motivators of the target group. Return only valid JSON.",
    },
  });

  const data = JSON.parse(response.text || "{}");

  // Generate Image
  let variantImage: string | undefined;
  try {
    const imagePrompt = `A high-quality lifestyle advertisement photography for ${originalAd.product}. 
    Target Audience: ${targetAudience}. 
    Hobby/Activity: ${targetHobby || 'daily life'}. 
    The image should show ${originalAd.product} being used in a setting that perfectly resonates with this specific demographic. 
    Style: Professional commercial photography, cinematic lighting, sharp focus on the product, vibrant and appealing.`;

    const imageParts: any[] = [{ text: imagePrompt }];
    if (originalAd.image) {
      const [mime, base64] = originalAd.image.split(',');
      imageParts.unshift({
        inlineData: {
          mimeType: mime.split(':')[1].split(';')[0],
          data: base64
        }
      });
    }

    const imageResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: { parts: imageParts },
      config: {
        imageConfig: { aspectRatio: "3:4" }
      }
    });

    for (const part of imageResponse.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        variantImage = `data:image/png;base64,${part.inlineData.data}`;
        break;
      }
    }
  } catch (err) {
    console.error("Image generation failed:", err);
  }
  
  return {
    id: Math.random().toString(36).substring(7),
    audience: targetAudience,
    hobby: targetHobby || undefined,
    headline: data.headline,
    adCopy: data.adCopy,
    cta: data.cta,
    variantImage
  };
}
