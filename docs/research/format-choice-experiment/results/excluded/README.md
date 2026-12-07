# Excluded runs: set aside, and not counted

Each line is a run with two added fields: `excludedFrom` names the file it came from, and `excludedBecause` gives the reason. Two kinds are here:

- runs where the model never ran, because the harness failed first;
- reruns of screen runs that the hypotheses count as they first happened, kept for reference.

The report counts none of these runs. The [results README](../README.md) describes the line format.
