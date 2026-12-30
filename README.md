# APCJ Japan Plan

A day-by-day Japan trip planner that installs on a phone and works offline. Plain HTML, CSS and JavaScript, with no build step.

The repository holds no readable trip details. `plan.lock` is a plan encrypted with a passcode, which is not stored here. 

## Install

Open the site on your phone, then:

- **iPhone (Safari):** Share, then Add to Home Screen
- **Android (Chrome):** menu, then Install app

## Sharing

With a Firebase Realtime Database address in `config.js`, everyone who enters the same passcode shares one plan. Changes made offline are sent when the phone reconnects. Values are encrypted on the phone, so the database holds nothing readable.

Without an address, each phone keeps its own copy.

## Files

- `index.html` layout and styling
- `app.js` editing, saving and rendering
- `sync.js` encrypted syncing between phones
- `config.js` the database address
- `ideas.js` recommendations, phrases and links
- `sw.js` offline copy. Change the version on its first line, and the `?v=` numbers in `index.html`, when you release an update.
