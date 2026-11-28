# Iron Records — training log

Personal 12-week training log (installable web app): plan sessions, log sets with RPE, track progress and weekly sets per muscle.

- Data is stored in your own browser (localStorage). Optional cloud sync between devices: see [SYNC-SETUP.md](SYNC-SETUP.md). Backup files also work from *Data*.
- Not indexed by search engines.

## claude.ai version

`index.html` is the only source. Build the claude.ai artifact with `python3 tools/build_artifact.py`, then publish `artifact/iron-records-log.html`.
