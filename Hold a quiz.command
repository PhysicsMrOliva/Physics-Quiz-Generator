#!/bin/bash
# Double-click in Finder: keep a paper quiz's results out of Canvas until you release it
# (for example, while makeups are still to come). The tracker still gets the scores.
cd "$(dirname "$0")"
/usr/bin/python3 grader/canvas.py hold
echo
read -n 1 -s -r -p "Press any key to close."
