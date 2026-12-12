# Whipcha

Whipcha is an embeddable, self-hostable CAPTCHA for arbitrary websites. This first-release implementation includes a browser widget, Cloudflare Worker verification API, demo playground, and GitHub Pages deployment.

## Architecture
- GitHub Pages hosts the static demo and browser SDK.
- Cloudflare Workers + KV create short-lived challenges, validate answers, and sign verification tokens.
- Your application server validates tokens with a private site secret before allowing a protected action.

A static GitHub Pages site cannot securely hold a private verification secret. Deploy the Worker for trusted verification.

## Deploy the verification API
Requirements: a Cloudflare account and Wrangler CLI (`npm install -g wrangler`).
1. Create a KV namespace: `wrangler kv namespace create CHALLENGES`.
2. Put the returned namespace ID into `worker/wrangler.toml`, replacing `REPLACE_WITH_KV_NAMESPACE_ID`.
3. Set `SITE_KEYS` in `worker/wrangler.toml` to a JSON map of public site keys and exact permitted origins. Example: `{"public-key":["https://example.com","https://www.example.com"]}`. Include your actual GitHub Pages origin when testing.
4. From the `worker` directory, run `wrangler secret put WHIPCHA_SECRET` and enter a long random secret.
5. Run `wrangler secret put SITE_SECRETS` and enter a JSON map, e.g. `{"public-key":"a-different-long-random-secret"}`.
6. Run `wrangler deploy` and save the Worker URL.

Never commit either secret or expose them in browser code. Use separate keys and secrets for development and production.

## Try the demo
Enable GitHub Pages for this repository using **GitHub Actions** as the deployment source. The workflow deploys `site/` whenever changes are pushed to `captcha-dev`. Then open the Pages URL, enter the deployed Worker URL and public site key, and click **Get a challenge**. The browser origin must be in the site's `SITE_KEYS` allow-list.

The demo starts with `whipcha_demo_public_key`; configure that exact key in both `SITE_KEYS` and `SITE_SECRETS`, or replace it in the demo UI.

## Embed on any website
Host `site/embed.js` at a stable HTTPS URL and add:
```html
<div id="whipcha"></div>
<script src="https://YOUR-USERNAME.github.io/Whipcha/embed.js"></script>
<script>
  Whipcha.render('#whipcha', {
    apiUrl: 'https://YOUR-WORKER.workers.dev',
    sitekey: 'YOUR_PUBLIC_SITE_KEY',
    onSuccess: function (token) {
      // Send token to your backend. Never trust browser success alone.
      fetch('/signup/complete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ whipchaToken: token })
      });
    }
  });
</script>
```

API: `Whipcha.render(target, { apiUrl, sitekey, onSuccess })`. It returns an object with a `reset()` method.

## Verify on your backend
Your backend must POST the token and private site secret to the Worker's `/api/siteverify` endpoint:
```json
{
  "sitekey": "YOUR_PUBLIC_SITE_KEY",
  "secret": "YOUR_PRIVATE_SITE_SECRET",
  "token": "TOKEN_FROM_WIDGET"
}
```

Only accept the protected action when the response contains `{"success":true}`. Keep the secret exclusively on your server. Add application authentication, rate limiting, abuse monitoring, and business rules around verification.

## API
- `GET /health` — service health and version.
- `POST /api/challenge` — `{ "sitekey": "..." }`; returns a two-minute challenge.
- `POST /api/verify` — `{ "sitekey": "...", "challengeId": "...", "answer": "..." }`; returns a signed five-minute token.
- `POST /api/siteverify` — server-to-server `{ "sitekey": "...", "secret": "...", "token": "..." }`; validates the token.

Challenge answers are stored server-side in KV and deleted after one attempt. Tokens use HMAC-SHA256 and expire after five minutes.

## Security and release scope
This is a functional first-release baseline, not a claim of bot-proofing. The arithmetic challenge is deliberately simple and automatable; it demonstrates the full challenge, token, and backend-verification lifecycle. For higher-risk production use, add per-IP and per-site rate limits, monitoring, adaptive challenge types, secret rotation, and operational alerting. Origin allow-lists are browser controls, not authentication for server-to-server calls. The private site secret and backend verification are essential.