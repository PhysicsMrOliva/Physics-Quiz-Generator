#!/bin/bash
# Double-click in Finder at the start of a unit: puts every standard in the unit into your Canvas
# Standards group, so students see the unit's road map. Scores fill in as quizzes are released.
cd "$(dirname "$0")"
/usr/bin/python3 grader/canvas.py roadmap
echo
read -n 1 -s -r -p "Press any key to close."
