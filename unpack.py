#!/usr/bin/env python3
"""What is inside a signed .shortcut, on a Mac: Apple's own library unpacks it. unpack.py <file.shortcut> [out.plist]"""
import ctypes, plistlib, struct, sys
d = open(sys.argv[1], 'rb').read(); assert d[:4] == b'AEA1', d[:60]
lib = ctypes.CDLL('/usr/lib/libcompression.dylib'); lib.compression_decode_buffer.restype = ctypes.c_size_t
def lzfse(b):
    out = ctypes.create_string_buffer(1 << 22)
    return out.raw[:lib.compression_decode_buffer(out, ctypes.c_size_t(1 << 22), b, ctypes.c_size_t(len(b)), None, 0x801)]
i, raw = d.find(b'bvx', 12 + struct.unpack('<I', d[8:12])[0]), b''
while i >= 0:
    j = d.find(b'bvx$', i)
    if j < 0: break
    raw += lzfse(d[i:j + 4]); i = d.find(b'bvx', j + 4)
p = raw[raw.find(b'bplist00'):]
for end in range(len(p), 0, -1):
    try: w = plistlib.loads(p[:end]); break
    except Exception: continue
print({k: v for k, v in w.items() if k not in ('WFWorkflowActions', 'WFWorkflowInputContentItemClasses')}); print(len(w['WFWorkflowActions']), 'actions')
if len(sys.argv) > 2: plistlib.dump(w, open(sys.argv[2], 'wb'))
