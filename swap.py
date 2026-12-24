#!/usr/bin/env python3
"""Gives a command that is on the simulator already the actions of another file, so that a trial doesn't wait for a signature.
swap.py <Shortcuts.sqlite> <name of the command> <file.plist>: its permissions and stored values are forgotten, as after a fresh import."""
import plistlib, sqlite3, sys
db = sqlite3.connect(sys.argv[1], timeout=20); new = plistlib.load(open(sys.argv[3], 'rb'))['WFWorkflowActions']
key, actions, own = db.execute('select Z_PK, ZACTIONS, ZWORKFLOWID from ZSHORTCUT where ZNAME = ? order by Z_PK desc', [sys.argv[2]]).fetchone()
old = db.execute('select ZDATA from ZSHORTCUTACTIONS where Z_PK = ?', [actions]).fetchone()[0]
kind = plistlib.FMT_BINARY if old[:6] == b'bplist' else plistlib.FMT_XML
print(sys.argv[2], key, old[:8], len(plistlib.loads(old)), 'actions ->', len(new))
db.execute('update ZSHORTCUTACTIONS set ZDATA = ?, Z_OPT = Z_OPT + 1 where Z_PK = ?', [plistlib.dumps(new, fmt=kind), actions])
print('permissions', db.execute('delete from ZSMARTPROMPTPERMISSION where ZSHORTCUT = ?', [key]).rowcount, 'values', db.execute('delete from ZSTOREDVALUE where ZWORKFLOWID = ?', [own]).rowcount)
db.commit()
