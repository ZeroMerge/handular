import crypto from 'crypto';

export class MediaService {
  private getCredentials() {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    const isConfigured =
      !!cloudName &&
      !!apiKey &&
      !!apiSecret &&
      !cloudName.includes('placeholder') &&
      !apiKey.includes('placeholder') &&
      !apiSecret.includes('placeholder');
    return { cloudName, apiKey, apiSecret, isConfigured };
  }

  /**
   * Transforms an image URL to Cloudinary auto-AVIF format
   * Formula: f_avif,q_auto:good,w_1200
   */
  formatAvifUrl(url: string, width = 1200): string {
    if (!url) return '';
    const { cloudName } = this.getCredentials();

    // If already a Cloudinary URL, inject AVIF transformation if not already present
    if (url.includes('res.cloudinary.com')) {
      if (url.includes('f_avif')) return url;
      return url.replace('/upload/', `/upload/f_avif,q_auto:good,w_${width}/`);
    }

    // If Cloudinary is configured, proxy remote image through fetch URL
    if (cloudName && !cloudName.includes('placeholder')) {
      return `https://res.cloudinary.com/${cloudName}/image/fetch/f_avif,q_auto:good,w_${width}/${encodeURIComponent(url)}`;
    }

    // Unsplash or other CDNs: append modern format parameters
    if (url.includes('images.unsplash.com')) {
      return `${url.split('?')[0]}?auto=format&fit=crop&w=${width}&q=80&fm=avif`;
    }

    return url;
  }

  /**
   * Generates a short-lived signed Cloudinary upload payload so browsers can upload
   * files directly to Cloudinary without routing large binaries through the API server.
   */
  getUploadSignature(folder: string, publicId?: string): {
    configured: boolean;
    cloudName?: string;
    apiKey?: string;
    timestamp: number;
    signature?: string;
    folder: string;
    publicId?: string;
    uploadUrl?: string;
  } {
    const { cloudName, apiKey, apiSecret, isConfigured } = this.getCredentials();
    const timestamp = Math.floor(Date.now() / 1000);

    if (!isConfigured || !cloudName || !apiKey || !apiSecret) {
      return { configured: false, timestamp, folder, publicId };
    }

    const signParams: Record<string, string | number> = {
      folder,
      timestamp,
    };
    if (publicId) {
      signParams.public_id = publicId;
    }

    const signaturePayload =
      Object.keys(signParams)
        .sort()
        .map((k) => `${k}=${signParams[k]}`)
        .join('&') + apiSecret;

    const signature = crypto
      .createHash('sha1')
      .update(signaturePayload)
      .digest('hex');

    return {
      configured: true,
      cloudName,
      apiKey,
      timestamp,
      signature,
      folder,
      publicId,
      uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    };
  }

  /**
   * Signs and uploads a base64 data URI or remote image URL into a structured Cloudinary folder.
   */
  async uploadToFolder(
    fileOrUrl: string,
    folder: string,
    publicId?: string
  ): Promise<{ url: string; publicId?: string; storedInCloudinary: boolean }> {
    if (!fileOrUrl) {
      return { url: '', storedInCloudinary: false };
    }

    const { cloudName, apiKey, apiSecret, isConfigured } = this.getCredentials();
    if (!isConfigured || !cloudName || !apiKey || !apiSecret) {
      return {
        url: this.formatAvifUrl(fileOrUrl),
        storedInCloudinary: false,
      };
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const signParams: Record<string, string | number> = {
      folder,
      timestamp,
    };
    if (publicId) {
      signParams.public_id = publicId;
    }

    const signaturePayload =
      Object.keys(signParams)
        .sort()
        .map((k) => `${k}=${signParams[k]}`)
        .join('&') + apiSecret;

    const signature = crypto
      .createHash('sha1')
      .update(signaturePayload)
      .digest('hex');

    const form = new FormData();
    form.append('file', fileOrUrl);
    form.append('api_key', apiKey);
    form.append('timestamp', String(timestamp));
    form.append('signature', signature);
    form.append('folder', folder);
    if (publicId) {
      form.append('public_id', publicId);
    }

    try {
      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
        {
          method: 'POST',
          body: form,
        }
      );

      if (!res.ok) {
        const errText = await res.text();
        console.warn('[MediaService] Cloudinary upload failed:', errText);
        return {
          url: this.formatAvifUrl(fileOrUrl),
          storedInCloudinary: false,
        };
      }

      const data = (await res.json()) as {
        secure_url: string;
        public_id: string;
      };
      return {
        url: this.formatAvifUrl(data.secure_url),
        publicId: data.public_id,
        storedInCloudinary: true,
      };
    } catch (err) {
      console.warn('[MediaService] Cloudinary upload error:', err);
      return {
        url: this.formatAvifUrl(fileOrUrl),
        storedInCloudinary: false,
      };
    }
  }

  /**
   * Deletes all assets inside a Cloudinary folder and removes the folder itself
   * so vendor/customer media can be cleanly purged.
   */
  async deleteFolder(folderPath: string): Promise<{ deleted: boolean; error?: string }> {
    const { cloudName, apiKey, apiSecret, isConfigured } = this.getCredentials();
    if (!isConfigured || !cloudName || !apiKey || !apiSecret) {
      return { deleted: false, error: 'Cloudinary credentials not configured' };
    }

    const auth = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64');
    const cleanFolder = folderPath.replace(/^\/+|\/+$/g, '');

    try {
      // 1. Delete all resources under the folder prefix
      await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/resources/image/upload?prefix=${encodeURIComponent(cleanFolder + '/')}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Basic ${auth}` },
        }
      );

      // 2. Delete the empty folder
      const folderRes = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/folders/${encodeURIComponent(cleanFolder)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Basic ${auth}` },
        }
      );

      return { deleted: folderRes.ok };
    } catch (err: any) {
      console.warn('[MediaService] Folder delete error:', err);
      return { deleted: false, error: err?.message };
    }
  }
}

export const mediaService = new MediaService();
