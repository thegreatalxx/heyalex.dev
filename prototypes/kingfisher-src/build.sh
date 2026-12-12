#!/bin/sh
# page.html + kingfisher.mp4 -> ../kingfisher.html, one file that opens without a server
cd "$(dirname "$0")" && python3 - <<'P'
import base64
s=open('page.html').read().replace('__SRC__','data:video/mp4;base64,'+base64.b64encode(open('kingfisher.mp4','rb').read()).decode())
open('../kingfisher.html','w').write(s)
P
