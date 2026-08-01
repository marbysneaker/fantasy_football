# Win Yahoo Fantasy Football

A multi-user web app for your Yahoo Fantasy Football league: sign in, connect
your Yahoo account, and see live leagues/standings pulled from the Yahoo
Fantasy Sports API.

## Stack

- **Frontend**: React + Vite (TypeScript), React Router, `@aws-amplify/ui-react`
- **Auth**: Amazon Cognito (via Amplify Gen 2), email/password login
- **Backend**: AWS Lambda functions, invoked as custom AppSync operations
- **Data**: DynamoDB (one table storing each user's Yahoo OAuth tokens, keyed
  by their Cognito user ID)
- **Hosting**: AWS Amplify Hosting (`amplify.yml` builds both backend and
  frontend on every push)

### Why a backend proxy for Yahoo?

The browser can't call the Yahoo Fantasy API directly — Yahoo doesn't support
CORS for these endpoints, and the OAuth Client Secret can never be shipped to
the browser. So:

1. The browser sends the user to Yahoo to authorize, then lands back on
   `/yahoo/callback` with a one-time `code`.
2. A Lambda function (`connectYahooAccount`, in
   [amplify/functions/connect-yahoo](amplify/functions/connect-yahoo)) exchanges
   that code for an access/refresh token pair using the Client Secret, and
   stores them in DynamoDB against the caller's Cognito `sub`.
3. A second Lambda (`yahooRequest`, in
   [amplify/functions/yahoo-request](amplify/functions/yahoo-request)) looks up
   those tokens for the logged-in user, refreshes them if they're near expiry,
   and proxies arbitrary Yahoo Fantasy API paths (e.g.
   `/users;use_login=1/games;game_keys=nfl/leagues`), returning JSON.

Both are exposed to the frontend as authenticated GraphQL operations
(`client.mutations.connectYahooAccount`, `client.queries.yahooRequest`) via
Amplify Data — see [amplify/data/resource.ts](amplify/data/resource.ts).

Yahoo's API responses use an unusual nested shape (collections keyed
`"0"`, `"1"`, `"count"` instead of arrays). [src/lib/yahooParse.ts](src/lib/yahooParse.ts)
normalizes that into plain arrays for `leagues` and `standings`. This was
written from Yahoo's public docs, not tested against a live league yet —
expect to adjust field paths once you connect a real account (open the
Network tab / log the raw response if a field comes back empty).

## One-time setup

### 1. Register a Yahoo Developer App

1. Go to https://developer.yahoo.com/apps/create and sign in.
2. Application Name: anything (e.g. "Win Yahoo Fantasy Football").
3. Application Type: **Web Application**.
4. Redirect URI(s): the exact URL Yahoo will send users back to —
   `http://localhost:5173/yahoo/callback` for local dev, and your Amplify
   Hosting domain + `/yahoo/callback` for production (e.g.
   `https://main.d1234abcd.amplifyapp.com/yahoo/callback`). If the console
   only accepts one redirect URI, either register two separate apps (one for
   dev, one for prod) or just develop against the deployed URL.
5. API Permissions: check **Fantasy Sports**, and choose **Read** (or
   **Read/Write** if you want the app to set lineups/make transactions later).
6. Save, then copy the **Client ID** and **Client Secret** — you'll need both
   below.

### 2. Install dependencies

```bash
npm install
```

### 3. Configure the backend secrets

Amplify Gen 2 keeps the Yahoo Client ID/Secret out of source control as
managed secrets (never as `environment` values, which get baked into build
artifacts in plaintext):

```bash
npx ampx sandbox secret set YAHOO_CLIENT_ID
npx ampx sandbox secret set YAHOO_CLIENT_SECRET
npx ampx sandbox secret set YAHOO_REDIRECT_URI   # must exactly match what you registered, e.g. http://localhost:5173/yahoo/callback
```

### 4. Start the backend sandbox

```bash
npx ampx sandbox
```

This deploys a personal dev copy of the backend (Cognito, the two Lambda
functions, the DynamoDB table) to your AWS account and writes
`amplify_outputs.json`, which the frontend reads at runtime. Leave this
running in a terminal while you develop — it redeploys on save.

> Requires AWS credentials configured locally (`aws configure` / an SSO
> profile). This provisions real (free-tier-eligible) AWS resources under
> your account.

### 5. Configure the frontend env

```bash
cp .env.example .env.local
```

Fill in `VITE_YAHOO_CLIENT_ID` (safe to expose — it's public) and
`VITE_YAHOO_REDIRECT_URI` (must match what you registered with Yahoo and what
you set as the `YAHOO_REDIRECT_URI` secret).

### 6. Run the frontend

```bash
npm run dev
```

Open the printed localhost URL, sign up/sign in (Cognito), then click
**Connect Yahoo Account**.

## Deploying to Amplify Hosting

1. Push this repo to GitHub/GitLab/Bitbucket.
2. In the [Amplify Console](https://console.aws.amazon.com/amplify), create a
   new app from your Git repository — it will auto-detect `amplify.yml`.
3. Under **App settings → Environment variables**, add
   `VITE_YAHOO_CLIENT_ID` and `VITE_YAHOO_REDIRECT_URI` (the production
   redirect URI, pointing at your Amplify domain).
4. Under **App settings → Secrets** (or per-branch backend secrets), set
   `YAHOO_CLIENT_ID`, `YAHOO_CLIENT_SECRET`, and `YAHOO_REDIRECT_URI` the same
   way you did for the sandbox.
5. Trigger a deploy. Amplify builds the backend (`ampx pipeline-deploy`) and
   the frontend on every push to the connected branch.

## Project structure

```
amplify/
  auth/resource.ts          Cognito user pool config
  data/resource.ts          Custom GraphQL operations (connectYahooAccount, yahooRequest)
  functions/
    connect-yahoo/          Exchanges Yahoo's OAuth code for tokens, stores them
    yahoo-request/          Authenticated proxy to the Yahoo Fantasy API
  backend.ts                Wires everything together + the DynamoDB token table
src/
  lib/
    amplifyClient.ts         Typed Data client
    yahooAuth.ts              Builds the Yahoo authorize URL
    yahooParse.ts             Normalizes Yahoo's nested JSON responses
  pages/
    Dashboard.tsx             Leagues + standings view (post Yahoo-connect)
    Callback.tsx               Handles the /yahoo/callback redirect
  App.tsx                     Cognito Authenticator + routing
```

## Next steps

- Roster and matchup views (per-team players, weekly scores)
- Live/near-live scoring (poll `yahooRequest` on an interval, or add
  scheduled polling via EventBridge + a Lambda that writes to DynamoDB, so
  the frontend doesn't hit Yahoo on every page load)
- Trade/waiver alerts
- Cache league/standings data in DynamoDB to cut down on live Yahoo API calls
