// refreshIdToken.js
export async function refreshIdToken(apiKey, refreshToken) {
  const res = await fetch(
    `https://securetoken.googleapis.com/v1/token?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(refreshToken)}`
    }
  );
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  // returns: id_token, user_id, refresh_token, expires_in, ...
  return {
    idToken: data.id_token,
    refreshToken: data.refresh_token ?? refreshToken,
    localId: data.user_id,
    expiresIn: Number(data.expires_in || 3600)
  };
}
