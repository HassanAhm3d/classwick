# Third-party notices

Classwick's own code is under the MIT license (see `LICENSE`). It ships or loads the following
third-party work, which stays under its own license. Full license texts are in the `licenses/` folder.
None of these files were modified, except that the ES modules in `vendor/anthropic/` and
`vendor/webllm/` had their import paths rewritten to point at the local copies and their
source-map comments removed.

## Libraries shipped in `vendor/`

| Component | Version | License | Copyright | License file |
|---|---|---|---|---|
| KaTeX | 0.16.21 | MIT | Khan Academy and other contributors | `licenses/KaTeX-MIT.txt` |
| CodeMirror | 5.65.16 | MIT | Marijn Haverbeke and others | `licenses/CodeMirror5-MIT.txt` |
| sql.js | 1.8.0 | MIT | sql.js authors; Ryusei Yamaguchi | `licenses/sql.js-MIT.txt` |
| PDF.js | 3.11.174 | Apache-2.0 | Mozilla Foundation and contributors | `licenses/pdf.js-Apache-2.0.txt` |
| Anthropic TypeScript SDK (`@anthropic-ai/sdk`) | 1.18.0 | Apache-2.0 | Anthropic, PBC | `licenses/anthropic-sdk-typescript-Apache-2.0.txt` |
| `@opentelemetry/api` (bundled with the SDK) | 1.10.0 | Apache-2.0 | The OpenTelemetry Authors | `licenses/opentelemetry-api-Apache-2.0.txt` |
| `standardwebhooks` (bundled with the SDK) | 1.3.0 | MIT (as declared in its npm package) | Standard Webhooks contributors | `licenses/standardwebhooks-repo-LICENSE.txt` (the repository's license file) |
| `@stablelib/base64` (bundled with the SDK) | 1.0.1 | MIT | Dmitry Chestnykh | `licenses/stablelib-MIT.txt` |
| `fast-sha256` (bundled with the SDK) | 1.3.0 | Unlicense (public domain) | Dmitry Chestnykh | `licenses/fast-sha256-Unlicense.txt` |
| WebLLM (`@mlc-ai/web-llm`) | 0.2.89 | Apache-2.0 | WebLLM Team | `licenses/web-llm-Apache-2.0.txt`, `licenses/web-llm-third-party-openai-node.txt` |
| Apache TVM web runtime (bundled with WebLLM) | (WebLLM 0.2.89) | Apache-2.0 | The Apache Software Foundation | `licenses/apache-tvm-NOTICE.txt` |
| loglevel (bundled with WebLLM) | (WebLLM 0.2.89) | MIT | Tim Perry | `licenses/loglevel-MIT.txt` |
| XGrammar, tokenizers-cpp (WebLLM dependencies) | (WebLLM 0.2.89) | Apache-2.0 | MLC contributors | `licenses/xgrammar-NOTICE.txt`, `licenses/tokenizers-cpp-LICENSE.txt` |

## Fonts shipped in `vendor/fonts/`

| Font | License | Copyright | License file |
|---|---|---|---|
| Kalam | SIL Open Font License 1.1 | Indian Type Foundry | `licenses/Kalam-OFL.txt` |
| Nunito Sans | SIL Open Font License 1.1 | The Nunito Sans Project Authors | `licenses/NunitoSans-OFL.txt` |

The fonts are unmodified, apart from being split into the subsets Google Fonts serves.

## Loaded from a CDN, not shipped here

| Component | License | Where it comes from |
|---|---|---|
| Pyodide (Python in the browser), used only when you run Python | MPL-2.0 | `cdn.jsdelivr.net`, unmodified |

## AI models (downloaded by your browser only if you choose the free tutor)

The model files are not in this repository. Your browser downloads them from Hugging Face.

| Model | License | License file |
|---|---|---|
| Qwen2.5-1.5B-Instruct (Alibaba Cloud, Qwen team), MLC build | Apache-2.0 | `licenses/Qwen2.5-1.5B-Instruct-Apache-2.0.txt` |
| Phi-4-mini-instruct (Microsoft), MLC build | MIT | `licenses/Phi-4-mini-instruct-MIT.txt` |

## Trademarks

Claude and Anthropic are trademarks of Anthropic, PBC. OpenAI is a trademark of OpenAI.
Other product names belong to their owners. Classwick is not made by, affiliated with, or
endorsed by any of them. Names are used only to say which service you can connect.
