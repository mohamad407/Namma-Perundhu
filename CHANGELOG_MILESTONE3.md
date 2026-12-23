# Change log: passenger features and red bus theme

## What the app now does
1. **Sign-in gate.** Before sign-in, only the Google sign-in screen and language/text-size tools are reachable. Nothing else loads or shows data.
2. **Main page** with two options: **Check buses** and **Add bus information**, plus **Live bus location**, **Ask Vazhikaatti**, sign-out, and (for admins) **Admin**.
3. **Check buses.** Enter where you are and where you are going (typed, or tap a suggested stop). Results show bus number, bus name and departure time:
   - **Verified** results come from the timetable an admin entered.
   - **Community reported** results come from passengers. They are labelled as such, and their photo appears only after an admin approves it.
4. **Add bus information.** Bus number, optional name, current place, destination, departure time (HH:MM), days (every day or Monday to Friday), and an optional photo. Validation runs before saving, and the same rules are enforced by the database.
5. **Live bus location.** A passenger who is on a bus enters the bus number, ticks a consent box, and taps Start. Their approximate position (rounded to about 11 metres) is shared with other signed-in users for up to 15 minutes, updated at most every 30 seconds. Sharing stops on Stop, on leaving the screen, or when location permission is refused.
6. **Admin: Community tab.** Verify a community entry (and its photo), or remove it.
7. **Theme.** Bus red (brand palette) for primary actions and headers, with amber as the accent. Teal has been removed from the code.

## Limits you need to know
- **Live positions are not GPS from the bus.** They come from passengers who chose to share. They are labelled "approximate" and "not GPS from the bus". A true bus position needs a driver app or an operator feed (decision D-8, still open).
- **Community data is unverified** until an admin verifies it. Verified timetables appear only after an admin enters them. Nothing has been invented.
- **Photo upload** still needs the signing server deployed and `VITE_API_BASE_URL` set. Until then, photo options show as unavailable.
- **The logo** in `public/logo.svg` is still the teal version you supplied. It needs a red version.
- **The map** loads OpenStreetMap tiles from a third party. This reveals the visitor's IP address to that provider.
- **Expired live positions** are hidden by the app, but no automatic cleanup job deletes them yet. Owners remove their own position when sharing stops.

## Security rules added
- `communityBuses`: signed-in, unblocked users may add entries with validated fields; entries start unverified; only admins verify or remove; photos must come from Cloudinary and start pending.
- `liveSightings`: signed-in, unblocked users may share a position; coordinates must be valid; expiry is at most 15 minutes; only the owner may move or delete it; the owner link is in a private document readable only by its owner.
- These 13 new rules test cases have **not been run** here. They run in CI with the other 31.

## Verification
| Check | Result |
|---|---|
| Type-check | Pass |
| Unit tests | 58 of 58 (adds community validation, live helpers, search) |
| Browser tests | 8 of 8 (sign-in gate, languages, text size, no sample data) |
| Production build | Pass. Main bundle 198.38 kB by Vite's measure, under 200 kB. Map loads only on its screen. |
| Firestore rules | 44 cases written (31 existing, 13 new); **not run here**, CI job `rules` |
| Live location, search with real data, admin verification | **Not run**: needs a Firebase project and real data (see TESTING.md checklist) |
