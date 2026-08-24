const AUTH_SERVICE_URL = process.env.NEXT_PUBLIC_AUTH_SERVICE_URL ?? 'http://localhost:3001';

export async function uploadVerificationDocument(
  type: string,
  file: File,
  accessToken: string | null,
  refreshAccessToken: () => Promise<string | null>,
) {
  const formData = new FormData();
  formData.append('type', type);
  formData.append('file', file);

  const run = (token: string | null) =>
    fetch(`${AUTH_SERVICE_URL}/verification-documents`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: formData,
    });

  let res = await run(accessToken);
  if (res.status === 401) {
    const newToken = await refreshAccessToken();
    if (newToken) res = await run(newToken);
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message ?? `Échec de l'upload (${res.status})`);
  }
  return res.json();
}
