# ProLingo V6 R1-A Source Checkpoints and Beta Candidate

**2026-12-11 ? GO for controlled Beta activation after separate Owner authorization. Production stays gated until R3 Stable Release approval.** The scope is `https://beta.prolingo.web.id` in the verified Edge Profile 1. The accepted source inventory is at `e47cd2547150da808e8ed1ac673bc5c386f4e0ff`. [Activation readiness](PROLINGO_V6_R1_A_ACTIVATION_READINESS.md) ? [R0 Safety Gate](../R0/PROLINGO_V6_R0_FINAL_SAFETY_GATE.md)

## Retained checkpoints

Each archive was captured from its own HTTPS origin in the approved profile using the JSON health endpoint and read-only IndexedDB transactions. The files are held outside Git in `Documents/ProLingo Recovery/R1-A-2026-12-11`. The verifier used a new disposable Edge profile for each file. It decoded the archive, restored all six V1 stores and scoped keys exactly, and recomputed the original proof through the cutover preflight. No live-origin storage was modified.

| Source | File and SHA-256 | Independent readback |
| --- | --- | --- |
| Beta | `ProLingo-R1A-beta-20261211-55acd5ae1ee8.zip` (4,690 bytes), `657bb5eacab028ba6c78795483bf57c9c8904b382b4f55c349e3d9ca987864f0` | Exact six-store and preference readback. Proof `55acd5ae1ee8c657fc8bde4971ca9f45ae70d44c2e0fb6ec62452e1ff168bbed`. Existing Sentence UIDs were preserved in the V2 plan. |
| Production | `ProLingo-R1A-production-20261211-b3ea1267829c.zip` (3,779 bytes), `4d1dbbcd22a3479ef3dd8a9eb24b7ef2601ee1c6225456e15724bfb17d0f889d` | Exact six-store and preference readback. Proof `b3ea1267829c4e4ff2c46b84cc666e936a8d8ee10887c5072dab78b7deeb3731`. V2 planning preserved the three original Sentence IDs and text and assigned three missing Sentence UIDs. |

Both archives contain one Legacy Workspace, three Cards, three Sentences, two scoped preference envelopes, and zero structured Book Workspaces or Text recordings. Each V2 plan retains the Legacy records and yields an empty Book catalog. No route was published in either rehearsal. The file hashes were unchanged after replay. Table data and the Book QA library stayed outside these checkpoints. [Focused archive replay](../../../../scripts/fixtures/book-qa/check-r1-retained-checkpoint.mjs)

## Local normal candidate

- `v6-beta` integrates the accepted UAT history via `f04ffc8ff4e8f66526e356fb307d3827f7ad0fd2` and the deployed `main` fix via `fe4977627eda45175c8cb55323e7670a58b46acd`. The main fix is already present in the resolved dependency set at `msedge-tts` 2.1.1 and `ws` 8.22.1. The existing Beta `vercel.json` and API rewrite were preserved. `test/text-v2-uat` retains `npm run build:uat` and `dist-uat`.
- `6.0.3-beta.10-rc.1` is the local candidate identifier. `npm ci --offline` and `npm run build` passed. `dist` contains the normal Book entry and Beta metadata and excludes the UAT launcher and manifest. The build still reports the existing large-bundle and stale browser-data notices.
- In disposable Edge, normal startup showed Table and the Legacy placeholder. Opening Book with either restored V1 library showed the approval gate and made zero runtime V1 opens. Reused the accepted R1-A evidence for the Table staging bridge, stale-writer fences, interrupted cutover, and play/stop behavior. [R1-A integration evidence](PROLINGO_V6_R1_A_PRODUCTION_INTEGRATION.md)

## Controlled Beta sequence

1. Obtain explicit Owner authorization for the Beta branch update and deployment. Verify the served commit, Beta alias, `npm run build` and `dist` before approving any database operation. Keep live Production and `main` on their existing releases.
2. For the separately authorized Beta cutover, close old Beta app tabs. Verify the exact Edge profile, Beta origin, archive SHA-256 and current source proof. Capture and verify a new checkpoint if the proof has changed. Run the existing cutover operator with the Beta archive and approved proof. Keep the source archive and both fenced sources for recovery. [Activation operator](../../../../src/services/persistence/bookLegacyCutover.js)
3. Reload Beta and confirm the normal Table deck and audio paths, Legacy placeholder, empty Book catalog, and durable route after reopen. Preserve Table stores in place. Keep the separately verified Production archive for R3 review. Any Book QA content transfer requires its own explicit decision.

The local rehearsals cover these selected sources. Live route publication, deployed provider behavior and other profiles remain unverified. Switching the web deployment alone cannot undo a browser-side V1 fence. Use the verified archive and compatible recovery path if a cutover is interrupted. No push, deployment, activation or source deletion occurred.
