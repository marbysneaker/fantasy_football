const YAHOO_AUTHORIZE_URL = 'https://api.login.yahoo.com/oauth2/request_auth';

// Yahoo's app console doesn't take an OAuth "scope" param — Fantasy Sports
// read/write access is a permission you grant the app when registering it.
export function getYahooAuthorizeUrl(): string {
  const clientId = import.meta.env.VITE_YAHOO_CLIENT_ID;
  const redirectUri = import.meta.env.VITE_YAHOO_REDIRECT_URI;

  if (!clientId || !redirectUri) {
    throw new Error(
      'Missing VITE_YAHOO_CLIENT_ID or VITE_YAHOO_REDIRECT_URI env vars. See README for setup.'
    );
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    language: 'en-us',
  });

  return `${YAHOO_AUTHORIZE_URL}?${params.toString()}`;
}
