import { type ClientSchema, a, defineData } from '@aws-amplify/backend';
import { connectYahooAccount } from '../functions/connect-yahoo/resource';
import { yahooRequest } from '../functions/yahoo-request/resource';

/**
 * connectYahooAccount and yahooRequest are custom operations backed by Lambda
 * functions rather than models — the Yahoo tokens they manage live in a
 * separate DynamoDB table defined in backend.ts, not in this schema, since
 * only those two functions ever touch it.
 */
const schema = a.schema({
  connectYahooAccount: a
    .mutation()
    .arguments({
      code: a.string().required(),
      redirectUri: a.string().required(),
    })
    .returns(a.json())
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(connectYahooAccount)),

  yahooRequest: a
    .query()
    .arguments({
      path: a.string().required(),
    })
    .returns(a.json())
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(yahooRequest)),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
