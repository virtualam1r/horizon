# Horizon · Setup and troubleshooting

Use a local clone of [Horizon](https://github.com/virtualam1r/horizon) or choose **Code → Download ZIP** on GitHub and unzip it. Run these commands from the folder containing `setup.sh`. If a traveler asks for help, run them on the traveler’s behalf and explain only what needs their attention.

## Start in any of the three agents

Paste the [starter prompt](../README.md#paste-this-into-your-agent) in a local Mac session. If you already downloaded Horizon, open the folder containing `setup.sh` in your agent. Start a new chat there and ask “Now what?” If the agent misses the project instructions, say “Read the root AGENTS.md and guide me through my travel video.”

All three use [AGENTS.md](../AGENTS.md). [Claude Code](https://code.claude.com/docs/en/memory) has a [CLAUDE.md import](../CLAUDE.md), [Codex](https://developers.openai.com/codex/guides/agents-md/) reads the root guide directly and [Cursor](https://cursor.com/docs/context/rules) has an [always-on rule](../.cursor/rules/horizon.mdc) pointing to it. Keep workflow changes in the shared guide.

## System requirements

You can choose photos on an iPhone or another device. The importer uses macOS image tools and the globe renderer uses Apple Dispatch. An iPhone alone cannot render the reel. The length recommendation works separately with Python 3.9+.

## Mac permissions

**Choose how much access to give.** For the narrowest workflow, use a private folder of exported photos. The album option lets the app running Horizon control Photos. macOS grants that ability to the requesting app more broadly than the single album Horizon uses.

| When | What you might see | What to do |
| --- | --- | --- |
| Setup or demo | Your agent asks to run commands, install tools or download project dependencies. | Review the request. These steps do not need Photos. Install missing tools only if you want to proceed. |
| First album request | A prompt asking to control Photos. It may name Terminal or your agent app. | Allow only if you recognize the app and chose the album workflow. Otherwise decline and use a folder. |
| Opening files or saving output | A request for access to a location such as Downloads, Desktop or Documents. | Check the app and location. You can instead move just the needed files to a private folder the agent can already access. |
| Save picks | The browser may ask where to save the file. | Save it in your private trip folder and give the agent that file’s path. It contains numbers, order and a review ID. Keep the review page private because it contains thumbnails. |

### If no prompt appears or you declined

- **If the step worked**, continue. An existing grant may already cover it.
- **If Photos control failed**, open **System Settings → Privacy & Security → Automation**. Find the app that ran the command and check its **Photos** switch. Enable it only if you want that access. You can turn it off here afterward. [Apple’s Automation guide](https://support.apple.com/guide/mac-help/mchl07817563/mac)
- **If a folder was blocked**, check **System Settings → Privacy & Security → Files & Folders** for that app and location. An agent’s own workspace approval is separate. [Apple’s file access guide](https://support.apple.com/guide/mac-help/mchld5a35146/mac)
- **If a switch is missing or locked**, use a folder the app can access. A managed Mac may have restrictions. Horizon has no step requiring Full Disk Access, Accessibility, Location Services, Screen Recording or a privacy reset.
- **If Photos opened but the album is missing**, check its exact name, that it appears once as a regular album on this Mac and that it has synced. For a timeout, open the album in Photos and check that the images are available. Changing permissions will not fix a naming conflict.

### Use a folder instead

In Photos, select the stills and choose **File → Export → Export Photos**. Save them together in a new folder as full-size JPEGs. Keep dates and location information for automatic trip discovery. If you prefer to omit locations, supply a trip list and review matches manually. Give your agent the folder path. Never select a Photos library package. [Apple’s export guide](https://support.apple.com/guide/photos/pht6e157c5f/mac)

Retry only after you choose how to proceed. Use a fresh output folder for the failed step. When switching from an album to exported copies, start a new import or scan. Earlier review numbers belong to their original source.

## Try it without your photos

Ask your agent to run the included demo. It creates nine illustrated test images with fictional location data and a quiet test beat. The 15-second reel should show **two trips, three stops, 12 days and 11,504 miles**. The demo uses no personal photos, song or Photos permission.

```sh
bash setup.sh
python3 horizon.py demo ../HorizonDemo
```

Open `../HorizonDemo/delivery/Travel-Log.mp4` or the smaller Reels version. Use a new demo folder for each run.

## Local setup

Tested on an Apple silicon Mac with macOS 26.5.2, Apple Command Line Tools, Node.js 26, npm, Python 3.9 and FFmpeg 8 with ffprobe and libx264. Setup requires Node.js 22 or later and Python 3.9 or later. Run `bash setup.sh` from the repository root. It checks the tools, installs the locked Node dependencies when missing and runs the tests. The first install needs internet access. Your agent can help with missing system tools.

- Apple Command Line Tools supply Swift and Clang. Run `xcode-select --install` if missing.
- [Node.js](https://nodejs.org/en/download) includes npm. [Python](https://www.python.org/downloads/macos/) supplies Python 3.
- Install [FFmpeg](https://ffmpeg.org/download.html) with ffprobe and libx264. On a Mac with Homebrew, `brew install ffmpeg` is one option.

To try the recommendation without installing renderer dependencies, run the following from this folder. Each number is the photo count for one stop.

```sh
python3 intake.py recommend 3 3 3
```

The [agent guide](../AGENTS.md) covers the commands. The [decision guide](DECISIONS.md) explains exceptions, verification and how to resume a project. Use the [import example](route.example.json) for an album or mixed folder and the [assigned example](../example.json) for already sorted photos.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| Album missing or access denied | Follow the [Mac permissions steps](#mac-permissions) for the affected app. |
| A whole trip is unmatched | Check the year and dates first. A picture from the same city in a different year needs review. |
| Too many photos at one stop | Trim the selection in Review.html. The source album stays unchanged. |
| Song too short | Choose an earlier starting point or a longer file. Reuse the approved preview. |
| Output already exists | Choose a new destination folder. Earlier previews and videos stay intact. |
