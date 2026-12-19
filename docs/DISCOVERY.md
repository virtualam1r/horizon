# Build a timeline from a year of photos

Use this path when the traveler wants the agent to propose trips from **one named regular album** in Photos on their Mac or **one flat local folder**. An annual album can contain more than 70 pictures. The year grid in Photos is a view. If there is no regular album for that year, use a selected export folder or ask the traveler to put the desired photos in a regular album.

## Before the scan

Confirm any missing year, home city and exact source in one message. Follow the [Mac permission guide](SETUP.md#mac-permissions) before the first album request. Explain what will be read. The traveler must opt into scanning that source. An authorization to import a few favorites does not authorize looking through the rest of the library. Never substitute a different album, browse the Photos database or send coordinates to an online geocoder. Keep all outputs in a private, non-synced local directory outside the repository. Use fresh output names.

For a smaller permission scope, recommend the folder path. Photos automation can give the controlling app broader access than this script uses. A coding agent may send tool output to its provider. The traveler can open the local timeline themselves and share only the visit numbers and corrections they want to use.

## 1. Propose the timeline

Run `bash setup.sh` first. Use one source consistently in every step. This fictional example uses Boston, Massachusetts, in the US. Replace those values with the traveler's home city and country. Resolve the two-letter country code yourself. Supply `--region MA` for ambiguous US cities. If a small home town is missing from the index, confirm a nearby indexed city with the traveler.

```sh
python3 discover.py scan ../trip/scan-01 --year 2026 --home Boston --country US --album "2026"
```

For a folder, replace `--album "2026"` in all three discovery commands with `--folder "../trip/Year photos"`. The script checks supported stills in that directory only. It skips hidden files, subdirectories, symlinks and unsupported file types. Keep outputs outside the photo source.

- The scan reads metadata only. For Photos, it queries the named album for IDs, filenames, capture dates, locations and favorites. For folders it uses embedded capture time and GPS. Only dated, supported JPEG, HEIC, HEIF, PNG or WebP stills in the requested year can enter the timeline. Dates can differ near midnight and across time zones.
- Missing GPS cannot establish a visit. The report counts in-year photos without usable locations and those inside the home radius. Photos missing a usable date, including unreadable files, cannot be counted toward the year. The scan does not establish that every trip was photographed.
- Photos within 40 km of home break a trip by default. A gap greater than three calendar days starts another proposed journey. A location more than 32 km from the current visit's starting point starts another stop. Adjust `--radius` in kilometers or `--gap` in days and rerun to a fresh directory if the defaults obscure a real trip.
- Labels are approximate. An offline [GeoNames](https://www.geonames.org/) index favors larger nearby cities. Check airports, borders, parks, brief stops, repeated visits and remote places. An unidentified area needs the traveler's help.

Open **Timeline.md** locally. The draft includes observed dates, provisional trip groupings, destination suggestions and photo counts. No image is exported during this step. The private folder also contains `timeline.json` and a hidden candidate index with salted references. Preserve them together.

**Pause for timeline approval.** Ask which visits to keep, where the person actually went, which flights were connected and how many days each trip lasted. The first and last photographed dates are evidence only. Never infer a definite return home from silence. If many stops are missing, offer the [itinerary workflow](../AGENTS.md) instead.

## 2. Load only approved stops

Keep the original draft. In a private working copy of the scan folder, the agent can correct `place` fields, dates and `journey` group numbers in `timeline.json` according to the traveler's response. Use city-center coordinates. Preserve the visit numbers and their chronological order. Share a journey number for consecutive connected stops. Keep separate return trips distinct. For an unknown location, confirm the city, region, country, continent and city center before continuing. If a city appears twice in succession on one journey, resolve the grouping before proceeding.

For example, if the traveler approves visits 1, 2 and 3, run the following. Replace the numbers with the approved list. Never assume all visits are approved.

```sh
python3 discover.py review ../trip/scan-01 ../trip/choices-01 --visits 1,2,3 --album "2026"
```

The script prepares up to **20 candidates per approved stop**. Repeat visits are separate stops. It prefers Photos favorites and spreads choices across dates and times, favoring different capture minutes before filling from burst shots. This is metadata ranking. It does not analyze faces, image quality or private content. Fewer than 20 eligible photos means fewer choices. It never pads a stop with unrelated pictures.

Review can take time. The Photos app may download assets from iCloud. It exports temporary rendered copies in batches of up to ten. The review retains small thumbnails in a local HTML file. A normal exit removes the temporary copies. If interrupted, check for leftover private temporary folders before sharing anything.

Have the traveler open **Review.html** on the Mac. Nothing starts selected. Click a photo to add or remove it. **Go to stop** jumps to the next stop needing attention. **Edit stops & order** reveals the menus for changing stops and arrows for reordering. Choose **1–6 per included stop** and at least five total across two distinct destinations. The final video still has a ceiling of 70 photos and must fit the timing budget. To drop an entire stop, revise the approved visit list and create a fresh review. Keep previous choices for reference.

## 3. Retrieve the picks and make a preview

Ask for the downloaded **Save picks** file. It contains selection numbers and a review ID. No photo bytes or place names are included. In this example the traveler saved it as `../trip/picks.json`. Use the actual path.

```sh
python3 discover.py select ../trip/choices-01 ../trip/selected-01 --picks ../trip/picks.json --album "2026"
```

This step checks that the review matches, accounts for every candidate, enforces the six-pick limit and fetches the selected images. The private working JPEGs are resized to at most 4096 pixels on the long edge and stripped of embedded metadata. If the album or folder changed, do a new scan and review. Never silently substitute pictures. Do not use the thumbnail directory as a preview input.

Before preview, reconcile the actual travel days in `selected-01/trips.json`. Use the traveler's confirmed inclusive day counts and count overlaps once. The initial counts span the first and last observed dates per journey. Show the proposed count, stop labels and order. The agent can set a supported runtime override in this file.

```sh
python3 horizon.py preview ../trip/selected-01 ../trip/proof-01
```

Continue with [preview approval and finishing](../AGENTS.md#6-finish). Use a fresh delivery directory and a song the traveler is allowed to use. Preserve the matching scan, review and selections privately for revisions. Never include any of them in Git, logs sent to others or public examples.

## Privacy boundaries

- All stages run locally. The tool makes no external map requests, uploads or changes to the source library. System permissions, iCloud behavior and the user's AI provider are separate.
- The scan keeps suggested city centers and visit dates in the private timeline. It does not save the original GPS coordinates, camera filenames or unmodified Photos identifiers in the index. Salted references still belong to the private project.
- Review HTML contains images. The browser can persist numeric selection state. The soundtrack, timeline, review folder, picked JPEGs and finished video can all reveal private information. Use a non-shared folder and avoid automatic cloud backup if that matters to the traveler.
