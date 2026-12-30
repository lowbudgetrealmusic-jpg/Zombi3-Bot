# Zombi3 Bot - complete command list (68 slash commands)

Staff commands only show for members with the matching Discord permission.

## Setup and staff
| Command | What it does |
|---|---|
| /config | Set welcome, log, birthday, patch, applications, level-up, bump, suggestion and boost channels, ticket category, ticket staff role, autorole |
| /welcome | Welcome text ({user} {server}) |
| /automod on/off | Delete invite links and 6+ mention messages, time out spammers 5 min |
| /embed, /say | Post a custom embed or plain message |
| /ticketpanel, /applypanel | Post ticket / application buttons |
| /reactionrole | Add a reaction role to a message |
| /patch | Patch notes (use | between lines) |
| /giveaway | Giveaway with prize and timer |
| /alerts add/list/remove | YouTube (channel ID) and Twitch (needs keys) go-live alerts |
| /emoji add/steal/remove | Emoji management |
| /invites, /invitecreate | List invites and uses, create an invite |

## Music (module: music, needs Lavalink - see MUSIC.md)
/music setup, /play, /pause, /resume, /skip, /stop, /queue, /nowplaying, /volume, /loop, /shuffle, /remove, /clearqueue, /playlist save|load|list|delete
Also: type a song or Spotify link in the request channel, and use the player buttons.

## Moderation
/kick, /ban, /unban, /timeout, /untimeout, /warn, /warnings, /clearwarnings, /purge, /slowmode, /lock, /unlock, /nick

## Farming Simulator (module: farmsim)
| Command | What it does |
|---|---|
| /fs setup | Staff: link your dedicated server's Link XML and pick a channel for the live panel (+ optional admin-alert channel) |
| /fs status, /fs players | Current server, map, slots and who is online |
| /fs history | Recent joins and leaves |
| /fs remove | Unlink the server |

Automatic: a live panel that edits itself every minute, and an alert when an in-game admin logs in.

## Economy (module: economy)
/balance, /daily, /work, /pay, /richest

## Community
/rank, /leaderboard, /birthday set|remove, /clock in|out|hours, /buddy, /suggest, /remindme, /translate, /poll

## Games and fun
/blackjack, /wordle start|guess, /rps, /coinflip, /roll, /eightball

## Info
/help, /ping, /botinfo, /serverinfo, /userinfo, /avatar

## Automatic
Welcome message, autorole, join/leave/delete logging, XP and level-ups, birthday announcements, nitro-boost thank-you (set boost_channel), Disboard bump reminder, tickets, applications, reaction roles.

## Modules
Files in `modules/` (farmsim, economy, servertools, alerts) can be switched off with `DISABLED_MODULES=farmsim,alerts` in `.env`.

## Not included (be aware)
- Lyrics, autoplay, radio presets and Apple Music/Deezer playback.
- Kick live alerts: no stable public API.
- FSG Realism items (farms, fields, weather, bank from the game): these need FSG's own in-game mod; the standard server feed only gives server and player data. The Discord economy above is separate from the game.
- DFC Turtle: still unidentified.
- Reminders and giveaways are lost if the bot restarts before they end.
