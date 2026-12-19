# Horizon · Decisions and handoff

Use [AGENTS.md](../AGENTS.md) for the commands. Use this guide to choose a path, resolve an exception or resume a private project. All paths in commands assume the repository root. The traveler can provide everything in plain language.

Compare the work with the [visual goal and photo references](VISUAL-GOAL.md) when recovering from a failure or reviewing a result. The traveler’s approved route and choices govern the film.

## Choose the next action

| Current situation | Next action |
| --- | --- |
| The traveler wants to see an example | Run setup and the demo. It generates its own media. Never open Photos for this path. |
| Traveler wants to discover trips from an annual album or folder | Follow [photo discovery](DISCOVERY.md). Get explicit scope, propose dates and cities locally, confirm visits, show up to 20 options per stop and accept 1–6. |
| Starting a curated year in review | Use the checklist in AGENTS.md. Reuse answers already supplied. Confirm the trip table before matching. |
| A review or proof already exists | [Resume from the last confirmed step](#resume-from-the-last-confirmed-step). Preserve the existing work. |
| No Mac or no local tools | Complete the itinerary and timing recommendation where possible. Explain what remains for a Mac with file and terminal access. |
| macOS denies an action or no expected prompt appears | Check whether the step succeeded. If blocked, stop that action and use [Mac permissions](SETUP.md#mac-permissions). Respect a refusal. |
| A photo matches a reference or its source is unclear | Keep it out. Ask for a replacement from the current traveler and make a new proof. Never fill a gap from documentation or earlier projects. |
| A command fails | Find the first error. Preserve the original input and retry only the affected stage in a fresh output directory. |

## 1. Build the trip table

The agent resolves place names, coordinates and trip boundaries. The scripts validate structured data. No calendar access or built-in geocoding service is assumed.

1. Record the year, usual departure city, ordered stops, month of each visit and days per journey. Use city centers or a confirmed landmark. Verify ambiguous place names and regions before assigning coordinates. Avoid sending the full itinerary to a lookup service.
2. Ask whether the traveler went home between stops when unclear. A return home ends a trip. A connected stop stays in the same trip. The model assumes one home and a return after each journey. If that misrepresents a move or one-way trip, explain the effect on mileage and agree on a treatment before rendering.
3. For full dates, count both endpoints. Count a shared calendar date once. For example, March 1–4 followed by March 4–8 on one journey is eight days. Confirm overlaps, partial days and year boundaries with the traveler. Use one agreed integer per trip. The program sums those integers and cannot deduplicate overlapping days. If dates are unavailable, obtain the duration and omit unconfirmed date ranges.
4. Confirm dates and geography in a compact table. A trip can span months. Use the stop's display month in chronological order and actual date ranges for matching. A stop's inclusive dates override trip dates. Keep country and continent spellings consistent throughout.
5. Check at least two distinct destinations away from home. Two cities in one trip qualify. Two visits to the same city alone do not. The engine compares normalized city and region labels and coordinates rounded to four decimal places. Consecutive identical or antipodal endpoints cannot produce a usable flight. Resolve the itinerary instead of moving a pin arbitrarily.

**Worked example.** Boston → Lisbon → Porto → Boston in March, then Boston → Vancouver → Boston in August. The eight-day and four-day trips yield 12 days, two trips and three stops. Expect five mileage legs, three visible flights, two destination countries, two continents and 11,504 direct miles. The home country counts only if also visited as a featured destination. [Route logic](../engine/route.cjs) uses a 3,958.7613-mile sphere and rounds the combined distance once. Actual airline routing can differ.

## 2. Choose the photo path

| Supplied material | Use | Watch for |
| --- | --- | --- |
| One named regular album visible in Photos on the Mac | [Import route](route.example.json) and `--album` | Exact title first, then a unique trimmed title. If missing, duplicated, denied or unavailable locally, ask for a unique album or a single folder. Never browse unrelated albums. |
| One folder of selected stills | Same route and `--folder` | Use a flat folder of JPEG, HEIC, HEIF, PNG or WebP copies. Leave subfolders, aliases, symlinks, videos and sidecars out. Offer a JPEG copy if HEIC conversion fails. |
| Files already assigned in order | [Assigned example](../example.json) in a private review folder as `trips.json` | Skip import. Use relative JPEG, PNG or WebP paths inside that folder. The picker is generated only by the importer. |
| Only a schedule | Finish planning. Ask for the selected stills when ready. | No album search or guessed assignments. |
| No song yet | Complete the visual proof. | Only the final render requires audio. |

For import, copy the **structure** of the route example. Replace all sample details and omit unknown dates. Keep each `photos` list empty or absent. The two example files serve different stages. Both the review and its downloaded selections belong outside Git.

## 3. Reconcile the matches

[assign.py](../assign.py) sorts by camera capture time, then filename of the numbered working copy. Missing times go last. It prefers embedded capture time and falls back to the album date. It prefers an available album location. Missing or zero-zero coordinates are treated as unknown.

| Evidence | Outcome and response |
| --- | --- |
| No GPS, exactly one eligible date window | Tentative date-only match. Confirm the amber suggestion. Without a range, the year and month form the window. |
| No GPS and no date, or several plausible dates | Keep unassigned. Ask for the photo number and stop. |
| GPS present | Ignore stops beyond 40 km and those 10 km or more farther away than the closest stop. If home is within 5 km of the nearest-stop distance or closer, flag the photo. |
| Exactly one remaining stop fits the date | Assign that stop. Without a capture date, a unique location alone can qualify. |
| Several candidates remain or the date conflicts | Leave pending. If most of a batch fails, check the year, dates and route before asking about individual shots. |
| Repeat visits to one city | Use separate stop windows in the corresponding trips. Ask about shared travel dates if necessary. |
| A duplicate, empty stop or excess picks | Explain which selection needs attention. Preserve the originals. Never silently discard, duplicate or move a shot. |

The curated importer accepts 5–70 stills. The discovery scan accepts larger sources and shortlists up to 20 per approved visit. A final cut needs at least five distinct files, one to eight per curated stop or one to six per discovery stop, and enough time for every layout. Duplicate detection compares file bytes. Different edits of a shot still need human review.

**Choose one source of truth for picks.** The generated HTML holds thumbnails and the import's initial assignments. Its browser state can differ from `trips.json`. For chat edits, preserve a copy of the old manifest and update the private manifest, including `pending`. For browser edits, use the exact downloaded file with `--picks`. It replaces the grouping in memory. It does not rewrite the manifest. Save the file with its matching review directory. Never mix downloads across imports. If the traveler gives new instructions after saving picks, apply them to the latest approved order and check the next proof against it.

[Exact file checks](../engine/media.py) block renamed documentation frames during preparation and render input validation. The [visual check](../engine/reference-check.cjs) also catches common resized or recompressed copies in the picker and renderer. Substantial edits or partial crops can evade a visual check. Verify the source of each approved photo independently.

## 4. Choose a cut and review the result

Run `python3 intake.py recommend 3 3 3` with one count per stop. Actual counts come from the final grouping, including any exclusions. The [timing rules](../engine/pacing.py) recommend the shortest eligible cut, reserving four seconds for bookends and 1.25 seconds per flight, then targeting 0.75 seconds per photo.

| Seconds | Maximum photos | Frames | Example counts per stop |
| ---: | ---: | ---: | --- |
| 15 | 10 | 900 | 3, 3, 3 |
| 30 | 30 | 1,800 | 3, 2, 2, 2 |
| 45 | 50 | 2,700 | Six stops with five each |
| 59 | 70 | 3,540 | Fourteen stops with five each |

Nine photos can take 15 seconds at three stops and 30 seconds at four because of the extra flight. A requested override can fit via shared layouts. If the 59-second target is tight, the engine checks whether groups of up to three can fit. Its hard minimum is 0.75 seconds per **layout**. If even that fails, ask which picks to trim or how to split the year. Each part must qualify on its own.

[Layouts](../engine/layouts.cjs) preserve order within a stop. The engine tries singles, then pairs, then triples, budgeting one second per layout where possible. It favors side-by-side portraits and stacked wide pairs. Extra time is allocated in quarter-second steps with a preference for fuller layouts. Changing one pick can change other layouts. Recheck the whole proof.

- Compare `Summary.json` and `Route.csv` with the confirmed table. Journeys count home departures. Stops count visible flight destinations. Returns add miles without an onscreen flight.
- Check `Photo-order.csv`, `Photo-layouts.jpg` and `Cards.jpg` for missing picks, order, faces, signage, legible labels, calendar, mileage and pin placement. A proof is a set of stills. It cannot establish final motion or sound.
- If a crop fails, adjust the selection, order or a separate image copy with traveler approval, then preview again. Do not modify the frozen proof input. Keep earlier versions.
- Ask the traveler to approve the specific proof. The checksum records the input files at preview time. Only the traveler can provide creative approval.

## 5. Finish and verify

Use the agreed local soundtrack. A start offset is in source seconds. Without a known BPM, omit the tempo flag and preserve speed. For a confirmed steady tempo of 60–240 BPM, offer adjustment to 120 BPM. The source needs approximately `runtime × 120 / source BPM` seconds after the starting point if adjusted. The tool does not detect a downbeat. Listen for alignment. A short file can be retried with an earlier start or a different track on the same approved visual proof.

| Condition | Action |
| --- | --- |
| Proof inputs changed | Create and approve a new proof. Never regenerate a checksum to bypass the warning. |
| Photo, stop, order, days, runtime or renderer version changed | Recheck assignments if affected. Generate a fresh proof and confirm changes. |
| Music-only change | Reuse unchanged approved visuals. Confirm the new track and timing. Write to a new delivery folder. |
| Setup, encode or verification failed | Retain the first error and private output for diagnosis. Resolve the underlying issue. Never treat an existing MP4 as proof of success. |
| Success | Confirm both MP4s, the cover, photo sheet, counts and summary. Show only the requested files locally. Do not publish. |

[Automated checks](../engine/verify.py) include codec, dimensions, timing, color tags and full decoding for both variants. [Panel sampling](../engine/match.cjs) checks the master at layout midpoints. [The final command](../horizon.py) checks the input fingerprint and compares the preview and delivery summaries. Manually review sound, transitions, readable crops, the last flight and loop where possible. State which playback or platform checks remain unverified.

## Resume from the last confirmed step

Leave a short private note next to the traveler’s project when the work spans sessions. Use paths relative to the private folder. Never copy this note into the repository. Record only the facts needed to continue.

```text
Kit revision or ZIP hash
Route version, home, confirmed trips / stops / days
Review folder, selected manifest or matching picks download
Any remaining photo numbers or disputed dates
Proof folder and duration
Traveler approval for that proof, or pending
Track reference, start offset and tempo choice
Latest delivery, checks completed and next action
```

Resume with the same kit revision and the newest confirmed selection. A later filename alone does not establish approval. If a proof is approved, the song is agreed and the files are intact, proceed to finish. If approval is unknown, show the proof and ask only about that decision. If the last good artifact is a review, finish resolving its picks and create the proof. Re-import only if needed. If the session ended after verification, report the existing delivery and any pending checks.

## Verify a handoff without personal data

Run these from a clean checkout on a Mac. Use a fresh sibling directory for each run.

```sh
bash setup.sh
python3 horizon.py demo ../HorizonDemo
cp docs/route.example.json ../HorizonDemo/dated-route.json
python3 assign.py ../HorizonDemo/dated-route.json ../HorizonReview --folder ../HorizonDemo/photos
python3 horizon.py preview ../HorizonReview ../HorizonProof
```

For this fictional case, expect the worked example totals, three photos per stop, no unresolved items, six layouts and a 15-second cut. The demo includes two MP4s and a test beat. The second import exercises the exact-date example independently. Review the new proof before using it for any further test.

**Test map.** [Trip and timing tests](../test_intake.py) cover eligibility, duplicates, paths and duration. [Assignment tests](../test_assign.py) cover date and location conflicts, repeat stops and the simulated album adapter. [Flow tests](../test_flow.py) cover changed inputs, selection IDs and soundtrack retries. A new machine’s Photos permissions, cloud downloads and another agent's behavior require separate verification.
