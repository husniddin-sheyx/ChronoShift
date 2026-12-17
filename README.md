# Chrono Shift — 2D Time Puzzle Platformer

**3-PDF #08 loyiha:** Vaqtni boshqarishga (Rewind, Slow-Motion, Time Freeze va Echo/Ghost) asoslangan 12 levelli 2D puzzle-platformer o'yini.

## Boshqaruv
- `A / D` yoki `← / →`: Yurish
- `Space / W / ↑`: Sakrash
- `Shift`: Slow-Motion (xavflar va eshik taymeri 0.25x sekinlashadi)
- `F`: Time Freeze (xavflar va eshik taymeri 2.5s muzlaydi)
- `R`: Rewind (state history buffer orqali vaqtni orqaga qaytarish)
- `Q`: Echo / Ghost (harakatni yozish va takrorlash)
- `Esc / P`: Pauza | `Enter`: Levelni qayta boshlash

## Ishga tushirish
ES Modules ishlatilgani uchun istalgan lokal HTTP server orqali oching:
```powershell
cd ChronoShift
python -m http.server 8081
```
So'ng brauzerda `http://127.0.0.1:8081` manzilini oching.

## Testlar
```powershell
node tests/test_engine.mjs
```
