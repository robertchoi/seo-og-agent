/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {GoogleGenAI, Modality, Type} from '@google/genai';

class SeoOgGenerator {
  form: HTMLFormElement;
  urlInput: HTMLInputElement;
  loader: HTMLElement;
  resultsContainer: HTMLElement;
  seoTitle: HTMLElement;
  seoDescription: HTMLElement;
  copyTitleBtn: HTMLButtonElement;
  copyDescriptionBtn: HTMLButtonElement;
  ogImage: HTMLImageElement;
  downloadLink: HTMLAnchorElement;
  faviconImage: HTMLImageElement;
  downloadFaviconLink: HTMLAnchorElement;
  errorContainer: HTMLElement;

  ai: GoogleGenAI;

  constructor() {
    this.ai = new GoogleGenAI({apiKey: process.env.API_KEY});

    this.form = document.getElementById('seo-form') as HTMLFormElement;
    this.urlInput = document.getElementById('url-input') as HTMLInputElement;
    this.loader = document.getElementById('loader') as HTMLElement;
    this.resultsContainer = document.getElementById('results') as HTMLElement;
    this.seoTitle = document.getElementById('seo-title') as HTMLElement;
    this.seoDescription = document.getElementById(
      'seo-description',
    ) as HTMLElement;
    this.copyTitleBtn = document.getElementById(
      'copy-title-btn',
    ) as HTMLButtonElement;
    this.copyDescriptionBtn = document.getElementById(
      'copy-description-btn',
    ) as HTMLButtonElement;
    this.ogImage = document.getElementById('og-image') as HTMLImageElement;
    this.downloadLink = document.getElementById(
      'download-link',
    ) as HTMLAnchorElement;
    this.faviconImage = document.getElementById(
      'favicon-image',
    ) as HTMLImageElement;
    this.downloadFaviconLink = document.getElementById(
      'download-favicon-link',
    ) as HTMLAnchorElement;
    this.errorContainer = document.getElementById(
      'error-container',
    ) as HTMLElement;

    this.form.addEventListener('submit', this.handleSubmit.bind(this));
    this.copyTitleBtn.addEventListener(
      'click',
      this.copyText.bind(this, this.seoTitle),
    );
    this.copyDescriptionBtn.addEventListener(
      'click',
      this.copyText.bind(this, this.seoDescription),
    );
  }

  async handleSubmit(event: Event) {
    event.preventDefault();
    const url = this.urlInput.value.trim();
    if (!url) {
      this.showError('Please enter a website URL.');
      return;
    }

    try {
      new URL(url);
    } catch (_) {
      this.showError('Please enter a valid URL.');
      return;
    }

    this.setLoading(true);

    try {
      // Step 1: Generate SEO Title and Description in Korean
      const seoPrompt = `Analyze the provided URL and generate a concise and compelling SEO-optimized title and meta description in Korean. If the URL suggests a specific industry or topic, reflect that in the suggestions. URL: ${url}`;

      const seoResponse = await this.ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: seoPrompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: 'The SEO-optimized title in Korean.',
              },
              description: {
                type: Type.STRING,
                description: 'The SEO-optimized meta description in Korean.',
              },
            },
          },
        },
      });

      const seoJson = JSON.parse(seoResponse.text);
      const {title, description} = seoJson;

      this.seoTitle.textContent = title;
      this.seoDescription.textContent = description;

      // Step 2: Generate OG Image using the generated title
      const imagePrompt = `Create a visually stunning Open Graph (OG) image for a website titled "${title}". The image should be abstract, modern, and professional. It should be suitable for sharing on social media platforms like Twitter, Facebook, and LinkedIn. Use a clean design and vibrant but harmonious colors. The ideal aspect ratio is 1.91:1 (e.g., 1200x630 pixels). Do not include any text in the image.`;

      const imageResponsePromise = this.ai.models.generateContent({
        model: 'gemini-2.5-flash-image-preview',
        contents: {
          parts: [{text: imagePrompt}],
        },
        config: {
          responseModalities: [Modality.IMAGE, Modality.TEXT],
        },
      });

      // Step 3: Generate Favicon
      const faviconPrompt = `Create a simple, modern, and recognizable favicon for a website titled "${title}". The icon should be clear and scalable, suitable for a browser tab. Avoid text. Use a clean design and a limited color palette. The image should be square (1:1 aspect ratio).`;

      const faviconResponsePromise = this.ai.models.generateContent({
        model: 'gemini-2.5-flash-image-preview',
        contents: {
          parts: [{text: faviconPrompt}],
        },
        config: {
          responseModalities: [Modality.IMAGE, Modality.TEXT],
        },
      });

      const [imageResponse, faviconResponse] = await Promise.all([
        imageResponsePromise,
        faviconResponsePromise,
      ]);

      // Process OG Image
      const imageUrl = this.extractImageUrl(imageResponse);
      if (!imageUrl) {
        throw new Error('OG Image generation failed. No image data received.');
      }
      this.ogImage.src = imageUrl;
      this.downloadLink.href = imageUrl;

      // Process Favicon
      const faviconUrl = this.extractImageUrl(faviconResponse);
      if (!faviconUrl) {
        throw new Error('Favicon generation failed. No image data received.');
      }
      this.faviconImage.src = faviconUrl;
      this.downloadFaviconLink.href = faviconUrl;

      this.displayResults();
    } catch (error) {
      console.error(error);
      this.showError('Failed to generate recommendations. Please try again.');
    } finally {
      this.setLoading(false);
    }
  }

  extractImageUrl(response: any): string | null {
    if (
      response.candidates &&
      response.candidates[0].content &&
      response.candidates[0].content.parts
    ) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          const base64ImageBytes: string = part.inlineData.data;
          return `data:${part.inlineData.mimeType};base64,${base64ImageBytes}`;
        }
      }
    }
    return null;
  }

  setLoading(isLoading: boolean) {
    const submitButton = this.form.querySelector(
      'button',
    ) as HTMLButtonElement;
    if (isLoading) {
      this.loader.style.display = 'block';
      this.resultsContainer.style.display = 'none';
      this.errorContainer.style.display = 'none';
      if (submitButton) submitButton.disabled = true;
    } else {
      this.loader.style.display = 'none';
      if (submitButton) submitButton.disabled = false;
    }
  }

  displayResults() {
    this.resultsContainer.style.display = 'flex';
    this.ogImage.style.display = 'block';
    this.faviconImage.style.display = 'block';
  }

  showError(message: string) {
    this.errorContainer.textContent = message;
    this.errorContainer.style.display = 'block';
    this.resultsContainer.style.display = 'none';
  }

  copyText(element: HTMLElement) {
    const textToCopy = element.textContent || '';
    navigator.clipboard.writeText(textToCopy).catch((err) => {
      console.error('Failed to copy text: ', err);
    });
  }
}

new SeoOgGenerator();

export {};