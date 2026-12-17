#!/bin/bash
# Double-click in Finder: downloads new Canvas submissions now and sends any finished (ready) batches.
cd "$(dirname "$0")"
/usr/bin/python3 grader/hourly.py
echo
echo "Latest log lines:"
tail -n 8 grader/hourly.log
echo
read -n 1 -s -r -p "Press any key to close."
