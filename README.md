# APEX AI DRAMA

Premium black-and-gold mobile-first drama app interface.

## Preview
Open `index.html` through a static web server or enable GitHub Pages for this branch.

## Sections
- Home: featured drama, Most Watched, Trending, and For You.
- Shorts: vertical short-drama preview and genre chips.
- Watch: drama library and continue-watching layout.
- Rewards: daily check-in and reward task UI (demo-only coins).
- Profile: account, wallet, history, favorites, and settings entry points.

## PWA
Includes a web app manifest and a small service worker for basic offline shell caching.

## Important
This branch is a frontend prototype. Authentication, streaming/video hosting, real analytics, reward validation, payments, and server-side coin balances are not connected. Demo coins are stored locally in the browser and must not be treated as redeemable currency.

## Private owner dashboard

- Open `admin.html` directly; it is deliberately not linked from the public app navigation.
- Owner sign-in uses Supabase Auth. The dashboard checks trusted `app_metadata.role = admin` and does not trust user-editable profile metadata.
- Dashboard data is returned by the deployed `admin-dashboard` Edge Function. The function verifies the signed-in user, then uses the server-only Supabase secret to read aggregate counts. The secret is never sent to the browser.
- Video publishing opens the existing protected `admin-publish-video` studio.
- The owner account currently promoted to admin is the project account `cedrickdavebausinbajar@gmail.com`. Sign out and sign back in to refresh the JWT role claim.
- Supabase project already contains the drama, episode, wallet, reward, report, support, and Telegram upload tables. This update reuses those tables rather than creating duplicate backend tables.

The dashboard is hidden from the app's regular navigation, but its URL is not a security boundary. Authentication, the admin role check, and server-side authorization protect its data. Do not place any Supabase secret/service-role key in frontend files.
