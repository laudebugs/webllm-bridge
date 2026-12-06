# Test fixtures

## `webllm-spike-outputs.json` holds real model outputs from buildanagent's WebLLM spike

The file holds raw outputs that eleven open models wrote under WebLLM in buildanagent's tool-calling spike: Qwen3, Qwen3.5, SmolLM2, SmolLM3, MiniCPM5, LFM2.5 and Ministral 3. The streaming parser tests feed each output in deltas of several sizes and check that the result matches the output fed whole.

- **Source:** the `exchanges[].raw` fields of the spike's results files, at the commit the file's `source` link names. Each entry's `source` gives the results file and the record key it came from.
- **Licence:** the recordings are documentation in buildanagent, licensed CC BY 4.0 by the buildanagent authors. The outputs are copied unchanged, and only selected; see `scripts/extract-webllm-outputs.mjs` for the rule.
- **Regenerate:** `node scripts/extract-webllm-outputs.mjs <path to a buildanagent checkout>`.
