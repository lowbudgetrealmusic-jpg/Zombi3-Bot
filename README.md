# Zombi3 Bot

All-in-one Discord bot with a web dashboard. Built by **Zombi3**.

Replaces separate bots for moderation, auto roles, reaction roles, tickets, applications, polls, embeds, birthdays, time clock, blackjack, wordle, translation, patch notes, leveling and welcome/logging.

68+ slash commands (base commands plus optional modules): see `COMMANDS.md` (copy-paste list in `COMMANDS-COPY-PASTE.txt`). Music: `MUSIC.md`. Farming Simulator: `FARMSIM.md`. Farming Simulator setup: `FARMSIM.md`. Features live in `modules/`.

## Run it
```
cp .env.example .env     # fill in your values
npm install
npm start
```
Dashboard: http://127.0.0.1:3000 (log in with the owner credentials from `.env`). The dashboard binds to localhost by default; expose it only behind HTTPS authentication/reverse-proxy protection or use an SSH tunnel.

## Test it (GitHub)
1. Push this repo to GitHub.
2. Open the **Actions** tab, then the **Test** workflow. A green check means the dashboard starts, logins work and staff permissions are enforced (Node 20 and 22).
3. Locally you can run the same test with `npm test`.

CI uses a fake Discord token and temporary test credentials, so it never touches your real server. Never commit `.env`, `data.json`, or Lavalink secrets. Reminders and giveaway end-times are stored in `data.json` and survive normal restarts. Lavalink music playback state itself is not restored after a restart.

## Test it (Discord)
See `DISCORD-SETUP.md` and `TEST-CHECKLIST.md`.

## Layout
- `index.js` the bot and the dashboard API
- `public/` dashboard web files (`index.html`, logo, background)
- `tests/smoke.test.js` automated test
- `.github/workflows/test.yml` GitHub Actions

License: MIT, (c) 2026 Zombi3
