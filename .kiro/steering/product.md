# PRD v2 — MarrowLearn (Kiroween: Skeleton Crew)

> **Flow Eksekusi:** **1. PRD (Finalisasi)** → 2. Prototipe → 3. Template → 4. Implementasi  
> **Kategori Lomba:** Skeleton Crew (1 Lean Core Template + 2 Aplikasi Turunan Berbeda)  
> **Tim & Stack:** Solo — TypeScript (strict), React, Vite, Tailwind CSS, 1 Mobile-First Responsive PWA Hub (100% Offline-First)

---

## 1. Visi & Masalah yang Diselesaikan

### Masalah
Membangun aplikasi *adaptive micro-learning* yang serius di mobile (offline-first, penjadwalan ulang pintar, multi-mode latihan, analitik kelemahan, dan kontrol satu tangan) membutuhkan infrastruktur engine yang rumit. Developer sering terjebak membangun ulang *scheduler*, *session state machine*, *persistence*, *telemetry*, dan *PWA shell* dari nol setiap kali berpindah domain belajar.

### Solusi — **MarrowLearn**
**MarrowLearn** adalah *skeleton code template* PWA berbasis **TypeScript + React + Vite + Tailwind CSS** yang ramping secara kontrak tetapi cukup bertenaga untuk menopang aplikasi edukasi kompleks. Cukup dengan menyambungkan **`AppManifest`**, **`DrillSource`**, **`AnswerValidator`**, **`HintProvider`**, dan **`InteractionRenderer`**, developer dapat melahirkan aplikasi belajar yang sangat berbeda secara domain, struktur soal, maupun mekanik interaksi HP.

### Pembuktian Versatilitas (2 Aplikasi Turunan Kompleks)
| Aspek | App 1: **LingoBlitz** | App 2: **MentalPulse** |
| :--- | :--- | :--- |
| **Domain** | 7 Bahasa (EN, ES, FR, DE, JA, KO, ZH) | Matematika Cepat & Pola Lanjutan (6 Modul) |
| **Sumber Soal** | **Structured Multi-Language Deck** + Sentence/Cloze Templates | **Parametric Procedural Generators** + Step-by-Step Trick Generator |
| **Modalitas Interaksi HP** | Swipe Card, Audio Listening (*Web Speech*), Tap-to-Assemble Word Chips, Reverse Recall | Context-Aware Custom Keypad (Numeric/Fraction/Percent & Algebraic Slot Input) |
| **Sistem Adaptif** | Item-level SM-2+ + Auto-Fade Romanization/Pinyin + Polyglot Mix | Skill-Node Mastery (Tier 1–5) + Fluency Speed Rating + Equivalence Validator |

---

## 2. Arsitektur: Core Skeleton vs Aplikasi Turunan

```mermaid
flowchart TD
    Hub["1 PWA Hub Shell\n(App Switcher + Offline Cache + Installable Manifest)"]
    Core["MarrowLearn Core Engine\n(Adaptive SM-2+ Scheduler, Multi-Mode Session Runner,\nWeakness Remediation, Telemetry, IndexedDB Storage, Analytics)"]
    Contract["Plugin Contract\n(AppManifest, DrillSource, AnswerValidator,\nHintProvider, InteractionRenderer)"]
    App1["App 1: LingoBlitz\n7 Bahasa + Multi-Modal Drills\n+ Web Speech + Script Scaffolding"]
    App2["App 2: MentalPulse\n6 Modul Matematika Prosedural\n+ Smart Keypad + Equivalence Validator"]

    Hub --> Core
    Core --> Contract
    Contract --> App1
    Contract --> App2
```

### A. Tanggung Jawab `src/core/` (Shared Engine)
1. **Adaptive Scheduler Engine (SM-2+ & Skill Graph):**
   * Mendukung pelacakan **item-level** (kosakata/kalimat) dan **skill-node level** (modul/tier matematika).
   * **Smart Queue Composer:** Mencampur *due reviews* + *new items* + *weakness remediation* (topik dengan *error rate* tertinggi otomatis diprioritaskan).
   * **Fluency & Mastery Scoring:** Menggabungkan akurasi, waktu respons (*response time ms*), penggunaan hint, dan *combo streak*.
2. **Multi-Mode Session Engine:**
   * State machine generik: `setup` → `active` → `hint` → `feedback` → `summary`.
   * Mendukung 4 mode bawaan untuk semua app:
     * **Adaptive Drill:** Sesi terarah berbasis jadwal ulang & level.
     * **Blitz (Time-Attack):** Kejar skor & kombo dalam batas waktu (60s / 120s / 180s).
     * **Weakness Hunter:** Fokus menggempur item/skill dengan performa terburuk.
     * **Boss Mix:** Ujian campuran lintas topik/bahasa tanpa *scaffolding*.
3. **Offline Persistence Layer (`IndexedDB` + JSON Backup):**
   * Namespace terisolasi per `appId` (`lingoblitz`, `mentalpulse`).
   * Menyimpan progress item/skill, riwayat sesi, *30-day activity heatmap*, *streak*, dan fitur **Export/Import JSON** (100% lokal).
4. **Mobile-First PWA Shell (Tailwind CSS):**
   * *1 PWA Hub* dengan *quick switcher* di header/drawer agar juri cukup membuka 1 URL di HP.
   * *Thumb-friendly layout*, *safe-area insets*, *haptic feedback* opsional, *offline badge*, dan *theme CSS variables* otomatis per app.

### B. Tanggung Jawab `src/apps/<appId>/` (Plugin Terisolasi)
* Core **dilarang** meng-import file apa pun dari `src/apps/*` (aturan ini akan dijaga otomatis oleh **Kiro Agent Hook**).
* Setiap app cukup mendaftarkan objek `MarrowAppPlugin` ke registry Hub.

---

## 3. Spesifikasi Detail Aplikasi Turunan

### App 1 — **LingoBlitz** (7-Language Adaptive Polyglot Trainer)
* **7 Bahasa Didukung:**
  1. **English** (`en-US`)
  2. **Spanish** (`es-ES`)
  3. **French** (`fr-FR`)
  4. **German** (`de-DE`)
  5. **Japanese** (`ja-JP` — Kanji/Kana + Romaji)
  6. **Korean** (`ko-KR` — Hangul + Romanization)
  7. **Mandarin** (`zh-CN` — Hanzi + Pinyin + Tone)
* **Sistem & Fitur Kompleks:**
  1. **4 Modalitas Latihan dalam 1 Sesi:**
     * *Flashcard Swipe & Flip* (nilai recall: Again / Hard / Good / Easy).
     * *Listening Drill* (putar audio dulu via *Web Speech API* dengan opsi kecepatan **0.75× Slow** / **1.0× Normal**, lalu pilih arti/tulisan).
     * *Sentence Cloze / Word-Chip Builder* (lengkapi kalimat atau susun potongan kata dengan *tap chips* satu tangan).
     * *Reverse Recall* (Bahasa Indonesia/Inggris → Bahasa Target).
  2. **Smart Script Scaffolding (Khusus JA, KO, ZH):**
     * Toggle manual *Romaji / Romanization / Pinyin*, plus **Auto-Fade Scaffolding**: saat mastery sebuah kartu mencapai level tinggi, bacaan latin otomatis disembunyikan agar pengguna benar-benar membaca aksara asli.
  3. **Grammar & Nuance Hint Drawer:**
     * Setiap kartu membawa catatan singkat kontekstual (mis. artikel gender `der/die/das` di Jerman, `el/la` di Spanyol, `le/la` di Prancis, partikel Jepang/Korea, atau catatan nada Mandarin).
  4. **Topic Packs & Polyglot Mix:**
     * Kategori terstruktur per bahasa (*Core Essentials*, *Verbs & Action*, *Travel & Daily*, *Numbers & Time*), plus mode **Polyglot Mix** (latihan campur beberapa bahasa pilihan dalam satu sesi!).

---

### App 2 — **MentalPulse** (Advanced Mental Math & Pattern Trainer)
* **6 Modul Prosedural (Masing-Masing Tier 1–5):**
  1. **Aritmetika Cepat & Estimasi:** Penjumlahan/pengurangan berantai, perkalian cepat (mis. ×11, ×25, ×5, selisih kuadrat $48 \times 52$), pembagian cepat, dan estimasi.
  2. **Eksponen & Hukum Pangkat:** Kuadrat/kubik istimewa ($11^2$–$35^2$, $2^n$), hukum eksponen ($a^m \cdot a^n$, $a^m / a^n$, $(a^m)^n$, pangkat nol/negatif), dan akar sederhana.
  3. **Konversi Pecahan, Desimal, & Persen Istimewa:** Konversi 3-arah untuk pecahan penting ($\frac{1}{2}, \frac{1}{3}, \frac{1}{4}, \frac{1}{5}, \frac{1}{6}, \frac{1}{7}, \frac{1}{8}, \frac{1}{9}, \frac{1}{11}, \frac{1}{12}, \frac{1}{16}$ beserta kelipatannya) serta aplikasi persen/diskon cepat.
  4. **Pemfaktoran Aljabar Istimewa:**
     * Selisih kuadrat: $a^2 - b^2 = (a-b)(a+b)$
     * Kuadrat sempurna: $a^2 \pm 2ab + b^2 = (a \pm b)^2$
     * Jumlah/selisih kubus: $a^3 \pm b^3 = (a \pm b)(a^2 \mp ab + b^2)$
     * Faktorisasi kuadrat monik & non-monik: $x^2 + bx + c$
  5. **Deret Angka & Pola Bilangan (termasuk *Telescoping Series*):**
     * Deret aritmetika, geometri, beda bertingkat (tingkat 2), pola selang-seling, Fibonacci-variant.
     * **Telescoping Series:** Misalnya $\sum_{k=1}^{n} \frac{1}{k(k+1)}$, $\sum_{k=1}^{n} \frac{1}{k(k+2)}$, atau $\sum_{k=1}^{n} (\sqrt{k+1}-\sqrt{k})$ dengan input pecahan/angka hasil akhir.
  6. **Faktorial & Penyederhanaan Cepat:** Nilai $0!$–$10!$, rasio faktorial $\frac{n!}{(n-k)!}$, kombinasi/permutasi cepat $\binom{n}{k}$, dan jumlah angka nol di belakang (*trailing zeros* sederhana).
* **Sistem & Fitur Kompleks:**
  1. **Context-Aware Custom Mobile Keypad (Zero Native Keyboard Popup):**
     * *Numeric / Fraction / Percent Pad:* `0–9`, `.`, `/`, `-`, `%`, `⌫`, `Submit`.
     * *Algebraic Slot / Expression Pad:* Input faktorisasi terstruktur (mis. `( [x] [±] [a] )( [x] [±] [b] )` atau chip simbol `x`, `y`, `^2`, `+`, `-`, `(`, `)`) sehingga cepat, nyaman satu tangan di HP, dan bebas typo.
  2. **Equivalence Answer Validator:**
     * Menerima bentuk jawaban yang setara secara matematis: misalnya `1/2`, `0.5`, `50%` (sesuai target format), atau urutan faktor komutatif `(x-3)(x+3)` ≡ `(x+3)(x-3)`.
  3. **Progressive "Mental Shortcut" Hint System:**
     * Tombol **Hint (Bertahap 1 → 2)**: Hint 1 memberi petunjuk pola/identitas (mis. *"Pecah menjadi $\frac{1}{k} - \frac{1}{k+1}$"*), Hint 2 menampilkan langkah reduksi penuh (*telescoping cancellation*) setelah menjawab.
  4. **Adaptive Tiering & Fluency Breakdown:**
     * Naik tier otomatis jika akurasi ≥ 85% & waktu respons memenuhi target *fluency*; turun/ulang pola jika akurasi < 60%.
     * Layar analitik menampilkan **Mastery per Modul (6 bar/radar)** + rata-rata kecepatan respons.

---

## 4. Functional Requirements (Format EARS — Siap untuk `.kiro/specs/`)

### 4.1 Core Skeleton & PWA Hub
* **REQ-CORE-01:** WHEN a plugin implementing `MarrowAppPlugin` is registered in the Hub, THE SYSTEM SHALL mount its theme, drill modes, session engine, and isolated storage namespace without modifying any file in `src/core/`.
* **REQ-CORE-02:** WHEN a user completes a drill item, THE SYSTEM SHALL update the item/skill mastery state using response correctness, response latency, and hint usage, and persist the updated state to local IndexedDB within 100ms.
* **REQ-CORE-03:** WHEN a user selects *Weakness Hunter* mode, THE SYSTEM SHALL prioritize items or skill nodes with the lowest mastery confidence or highest recent error rate.
* **REQ-PWA-01:** WHEN the PWA Hub is opened offline after initial visit, THE SYSTEM SHALL run both LingoBlitz and MentalPulse (including all 7 language decks and 6 math generators) with zero network requests.
* **REQ-PWA-02:** WHEN rendered on mobile viewports (360px–430px), THE SYSTEM SHALL keep all primary controls within thumb-reachable areas with minimum 44×44px tap targets and zero horizontal scroll.

### 4.2 LingoBlitz (App 1)
* **REQ-LB-01:** WHEN a user selects one or more of the 7 supported languages (EN, ES, FR, DE, JA, KO, ZH), THE SYSTEM SHALL compose a drill queue across the selected languages and active topic packs.
* **REQ-LB-02:** WHEN a card in Japanese, Korean, or Mandarin reaches high mastery confidence and Auto-Fade Scaffolding is enabled, THE SYSTEM SHALL hide its romanization/pinyin by default until tapped.
* **REQ-LB-03:** WHEN a user triggers audio playback on a card, THE SYSTEM SHALL synthesize speech in the card's BCP-47 locale at the selected speed (0.75× or 1.0×) via Web Speech API, or gracefully indicate unavailability if unsupported.
* **REQ-LB-04:** WHEN a Sentence Cloze / Word-Chip drill is active, THE SYSTEM SHALL allow assembling answers via single-tap word chips and provide immediate token-level feedback.

### 4.3 MentalPulse (App 2)
* **REQ-MP-01:** WHEN a MentalPulse session requests an item for any of the 6 modules (Arithmetic, Exponents, Fractions/Decimals/Percents, Special Algebraic Factoring, Number/Telescoping Series, Factorials), THE SYSTEM SHALL procedurally generate a deterministic-seeded problem calibrated to the user's current module tier (1–5) along with its progressive mental-shortcut hints.
* **REQ-MP-02:** WHEN answering any MentalPulse problem on mobile, THE SYSTEM SHALL render a context-aware custom keypad (numeric/fraction/percent or algebraic expression/slot pad) without invoking the native OS keyboard.
* **REQ-MP-03:** WHEN validating an algebraic or fractional answer, THE SYSTEM SHALL evaluate mathematical equivalence (e.g., simplified fractions, commutative factors `(a+b)(a-b)` ≡ `(a-b)(a+b)`) rather than naive string matching.
* **REQ-MP-04:** WHEN a user maintains ≥85% accuracy within the fluency time target across a skill window, THE SYSTEM SHALL promote the module to the next tier and record the milestone.

---

## 5. Strategi Scope Solo (Supaya Kompleks tapi Tetap Selesai Tepat Waktu)

Agar ambisi fitur tinggi tapi eksekusi solo tetap bersih dan tidak macet:
* **Data 7 Bahasa (*LingoBlitz*):** Fokus pada **kualitas kurasi** (mis. 25–35 item terstruktur + kalimat cloze + catatan grammar per bahasa = ~200+ item total yang rapi, akurat, dan siap demo untuk semua 7 bahasa), dengan skema JSON/TS yang sangat mudah ditambah.
* **6 Modul Matematika (*MentalPulse*):** Karena **prosedural**, 1 generator bersih per modul menghasilkan ribuan variasi soal tak terbatas + unit test otomatis untuk memastikan tidak ada soal rusak/jawaban salah!
* **Rendering Matematika:** Pakai *lightweight clean math formatter* (Unicode superscripts/subscripts + komponen pecahan bertumpuk CSS/Tailwind + simbol $\sum$) agar 100% ringan di HP tanpa beban bundle besar.

---

## 6. Rencana Artefak `.kiro/` (Skor Maksimal Penjurian Kiro)

| File `.kiro/` | Peran |
| :--- | :--- |
| `.kiro/steering/product.md` | Visi MarrowLearn, 7 bahasa LingoBlitz, 6 modul MentalPulse, target Skeleton Crew. |
| `.kiro/steering/tech.md` | TS strict, React + Vite + Tailwind CSS + `vite-plugin-pwa`, IndexedDB, Web Speech, no-backend. |
| `.kiro/steering/structure.md` | Boundary ketat: `src/core/` vs `src/apps/lingoblitz/` vs `src/apps/mentalpulse/` vs `src/hub/`. |
| `.kiro/specs/core-engine/` | `requirements.md`, `design.md`, `tasks.md` untuk Skeleton Core & Plugin Contract. |
| `.kiro/specs/lingoblitz/` | `requirements.md`, `design.md`, `tasks.md` untuk 7-language multi-modal app. |
| `.kiro/specs/mentalpulse/` | `requirements.md`, `design.md`, `tasks.md` untuk 6-module procedural math app + equivalence validator. |
| `.kiro/hooks/` | 1) Auto-typecheck & unit test generator saat file `src/core/` atau `generators/` disimpan; 2) Boundary check memastikan `src/core/` tidak pernah meng-import `src/apps/`. |

---

## 7. Status & Langkah Berikutnya
PRD v2 ini sudah mengunci:
* Nama: **MarrowLearn** (*LingoBlitz* + *MentalPulse*)
* Stack: **TypeScript + React + Vite + Tailwind CSS**
* Bentuk Demo: **1 Mobile-First PWA Hub** (offline-first)

**Tahap 2: Prototipe** siap dimulai — di tahap ini kita bisa langsung mendesain:
1. **Struktur UI/UX Mobile (Wireframe & Screen Flow)** untuk Hub, *LingoBlitz* (4 mode + 7 bahasa), dan *MentalPulse* (6 modul + smart keypad), **plus**
2. **Kontrak TypeScript Core (`types.ts` / arsitektur plugin)** sebelum kita kunci menjadi **Template (Tahap 3)** dan **Implementasi (Tahap 4)**.
