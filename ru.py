#!/usr/bin/env python3
"""What does Apple call these buttons in Russian? ru.py <RuntimeRoot> <word> …: looks through the tables of Shortcuts."""
import glob, os, plistlib, re, sys
root, words = sys.argv[1], [w.lower() for w in sys.argv[2:]]
files = [f for d in ('System/Library/PrivateFrameworks/Workflow*', 'System/Library/PrivateFrameworks/*Shortcut*', 'Applications/Shortcuts*', 'System/Library/PrivateFrameworks/ActionKit*', 'System/Library/CoreServices/*Shortcut*', 'Applications/*Shortcut*')
         for e in ('**/*.loctable', '**/ru.lproj/*.strings') for f in glob.glob(os.path.join(root, d, e), recursive=True)]
print(len(files), 'tables'); seen = set()
for f in files:
    try: d = plistlib.load(open(f, 'rb'))
    except Exception as x: print('??', f, x); continue
    ru, en = (d.get('ru', {}), d.get('en', {})) if f.endswith('.loctable') else (d, {})
    for k, v in ru.items():
        e = en.get(k, k); e = e if isinstance(e, str) else str(e)
        if any(w in e.lower() or w in str(k).lower() for w in words) and (e, str(v)) not in seen:
            seen.add((e, str(v))); print(os.path.basename(os.path.dirname(f))[:28], '|', e[:170], '|', str(v)[:260])
