# Retest pemilik A3G-HF1

Jalankan dari worktree `prolingo-p12-integration-qa` di PowerShell.

```powershell
$env:VITE_ENABLE_TEXT_UAT = 'true'
npm.cmd run build:uat
npm.cmd run preview -- --host 127.0.0.1 --port 4173 --strictPort --outDir dist-uat
```

Buka `http://127.0.0.1:4173/?qa=book-qa&db=prolingo_text_library_d3b_qa_a3ghf1_manual`. Jika sudah dipakai untuk pengujian lain, pilih nama baru dengan prefiks yang sama. Lakukan opt-in dan pilih **Initialize empty v2 library** sekali. Untuk sesi berikutnya pilih **Load / Connect existing v2 library**. Gunakan salinan JSON dan Portable yang disetujui untuk pengujian. Gunakan pustaka uji untuk perubahan teks, split/merge, dan uji ZIP. Untuk pustaka A2 milik Anda, cukup buka ulang dan lihat cakupan bila perlu.

| ID | Langkah | PASS jika |
|---|---|---|
| RF01 | Di Book Data tambahkan tiga Sentence dengan `space`, `line`, dan `none`. Edit masing-masing, simpan, lalu Refresh. Lakukan split/merge pada Sentence uji dan lihat Reader. | Hanya tiga opsi tersebut yang muncul. Hasil simpan bertahan dan pemisah dalam teks sesuai nilai terakhir. Gunakan Section untuk paragraf baru. |
| RF02 | Pilih Notebook dan uji EN–ID lalu ID–EN di Full, Card dan Focus. Klik terjemahan ID untuk setiap kombinasi Tap/Continue. Coba juga dengan Tab lalu Enter pada aksi Sentence. | OFF/OFF memilih lalu Play memakai Manual Segment. OFF/ON memilih lalu Play memakai From Here. ON/OFF langsung memutar ID sekali. ON/ON langsung memakai From Here. Posisi EN dan ID tidak mengubah identitas bahasa. |
| RF03 | Atur Manual Segment EN Only ×3 dan From Here EN–ID ×2 dengan batas Unit. Dengan Tap dan Continue aktif, klik ID dari kalimat tengah. Ulangi dengan ID–EN. Coba Stop → Continue dan Stop → Restart. Uji Full pada awal Card yang rekamannya lengkap, lalu pada kalimat di tengah Card. | Kedua putaran mengikuti urutan From Here dan batas Unit. Continue meneruskan langkah terakhir dan Restart mengulang dari titik asal yang dipilih. Full dapat dipakai pada Card utuh yang memenuhi syarat. Mulai di tengah hanya memutar bagian yang dipilih dan kelanjutannya. |
| RF04 | Di pustaka uji, impor JSON lalu Portable ZIP. Periksa Card dengan Body audio tertutup. Muat ulang dan sambungkan lagi, lalu periksa Card sebelum membuka Body audio atau Download. Edit satu terjemahan. Jika ZIP memuat varian suara yang cocok, ganti profil rekaman setelah pemeriksaan awal. Impor ZIP yang sama lagi. | Ready muncul setelah verifikasi. Hanya kanal dengan teks yang berubah menjadi Stale. Profil yang sudah direkam menjadi Ready saat dipilih dan profil yang tidak punya rekaman persis menunjukkan status yang sesuai. Impor ulang tidak menambah referensi duplikat. |

Catat **PASS** jika hasil sesuai, **FAIL** jika hasil berbeda, atau **NOT CONFIRMED** jika bahan, rekaman, perangkat, atau langkah masih belum tersedia. Untuk FAIL, catat Workspace, Card/Sentence, mode Reader, profil dan pesan yang tampil. Persetujuan untuk A4 tetap terpisah.
