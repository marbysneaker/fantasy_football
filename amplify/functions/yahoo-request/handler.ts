import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { env } from '$amplify/env/yahoo-request';
import type { Schema } from '../../data/resource';

const ddbClient = DynamoDBDocumentClient.from(new DynamoDBClient());

const YAHOO_API_BASE = 'https://fantasysports.yahooapis.com/fantasy/v2';

interface StoredTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

interface YahooTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

async function refreshTokens(userId: string, refreshToken: string): Promise<string> {
  const basicAuth = Buffer.from(`${env.YAHOO_CLIENT_ID}:${env.YAHOO_CLIENT_SECRET}`).toString(
    'base64'
  );

  const response = await fetch('https://api.login.yahoo.com/oauth2/get_token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: env.YAHOO_CLIENT_ID,
      client_secret: env.YAHOO_CLIENT_SECRET,
      redirect_uri: env.YAHOO_REDIRECT_URI,
      refresh_token: refreshToken,
    }).toString(),
  });

  if (!response.ok) {
    throw new Error(`Yahoo token refresh failed (${response.status}): ${await response.text()}`);
  }

  const tokens = (await response.json()) as YahooTokenResponse;

  await ddbClient.send(
    new UpdateCommand({
      TableName: process.env.YAHOO_TOKEN_TABLE_NAME,
      Key: { userId },
      UpdateExpression: 'SET accessToken = :a, refreshToken = :r, expiresAt = :e',
      ExpressionAttributeValues: {
        ':a': tokens.access_token,
        ':r': tokens.refresh_token,
        ':e': Date.now() + tokens.expires_in * 1000,
      },
    })
  );

  return tokens.access_token;
}

// Authenticated proxy to the Yahoo Fantasy Sports API: looks up the caller's
// stored tokens, refreshes them if they're near expiry, and forwards the
// request. Yahoo's API doesn't support browser CORS, so this must run server-side.
export const handler: Schema['yahooRequest']['functionHandler'] = async (event) => {
  const identity = event.identity;
  if (!identity || !('sub' in identity)) {
    throw new Error('This operation requires an authenticated user.');
  }
  const userId = identity.sub;
  const { path } = event.arguments;

  const record = await ddbClient.send(
    new GetCommand({
      TableName: process.env.YAHOO_TOKEN_TABLE_NAME,
      Key: { userId },
    })
  );

  if (!record.Item) {
    throw new Error('No Yahoo account connected for this user.');
  }

  const stored = record.Item as StoredTokens;
  let accessToken = stored.accessToken;

  if (Date.now() > stored.expiresAt - 60_000) {
    accessToken = await refreshTokens(userId, stored.refreshToken);
  }

  const separator = path.includes('?') ? '&' : '?';
  const url = `${YAHOO_API_BASE}${path}${separator}format=json`;

  const apiResponse = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  const body = await apiResponse.text();

  if (!apiResponse.ok) {
    throw new Error(`Yahoo API request failed (${apiResponse.status}): ${body}`);
  }

  return JSON.parse(body);
};
