# ProLingo V6 — Final System Maturation & Owner Addendum

**Tanggal:** 13 Desember 2026 (Asia/Jakarta)  
**Repository:** `nazurinian/prolingo-app` · **Branch:** `v6-beta` · **Workspace resmi:** `prolingo-app`  
**Baseline runtime:** `ea31ffd536dc32948a166882147c9918c2f5844d` (N6)  
**HEAD audit terverifikasi sebelum commit addendum:** `e62f1bbc13cf112b7497830952b6cbbf6d50bb3f` (Neon Gap & Blind Spot Review, docs-only)  
**Status:** Stage 1–3 dan Neon independent review selesai. Lanjut Astra Consolidated Maturation Patch. Formal Owner UAT dan Stable tetap HOLD.

## 1. Kedudukan dokumen

Addendum ini mencatat keputusan Owner terbaru untuk pematangan V6, khususnya pekerjaan tambahan di luar audit, koreksi temuan audit dan UAT yang sudah direncanakan. Untuk urutan penutupan dan scope tambahan yang disebutkan secara eksplisit, dokumen ini mengungguli urutan lama pada roadmap/handoff. Kontrak data, keamanan, playback dan penerimaan R0/R1 tetap berlaku. Tidak ada perubahan kode, database, deployment atau otorisasi rilis yang diberikan oleh dokumen ini.

Rujukan utama: [Pre-Stable Release Contract](PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md), [Master Roadmap](PROLINGO_V6_MASTER_ROADMAP.md), [Master Handoff](PROLINGO_V6_MASTER_HANDOFF.md), [R1-B3 Adaptive Reading Contract](PROLINGO_V6_R1_B3_PLAYBACK_ADAPTIVE_READING_CONTRACT.md), [N0-C Polish Contract](../milestones/book/Neon/PROLINGO_V6_N0_C_POLISH_CONTRACT.md), [Stage 1 Engineering Report](../milestones/book/Neon/PROLINGO_V6_NEON_R2_ENGINEERING_VERIFICATION.md), [Stage 2 Health Review](../milestones/book/Neon/PROLINGO_V6_STAGE_2_APPLICATION_HEALTH_REVIEW.md). Handoff baru: [Final Maturation Handoff](PROLINGO_V6_FINAL_MATURATION_HANDOFF.md).

## 2. Roadmap penutupan fleksibel

| Urutan | Pekerjaan | Status / exit gate |
|---|---|---|
| 1 | N1–N6 implementasi Neon | Selesai secara engineering; tidak berarti Owner acceptance atau Stable. |
| 2 | Stage 1 scoped cross-verification | Selesai: Codex N1–N6 + R2 readiness; Neon R1-B3/HF1/HF2. Temuan terbuka. |
| 3 | Stage 2 horizontal application health review | Selesai: Codex menemukan data loss, stale reads, dan masalah efisiensi/lifecycle. |
| 4 | Stage 3 vertical subsystem audit | Selesai: seluruh surface yang diminta tercakup; startup, download lifecycle, import preview, focus dan queue defects terkonfirmasi. |
| 5 | Neon independent Gap & Blind Spot Review | Selesai, `e62f1bb`; tidak perlu Stage 4/5 terpisah. |
| 6 | Astra — Reconciliation & Final Correction Contract | Reuse Stage 1–3 + Neon + P01–P08. Investigasi material gap seperlunya, desain solusi/dependensi, ledger dan checkpoint. |
| 7 | Astra — Consolidated core/system corrections + P08 | Data durability, freshness, startup, lifecycle, performance, functional correctness, shared navigation. Atomic local commits, minimum risk-appropriate checks. |
| 8 | Neon — Product & UI Harmonisation | P01–P07 visual/onboarding, Table theme, Reader/Focus/Segment, accessible dialogs and visual feedback on corrected foundation. Policy gates P02/P04 remain. |
| 9 | Integrated engineering qualification | Independent focused verification (Sol if needed), accepted evidence reuse, safety and remaining R2 gates. No repetitive benchmark or audit campaign. |
| 10 | Main Owner UAT (3 groups + P08 navigation) | After all planned engineering and product maturation, including navigation. Application UI/UX, Adaptive Reader, Runtime & Playback; actual desktop/mobile and Back/Forward. |
| 11 | Targeted final HF if needed | Only residual defects, affected-area retest. |
| 12 | Final R2 acceptance | Recovery, physical Android/MediaSession, provider, storage pressure, accessibility and remaining qualification. |
| 13 | R3 Stable | Explicit Owner authorization and matched source proof; no automatic production promotion. |

Tidak ada kewajiban mencapai jumlah stage tertentu. Audit berhenti ketika bukti memadai, bukan ketika nomor milestone tercapai. Hindari pengujian berulang tanpa pertanyaan baru. Seluruh temuan dapat dikumpulkan dahulu; jangan membuat hotfix sporadis saat investigasi, kecuali Owner secara eksplisit menyetujui tindakan mendesak.

## 3. Ledger tambahan Owner — di luar temuan audit

| ID | Scope | Keputusan / status | Waktu |
|---|---|---|---|
| P01 | Landing simplification | Kembali ke filosofi Application Home lama yang sederhana; carousel informasi tiga ENV. | Sebelum UAT utama |
| P02 | Startup Settings | Hapus kontrol dari Landing; satu preference global di System Settings Table dan Book. | Sebelum UAT utama |
| P03 | Fresh Book startup + Empty Book | Fresh user wajib dapat mengakses Book dan sidebar terbatas; bedakan empty, migration, error. | Release blocker untuk startup yang salah; sebelum UAT |
| P04 | Empty Table & starter content policy | Selaraskan onboarding; keputusan demo otomatis vs kosong vs opt-in starter masih terbuka. | Putuskan sebelum implementasi terkait |
| P05 | Table UI Theme Harmonisation | Samakan design language dengan Book, pertahankan compact high-density Table. | Sebelum UAT utama |
| P06 | Reader Playback Status | Pertahankan Ready to play dan status Reader, rapikan sebagai informasi resmi. | Sebelum UAT utama |
| P07 | Sidebar grouping | Representation dan Playback Level satu box; pertahankan lebar sidebar yang diterima. | Sebelum UAT utama |
| P08 | Shared Navigation Lifecycle | State-preserving Back/Forward, overlay stack, close semantics, navigation protection. | Sebelum UAT utama, bersama core corrections |

**Accepted / protected:** Legacy Coming Soon = Owner PASS; jangan redesign atau mulai fitur Legacy. Sidebar desktop 288 px = diterima. Global Player dua baris stabil = pertahankan desain yang diterima, koreksi hanya defect terkonfirmasi. FULL VIEW / Full Structured / Full Clear dan Reader yang sudah diterima tidak boleh dirombak di luar scope R1-B3 atau koreksi terkonfirmasi. Official ProLingo logo, manifest/favicon/MediaSession normal vs identitas UAT terisolasi, metadata produksi, provider-neutral AI Voice dan guide yang sudah disepakati tetap berlaku. Verifikasi perbaikan indexing dan startup, bukan mengulang redesign branding.

### P01–P02. Landing Page dan Startup Preferences

- Landing adalah pintu masuk aplikasi, bukan halaman promosi atau halaman pengaturan. Gunakan logo resmi, nama, versi, deskripsi ringkas, tiga pilihan ENV Table / Book / Legacy dan akses theme Light / Auto / Dark. Informasi aplikasi, dokumentasi dan developer cukup ringkas; tidak perlu menu Information terpisah pada Landing.
- Informasi sistem/fitur ketiga ENV ditampilkan dalam satu carousel horizontal otomatis, dengan akses manual kiri/kanan (swipe dan/atau indikator yang jelas). Hindari kumpulan kartu promosi tambahan. Neon bebas memilih desain, spacing, timing dan transisi. Usulan acceptance: carousel tidak mengganggu navigasi, berhenti saat interaksi/fokus bila perlu, menghormati reduced motion, tidak memicu layout shift atau background work berat.
- Penjelasan fitur yang panjang lebih berguna pada Empty State masing-masing ENV. Jangan tampilkan lagi saat library sudah berisi data.
- Hapus Startup Preference dari Landing; tetap tersedia dan sinkron di System Settings desktop/mobile Table dan Book. Satu sumber kebenaran. Lima pilihan: Landing Page (default fresh session), Smart Resume (first use atau >=7 hari tidak aktif -> Landing; jika belum 7 hari -> ENV terakhir yang didukung), Always open Table, Always open Book, Last Environment. Legacy bukan target startup. Home/logo tetap dapat membuka Landing secara eksplisit.
- Same-tab refresh continuity vs preference yang baru dipilih dan Smart Resume setelah tab lama tidak aktif masih perlu keputusan berdasarkan Stage 1 evidence. Jangan diam-diam mengubah kontrak atau mengklaim semua kasus sudah lolos. Pertahankan fallback yang aman dan UAT fresh/reload/reopen.

### P03. Fresh Book dan Empty State

Owner melihat Book pada browser yang dilaporkan fresh menampilkan pesan `Your existing Text library is awaiting an approved migration`, tanpa akses sidebar/data. Stage 3 mereproduksi gate setelah Table-only pada build lama `d0e5f01` membuat canonical Text V1. Blank identity dan schema-only marker juga memicu gate; clean current-build direct Book dan Table-first berhasil. Kondisi persis origin Owner belum diverifikasi. Pisahkan klasifikasi read-only dari otorisasi migrasi; jaga route journal, writer fence dan semua sumber valid/tidak pasti. [Stage 3 Vertical Subsystem Audit](../milestones/book/Neon/PROLINGO_V6_STAGE_3_VERTICAL_SUBSYSTEM_AUDIT.md).

| Kondisi nyata | Perilaku yang diharapkan |
|---|---|
| Fresh tanpa sumber legacy | Provision Book V2 kosong dengan aman dan buka shell Book. |
| Book V2 valid tanpa Workspace | Sidebar terbatas + Empty State terpusat di body. |
| Book V2 berisi data | Reader normal, tanpa informasi onboarding tambahan. |
| Sumber legacy nyata | Migration/recovery guidance; pertahankan seluruh safeguard dan sumber. |
| Maintenance atau error storage | Status jujur, tindakan recovery aman; jangan menyamakan dengan empty. |

Empty State dapat mengambil inspirasi visual dari Legacy yang diterima, tetapi harus menyediakan aksi nyata: Create Workspace / Create New, Import, Open Book Data, dan jika tersedia Starter Books dengan pilih, preview dan Apply. Sidebar tetap bisa dibuka; hanya fitur yang membutuhkan Workspace/Card/audio tertentu dibatasi dengan alasan yang jelas. Settings global dan akses pembuatan/import harus tersedia pada Book kosong yang valid. Gunakan jalur create/import dan validator yang sudah ada, bukan jalur tulis baru.

Jangan menghapus identitas atau database lama, melewati migration guard, membuat data secara otomatis, atau membuka write controls pada route yang tidak terverifikasi. Uji fresh origin asli, kondisi kosong yang sah, first launch Table lalu Book, data lama/artefak kosong, multi-tab provision, reload, failure, dan existing Book (disposable fixtures). Jika starter content didistribusikan, hanya materi dan audio yang disetujui Owner, bukan arsip privat/QA fixture.

### P04. Empty Table dan demo policy — keputusan masih terbuka

Owner ingin mempertimbangkan apakah Table fresh tetap langsung berisi data demo atau harus dibuat dahulu. Tiga pilihan: demo otomatis, benar-benar kosong, atau Starter Pack opt-in (rekomendasi diskusi, belum keputusan final). Audit perilaku aktual dan jelaskan dampak terhadap deck, mastery/study progress, reset, import, startup dan kompatibilitas. Jika opt-in disetujui, pilih/preview/Apply melalui jalur Table yang sah. Sediakan Create New dan Import; jangan menimpa deck atau progress, jangan menyisipkan starter ke library existing. Tidak ada kewajiban membangun pack baru sebelum persetujuan materi dan kebijakan distribusi.

### P05. Table UI Theme Harmonisation

Owner menginginkan penyetaraan UI Theme Table dengan Book sebelum Stable, bukan penggantian konsep Table. N5 memperbaiki scrollbar, compact lane, kontras dan sebagian kontrol; harmonisasi lebih lanjut adalah pengecualian visual yang disetujui atas freeze Table sebelumnya. Neon bebas mengusulkan desain berdasarkan audit.

Cakupan: sidebar dan grouping; spacing, typography, radius, border, surface, warna light/dark/auto, icon/button/input/active/disabled states; System Settings, data controls, modal/popup, Empty State dan feedback/transisi; body Table tetap padat dan mudah dipindai. Pertahankan scrollbar right edge, virtualisation, compact rows, accepted Global Player, data/action semantics dan akses keyboard/touch. Tidak memindahkan engine atau storage semata-mata demi kesamaan tampilan. Gunakan bukti performa yang sudah ada; lakukan cek terarah bila diperlukan, tanpa kampanye benchmark berulang. Jangan menutupi latency dengan animasi.

### P06–P07. Reader Playback Status dan sidebar

- Status lokal Reader (mis. Ready to play) boleh tetap ada walaupun Global Player menampilkan informasi terkait; fungsi keduanya berbeda. Rapikan menjadi status resmi yang kontekstual, konsisten, mudah dibaca, tidak menyebabkan pergeseran layout, dan jujur terhadap actual playback/readiness/notice. Global Player tetap dua baris dan memakai target/actual audio yang benar; tidak mengembalikan metadata baris ketiga.
- Gabungkan Representation (Split/Full) dan Playback Level dalam satu box seperti Saved Preset. Pertahankan 288 px desktop sidebar, sinkronisasi Quick Audio/ACC/Reading Settings dan kontrak lima kombinasi R1-B3. Jangan menambah cabang playback baru atau mengubah default/availability tanpa keputusan Owner.

## 4. P08 — Shared Navigation Lifecycle (bersama core corrections, sebelum Main Owner UAT)

### 4.1 Prinsip Owner

- Back = Close untuk drawer/sidebar mobile, popup, modal, menu dan nested overlay; gunakan handler X/Close resmi dan lifecycle yang sama. Back = Return untuk halaman. Back bukan Undo, bukan reset, bukan pembatalan pilihan yang sudah diterapkan. Forward hanya mengembalikan tampilan valid, tidak menjalankan ulang Play/Apply/Download/Delete/Restore.
- Landing adalah gateway, di luar stack internal ENV; buka kembali dengan Home/logo. Jangan menjebak browser ketika stack habis; history eksternal tetap dihormati. Semantik startup dan history awal perlu desain yang konsisten, termasuk akses langsung, refresh, browser restore dan PWA.
- Navigation Guard hanya ketika aksi mempunyai konsekuensi nyata. Menutup panel tidak menghentikan audio. Pindah ENV/Home yang memang menghentikan playback aktif/paused (termasuk waiting bila session masih aktif) perlu konfirmasi. Jika tidak ada playback/draft/operasi yang memerlukan guard, kembali langsung. Draft Apply/Discard/Resume dan download continuity mengikuti aturan komponen yang telah ada; Back setara X, bukan aturan draft baru.
- Gunakan satu shared navigation authority lintas Table/Book/Legacy. Pertahankan SPA; pemilihan History API atau router, mekanisme history synchronization dan cara mendaftarkan overlay merupakan keputusan engineering setelah pemetaan. Tidak otomatis memasang dependency baru.

### 4.2 Klasifikasi navigasi (arah desain, detail setelah audit)

| Kategori | Contoh | Semantik |
|---|---|---|
| ENV / page | Table → Book; Book Data | Push ketika berpindah surface bermakna. |
| Temporary surface | Mobile Sidebar, ACC, modal/panel | Push/Pop secara terkelola; Back tutup topmost. |
| Peer tabs | ACC Playback / Download / Presets; Book Data tabs | Replace/current state, bukan satu history per klik. |
| Nested workflow | Configure Preset/Download → Voice Picker → review | Push jika merupakan surface yang lebih dalam. |
| Transient control | Dropdown, popup menu, detail kecil | Close topmost bila relevan; tidak wajib membuat browser history tersendiri untuk setiap control. |
| State only | Nama preset, voice, filter, speed, pitch, reading style, tab View | Pertahankan state; bukan Undo; jangan menambah history. |
| Confirmation | Unsaved changes, stop playback, destructive action | Overlay teratas; gunakan mekanisme konfirmasi existing dan tidak replay operasi. |
| Persistent layout | Desktop sidebar | Umumnya state only; tidak membuat riwayat halaman. |

Contoh: Book → Mobile Sidebar → ACC → tab Presets → Configure Preset → Voice Picker. Back menutup Voice Picker (pilihan yang telah diterapkan tetap), kemudian Configure Preset sesuai mekanisme draft, lalu ACC, lalu sidebar. Ganti tab Playback/Download/Presets 100 kali tidak boleh menambah kedalaman internal 100 entri. Setelah root ENV, jangan menciptakan loop/sentinel yang membuat pengguna tidak dapat keluar. Browser dapat membatasi guard pada refresh/close/external navigation; jangan menjanjikan custom dialog universal. Gunakan persistensi/recovery yang aman.

### 4.3 Implementasi dan acceptance

1. Inventarisasi halaman, drawer, menu, dialog dan nested workflow Table/Book/Legacy, pemilik state, close handlers, draft/operation lifecycle dan jalur Back/Forward yang ada. Integrasikan dengan koreksi lifecycle dan durability Astra sebelum Main Owner UAT; pertahankan batas data dan accepted playback.
2. Susun Navigation Contract rinci, klasifikasi setiap surface, history ownership/dedupe, guard cancellation/confirmation, invalid target, focus restoration, dan lifecycle; review Owner.
3. Implementasikan shared controller dan integrasi bertahap dalam commit atomik. Reuse close handlers. History menyimpan identitas tujuan minimal, bukan snapshot besar, audio byte, data atau secret. Hindari re-render/reconnect/reset atau listener duplikat; jangan mengubah storage schema semata untuk routing.
4. Verification: browser Back/Forward, Android Back, internal Close/X/Escape, nested modal/menus, switching tabs, same-tab reload, fresh session, external history exit, PWA, rapid/repeated Back, Cancel/Confirm, focus, scroll/selection, invalid target, multi-tab, active/paused playback, drafts, downloads, pending save/import/restore. Pada perpindahan yang menyentuh data, gunakan hasil koreksi durability sebelum melepas owner state.
5. Targeted navigation Owner UAT desktop/mobile sebagai bagian dari combined Main Owner UAT setelah seluruh patch selesai. Retest R2 area terdampak; tidak perlu mengulang seluruh accepted UAT jika bukti regresi memadai. Stable tetap HOLD jika navigasi menyebabkan regresi atau gate belum lulus.

## 5. Batas audit dan koreksi yang tetap wajib

- Stage 1: Speed queued write final value hilang; failed recheck menghidupkan stale Ready; cold transition, audio switch, Speed readiness, Information layout shift, Table premature ID highlight, startup precedence; Neon F1–F5 dan U1–U5 (From selected, dev copy, Contextual placement, source readiness, helper copy, idle expansion, Focus overflow/peek/mobile/single unit, settings discoverability dan Segment ergonomics). Reconcile dari evidence asli, jangan menganggap semua rekomendasi implementasi sudah diterima.
- Stage 2: Table lost decks/study events cross-tab, dropped edit on Home, quota failure volatile import; mastery concurrent writes perlu konfirmasi. Book stale read/export/audio meski stale writer terlindungi. Representative benchmark menemukan 38.9→72.3 MB post-collection heap (bukan bukti pasti memory leak), repeated CSV parsing/coverage, Blob URL residency, draft projection, large Book import/Reader/audio verification costs, obsolete database pair retention, eager shell/provider work. Prioritaskan integrity, freshness, efisiensi terukur; retention/cleanup perlu kebijakan dan persetujuan khusus.
- Stage 3 selesai; [Stage 3 Vertical Subsystem Audit](../milestones/book/Neon/PROLINGO_V6_STAGE_3_VERTICAL_SUBSYSTEM_AUDIT.md). Gunakan coverage matrix dan dependency findings pada correction contract. Stage 4+ hanya bila perlu. Neon dapat mencari blind spot lain tanpa mengulang semua pekerjaan Codex, termasuk UI consistency dan transisi.
- R2: recovery build kompatibel protected B3 preferences dan Table Staging fence; representative performance/pressure; Android nyata, background/lock-screen MediaSession, live provider, PWA/standalone, responsive/touch dan combined UAT. Recovery Stage 1 lulus pada fixture tertentu, bukan pembebasan seluruh gate. R3 memerlukan source proof baru sesuai sumber yang akan diaktifkan.
- Tidak ada penghapusan otomatis database, reset pengguna, data migration bypass, perubahan versi/release/tag, push/deploy atau production activation tanpa otorisasi terpisah. Track B AI Voice tetap independen; tidak membuka fitur Conversation/Legacy baru. Scope tambahan di atas adalah pengecualian product maturation yang telah dibahas, bukan izin feature creep.

## 6. Stage 3 disposition and next decision (13 December 2026)

Stage 3 confirmed that clean current-build direct Book and Table-first launches provision correctly; an older `d0e5f01` Table-only visit creates canonical Text V1 and reproduces the migration gate. Blank identity/schema-only markers also block; the Owner's exact origin is unverified. It also reproduced silent loss of Audio Download draft/active request on Book → Table, import preview loss on Book Data tab switch, Quick Audio → ACC return focus loss, and inconsistent Table Study Queue badge/Clear scope. Sidebar stall attribution, notice recurrence and per-Workspace download retention remain open risks, not proven general defects. Serif resets on Home; durability is a product decision.

Stage 1–3 complete with open blockers. Recommended next: Neon independent Gap & Blind Spot Review using all three reports, plus targeted checks where warranted. No automatic Stage 4/5; Codex follow-up only for a material new gap or unresolved root cause. Formal UAT and Stable remain HOLD until correction and qualification. Implementation remains separately gated.


## 7. Latest execution decision — after Neon independent review (supersedes earlier scheduling)

> **Current execution decision — 13 December 2026 (latest Owner direction):** Stage 1–3 and [Neon Gap & Blind Spot Review](../milestones/book/Neon/PROLINGO_V6_GAP_AND_BLIND_SPOT_REVIEW.md) are complete; no separate Stage 4/5 audit. Use one Consolidated Maturation Patch with atomic checkpoints. Astra 6.3 Medium / Standard is the lead for reconciliation, Final Correction Contract, complex engineering corrections, and P08 shared navigation **before main Owner UAT**; Neon follows with product UI/UX harmonisation. Reuse evidence, investigate only material gaps and perform minimum risk-appropriate engineering verification. No comparative benchmarking or redundant full audits. Full qualification and Owner UAT follow the completed patch. Preserve all accepted safety contracts. P04 demo/starter policy and P02 reload precedence remain Owner decisions; do not make irreversible policy changes without agreement. No push/deploy or Stable release authorization for implementation agents.

Neon confirmed C1 (six Reader/interaction/timing preferences reset on reload; Home teardown), C2 (notice recurrence and focus theft), C3 (mastery cross-tab data loss), and C4 (eager Book provisioning; unguarded BroadcastChannel and peer route-change draft risk). G1–G5 add dark first-paint/theme consistency, fragmented history, false empty playback readiness, Table demo edit/selection traps, and accessibility/copy gaps. G6 confirms startup cross-tab sync; preserve it. Read the actual report for eight Table harmonisation items and P06/P07 recommendations; do not equate proposed fixes with accepted decisions. No need to repeat the complete audit. Stage 3 notice/mastery open findings are superseded by these reproductions.

### Consolidated patch authority and delivery

Astra owns CP-01–06: reconciliation and contract; Table durable writes; Book authority and safe first use; core performance/resource lifetimes; playback/preferences/download functional corrections; integrated navigation and operation guards. It may discover and fix new evidenced defects within release-maturation scope, without a new broad audit. Neon owns CP-07–09: Landing/Startup placement/Empty State, Table design language, Reader status/sidebar/Focus/Segment polish and visual accessibility. Coordinate shared files serially. CP-10 is final integration and documentation. Do not prescribe an implementation mechanism before investigating dependencies.

Contract first, then implement the agreed engineering scope continuously without stopping at every checkpoint for approval. Record unresolved product decisions and continue nonblocked work. Required verification is proportional to risk: focused durability/concurrency/recovery/freshness/navigation/ownership regression checks and build, not a full regression suite at each commit. Keep a concise findings-to-fix ledger, atomic local commits, completed/pending scopes and handoff for quota interruption. Do not claim unrun checks passed. No automatic old database deletion, private data changes, new engines or release. R2 safety qualification remains mandatory before R3.
