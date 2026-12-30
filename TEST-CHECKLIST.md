# Zombi3 Bot — pre-production test checklist

## Automated / local
- [ ] `npm install` succeeds on the target Node.js LTS version.
- [ ] `npm run check` succeeds for the entrypoint, modules and tests.
- [ ] `npm test` succeeds.
- [ ] No `.env`, token, password, `data.json`, or private credentials are tracked by Git.
- [ ] GitHub Actions is green on Node 20 and Node 22.

## Discord test guild
- [ ] Bot logs in and registers slash commands without API errors.
- [ ] `/help`, `/ping`, `/serverinfo`, `/userinfo` work.
- [ ] `/config` and welcome/log/level/birthday channels work.
- [ ] Tickets and applications create private channels / deliver submissions only to configured channels.
- [ ] Reaction roles add and remove only the configured role.
- [ ] Moderation commands respect Discord permissions and role hierarchy.
- [ ] Automod is tested with harmless test messages; staff exemptions work.
- [ ] Economy, alerts, server tools and Farming Simulator modules are tested if enabled.
- [ ] Music is tested only after a separately secured Lavalink service is configured.
- [ ] Reminder and giveaway jobs still complete after restarting the bot.
- [ ] Dashboard login, role restrictions, logout/session expiry and channel actions are tested.

## VPS soak test
- [ ] Process manager starts bot on reboot and restarts after unexpected exit.
- [ ] `data.json` is on persistent storage and included in encrypted/off-host backups.
- [ ] Dashboard is not publicly exposed without HTTPS and access controls.
- [ ] Logs are rotated and monitored; disk space and memory are monitored.
- [ ] Restore a backup into a test copy and confirm data loads.
- [ ] Run for at least 24 hours in the test guild with no unhandled errors.

## Release gate
Do not call the bot production-ready until the live Discord test guild and VPS soak-test sections have been completed. Automated tests do not prove real Discord permissions, API behaviour, Lavalink playback, or 24/7 uptime.
