# Chrono Shift — Game Design Document (GDD)

## 1. Umumiy Ma'lumot
- **Janr:** 2D Puzzle-Platformer (Time Manipulation)
- **Platforma:** Web (HTML5 Canvas) & Windows
- **Maqsad:** Har bir xonadagi chiqish eshigiga (Portal) yetib borish. Buning uchun vaqtni boshqarish mexanikalaridan foydalanish kerak.

## 2. Boshqaruv
- `A / D` yoki `← / →`: Chapga / O'ngga yurish
- `Space / W / ↑`: Sakrash
- `Shift` (bosib turish): **Slow-Motion** (Lazerlar va harakatlanuvchi platformalar 0.25x tezlikda ishlaydi)
- `F` (bosish): **Time Freeze** (Xavflar va taymerlar vaqtincha muzlaydi)
- `R` (bosib turish): **Rewind** (State history buffer orqali vaqtni orqaga qaytarish)
- `Q`: **Echo / Ghost** (Harakatni yozib olish va takrorlovchi nusxa chiqarish — bosim plitalarini bosib turish uchun)
- `Esc` / `P`: Pauza

## 3. 12 ta Level tuzilmasi
1. **Level 1 — Awakening:** Asosiy yurish va sakrash (onboarding).
2. **Level 2 — The Plate:** Bosim plitasi va eshik.
3. **Level 3 — Second Chance:** Lazer xavfi va **Rewind (`R`)** bilan qutulish.
4. **Level 4 — Temporal Drift:** Tez harakatlanuvchi lazer ostidan **Slow-Motion (`Shift`)** bilan o'tish.
5. **Level 5 — Frozen Pulse:** **Time Freeze (`F`)** orqali tez yopiladigan eshikdan o'tish.
6. **Level 6 — Twin Echo:** **Echo (`Q`)** yordamida bosim plitasini bosib turib, eshikdan o'tish.
7. **Level 7 — Chrono Bridge:** Harakatlanuvchi platforma + Slow-Motion.
8. **Level 8 — Dual Gates:** Echo + Time Freeze kombinatsiyasi.
9. **Level 9 — Laser Labyrinth:** Ko'p lazerli xona + Slow-Mo & Rewind.
10. **Level 10 — Paradox Vault:** Quti/Plita + Echo + yuqori platformalar.
11. **Level 11 — Temporal Gauntlet:** Barcha 3 vaqt mexanikasi va Echo sinovi.
12. **Level 12 — Omega Core:** Yakuniy murakkab puzzle xona.
