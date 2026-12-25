# Rostering app

Your shifts, and the public holidays that pay extra. Installable, works offline, updates itself.

**Live:** https://neyshanaddo-chat.github.io/Rostering-app/

- **Shifts:** add, change or delete them (with Undo). Calendar's Add shift buttons open this app on the right day.
- **Holiday pay days:** the next public holidays for your state, whether you have a shift, and whether you asked for one or want the day off.
- `#add?date=YYYY-MM-DD` opens Add shift on that day. `#download` opens Settings where you can put the app on the home screen.
- Same look as Calendar, Mini Me and Farm Manager: green header with a Settings cog, bottom bar (Shifts, Holiday pay). **Settings > Your apps** lists the connected apps.

## One shared list
Calendar, Mini Me and this app are on the same web address, so they share this device's storage. There is only one list of shifts: Calendar's `events` in localStorage. This app reads and changes the shifts in it and leaves everything else in it alone. The rules for that list are in the Calander-app README ("Mini Me reads this app's storage"). Moving one of the apps to its own subdomain would break the link.

Nothing is sent anywhere. `style.css`, `apps.js`, `paydays.js`, `download.js` and `fonts/` are copies of the files in Calander-app, and the shift rules at the top of `roster.js` match `calendar.js`, so change them in both places.

Bump `APP_VERSION` in `index.html` **and** `version.json` on every change, and add any new file to `FILES` in `sw.js`.
