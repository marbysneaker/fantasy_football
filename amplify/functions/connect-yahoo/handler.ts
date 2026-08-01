import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { env } from '$amplify/env/connect-yahoo-account';
import type { Schema } from '../../data/resource';

const ddbClient = DynamoDBDocumentClient.from(new DynamoDBClient());

interface YahooTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  xoauth_yahoo_guid?: string;
}

// Exchanges the OAuth "code" the browser got from Yahoo for tokens, using the
// app's client secret (never exposed to the browser), then stores the tokens
// keyed by the caller's Cognito sub.
export const handler: Schema['connectYahooAccount']['functionHandler'] = async (event) => {
  const identity = event.identity;
  if (!identity || !('sub' in identity)) {
    throw new Error('This operation requires an authenticated user.');
  }
  const userId = identity.sub;
  const { code, redirectUri } = event.arguments;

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
      grant_type: 'authorization_code',
      client_id: env.YAHOO_CLIENT_ID,
      client_secret: env.YAHOO_CLIENT_SECRET,
      redirect_uri: redirectUri,
      code,
    }).toString(),
  });

  if (!response.ok) {
    throw new Error(`Yahoo token exchange failed (${response.status}): ${await response.text()}`);
  }

  const tokens = (await response.json()) as YahooTokenResponse;

  await ddbClient.send(
    new PutCommand({
      TableName: process.env.YAHOO_TOKEN_TABLE_NAME,
      Item: {
        userId,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt: Date.now() + tokens.expires_in * 1000,
        yahooGuid: tokens.xoauth_yahoo_guid ?? null,
      },
    })
  );

  return { connected: true };
};
