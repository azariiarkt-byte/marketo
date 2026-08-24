const CATALOGUE_SERVICE_URL =
  process.env.NEXT_PUBLIC_CATALOGUE_SERVICE_URL ?? 'http://localhost:3002';

async function withAuthRetry<T>(
  accessToken: string | null,
  refreshAccessToken: () => Promise<string | null>,
  run: (token: string | null) => Promise<Response>,
): Promise<T> {
  let res = await run(accessToken);
  if (res.status === 401) {
    const newToken = await refreshAccessToken();
    if (newToken) res = await run(newToken);
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message ?? `Échec de la requête (${res.status})`);
  }
  return res.json();
}

export async function uploadProductImage(
  productId: string,
  file: File,
  accessToken: string | null,
  refreshAccessToken: () => Promise<string | null>,
) {
  const formData = new FormData();
  formData.append('file', file);

  return withAuthRetry(accessToken, refreshAccessToken, (token) =>
    fetch(`${CATALOGUE_SERVICE_URL}/products/${productId}/images`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: formData,
    }),
  );
}

export async function deleteProductImage(
  productId: string,
  imageId: string,
  accessToken: string | null,
  refreshAccessToken: () => Promise<string | null>,
) {
  return withAuthRetry(accessToken, refreshAccessToken, (token) =>
    fetch(`${CATALOGUE_SERVICE_URL}/products/${productId}/images/${imageId}`, {
      method: 'DELETE',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    }),
  );
}
