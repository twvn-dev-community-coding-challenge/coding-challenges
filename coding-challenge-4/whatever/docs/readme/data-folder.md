# Data folder

The team folder contains no `data/` of its own: the challenge base `coding-challenge-4/data/` stays
untouched. `run.sh` reads `./data` beside itself when that directory exists, otherwise `../data`;
the judges pass their own folder as the first argument. The tests read `../data` and `../examples`
in place, and the 1M run uses `../load/data`.
