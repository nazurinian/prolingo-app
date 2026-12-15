# ProLingo V6 — FPM-06 Owner UAT & Self-Check Guide (V01–V25)

Tanggal: 15 Desember 2026  
Baseline: `95fd597abef4cd279119f54e75528a4037cf5bf0` (`v6-beta`)  
Tujuan: catatan penerimaan Owner dan panduan pengujian mandiri opsional, bukan otorisasi Stable release.

## Ringkasan penerimaan

- V01–V07 detailed desktop/responsive desktop: **71/71 PASS** (9+10+10+9+10+12+11).
- Real-World Owner Acceptance: **5/5 PASS**, tanpa temuan tambahan. Tiga koreksi sebelumnya tetap terbuka.
- V08–V25: penerimaan skenario penggunaan normal telah dilaporkan; setiap subtes rinci di bawah tetap opsional dan belum diklaim PASS secara individual.
- V01: deskripsi sembilan butir direkonstruksi dari cakupan Landing asli; hasil agregat 9/9 berasal dari laporan Owner, bukan retest atau transkripsi verbatim.
- V02–V07: ID, judul dan status sesuai laporan Owner. V08–V25 mempertahankan ID ledger asli; subtes merupakan panduan mandiri.
- Mobile fisik: casual acceptance, bukan pengulangan formal V01–V25. Engineering tetap wajib mempertimbangkan desktop dan mobile pada patch terkait.
- Gunakan bukti engineering sesuai scope; U09 audible voice identity tetap deferred. Jangan menganggap seluruh voice, recovery, atau release sudah qualified.
- Gunakan dataset/profile/rekaman percobaan untuk operasi destruktif. Jangan hapus data utama atau sengaja membuat low-space, OOM, crash, maupun paid request demi checklist.

| Scenario | Ledger | Owner result |
|---|---|---|
| S01 Table Learning | V08–V09 | PASS |
| S02 Table Data Manager | V10–V15 | PASS |
| S03 Audio Download | V16–V17 | PASS |
| S04 Book Reader | V18–V23 | PASS; audible U09 excluded |
| S05 Global Player | V24–V25 | PASS; F06-02 remains open |

## A. Landing & Application Shell

### V01 — Landing (9/9 PASS, aggregate)

Cakupan rekonstruksi untuk referensi, bukan hasil subtes baru:

1. Logo/branding terpusat dan terbaca.
2. Nama dan versi aplikasi benar.
3. Contoh bilingual statis, tanpa perubahan otomatis mengganggu.
4. Light Theme nyaman dibaca.
5. Dark Theme nyaman dibaca.
6. Launch Table menuju ENV yang benar.
7. Launch Book menuju ENV yang benar.
8. Startup mengikuti pilihan yang berlaku.
9. Kembali ke Landing tanpa kehilangan konteks yang semestinya dipertahankan.

### V02 — Title Bar & Navigation (10/10 PASS)

- [x] V02.1 — Title Bar consistency: logo, identitas, Sidebar dan Settings konsisten di Table/Book.
- [x] V02.2 — Stable Title Bar: posisi kontrol stabil saat Sidebar/Settings dibuka dan ditutup.
- [x] V02.3 — Responsive desktop: jendela dipersempit, kontrol terbaca dan terjangkau.
- [x] V02.4 — Settings appearance: Light/Dark di kedua ENV.
- [x] V02.5 — Settings → Legacy dari Table: buka Legacy dan kembali.
- [x] V02.6 — Settings → Legacy dari Book: buka Legacy dan kembali.
- [x] V02.7 — Settings → Home: dari kedua ENV.
- [x] V02.8 — Browser Back / Forward: riwayat tepat, command tidak replay.
- [x] V02.9 — Guarded departure: batalkan departure dengan draft; halaman dan draft utuh.
- [x] V02.10 — Keyboard accessibility: Tab ke Settings, Enter, focus ring, Escape dan fokus kembali.

## B. Sidebar & Navigation

### V03 — Sidebar & Learning Controls (10/10 PASS)

- [x] V03.1 — Sidebar consistency: warna, ikon, typography, spacing dan kontrol kedua ENV/tema.
- [x] V03.2 — Direct learning controls: kontrol utama dapat dijangkau langsung.
- [x] V03.3 — Sequence layout: dua baris rapi tanpa clipping.
- [x] V03.4 — Sequence functionality: perubahan pilihan mengikuti urutan playback.
- [x] V03.5 — Generator placement: Generator sebelum Startup.
- [x] V03.6 — Generator controls: ubah engine/voice tanpa generate.
- [x] V03.7 — Startup controls: pilihan mudah ditemukan, dapat diubah, nilai aktif terlihat.
- [x] V03.8 — Pending Folder status: review pending tidak keliru ditampilkan Ready.
- [x] V03.9 — Intermediate desktop width: sekitar 1024/792 px, Sidebar tetap terbaca.
- [x] V03.10 — Sidebar scroll: bagian bawah tidak tertutup player.

### V04 — Desktop Navigation Continuity (9/9 PASS)

- [x] V04.1 — Sidebar continuity: Table → Book tetap terbuka.
- [x] V04.2 — Reverse continuity: Book → Table tetap terbuka.
- [x] V04.3 — Closed Sidebar persistence: penutupan eksplisit tetap berlaku.
- [x] V04.4 — Player Details continuity: Table → Book → Table tetap terbuka.
- [x] V04.5 — Closed Details persistence: tidak terbuka sendiri setelah pindah ENV.
- [x] V04.6 — Combined continuity: Sidebar dan Details bersama-sama tetap terbuka.
- [x] V04.7 — Back closes child first: overlay teratas ditutup sebelum meninggalkan ENV.
- [x] V04.8 — Navigation history: Back/Forward sesuai riwayat, tidak replay command.
- [x] V04.9 — Active playback continuity: playback tidak berhenti/berganti target tanpa perintah pada perpindahan ENV yang diizinkan.

### V05 — Responsive Navigation & Contextual Drawers (10/10 PASS, responsive desktop)

- [x] V05.1 — Desktop → compact layout: adaptasi tanpa kehilangan data/pengaturan.
- [x] V05.2 — Compact → desktop layout: kembali tanpa overlay tertinggal.
- [x] V05.3 — Contextual Sidebar: kontrol Table/Book tidak tertukar.
- [x] V05.4 — Contextual tools: Settings/Data Manager sesuai ENV.
- [x] V05.5 — Back closes drawer: tutup drawer dulu, tetap di ENV.
- [x] V05.6 — Nested overlay navigation: Back/Escape menutup lapisan teratas.
- [x] V05.7 — Resize with unsaved draft: draft Manual Editor utuh.
- [x] V05.8 — Guarded navigation: batalkan departure, draft utuh.
- [x] V05.9 — Responsive Player Details: resize, kontrol terjangkau dan panel bisa ditutup.
- [x] V05.10 — Scroll restoration: halaman kembali dapat di-scroll.

Ini bukan hasil pengujian HP fisik.

## C. Table Learning Experience

### V06 — Active Frame & Playback Highlight (12/12 PASS)

- [x] V06.1 — Active Card frame: frame hanya pada kartu aktual.
- [x] V06.2 — Word EN highlight: biru pada Word EN yang dibaca.
- [x] V06.3 — Word ID highlight: ungu pada Word ID yang dibaca.
- [x] V06.4 — Sentence EN highlight: kalimat EN yang benar, bukan Word.
- [x] V06.5 — Sentence ID highlight: ungu pada kalimat ID yang benar.
- [x] V06.6 — EXP EN & ID highlight: EXP aktual dan warna channel sesuai.
- [x] V06.7 — Sequential highlight transition: Word/Meaning/Sentence/EXP mengikuti audio.
- [x] V06.8 — Active Card transition: frame berpindah dan frame lama dibersihkan.
- [x] V06.9 — Memory mode masking: highlight tidak membocorkan jawaban.
- [x] V06.10 — Memory reveal interaction: reveal, masking dan playback sesuai pengaturan.
- [x] V06.11 — Pause, Resume & Stop: identitas benar; Stop tidak menyisakan highlight palsu.
- [x] V06.12 — Light & Dark consistency: keterbacaan dan warna EN/ID tetap baik.

### V07 — Table Geometry, Scroll, Filter & Queue (11/11 PASS)

- [x] V07.1 — Normal desktop layout: Word/Meaning/Sentence/EXP/Mastery/aksi tidak bertumpuk.
- [x] V07.2 — Intermediate width: Sidebar terbuka pada sekitar 1024/792 px, tidak clipping.
- [x] V07.3 — Long content: kalimat/EXP panjang terbaca dan terjangkau.
- [x] V07.4 — Search & filtering: hasil tepat, tidak kosong/duplikat secara keliru.
- [x] V07.5 — Filtered playback follow: auto-scroll mengikuti posisi hasil filter.
- [x] V07.6 — Queue selection: isi dan jumlah kartu sesuai pilihan.
- [x] V07.7 — Queue playback: urutan dan auto-scroll benar.
- [x] V07.8 — Auto-hide toolbar: hide/reveal normal dan kontrol dapat digunakan.
- [x] V07.9 — Last Card clearance: kartu terakhir terjangkau dengan player compact/expanded.
- [x] V07.10 — Resize & scroll continuity: resize dan Sidebar tidak menimbulkan lompatan tidak wajar.
- [x] V07.11 — Compact orientation: portrait/landscape, konten dan kontrol tetap terjangkau.

Mulai V08, checkbox sengaja kosong untuk self-check opsional. S01–S05 PASS bukan bukti setiap checkbox. Centang hanya jika benar-benar diperiksa. N/A boleh dengan alasan.

### V08 — Independent Layout Expand (S01 PASS)

- [ ] V08.1 — Table Layout Expand: aktif/nonaktif, area konten menyesuaikan.
- [ ] V08.2 — Book Layout Expand: aktif/nonaktif, Reader menyesuaikan.
- [ ] V08.3 — Independent settings: Table Expanded dan Book Normal; pindah ENV.
- [ ] V08.4 — Reverse configuration: Table Normal dan Book Expanded.
- [ ] V08.5 — Refresh persistence: pilihan keduanya tersimpan independen.
- [ ] V08.6 — Sidebar compatibility: buka/tutup Sidebar, tidak bertumpuk/clipping.
- [ ] V08.7 — Player Details compatibility: buka/tutup Details.
- [ ] V08.8 — Mobile adaptation: viewport sempit tidak dipaksa melebar.
- [ ] V08.9 — Desktop restoration: kembali ke lebar desktop, pilihan sebelumnya pulih.

### V09 — Empty States & Contextual Actions (S01 PASS)

- [ ] V09.1 — Fresh empty: profil percobaan baru; demo tidak otomatis mengisi Table, Create/Import/Demo terjangkau.
- [ ] V09.2 — Inactive deck: Clear View hanya detach tampilan, deck masih ada.
- [ ] V09.3 — Selected empty deck: aksi tambah/import sesuai konteks.
- [ ] V09.4 — Filtered empty: pencarian tanpa hasil menawarkan clear/reset filter, bukan seluruh library kosong.
- [ ] V09.5 — Empty Queue: informasi dan aksi yang tepat.
- [ ] V09.6 — Unavailable audio: item tanpa source playable tidak diklaim Ready.
- [ ] V09.7 — Retained-only audio: rekaman tanpa deck aktif dibedakan dari audio aktif, tidak hilang karena empty view.

## D. Table Data Management (S02 PASS)

### V10 — Table Library

- [ ] V10.1 — Save: simpan deck percobaan dan buka kembali.
- [ ] V10.2 — Rename: ganti nama, data/audio tidak berubah.
- [ ] V10.3 — Open: buka deck berbeda, identitas konten tepat.
- [ ] V10.4 — Delete: hapus hanya deck percobaan; audio tetap tersimpan.
- [ ] V10.5 — Standard Demo: buat/recreate tanpa menimpa deck pribadi.
- [ ] V10.6 — Full + EXP Demo: buat/recreate tanpa overwrite, dapat diedit seperti deck biasa.
- [ ] V10.7 — Guard refusal: dengan draft kotor, batalkan Open/Demo; manager, tab, draft dan deck utuh.

### V11 — Data & Audio Ownership

- [ ] V11.1 — Clear View: detach tampilan, buka lagi deck dan periksa data.
- [ ] V11.2 — Deck deletion: hapus copy percobaan dengan audio; retained audio masih ada.
- [ ] V11.3 — Source import: pada fixture/copy, import source terkait; edit pengguna terjaga sesuai aturan merge.
- [ ] V11.4 — Allocation: kartu baru punya identitas benar tanpa benturan NO/ID dengan deck lain.
- [ ] V11.5 — Queue reset: Queue lama tidak terbawa ke dataset yang tidak sesuai.
- [ ] V11.6 — Mastery retention: set mastery, simpan/reopen dan refresh; progress tetap sesuai.

### V12 — Manual Editor & Guard

- [ ] V12.1 — Add: tambah satu kosakata percobaan dengan EN/ID dan contoh, simpan.
- [ ] V12.2 — Edit: perubahan hanya pada kartu yang tepat.
- [ ] V12.3 — Review: periksa hasil review, kembali edit bila perlu.
- [ ] V12.4 — Cancel discard: Back/Close dengan draft kotor, batalkan; draft/parent tetap.
- [ ] V12.5 — Confirm discard: konfirmasi pada draft percobaan; hanya draft dibuang.
- [ ] V12.6 — Escape & focus: tutup nested dialog teratas; fokus kembali ke pemicu/fallback tepat.
- [ ] V12.7 — Guarded departure: Settings/Legacy/Home atau ENV switch yang ditolak tidak menutup parent atau membuang draft.

### V13 — Data Manager & Information

- [ ] V13.1 — Five tabs: Library, Import/Export, Audio, Demo, Information; konteks benar.
- [ ] V13.2 — CSV: ekspor deck percobaan, cek isi/kolom dan identitas konten.
- [ ] V13.3 — Pack: ekspor pack, cek isi sesuai opsi/dataset; restore hanya pada lingkungan percobaan bila diperlukan.
- [ ] V13.4 — Information: jumlah item/audio sesuai dataset aktif, bukan angka global menyesatkan.
- [ ] V13.5 — Current vs other speech: edit teks pada copy; rekaman lama tidak diklaim cocok dengan teks baru.
- [ ] V13.6 — Compatible alternative: spoken identity cocok dengan setting synthesis berbeda dapat tetap playable; exact-render eligibility terpisah.
- [ ] V13.7 — Responsive/closed manager: buka/tutup, ganti tab dan resize; tidak mengganggu penggunaan. Biaya projection saat tertutup diverifikasi engineering.

### V14 — Retained Audio Release

Gunakan rekaman disposable. Release menghapus audio, bukan sekadar history.

- [ ] V14.1 — Individual review: identitas/nama file tepat sebelum konfirmasi.
- [ ] V14.2 — Group review: jumlah dan target sesuai; Cancel tidak menghapus.
- [ ] V14.3 — Protected playback: rekaman yang sedang dipakai tidak dilepas; jangan paksa.
- [ ] V14.4 — Stale selection: refresh/reopen setelah perubahan; seleksi lama tidak menunjuk file lain, page offset tetap terjangkau.
- [ ] V14.5 — History removal: hapus entri history percobaan; file audio tidak ikut terhapus.
- [ ] V14.6 — Peer invalidation (opsional): dua tab percobaan, release rekaman yang tidak dipakai; tab lain tidak memutar bytes yang sudah dilepas. Concurrency telah diuji engineering.

### V15 — Legacy, Folder & ZIP

- [ ] V15.1 — Matching legacy: jika ada fixture cocok, attach beberapa voice; variant valid tetap tersedia.
- [ ] V15.2 — Legacy export: ekspor individual/grouped ZIP matching tanpa regenerate.
- [ ] V15.3 — Folder trust: reconnect Folder belum disetujui; status pending jelas, review/approval tepat.
- [ ] V15.4 — ZIP attach: ZIP percobaan, rekaman cocok playable tanpa salah asosiasi.
- [ ] V15.5 — Overlapping NO: dua deck dengan NO sama tidak mengambil rekaman teks berbeda.
- [ ] V15.6 — Rate/pitch: ubah synthesis setting; rekaman kompatibel tetap playable tetapi tidak otomatis exact-render ready.
- [ ] V15.7 — Guard & refresh: Open/Demo ditolak mempertahankan tab/draft, refresh menghapus seleksi release stale.

## E. Audio Download & Recovery (S03 PASS)

Gunakan job kecil yang memang diperlukan; jangan generate berbayar khusus tes.

### V16 — Card & Batch Lifecycle

- [ ] V16.1 — Card progress: settled, generated, skipped/ready, failed, remaining, in-flight akurat.
- [ ] V16.2 — Batch progress: persentase pekerjaan settled; tidak 100% sebelum selesai.
- [ ] V16.3 — Dismiss/reopen: tutup panel saat job berjalan; buka Card sama, progress sesuai.
- [ ] V16.4 — Other job: Card lain tidak menampilkan job pertama sebagai miliknya.
- [ ] V16.5 — Stop: hentikan job yang dimaksud; tidak memengaruhi job lain atau hasil tersimpan.
- [ ] V16.6 — Guarded departure: batalkan departure jika konfirmasi berlaku; konteks/job aman. Departure sah mengikuti kebijakan kelanjutan job.
- [ ] V16.7 — Failure state: bila kegagalan alami terjadi, failed/remaining/cancelled dibedakan.

### V17 — Missing-only, Recovery & Export

- [ ] V17.1 — Missing-only: target ready/missing; hanya missing yang sesuai diproses.
- [ ] V17.2 — Regenerate consent: persetujuan jelas; Cancel tidak memulai request.
- [ ] V17.3 — Recovery: bila interrupted job alami, reopen dan lihat status/continue; tidak otomatis mengulang paid request.
- [ ] V17.4 — Retry: bedakan retry failed, continue remaining dan retry export jika tersedia.
- [ ] V17.5 — ZIP actual dispatch: packaged berbeda dari dispatched; history sesuai hasil nyata.
- [ ] V17.6 — Low space / partial dispatch / interruption: gunakan bukti engineering; periksa UI hanya jika muncul alami. Jangan sengaja memenuhi disk atau kill proses.
- [ ] V17.7 — Settled completion: tidak early 100%, phantom ZIP atau history untuk dispatch yang tidak terjadi.

## F. Book Reader & Audio Controls (S04 PASS)

### V18 — Reader Layout & Adaptive Reading

- [ ] V18.1 — Full: dropdown inline Structured/Clear; opsi tersimpan.
- [ ] V18.2 — Focus: dropdown inline Vertical/Horizontal pada slot sama; tersimpan independen.
- [ ] V18.3 — Card/Segment: tidak ada kontrol orientasi/layout tidak relevan.
- [ ] V18.4 — Mode switching: Full/Focus/Card/Segment tidak menambah baris toolbar yang tidak diperlukan; pilihan lama dipulihkan.
- [ ] V18.5 — Language order: EN/ID dan urutan bilingual sesuai pengaturan.
- [ ] V18.6 — Adaptive reading: section/turn, active selection dan study context masuk akal saat resize/pindah mode.
- [ ] V18.7 — Legacy Part Layout: jalur tanpa Reader interaction slot, tiga pilihan Part Layout tersedia sesuai konteks; tidak crash.

### V19 — Reader Content & Visual Hierarchy

- [ ] V19.1 — Equivalent content: Paragraph, Conversation, Mixed di Full/Card/Focus/Segment; isi tidak hilang/duplikat.
- [ ] V19.2 — Light/Dark: teks, kontrol dan metadata mudah dibaca.
- [ ] V19.3 — Part controls: Section/Turn, paging, Previous/Next dan label terjangkau.
- [ ] V19.4 — Focus: Vertical/Horizontal, selection dan posisi baca sesuai.
- [ ] V19.5 — Segment: Study Box dan pemilihan segment tetap bekerja.
- [ ] V19.6 — Visual hierarchy: Header/Body/Focus Surface berbeda halus, EN biru/ID ungu, garis section jelas. **F06-03 masih terbuka; retest setelah patch.**
- [ ] V19.7 — Full protection: Full View tetap referensi visual tanpa redesign yang tidak diperlukan.

### V20 — Quick Audio & Adaptive Clearance

- [ ] V20.1 — Book Quick Audio: lingkaran icon-only mudah dijangkau.
- [ ] V20.2 — Player clearance: buka/tutup Details; tombol tidak tertutup atau menutupi kontrol utama.
- [ ] V20.3 — Sidebar: buka/tutup, posisi Quick Audio sesuai.
- [ ] V20.4 — Audio Control Center: shortcut membuka/scroll ke kontrol yang dimaksud.
- [ ] V20.5 — Keyboard: Tab/focus ring, Enter, Escape, fokus kembali ke trigger.
- [ ] V20.6 — Compact viewport: popover muat, scroll dan close, tanpa clipping.
- [ ] V20.7 — Table Quick Audio dan smooth auto-hide: **F06-01 belum diterapkan di baseline; retest setelah patch**, bukan kegagalan Book.

### V21 — Book Audio Settings & Readiness

- [ ] V21.1 — Local: aktifkan, kesiapan EN/ID sesuai audio tersedia.
- [ ] V21.2 — Remembered Preset: aktifkan preset disetujui; identitas benar.
- [ ] V21.3 — Override: temporary override lalu kembali preset/ordinary; tidak bocor ke konfigurasi lain.
- [ ] V21.4 — Refresh: pilihan Local/Preset dan preferensi pulih sesuai aturan; preset berubah/missing meminta review.
- [ ] V21.5 — Book Data Information: jumlah/status sesuai book/target aktual.
- [ ] V21.6 — Storage Monitor: informasi masuk akal, tidak menghapus durable data tanpa izin.
- [ ] V21.7 — Source attribution: Local hit/miss, fallback, named/native voice dan unassigned jujur, EN/ID independen.

## G. Audio Source Qualification

Audible voice identity U09 deferred. Jangan menjalankan diagnostic Edge tambahan atau mengubah resolver berdasarkan dugaan. Cek fungsi/atribusi yang bisa diamati; listening identitas voice terdampak belum qualified.

### V22 — Table Audio Source (S04/S05 PASS, U09 excluded)

- [ ] V22.1 — Fresh start: Local/Browser TTS tersedia dapat dimulai, source aktual sesuai.
- [ ] V22.2 — Refresh: preferensi kembali; explicit voice unavailable tidak dilabeli sebagai voice lain.
- [ ] V22.3 — Delayed voice inventory: bila terjadi alami, availability diperbarui tanpa mengganggu channel lain.
- [ ] V22.4 — Manual change: ganti voice/engine yang tersedia, source/label sesuai pilihan aktual.
- [ ] V22.5 — ENV return: kembali Table, konfigurasi dan kontrol playback konsisten.
- [ ] V22.6 — Sequence/independent channels: EN/ID sesuai urutan/pilihan; ID missing tidak mengganti EN tanpa alasan.
- [ ] V22.7 — Audible named identity: **deferred U09**, jangan centang sampai terverifikasi pada perangkat terdampak.

### V23 — Book Audio Source (S04 PASS, U09 excluded)

- [ ] V23.1 — Narrator: Paragraph memainkan target yang dimaksud di Full/Focus/Segment.
- [ ] V23.2 — Speaker: Conversation/Mixed sesuai speaker/role dan channel aktual.
- [ ] V23.3 — Card selection: Play Card/Segment memulai target tepat.
- [ ] V23.4 — Browser TTS: source live speech akurat, tanpa timer/seek palsu.
- [ ] V23.5 — Local hit/miss: source hit benar; miss mengikuti fallback diizinkan atau unavailable.
- [ ] V23.6 — Combination: Local/live mengikuti aturan EN/ID tanpa mencampur identitas.
- [ ] V23.7 — Preset override/fallback: target/source aktual dibedakan dari saved default, termasuk explicit None.
- [ ] V23.8 — Audible narrator/speaker/voice identity: **deferred U09** untuk jalur Edge terdampak; label UI saja bukan bukti.

## H. Global Player & Repeat (S05 PASS)

### V24 — Global Player & Playback Continuity

- [ ] V24.1 — Recorded timing: Local MP3 elapsed/duration aktual, seek hanya ketika media yang benar tersedia.
- [ ] V24.2 — Live speech: Browser TTS indikator aktivitas jujur, tanpa clock/seek buatan.
- [ ] V24.3 — Transition: EN→ID, antarkalimat, antarkartu; player tidak jatuh ke idle di tengah sesi.
- [ ] V24.4 — Pause/Resume during wait: sesi/identitas benar, tidak menjalankan audio lama secara keliru.
- [ ] V24.5 — Source changes: Local→TTS dan TTS→Local; metadata sinkron dengan source.
- [ ] V24.6 — Previous/Next/Repeat: tidak ada stale seek atau metadata dari sesi berbeda.
- [ ] V24.7 — Details: kotak teks, timer, progress, Playback Inspector, tinggi/scroll drawer stabil selama transisi. **F06-02 terbuka; retest setelah patch.**
- [ ] V24.8 — Stop/finish: idle/Saved Defaults setelah sesi terminal; data lama tidak diklaim sedang bermain.
- [ ] V24.9 — Cross-ENV: browsed ENV settings dan active audio ownership tidak tertukar.

### V25 — Repeat & Overlay Interaction

- [ ] V25.1 — Once: target yang dipilih dimainkan sesuai mode Once.
- [ ] V25.2 — Sequence: berpindah sesuai urutan berlaku.
- [ ] V25.3 — Repeat twice: pengulangan sesuai mode, bukan loop tidak terbatas.
- [ ] V25.4 — Loop one: target sama diulang sampai diubah/Stop.
- [ ] V25.5 — Random: pilihan berasal dari scope yang berlaku, bukan dataset lain.
- [ ] V25.6 — Overlay exclusion: buka Card menu menutup Repeat menu dan sebaliknya, termasuk desktop.
- [ ] V25.7 — Keyboard dismissal: focus ring, Escape/Back sesuai lapisan, fokus kembali ke trigger.
- [ ] V25.8 — Guarded navigation: refusal tidak membuang draft/parent atau replay command.

## Correction register (snapshot)

| ID | Status | Acceptance requirement |
|---|---|---|
| F06-01 | Approved, belum diterapkan | Table Quick Floating Audio icon-only, shared Book visual/overlay/clearance, smooth fade/reveal mengikuti toolbar Table; tetap terjangkau jika konten pendek/tidak bisa scroll, focus keyboard atau popover terbuka; desktop/mobile. |
| F06-02 | Confirmed, wajib dikoreksi | Persistent Global Player sepanjang sesi aktif; pertahankan metadata/timeline/Inspector terakhir yang jujur; tidak idle flicker atau drawer jump; stale seek disabled, tanpa durasi TTS palsu; bersihkan saat sesi terminal. |
| F06-03 | Approved, belum diterapkan | Hierarki Header/Body/Focus Card/Focus/Segment, Light/Dark, Paragraph/Conversation/Mixed; pertahankan Full, aksen section dan playback semantics. |
| F06-D01 | Open discussion, belum diotorisasi implementasi | Playback Focus, dynamic browser toolbar, mobile immersive/fullscreen; bedakan kontrol aplikasi dari browser chrome, jangan paksa scroll/fullscreen. |
| U09 | Deferred | Edge audible identity issue juga diamati pada Stable/Beta/HP; layanan eksternal dicurigai, belum terbukti. [External report #555](https://github.com/rany2/edge-tts/issues/555) merupakan bukti pendukung, bukan konfirmasi akar masalah sama. Tidak ada diagnostic agent tambahan. |

Owner scenario acceptance selesai; correction acceptance masih terbuka. Setelah patch, retest hanya perilaku yang berubah dan scoped engineering regressions. Tidak perlu mengulang seluruh checklist.

## Casual mobile acceptance

Gunakan aplikasi normal di Android Edge/Chrome. Perhatikan touch, scroll, browser toolbar resize, readability, Quick Audio, contextual drawers, background/lock-screen playback, Pause/Resume, preferensi tersimpan. Laporkan temuan relevan saja. FPM-09 dan R2 tetap terpisah. Tidak ada klaim physical-device, crash durability atau Stable qualification.

## Engineering evidence & roadmap

- [Original ledger V01–V25](PROLINGO_V6_FPM05R_INDEPENDENT_ASSESSMENT.md): canonical IDs dan scope.
- [FPM-05G core handoff](PROLINGO_V6_FPM05G_CORE_HANDOFF.md): amendments, technical evidence, audible identity outstanding.
- [FPM-04F independent retest](PROLINGO_V6_FPM04F_INDEPENDENT_RETEST.md): ownership, cross-tab invalidation, export/compatibility, core corrections.
- [CP10 integrated verification](engineering-closure/cp10-integrated-verification.md): integration, simulated speech, persistence, scoped browser evidence, durability limitations.
- FPM-07A: Book orphan/retained audio inspection dan safe cleanup.
- FPM-07B: optional combined content/audio deletion, desain disepakati terpisah.
- FPM-08: final Book qualification; FPM-09: casual mobile acceptance.
- R2: reliability/recovery; R3: final freeze dan release authorization.

## Catatan mandiri

| Tanggal / runtime SHA | ID | ENV / browser / viewport | Result | Expected / actual / notes |
|---|---|---|---|---|
| | | | | |

Catat hanya temuan yang relevan; tidak perlu menyelesaikan seluruh panduan sekaligus.
