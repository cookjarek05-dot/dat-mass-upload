#!/bin/sh
# Runs every test screen, in four groups at once.
cd "$(dirname "$0")/.." && T=$(mktemp -d)
node test/run.js table >$T/1 2>&1 & node test/run.js twoLine stackedIds >$T/2 2>&1 &
node test/run.js tiny stackedCards stackedTagsOnly >$T/3 2>&1 & node test/run.js dark capsSplit "$@" >$T/4 2>&1 & wait; cat $T/*
