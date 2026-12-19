"""One Photos bridge for curated import and discovery. Keep private errors local."""
import json
from pathlib import Path
import re
import subprocess
import sys

FILE_HELP = (
    'The Mac or agent blocked file access. Check the selected files and output folder. '
    'Use a private folder the app can access, or review System Settings → Privacy & Security '
    '→ Files & Folders for the app running Horizon. Use a fresh output folder if one was created.'
)
AUTOMATION_HELP = (
    'Photos control is unavailable. You can use an exported folder instead. '
    'If you want album access, check System Settings → Privacy & Security → Automation '
    'for the app running Horizon and its Photos switch. If it is missing or locked, use a folder.'
)


def photos_error(detail):
    # Return only fixed messages. The original stderr and argv can include private names.
    detail = detail.lower()
    if (re.search(r'(?<!\d)-(1743|1744)\b', detail) or 'not authorized to send apple events' in detail
            or 'not allowed to send apple events' in detail):
        return AUTOMATION_HELP
    if re.search(r'(?<!\d)-128\b', detail) or 'user canceled' in detail:
        return 'Photos request canceled. You can continue with an exported folder.'
    if 'unique album name' in detail:
        return 'No unique album match. Check the exact name of one regular album visible in Photos on this Mac.'
    if '5–70 selected photos' in detail:
        return 'Choose an album of 5–70 stills for a curated import, or use trip discovery for a year.'
    if 'album contains videos' in detail:
        return 'Use a regular album or folder of still photos for a curated import.'
    if 'album changed' in detail or 'no longer in the named album' in detail:
        return 'The album changed or returned incomplete data. Make a new scan and review before choosing again.'
    if '-1712' in detail or 'timed out' in detail:
        return 'Photos timed out. Check that the album has synced and the images are available on this Mac, or use an exported folder.'
    if 'operation not permitted' in detail or 'permission denied' in detail:
        return FILE_HELP
    return ('Photos could not finish. Check the album and local availability. If access is blocked, '
            'review Automation for the requesting app or use an exported folder.')


def album(title, stage, directory, parameter=''):
    if not title.strip() or title.startswith('-') or stage not in ('curated', 'scan', 'export'):
        raise ValueError('Use a named, regular Photos album and a valid import step.')
    command = ['/usr/bin/osascript', '-l', 'JavaScript', str(Path(__file__).with_name('album.js')),
               title, str(directory)]
    if stage != 'curated':
        command.append(stage)
    if stage == 'scan':
        command.append(parameter)
    if stage != 'export':
        print('macOS may ask you to let the app running Horizon control Photos. Allow only if you trust '
              'that app. This permission can cover more than one album. A folder works without it.',
              file=sys.stderr, flush=True)
    try:
        result = subprocess.check_output(command, input=parameter if stage == 'export' else '',
                                         text=True, stderr=subprocess.PIPE)
        return json.loads(result)
    except subprocess.CalledProcessError as exc:
        raise ValueError(photos_error(exc.stderr or '')) from None
    except (json.JSONDecodeError, UnicodeError):
        raise ValueError('Photos returned incomplete data. Check the album on this Mac or use a folder.') from None
