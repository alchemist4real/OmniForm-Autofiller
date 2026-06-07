# ⚡ OmniForm Autofiller (GForm Dominator)

**OmniForm Autofiller** adalah ekstensi *sidepanel* Google Chrome canggih yang bisa menaklukkan berbagai struktur Google Forms modern. Dengan sistem *React-Safe Injection* tingkat tinggi, ekstensi ini bisa menyusup ke *Virtual DOM* Google dan mengisi ratusan elemen secara presisi dalam hitungan detik.

![Version](https://img.shields.io/badge/version-5.0-blueviolet)
![Platform](https://img.shields.io/badge/platform-Google_Chrome-blue)

---

## 🔥 Fitur Utama

- **🛡️ React-Safe DOM Injection**
  Menembus batasan Google Forms terbaru! Alih-alih menggunakan perintah `.click()` kuno, ekstensi ini mensimulasikan *pointer event* beruntun (`mouseover`, `mousedown`, `click`, `mouseup`) dan menggunakan *property descriptor setter* (`Object.getOwnPropertyDescriptor`) agar React sepenuhnya mencatat input *typing*!
  
- **🧠 Algoritma Klasifikasi Otomatis**
  OmniForm secara cerdas membaca `[role="radiogroup"]` dan memetakan pola opsinya:
  - Tipe **Rating (Skala Angka)**: Mencari angka terdekat dari opsi nilai target Anda.
  - Tipe **Ya/Tidak**: Otomatis memiringkan *vote* ke preferensi umum (e.g. Tidak digantikan).
  - Tipe **Komplain**: Otomatis memilih "Tidak Ada".

- **📝 Smart Identity Protection**
  Secara otomatis mengosongkan/mengisi `"-"` ke kolom komentar dan kritik yang panjang, namun **berhenti dan membiarkan Anda** untuk mengisi bagian yang sifatnya privasi (seperti Nama & NIM) dengan mendeteksi elemen *label*!

- **🤖 Page Signature Polling (Auto-Lanjut)**
  Jika formulir terbagi menjadi berhalaman-halaman, OmniForm Autofiller melacak *Signature Element* dari DOM. Jika elemen berubah, ia akan otomatis menekan tombol "Berikutnya" (Next) dan melibas habis halaman selanjutnya!

---

## 🛠️ Cara Instalasi (Developer Mode)

1. Unduh atau *clone* repository ini.
2. Buka `chrome://extensions/` di Google Chrome.
3. Aktifkan **Developer mode**.
4. Klik **Load unpacked** dan pilih *folder* proyek `OmniForm-Autofiller`.

---

## 🚀 Cara Penggunaan

1. Buka halaman Google Forms manapun.
2. Buka **Side Panel** Google Chrome Anda (Ikon panel di kanan atas, di sebelah foto profil Chrome).
3. Pilih **OmniForm Autofiller** di *dropdown* Side Panel.
4. Tentukan target nilai skala (misalnya angka `4` untuk sangat setuju).
5. Tekan tombol eksekusi dan lihat keajaiban terjadi di depan mata Anda!

---
*Created by: alchemist4real & modernized via Antigravity AI.*
