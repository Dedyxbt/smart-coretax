# Smart Coretax Error Analyzer 2.0

## Kebutuhan
- Python 3.10 atau lebih baru
- Excel BPA1 .xlsx
- XML hasil konversi dari proses yang sama
- File Error Coretax .xlsx, .csv, atau .txt

## Instalasi Windows
```bat
py -m venv .venv
.venv\Scripts\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
streamlit run app.py
```

## Cara penggunaan
1. Upload Excel BPA1, XML hasil konversi, dan file Error Coretax dari proses yang sama.
2. Atur nama sheet, baris header, dan baris awal data jika template berbeda.
3. Klik Analisis Sekarang.
4. Tinjau status Mapped, Perlu Verifikasi, dan Belum Terpetakan.
5. Unduh laporan Excel atau CSV.

## Perubahan utama
- Menggunakan lokasi elemen XML melalui lxml, bukan asumsi tetap 29 baris XML per pegawai.
- Mencocokkan identitas dari record XML dengan NPWP/NIK/nama di Excel.
- Mengutamakan kolom Field Name dari file error. Satu error yang menyebut beberapa field dipecah menjadi beberapa kandidat pemetaan.
- Memperluas kamus field berdasarkan sheet BPA1 pada template contoh.
- Menampilkan error yang belum dapat dipetakan agar tidak diam-diam diabaikan.

## Batas validasi
File XML hasil konversi belum disertakan pada sampel yang dipakai untuk menyiapkan pembaruan ini. Karena itu, struktur record XML dan hubungan nomor baris XML dengan pegawai belum dapat divalidasi end-to-end. Status mapping adalah hasil algoritme dan tetap perlu diperiksa sebelum memperbaiki atau mengirim ulang data. Aplikasi tidak mengubah file Excel sumber dan tidak terhubung ke akun Coretax.

## Keamanan
Excel BPA1/XML dapat berisi NPWP/NIK dan data pegawai; hindari membagikan file asli ke pihak yang tidak berwenang.
