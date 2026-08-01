import { defineBackend } from '@aws-amplify/backend';
import { RemovalPolicy } from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import type { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { connectYahooAccount } from './functions/connect-yahoo/resource';
import { yahooRequest } from './functions/yahoo-request/resource';

const backend = defineBackend({
  auth,
  data,
  connectYahooAccount,
  yahooRequest,
});

const yahooResourcesStack = backend.createStack('YahooTokenResources');

const yahooTokenTable = new dynamodb.Table(yahooResourcesStack, 'YahooTokenTable', {
  partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
  billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
  // Hobby-project default — switch to RETAIN before this holds data you can't
  // afford to lose (e.g. if `ampx sandbox delete` / a stack teardown should
  // ever be safe to run without wiping stored Yahoo tokens).
  removalPolicy: RemovalPolicy.DESTROY,
});

for (const fn of [backend.connectYahooAccount, backend.yahooRequest]) {
  // `resources.lambda` is typed as the generic CDK `IFunction`, but Amplify
  // always constructs it as a concrete `NodejsFunction`, which supports
  // addEnvironment (IFunction alone does not).
  const lambda = fn.resources.lambda as NodejsFunction;
  yahooTokenTable.grantReadWriteData(lambda);
  lambda.addEnvironment('YAHOO_TOKEN_TABLE_NAME', yahooTokenTable.tableName);
}
