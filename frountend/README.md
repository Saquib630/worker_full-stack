# KaamConnect Frontend

## Folder structure

- `index.html`, `login.html`, `register.html`, etc. — website pages
- `assets/css/style.css` — shared styles
- `assets/js/config.js` — the one universal backend API URL
- `assets/js/app.js` — shared frontend JavaScript and API request helper

## Set your backend URL

Open `assets/js/config.js` and replace the placeholder with your deployed backend URL:

```js
window.KAAM_API_BASE = "https://your-real-backend-domain.com/api";
```

Keep `/api` at the end if your backend routes are mounted under `/api`.

All pages load `config.js` before `app.js`. API requests use the shared `api()` helper, which builds each endpoint from this one base URL.

## Run locally

Serve this folder with a local static web server (for example, VS Code Live Server). Do not open the HTML files directly with `file://`.
