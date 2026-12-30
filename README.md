# APCJ Japan Plan

A day-by-day Japan trip planner that installs on a phone and works offline. Plain HTML, CSS and JavaScript, with no build step.

The repository holds no readable trip details. `plan.lock` is a plan encrypted with a passcode, which is not stored here. The plan is stored on the device, and is loaded by uploading a saved plan file, or pasting a copied plan.

## Install

Open the site on your phone, then:

- **iPhone (Safari):** Share, then Add to Home Screen
- **Android (Chrome):** menu, then Install app

## Files

- `index.html` layout and styling
- `app.js` editing, saving and rendering
- `ideas.js` recommendations, phrases and links
- `sw.js` offline copy. Change the version on its first line, and the `?v=` numbers in `index.html`, when you release an update.
