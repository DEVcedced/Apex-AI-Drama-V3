# Supabase production function source of truth

The function source files in this directory were exported from the connected production project on 2026-12-06.

| Function | Production version at export | JWT gateway verification |
|---|---:|---|
| admin-publish-video | 17 | Disabled; handler verifies the bearer token and trusted app_metadata.role=admin |
| claim-apex-coins | 4 | Enabled |
| video-playback | 10 | Enabled |

Deploy from the repository root with the Supabase CLI after reviewing the diff:

```sh
supabase functions deploy admin-publish-video --project-ref erexgcvbvchossehranl
supabase functions deploy claim-apex-coins --project-ref erexgcvbvchossehranl
supabase functions deploy video-playback --project-ref erexgcvbvchossehranl
```

Do not deploy functions until required project secrets are configured. The admin publishing and playback functions require the server-side secret key; never place it in browser code or commit it to this repository.

Apply database changes through the reviewed migration workflow. Do not run a production migration merely because it exists in a branch.
