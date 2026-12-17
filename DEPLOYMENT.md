# Deploying LEVELED to Vercel (Free Hobby Plan)

This guide walks through deploying **LEVELED** from your connected GitHub repository to Vercel while preserving Google Authentication, Firestore multi-contributor rules, client-side routing, and the server-side RAWG lookup proxy.

---

## 1. Prerequisites

- Your LEVELED repository pushed to GitHub.
- A free [Vercel Hobby](https://vercel.com/) account connected to GitHub.
- Access to the **Firebase Console** for your project (`aesthetic-rookery-66t0w` or your configured Firebase project).

---

## 2. Import the Repository in Vercel

1. Log in to Vercel and click **Add New… → Project**.
2. Select your connected LEVELED GitHub repository and click **Import**.
3. Verify the Build & Output Settings (auto-detected from `vercel.json`):
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`

---

## 3. Configure Environment Variables in Vercel

In the Vercel project setup screen (or later under **Project Settings → Environment Variables**), add the following variables for **Production** and **Preview**:

| Variable | Scope | Required? | Purpose |
| --- | --- | --- | --- |
| `VITE_OWNER_EMAIL` | Client (`VITE_`) | Recommended | Owner/Admin Google email (`ronaksingh3024@gmail.com`). Must match `firestore.rules`. |
| `VITE_FIREBASE_API_KEY` | Client (`VITE_`) | Recommended | Firebase Web API key (overrides `firebase-applet-config.json`). |
| `VITE_FIREBASE_AUTH_DOMAIN` | Client (`VITE_`) | Recommended | Firebase Auth domain (`<project>.firebaseapp.com`). |
| `VITE_FIREBASE_PROJECT_ID` | Client (`VITE_`) | Recommended | Firebase Project ID. |
| `VITE_FIREBASE_STORAGE_BUCKET` | Client (`VITE_`) | Recommended | Firebase Storage bucket. |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Client (`VITE_`) | Recommended | Firebase Messaging Sender ID. |
| `VITE_FIREBASE_APP_ID` | Client (`VITE_`) | Recommended | Firebase Web App ID. |
| `VITE_FIREBASE_DATABASE_ID` | Client (`VITE_`) | Recommended | Named Firestore database ID (`ai-studio-remixronaksgamel-26f07e27-2962-46b8-9203-9c1ae463587b`). Leave blank to read from `firebase-applet-config.json` (do **not** set to `(default)`). |
| `RAWG_API_KEY` | **Server-only** | Optional | Free RAWG API key used exclusively by `/api/rawg/search` (`api/rawg/search.ts`). Never prefix with `VITE_`. |

> **Security note**: Do **not** set `VITE_RAWG_API_KEY` on Vercel. Setting `RAWG_API_KEY` (without `VITE_`) ensures the key is only read inside the Vercel Serverless Function at `/api/rawg/search` and never bundled into the browser JavaScript.

Click **Deploy**.

---

## 4. Authorize Your Vercel Domain in Firebase Authentication (REQUIRED)

Google Sign-In will fail with `auth/unauthorized-domain` on your deployed site until you whitelist your live Vercel domain in Firebase:

1. After Vercel finishes deploying, copy your live domain from Vercel (for example, whatever `.vercel.app` domain Vercel assigns, plus any custom domain you attach later).
2. Open the [Firebase Console](https://console.firebase.google.com/) and select your project.
3. Go to **Authentication → Settings → Authorized domains**.
4. Click **Add domain** and paste your live Vercel hostname (without `https://` or trailing slashes).
5. If you also want Google Sign-In to work on Vercel Preview deployments, add any preview domain you plan to test, or test sign-in on your main production domain.

---

## 5. Firestore Security Rules

- The hardened multi-contributor rules live in `firestore.rules` at the repository root.
- `firebase.json` is configured with the named Firestore database ID (`ai-studio-remixronaksgamel-26f07e27-2962-46b8-9203-9c1ae463587b`) matching `firebase-applet-config.json`.
- If you edit `firestore.rules` in the future, re-deploy them to that exact database via the Firebase CLI (`firebase deploy --only firestore:rules`) or the Firebase Console Rules editor (making sure the `ai-studio-remixronaksgamel-26f07e27-2962-46b8-9203-9c1ae463587b` database is selected, not `(default)`).
- Make sure the owner email in `firestore.rules` (`ronaksingh3024@gmail.com`) matches `VITE_OWNER_EMAIL`.

---

## 6. Post-Deployment Verification Checklist

After deploying and authorizing your domain in Firebase:

1. **SPA deep links**: Visit `/journal`, `/rankings`, `/stats`, `/compare`, `/want-to-play`, and `/games/red-dead-redemption-2` directly, and refresh each page. All should load without a Vercel `404`.
2. **Public read-only check**: Open the site in an incognito window. Confirm all reviews load, author names appear (no emails visible), and no Add/Edit/Delete/Manage buttons appear.
3. **Owner Sign-In**: Sign in with the owner Google account. Confirm **Owner Studio** appears with **Manage Contributors**, **Activity**, **Add Review**, and **Sign Out**.
4. **Contributor Flow**: Invite a friend's Google email from **Manage Contributors**, have them sign in with Google, add and edit their own review and own wishlist item, and confirm they cannot edit/delete the owner's reviews or the owner's wishlist items or change featured settings.
5. **RAWG Lookup** (if `RAWG_API_KEY` is configured): Open **Add Review** and search a title to confirm `/api/rawg/search` responds cleanly.
