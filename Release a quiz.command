#!/bin/bash
# Double-click in Finder: send a paper quiz's scores and marked-up PDFs to Canvas now
# (normally they wait until after the last period's due time).
cd "$(dirname "$0")"
/usr/bin/python3 grader/canvas.py release
echo
read -n 1 -s -r -p "Press any key to close."
