# Playground

Ruang khusus untuk menulis dan menjalankan kode latihan sendiri selama mengikuti *AI Engineering from Scratch*.

## Struktur yang disarankan

Buat subfolder per phase saat kamu mulai mengerjakannya:

```text
playground/
  phase-01/
    01-vectors.py
  phase-02/
    ...
```

## Menjalankan kode dengan environment lokal

Aktifkan `.venv` (Python 3.12) di PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

Atau jalankan langsung tanpa aktivasi:

```powershell
.\.venv\Scripts\python.exe playground/phase-01/01-vectors.py
```

Pasang paket bertahap sesuai kebutuhan phase menggunakan `uv`:

```powershell
uv pip install numpy matplotlib
```
