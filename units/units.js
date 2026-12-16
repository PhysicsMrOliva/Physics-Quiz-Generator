/* The units to load, in course order. tools/build.py inlines each file listed here. */
const UNIT_FILES = [
  "unit-06-forces.js",
  "unit-07-friction.js",
  "unit-08-energy.js",
];
for (const f of UNIT_FILES) document.write(`<script src="units/${f}"><\/script>`);
