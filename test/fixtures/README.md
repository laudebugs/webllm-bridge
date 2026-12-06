# Test fixtures

## `webllm-spike-outputs.json` holds real model outputs from buildanagent's in-browser spike

The file holds raw outputs that eleven open model builds wrote in buildanagent's in-browser tool-calling spike: Qwen3, Qwen3.5, SmolLM2, SmolLM3, MiniCPM5, LFM2.5 and Ministral 3. Ten builds ran under WebLLM 0.2.89. The eleventh, `onnx-community/Qwen3-0.6B-ONNX`, ran under Transformers.js 4.3.2. Each entry names its model, revision, engine and date, as plan D14 asks. The streaming parser tests feed each output in deltas of several sizes and check that the result matches the output fed whole.

- **Source:** the `exchanges[].raw` fields of the spike's results files, at the commit on buildanagent's main branch that the file's `source` link names. Each entry's `source` gives the results file and the record key it came from.
- **Licence:** the recordings are documentation in buildanagent, licensed CC BY 4.0 by the buildanagent authors. The outputs are copied unchanged, and only selected; see `scripts/extract-webllm-outputs.mjs` for the rule.
- **Regenerate:** `node scripts/extract-webllm-outputs.mjs <path to a buildanagent checkout>`.

## `outputs/` holds real outputs recorded on CPU

`make test-real RECORD=1` writes each real-model case's raw output to `outputs/<family>/<model>/<case>.json`. Each file names its model, revision, GGUF file, engine, llama.cpp build tag and version, CPU and date. Offline tests may replay only recorded outputs as model output, so that every parser is tested against what real models write. A synthetic string is allowed only in a stream-splitting or malformed-input test, and it carries `synthetic: true`.
