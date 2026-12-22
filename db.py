#!/usr/bin/env python3
"""What Shortcuts keeps of its commands: actions, triggers, questions, permissions. db.py <Shortcuts.sqlite> [how much of a value]"""
import plistlib, sqlite3, sys
cut = int(sys.argv[2]) if len(sys.argv) > 2 else 4000
db = sqlite3.connect('file:%s?mode=ro' % sys.argv[1], uri=True)
for (table,) in db.execute("select name from sqlite_master where type = 'table' order by 1").fetchall():
    n = db.execute('select count(*) from "%s"' % table).fetchone()[0]
    print('==', table, n)
    if not n or table.startswith(('Z_', 'ACHANGE', 'ATRANSACTION', 'sqlite')): continue
    rows = db.execute('select * from "%s" limit 30' % table)
    for row in rows:
        print('  --')
        for (name, *_), v in zip(rows.description, row):
            if v is None: continue
            if isinstance(v, bytes):
                try: v = plistlib.loads(v)
                except Exception: v = '%d bytes %s' % (len(v), v[:300])
            print('   ', name, '=', str(v)[:cut])
