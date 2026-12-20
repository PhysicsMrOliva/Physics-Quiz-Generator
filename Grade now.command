#!/bin/bash
# Double-click in Finder: takes in any scanned quizzes saved in the scans folder, then lets you pick a
# worksheet assignment and period to download right away (even before the due time). Then start grading in Claude.
cd "$(dirname "$0")"
/usr/bin/python3 grader/hourly.py --scans
echo
/usr/bin/python3 grader/canvas.py now
echo
echo "Next: in the Claude app, open Scheduled > Physics worksheet grading and run it now"
echo "(or wait until :37 past the hour). Results go back to Canvas and the tracker"
echo "within 15 minutes after grading finishes."
echo
read -n 1 -s -r -p "Press any key to close."
