export async function uploadImageDirect(params: {
  apiBaseUrl: string;
  fileOrBlob: Blob | File;
  fallbackDataUri: string;
  entityType: 'students' | 'vendors' | 'requests';
  entityId: string;
  publicId?: string;
}): Promise<string> {
  const query = new URLSearchParams({
    entityType: params.entityType,
    entityId: params.entityId,
  });
  if (params.publicId) query.set('publicId', params.publicId);

  try {
    const sigRes = await fetch(`${params.apiBaseUrl}/api/v1/media/signature?${query.toString()}`);
    if (sigRes.ok) {
      const sig = await sigRes.json();
      if (sig.configured && sig.uploadUrl) {
        const form = new FormData();
        form.append('file', params.fileOrBlob);
        form.append('api_key', sig.apiKey);
        form.append('timestamp', String(sig.timestamp));
        form.append('signature', sig.signature);
        form.append('folder', sig.folder);
        if (sig.publicId) form.append('public_id', sig.publicId);

        const cloudRes = await fetch(sig.uploadUrl, {
          method: 'POST',
          body: form,
        });
        if (cloudRes.ok) {
          const data = await cloudRes.json();
          const url = String(data.secure_url || '');
          if (url.includes('/upload/')) {
            return url.replace('/upload/', '/upload/f_avif,q_auto:good,w_600/');
          }
          if (url) return url;
        }
      }
    }
  } catch (err) {
    console.warn('Direct Cloudinary upload failed, falling back to API upload:', err);
  }

  try {
    const res = await fetch(`${params.apiBaseUrl}/api/v1/media/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        file: params.fallbackDataUri,
        entityType: params.entityType,
        entityId: params.entityId,
        publicId: params.publicId,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.url) return data.url;
    }
  } catch {}

  return params.fallbackDataUri;
}
