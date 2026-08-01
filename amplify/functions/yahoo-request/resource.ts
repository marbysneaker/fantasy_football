import { defineFunction, secret } from '@aws-amplify/backend';

export const yahooRequest = defineFunction({
  name: 'yahoo-request',
  entry: './handler.ts',
  timeoutSeconds: 15,
  environment: {
    YAHOO_CLIENT_ID: secret('YAHOO_CLIENT_ID'),
    YAHOO_CLIENT_SECRET: secret('YAHOO_CLIENT_SECRET'),
    YAHOO_REDIRECT_URI: secret('YAHOO_REDIRECT_URI'),
  },
});
