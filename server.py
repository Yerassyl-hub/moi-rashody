#!/usr/bin/env python3
"""Writes down every POST as it came; a picture is kept as a file in the folder `new`. /file/… gives files of a folder.
server.py <log> <folder of files> <folder for pictures>"""
import http.server, json, os, sys, time

log, folder, new = open(sys.argv[1], 'a', buffering=1), sys.argv[2], sys.argv[3]
count = 0


class H(http.server.BaseHTTPRequestHandler):
    def give(self, out, kind='application/json', code=200):
        self.send_response(code); self.send_header('Content-Type', kind); self.send_header('Content-Length', str(len(out))); self.end_headers()
        if self.command != 'HEAD': self.wfile.write(out)

    def do(self):
        global count
        body = self.rfile.read(int(self.headers.get('Content-Length') or 0))
        if self.path.startswith('/file/'):
            f = os.path.join(folder, os.path.basename(self.path.split('?')[0]))
            return self.give(open(f, 'rb').read(), 'text/html; charset=utf-8' if f.endswith('.html') else 'application/octet-stream') if os.path.isfile(f) else self.give(b'no such file', 'text/plain', 404)
        if self.path.startswith('/type/'):                          # /type/application~x-plist/any.shortcut: the same command under another MIME type
            return self.give(open(os.path.join(folder, 'trig.shortcut'), 'rb').read(), self.path.split('/')[2].replace('~', '/'))
        kind, words = self.headers.get('Content-Type') or '', body.decode('utf8', 'replace')
        if 'image' in kind or body[:4] in (b'\x89PNG', b'\xff\xd8\xff\xe0', b'\xff\xd8\xff\xe1') or b'ftyphei' in body[:16]:
            count += 1; words = 'picture%02d %d bytes %s' % (count, len(body), body[:12].hex())
            os.makedirs(new, exist_ok=True); open(os.path.join(new, 'picture%02d.%s' % (count, 'png' if body[:4] == b'\x89PNG' else 'heic' if b'ftyp' in body[:16] else 'jpg')), 'wb').write(body)
        log.write(json.dumps({'t': time.strftime('%X'), 'm': self.command, 'p': self.path[:80], 'type': kind[:60], 'ua': (self.headers.get('User-Agent') or '')[:60], 'b': words}, ensure_ascii=False) + '\n')
        self.give(b'{}')

    do_GET = do_POST = do_PUT = do_HEAD = do

    def log_message(self, *a): pass


http.server.ThreadingHTTPServer(('0.0.0.0', 8899), H).serve_forever()
