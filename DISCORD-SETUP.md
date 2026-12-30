# Discord setup — Zombi3 Bot

1. In Discord Developer Portal, create/open the application and reset the bot token if it has ever been shared or included in the v4 private ZIP.
2. Enable **Server Members Intent** and **Message Content Intent** under Bot → Privileged Gateway Intents.
3. Copy Application ID to `CLIENT_ID`; use a dedicated test server ID for `GUILD_ID` during testing.
4. Invite using OAuth2 scopes `bot` and `applications.commands`. Do **not** grant Administrator by default. Grant only the permissions needed by the enabled modules: View Channels, Send Messages, Embed Links, Read Message History, Add Reactions, Manage Messages, Manage Roles (only if using role features), Manage Channels (tickets/lock), Kick/Ban/Moderate Members (moderation), and Connect/Speak (music).
5. Keep the bot's highest role above roles it must assign or members it must moderate. Do not give it Manage Roles above administrator roles.
6. Copy `.env.example` to `.env`, set credentials, and run `npm install`, `npm run check`, `npm test`, then `npm start`.
7. Configure channels/roles using `/config` and follow `TEST-CHECKLIST.md` in the test server.
8. Only after test sign-off, add the bot to the real DFC server and change `GUILD_ID` to the production server ID (or leave it blank for global registration).

## Dashboard security
The dashboard binds to `127.0.0.1` by default. For remote access, use an SSH tunnel or a correctly configured HTTPS reverse proxy with authentication and firewall rules. Do not set `DASHBOARD_HOST=0.0.0.0` on an internet-facing VPS without a secure proxy and firewall. Use unique, long dashboard passwords.

## Intents and permissions
Only enable the privileged intents listed above. Review the requested permission set before inviting the bot; Administrator is not required and is not recommended.
