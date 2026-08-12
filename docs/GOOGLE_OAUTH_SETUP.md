# Google OAuth Setup for LeadSphere

Google login is separate from Google Maps and Google Places. It does not require Maps billing or a Maps API key. LeadSphere uses Google only to verify identity, then creates the same secure LeadSphere session used by email/password login.

## 1. Create or select a Google Cloud project

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create a project or select an existing project.
3. Open **Google Auth Platform**.

## 2. Configure the consent screen

1. Open **Branding**.
2. Enter `LeadSphere` as the application name.
3. Enter your support and developer contact emails.
4. Under **Audience**, choose **External** for normal Google accounts or **Internal** only for your Workspace organization.
5. While the application is in testing mode, add every permitted account under **Test users**.

LeadSphere requests only `openid`, `email`, and `profile`.

## 3. Create the OAuth client

1. Open **Clients** and select **Create client**.
2. Choose **Web application** and name it `LeadSphere Local`.
3. Add the authorized JavaScript origin `http://localhost:3000`.
4. Add the exact authorized redirect URI `http://localhost:4000/api/v1/auth/google/callback`.
5. Create the client and copy its client ID and client secret.

Never expose the client secret in a `VITE_` variable or commit it.

## 4. Configure LeadSphere

Open `D:\LeadSphere\.env` and set:

```dotenv
GOOGLE_OAUTH_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_OAUTH_CLIENT_SECRET=your-client-secret
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:4000/api/v1/auth/google/callback
```

Both client ID and secret must be present. If both are blank, Google login remains disabled and email/password login continues to work.

Restart the API after changing `.env`:

```powershell
pnpm --filter @leadsphere/server dev
```

## 5. Test Google login

1. Open `http://localhost:3000/login`.
2. Select **Continue with Google**.
3. Choose an account permitted by the consent-screen audience/test-user settings.
4. Google redirects back and LeadSphere opens `/dashboard`.

LeadSphere verifies state, nonce, ID-token signature, audience, and verified email. If a password account already has the same verified email, Google is linked to it rather than creating a duplicate.

## Production

Create a separate production OAuth client, use HTTPS for the application and callback, set `COOKIE_SECURE=true`, and register the production origin and redirect URI exactly in Google Cloud.

## Security design

- The client secret stays on the API server.
- State and nonce use short-lived HttpOnly SameSite cookies.
- Callback state comparison is timing-safe.
- Only verified Google emails are accepted.
- Google tokens are not stored.
- LeadSphere keeps its short-lived JWT and rotating refresh-session architecture.
