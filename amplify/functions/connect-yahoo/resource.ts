import { defineFunction, secret } from '@aws-amplify/backend';

export const connectYahooAccount = defineFunction({
  name: 'connect-yahoo-account',
  entry: './handler.ts',
  timeoutSeconds: 15,
  environment: {
    YAHOO_CLIENT_ID: secret('YAHOO_CLIENT_ID'),
    YAHOO_CLIENT_SECRET: secret('YAHOO_CLIENT_SECRET'),
  },
});
