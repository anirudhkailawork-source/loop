#!/bin/bash
# Loop was built inside a longer private session, so only the part from the Loop brief onwards is exported.
cd "$(dirname "$0")/.." && LOG_SESSION="$1" LOG_SINCE="$2" python3 .claude/extract-log.py
