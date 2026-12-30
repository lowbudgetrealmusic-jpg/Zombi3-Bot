# Farming Simulator setup (FS25 / FS22 / FS19)

1. On your dedicated server web panel, open **Settings** and copy the **Link XML**. It contains `feed/dedicated-server-stats.xml?code=...`.
2. The link must be reachable from the internet (not localhost or a 192.168.x.x address). If your host shows an internal address, use your public panel address with the same path and code.
3. In Discord run `/fs setup url:<link> channel:#server-status alerts:#staff-log`.
4. The bot posts one status panel and edits it every minute. It records joins/leaves (`/fs history`) and alerts when an in-game admin logs in.

Anyone with the code can read (not change) the feed, so don't post the link publicly.
