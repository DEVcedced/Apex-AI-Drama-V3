# APEX AI DRAMA

Premium black-and-gold mobile-first short-drama streaming app.

## Live preview
Open `preview.html` or `index.html` through a static web server or enable GitHub Pages for this branch.

## Public app sections
- Home: featured drama, Most Watched (view-count ranked), Trending (newest published), and For You.
- Shorts: vertical feed backed by published records in `apex_shorts`.
- Watch: published drama catalog, episode listing, secure signed playback, and continue-watching history.
- Rewards: authenticated wallet and server-validated daily check-in.
- Profile: authenticated account, watch history, favorites, wallet and account controls.

## Backend
The connected Supabase project provides Auth, the published drama and episode catalog, private video storage, signed playback, wallet and reward claims, watchlists, reports, support, and Telegram upload publishing.

This branch adds:
- `apex_shorts` for owner-curated short-feed items.
- `apex_watch_history` for each signed-in viewer's playback progress.
- Episode and drama view counters plus `record_apex_episode_view`.
- Owner-only create endpoints for draft dramas/episodes and published Shorts items in the `admin-dashboard` Edge Function.
- Frontend integration with Supabase Auth, catalog queries, favorites, wallet, daily check-in, playback, and history.

## Private owner studio
- Open `admin.html` directly; it is not linked from the public app navigation.
- The hosted owner console is at the Supabase `admin-dashboard?ui=1` endpoint.
- Access requires a signed-in account with trusted `app_metadata.role = admin`. The backend checks the role on every management request.
- Create dramas and episodes, publish Shorts feed entries from published episodes, and open the Telegram video publishing studio.
- Server-only Supabase credentials remain inside Edge Functions and are not shipped to the browser.

## Production limitations
The UI is integrated with the current backend, but production readiness still requires real drama poster/video assets, a populated Shorts editorial feed, tested email confirmation and password recovery, production playback/CDN review, moderation and copyright review, Android packaging, and end-to-end QA on target devices. Referral missions, paid coin purchases, and redeemable rewards are not enabled. The premium artwork is a visual concept, not an existing drama poster.
