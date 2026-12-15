import fs from "node:fs";
import path from "node:path";
import { InlineKeyboard, Keyboard } from "grammy";
import {
  isMenungguInputSumare,
  batalkanSesiSumare,
  mulaiMenuKangSumare,
  prosesInputKangSumare,
} from "./mumule.js";
import * as modKalender from "./kalender.js";
import * as modPawukon from "./pawukon.js";
import * as modTumbukWuku from "./tumbuk-wuku.js";
import * as modWatak from "./watak.js";
import * as modWatak1 from "./watak1.js";
import {
  hitungDariEkspresi,
  formatHasilKalkulator,
} from "./kalkulator.js";
import {
  parseInputWuku,
  cariTanggalHariPertamaWukuTerdekat,
} from "./pencarian-wuku.js";
import {
  parseInputTahunWindu,
  cariTanggalTahunWinduTerdekat,
} from "./cari-tahun.js";
import { parseInputKurup } from "./cari-kurup.js";
import {
  parseInputTahunWuku as parseInputTahunWukuEmpat,
  cariTanggalBerdasarkanTahunWuku,
} from "./tahun-wuku.js";

const STATUS_FILE = path.resolve("status_kiriman.json");
const BOT_SUDAH_DIDAFTARKAN = new WeakSet();
const PROSES_SEDANG_BERJALAN = new Map();
const PESAN_PETUNJUK_PENCARIAN = new Map();
const SESI_TUMBUK_WUKU = new Map();
const PROSES_TOMBOL_TUMBUK = new Set();
const TOMBOL_AWAL_TUMBUK_SUDAH_DIPAKAI = new Set();
const MAKS_TOMBOL_AWAL_TUMBUK = 2000;
const STATUS_TOMBOL_WATAK = new Map();
const PROSES_TOMBOL_WATAK = new Set();
const MAKS_STATUS_TOMBOL_WATAK = 2000;
const BATAS_PECAH_WATAK = 4000;

const MENU_UTAMA = {
  titiMangsa: "📅 Ŧiti Måṅså",
  titiKalaMangsa: "🔎 Ŧiti Kålå Måṅså",
  mumuleKangSumare: "📚 Mumulé Kaᶇ Sumaré",
  pitulungan: "ℹ️ Pituluṅan",
};

const BULAN_JAWA_NUMERIK = [
  "sura", "sapar", "mulud", "bakdamulud", "jumadilawal", "jumadilakir",
  "rejeb", "ruwah", "pasa", "sawal", "dulkangidah", "besar",
];

const BULAN_HIJRIYAH_NUMERIK = [
  "muharram", "safar", "rabiulawal", "rabiulakhir", "jumadilawal", "jumadilakhir",
  "rajab", "syaban", "ramadan", "syawal", "zulkaidah", "zulhijah",
];

const PESAN_TITI_KALA_MANGSA = [
  "tulis ŧiti måṅså kaᶇ dikaᶉṣakaké kaṇṭi bĕnĕᶉ miturut almanak kaᶇ dipiliꞕ.",
  "<b>masèhi</b> <b><i>1/1/1</i></b> utåwå <b><i>1/1/0001</i></b>",
  "<b>jåwå</b> <b><i>1.1.1</i></b> utåwå <b><i>1.1.0001</i></b>",
  "<b>hijriyaꞕ</b> <b><i>1-1-1-</i></b> utåwå <b><i>1-1-0001</i></b>",
].join("\n");

function muatPetaStatus() {
  try {
    if (!fs.existsSync(STATUS_FILE)) return {};
    const mentah = fs.readFileSync(STATUS_FILE, "utf8");
    const parsed = JSON.parse(mentah);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function simpanPetaStatus(peta) {
  try {
    fs.writeFileSync(STATUS_FILE, JSON.stringify(peta, null, 2), "utf8");
  } catch {}
}

function ambilStatusKiriman(userId) {
  if (!userId) return "suwuᶇ";
  const peta = muatPetaStatus();
  return peta[String(userId)] === "sĕdyå" ? "sĕdyå" : "suwuᶇ";
}

function ubahStatusKiriman(userId) {
  const sekarang = ambilStatusKiriman(userId);
  const berikutnya = sekarang === "sĕdyå" ? "suwuᶇ" : "sĕdyå";
  if (userId) {
    const peta = muatPetaStatus();
    peta[String(userId)] = berikutnya;
    simpanPetaStatus(peta);
  }
  return berikutnya;
}

function catatTombolAwalTumbuk(kunciTombol) {
  if (!kunciTombol) return;
  if (TOMBOL_AWAL_TUMBUK_SUDAH_DIPAKAI.size >= MAKS_TOMBOL_AWAL_TUMBUK) {
    const kunciTerlama = TOMBOL_AWAL_TUMBUK_SUDAH_DIPAKAI.values().next().value;
    if (kunciTerlama !== undefined) {
      TOMBOL_AWAL_TUMBUK_SUDAH_DIPAKAI.delete(kunciTerlama);
    }
  }
  TOMBOL_AWAL_TUMBUK_SUDAH_DIPAKAI.add(kunciTombol);
}

function simpanStatusTombolWatak(kunciPesan, tahap) {
  if (!kunciPesan) return;
  if (STATUS_TOMBOL_WATAK.has(kunciPesan)) {
    STATUS_TOMBOL_WATAK.delete(kunciPesan);
  } else if (STATUS_TOMBOL_WATAK.size >= MAKS_STATUS_TOMBOL_WATAK) {
    const kunciTerlama = STATUS_TOMBOL_WATAK.keys().next().value;
    if (kunciTerlama !== undefined) {
      STATUS_TOMBOL_WATAK.delete(kunciTerlama);
    }
  }
  STATUS_TOMBOL_WATAK.set(kunciPesan, tahap);
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function rapikanTagHtmlDasar(html) {
  let teks = String(html ?? "").replace(/\\n/g, "\n");
  const tagDiizinkan = new Set(["b", "i", "u", "s", "code", "pre"]);
  teks = teks.replace(
    /<(\/?)([a-zA-Z0-9]+)([^>]*)>/g,
    (penuh, garisMiring, namaTag, atribut) => {
      const tagKecil = String(namaTag).toLowerCase();
      if (!tagDiizinkan.has(tagKecil)) {
        return escapeHtml(penuh);
      }
      if (garisMiring) {
        if (String(atribut ?? "").trim() !== "") {
          return escapeHtml(penuh);
        }
        return `</${tagKecil}>`;
      }
      return `<${tagKecil}${atribut ?? ""}>`;
    },
  );
  teks = teks.replace(
    /<(?!(?:\/?(?:b|i|u|s|code|pre)(?:[\s>]|$)))/gi,
    "&lt;",
  );
  teks = teks.replace(
    /(?<!<\/?(?:b|i|u|s|code|pre)[^>]{0,100})>/gi,
    "&gt;",
  );
  return teks;
}

function seimbangkanTagHtmlPotongan(daftarPotongan) {
  const tumpukanAktif = [];
  const hasil = [];
  for (const potonganAwal of daftarPotongan) {
    let teks = rapikanTagHtmlDasar(potonganAwal);
    const awalanBuka = tumpukanAktif.map((tag) => `<${tag}>`).join("");
    if (awalanBuka) {
      teks = `${awalanBuka}${teks}`;
    }
    const tumpukanLokal = [...tumpukanAktif];
    const pencocokTag = /<(\/?)(b|i|u|s|code|pre)(?:\s[^>]*)?>/gi;
    let cocok;
    while ((cocok = pencocokTag.exec(teks)) !== null) {
      const adalahPenutup = Boolean(cocok[1]);
      const namaTag = cocok[2].toLowerCase();
      if (!adalahPenutup) {
        tumpukanLokal.push(namaTag);
      } else {
        const idx = tumpukanLokal.lastIndexOf(namaTag);
        if (idx !== -1) {
          tumpukanLokal.splice(idx, 1);
        }
      }
    }
    if (tumpukanLokal.length > 0) {
      const akhiranTutup = [...tumpukanLokal]
        .reverse()
        .map((tag) => `</${tag}>`)
        .join("");
      teks = `${teks}${akhiranTutup}`;
    }
    hasil.push(teks);
    tumpukanAktif.length = 0;
    tumpukanAktif.push(...tumpukanLokal);
  }
  return hasil;
}

function htmlKeTeksPolos(html) {
  return String(html ?? "")
    .replace(/\\n/g, "\n")
    .replace(/<\s*br\s*\/?\s*>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function keyboardMenuUtama() {
  return new Keyboard()
    .text(MENU_UTAMA.titiMangsa)
    .text(MENU_UTAMA.titiKalaMangsa)
    .row()
    .text(MENU_UTAMA.mumuleKangSumare)
    .text(MENU_UTAMA.pitulungan)
    .resized()
    .persistent();
}

function inlineTombolPenanggalan(tahapWatak = 0) {
  const kb = new InlineKeyboard()
    .text("Pawukon", "pawukon")
    .text("Tumbuk Wuku", "tumbuk_wuku");
  if (tahapWatak === 0) {
    kb.row().text("watak kalahiran", "watak:kelahiran");
  } else if (tahapWatak === 1) {
    kb.row().text("watak kålå måṅså", "watak:mangsa");
  }
  return kb;
}

function inlineTombolPawukonSaja() {
  return new InlineKeyboard()
    .text("Pawukon", "pawukon")
    .text("Tumbuk Wuku", "tumbuk_wuku");
}

function inlineTombolPitulungan(statusAktif) {
  const labelTombol = statusAktif === "sĕdyå" ? "sĕdyå" : "suwuᶇ";
  return new InlineKeyboard().text(labelTombol, "toggle_kiriman_harian");
}

function inlineTombolHalamanTumbuk(callbackData, halaman) {
  if (!callbackData) return undefined;
  const label = {
    1: "Tumbuk Måsåwuku",
    2: "Tumbuk Wuku",
    3: "Tumbuk Agĕᶇ / Tumbuk Windu",
  }[halaman];
  if (!label) return undefined;
  return new InlineKeyboard().text(label, callbackData);
}

function susunPesanPitulungan(statusAktif) {
  const labelStatus = statusAktif === "sĕdyå" ? "sĕdyå" : "suwuᶇ";
  return [
    "<b>ALMANAK JAWA</b>",
    "ṅĕmot panaṅgalan jåwå pĕpak lan wuku saᶉŧå tumbuk wuku.",
    "ugå ṅĕmot panaṅgalan hijriyaꞕ astronomi lan aritmatis kaṇṭi patitis.",
    "almanak iku uga dijaṅkĕpi panaṅgalan çåkå jåwå lan sapĕpakiᶇ pétuṅané.",
    "",
    'yèn ṅaᶉṣakaké iᶇ sabĕn iᶇ ŧiti måṅså kaᶇ wus tinamtokaké supåyå pikantuk pépéṅĕt såkå almanak iki bab panaṅgalan padinan kaᶇ ajĕg, biså kapiliꞕ kaṇṭi ṅĕtĕpaké iᶉ peraṅan "<b><i>sĕdyå</i></b>", sawĕnèꞕ yĕn ora kĕpeṅin nåmpå pépéṅĕt mahu, biså nĕtĕpake iᶉ pilihan "<b><i>suwuᶇ</i></b>".',
    "",
    `<b>Kiriman padinan</b> : <b><i>${escapeHtml(labelStatus)}</i></b>`,
  ].join("\n");
}

function pecahPesan(teks, batas = BATAS_PECAH_WATAK) {
  const s = String(teks ?? "")
    .replace(/\\n/g, "\n")
    .replace(/\r\n/g, "\n")
    .trim();
  if (!s) return [];
  if (s.length <= batas) return [s];
  const blokList = s.split("\n\n");
  const chunks = [];
  let current = "";
  for (const blok of blokList) {
    const candidate = current ? `${current}\n\n${blok}` : blok;
    if (candidate.length <= batas) {
      current = candidate;
    } else {
      if (current) chunks.push(current);
      if (blok.length <= batas) {
        current = blok;
      } else {
        let lineChunk = "";
        for (const line of blok.split("\n")) {
          const lineCandidate = lineChunk ? `${lineChunk}\n${line}` : line;
          if (lineCandidate.length > batas && lineChunk) {
            chunks.push(lineChunk);
            lineChunk = line;
          } else {
            lineChunk = lineCandidate;
          }
        }
        current = lineChunk;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks.length ? chunks : [s.slice(0, batas)];
}

async function kirimPotonganDenganFallbackHtml(
  ctx,
  potonganMentah,
  replyMarkup = undefined,
) {
  const potonganHtml = seimbangkanTagHtmlPotongan(potonganMentah);
  const total = potonganHtml.length;
  let pesanTerakhir = null;
  let adaPotonganGagal = false;
  for (let i = 0; i < total; i++) {
    const extraMarkup = i === total - 1 && replyMarkup ? { reply_markup: replyMarkup } : {};
    const teksKirimHtml = total === 1 ? potonganHtml[i] : `<b>[${i + 1}/${total}]</b>\n${potonganHtml[i]}`;
    try {
      pesanTerakhir = await ctx.reply(teksKirimHtml, {
        parse_mode: "HTML",
        ...extraMarkup,
      });
    } catch (errHtml) {
      adaPotonganGagal = true;
      console.warn(
        `Potongan ${i + 1}/${total} gagal di mode HTML, mencoba teks polos:`,
        errHtml?.description ?? errHtml?.message ?? errHtml,
      );
      const polos = htmlKeTeksPolos(potonganMentah[i]);
      if (!polos) {
        throw errHtml;
      }
      const teksKirimPolos = total === 1 ? polos : `[${i + 1}/${total}]\n${polos}`;
      pesanTerakhir = await ctx.reply(teksKirimPolos, extraMarkup);
    }
  }
  return { pesanTerakhir, adaPotonganGagal };
}

async function kirimPesanTerpecah(
  ctx,
  teks,
  replyMarkup = undefined,
  batas = BATAS_PECAH_WATAK,
) {
  const potonganMentah = pecahPesan(teks, batas);
  if (potonganMentah.length === 0) return null;
  const { pesanTerakhir } = await kirimPotonganDenganFallbackHtml(
    ctx,
    potonganMentah,
    replyMarkup,
  );
  return pesanTerakhir;
}

function ambilTanggalAwalDariCallback(callbackData) {
  const bagian = String(callbackData ?? "")
    .trim()
    .split(":");
  if (bagian.length >= 5 && bagian[0] === "tw") {
    const tgl = Number(bagian[2]);
    const bln = Number(bagian[3]);
    const thn = Number(bagian[4]);
    if (
      Number.isInteger(tgl) &&
      Number.isInteger(bln) &&
      Number.isInteger(thn)
    ) {
      return `${tgl}_${bln}_${thn}`;
    }
  }
  if (bagian.length === 6) {
    return bagian[5].replace(/_/g, " ");
  }
  return null;
}

function kunciSesiTumbuk(chatId, tanggalAwal) {
  return `${chatId}:${tanggalAwal}`;
}

function markupKosong() {
  return { inline_keyboard: [] };
}

async function jawabCallbackAman(ctx, opsi = undefined) {
  try {
    if (opsi) {
      await ctx.answerCallbackQuery(opsi);
    } else {
      await ctx.answerCallbackQuery();
    }
    return true;
  } catch (error) {
    console.warn(
      "Callback Telegram tidak dapat dijawab; proses tetap dilanjutkan:",
      error?.description ?? error?.message ?? error,
    );
    return false;
  }
}

async function kirimHasilTumbukWuku(ctx, hasil) {
  if (!hasil || typeof hasil !== "object") {
    return ctx.reply("Hasil Tumbuk Wuku tidak dapat dibaca.");
  }
  const teks = String(hasil.teks ?? "");
  if (!teks) {
    return ctx.reply("Hasil Tumbuk Wuku kosong.");
  }
  const keyboard = inlineTombolHalamanTumbuk(
    hasil.callbackData,
    hasil.halaman,
  );
  const potonganMentah = pecahPesan(teks, BATAS_PECAH_WATAK);
  const { pesanTerakhir } = await kirimPotonganDenganFallbackHtml(
    ctx,
    potonganMentah,
    keyboard,
  );
  const chatId = ctx.chat?.id;
  const tanggalAwal = hasil.callbackData ? ambilTanggalAwalDariCallback(hasil.callbackData) : null;
  if (
    hasil.callbackData &&
    hasil.halaman >= 1 &&
    hasil.halaman <= 3 &&
    chatId !== undefined &&
    tanggalAwal &&
    pesanTerakhir?.message_id
  ) {
    const kunci = kunciSesiTumbuk(chatId, tanggalAwal);
    SESI_TUMBUK_WUKU.set(kunci, {
      halamanBerikutnya: hasil.halaman + 1,
      messageId: pesanTerakhir.message_id,
      sedangDiproses: false,
      diperbaruiPada: Date.now(),
    });
  }
  return pesanTerakhir;
}

function simpanPesanPetunjuk(chatId, messageId) {
  if (chatId === undefined || chatId === null || !messageId) {
    return;
  }
  let daftar = PESAN_PETUNJUK_PENCARIAN.get(chatId);
  if (!daftar) {
    daftar = new Set();
    PESAN_PETUNJUK_PENCARIAN.set(chatId, daftar);
  }
  daftar.add(messageId);
}

async function hapusPesanPetunjuk(ctx) {
  const chatId = ctx?.chat?.id;
  if (chatId === undefined || chatId === null) return;
  const daftar = PESAN_PETUNJUK_PENCARIAN.get(chatId);
  if (!daftar || daftar.size === 0) return;
  PESAN_PETUNJUK_PENCARIAN.delete(chatId);
  for (const messageId of daftar) {
    try {
      await ctx.api.deleteMessage(chatId, messageId);
    } catch (error) {
      console.warn(
        `Tidak dapat menghapus pesan petunjuk ${messageId}:`,
        error?.description ?? error?.message ?? error,
      );
    }
  }
}

function teksDiagnostik(nilai) {
  try {
    return JSON.stringify(nilai, null, 2) ?? String(nilai);
  } catch {
    return String(nilai);
  }
}

function normalisasiNamaDiagnostik(teks) {
  return String(teks ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

async function jalankanDiagnostikTumbukWuku() {
  const hasil = [];
  hasil.push("<b>DIAGNOSTIK TUMBUK WUKU</b>");
  hasil.push("\n<b>1. PEMERIKSAAN MODUL UTAMA</b>");
  hasil.push("Import tumbuk-wuku.js: BERHASIL");
  hasil.push("tampilTumbukWuku: " + typeof modTumbukWuku.tampilTumbukWuku);
  hasil.push("\n<b>2. PEMERIKSAAN KALENDER.JS</b>");
  hasil.push("Import kalender.js: BERHASIL");
  const fungsiWajib = [
    "DAFTAR_TAB",
    "muatSatuTabKeCache",
    "tanggalKeHariSejak0001",
    "hitungDinoPasaranSiklus35",
  ];
  for (const nama of fungsiWajib) {
    hasil.push(`${nama}: ${typeof modKalender[nama]}`);
  }
  if (
    typeof modKalender.tanggalKeHariSejak0001 !== "function" ||
    typeof modKalender.hitungDinoPasaranSiklus35 !== "function"
  ) {
    hasil.push("\nFungsi kalender yang diperlukan tidak tersedia.");
    return hasil.join("\n");
  }
  hasil.push("\n<b>3. PEMERIKSAAN HARI-PASARAN</b>");
  const indeksHari = modKalender.tanggalKeHariSejak0001(2027, 7, 8);
  hasil.push("Tanggal uji: 8 Juli 2027");
  hasil.push("Indeks hari: " + indeksHari);
  try {
    const hp = modKalender.hitungDinoPasaranSiklus35(indeksHari);
    hasil.push("Hasil fungsi:");
    hasil.push(`<pre>${escapeHtml(teksDiagnostik(hp))}</pre>`);
    hasil.push("Properti teks: " + escapeHtml(teksDiagnostik(hp?.teks)));
    hasil.push("Properti hari: " + escapeHtml(teksDiagnostik(hp?.hari)));
    hasil.push("Properti pasaran: " + escapeHtml(teksDiagnostik(hp?.pasaran)));
  } catch (error) {
    hasil.push("Perhitungan hari-pasaran GAGAL:");
    hasil.push(escapeHtml(error?.stack ?? error));
  }
  hasil.push("\n<b>4. PEMERIKSAAN DATA GOOGLE SHEETS</b>");
  try {
    const daftarTab = modKalender.DAFTAR_TAB;
    if (!Array.isArray(daftarTab)) {
      hasil.push("DAFTAR_TAB bukan array.");
      return hasil.join("\n");
    }
    hasil.push("Jumlah tab terdaftar: " + daftarTab.length);
    const info = daftarTab.find(
      (item) => indeksHari >= item.indeksAwal && indeksHari <= item.indeksAkhir,
    );
    if (!info) {
      hasil.push("Tab tanggal 8 Juli 2027 tidak ditemukan.");
      return hasil.join("\n");
    }
    hasil.push("Tab: " + escapeHtml(info.tab));
    hasil.push("Spreadsheet: " + escapeHtml(info.spreadsheetId));
    const data = await modKalender.muatSatuTabKeCache(
      info.spreadsheetId,
      info.tab,
    );
    hasil.push("Berhasil: " + data?.berhasil);
    hasil.push("Kosong: " + data?.kosong);
    hasil.push("Diagnostik: " + escapeHtml(data?.diagnostik ?? ""));
    hasil.push("Jumlah baris: " + (data?.rows?.length ?? "tidak tersedia"));
    hasil.push("\n<b>HEADER</b>");
    hasil.push(`<pre>${escapeHtml(teksDiagnostik(data?.header))}</pre>`);
    hasil.push("\n<b>STRUKTUR KOLOM</b>");
    hasil.push(`<pre>${escapeHtml(teksDiagnostik(data?.kolom))}</pre>`);
    const header = data?.header ?? [];
    const indeksWuku = header.findIndex(
      (nama) => normalisasiNamaDiagnostik(nama) === "wuku",
    );
    hasil.push("Indeks kolom Wuku: " + indeksWuku);
    if (indeksWuku >= 0 && Array.isArray(data?.rows)) {
      hasil.push("\n<b>CONTOH DATA KOLOM WUKU</b>");
      const indeksMasehi = data.kolom?.masehi?.[0];
      const indeksJawa = data.kolom?.jawa?.[0];
      for (let i = 0; i < Math.min(10, data.rows.length); i++) {
        const row = data.rows[i];
        hasil.push(
          `Baris ${i + 1}: ` +
            `Masehi=${escapeHtml(row?.[indeksMasehi] ?? "")}; ` +
            `Jawa=${escapeHtml(row?.[indeksJawa] ?? "")}; ` +
            `Wuku=${escapeHtml(row?.[indeksWuku] ?? "")}`,
        );
      }
    }
  } catch (error) {
    hasil.push("Pemeriksaan Google Sheets GAGAL:");
    hasil.push(escapeHtml(error?.stack ?? error));
  }
  hasil.push("\n<b>PEMERIKSAAN SELESAI</b>");
  return hasil.join("\n");
}

function bersihkanInputMentah(teks) {
  return String(teks ?? "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[\u2212\u2012\u2013\u2014]/g, "-")
    .trim();
}

function normalisasiInputTanggal(teks) {
  const input = bersihkanInputMentah(teks);
  if (!input) return null;
  if (/^\d{1,2}\/\d{1,2}\/-?\d{1,6}$/.test(input)) {
    return input;
  }
  const jawa = input.match(/^(\d{1,2})\.(\d{1,2})\.(-?\d{1,6})$/);
  if (jawa) {
    const tanggal = Number(jawa[1]);
    const bulan = Number(jawa[2]);
    const tahun = jawa[3];
    if (tanggal < 1 || bulan < 1 || bulan > 12) {
      return null;
    }
    return `${tanggal}.${BULAN_JAWA_NUMERIK[bulan - 1]}.${tahun}`;
  }
  const hijriyah = input.match(/^(\d{1,2})-(\d{1,2})-(-?\d{1,6})-?$/);
  if (hijriyah) {
    const tanggal = Number(hijriyah[1]);
    const bulan = Number(hijriyah[2]);
    const tahun = hijriyah[3];
    if (tanggal < 1 || bulan < 1 || bulan > 12) {
      return null;
    }
    return `${tanggal}-${BULAN_HIJRIYAH_NUMERIK[bulan - 1]}-${tahun}`;
  }
  return input;
}

function periksaApakahInputTanggal(teks) {
  const input = bersihkanInputMentah(teks);
  if (!input) return null;
  const polaMasehi = /^\d{1,2}\/\d{1,2}\/-?\d{1,6}$/;
  const polaJawa = /^\d{1,2}\.\d{1,2}\.-?\d{1,6}$/;
  const polaHijriyah = /^\d{1,2}-\d{1,2}--?\d{1,6}-?$/;
  if (
    polaMasehi.test(input) ||
    polaJawa.test(input) ||
    polaHijriyah.test(input)
  ) {
    return normalisasiInputTanggal(input);
  }
  if (
    typeof modKalender?.parseInputTitiMangsa === "function" &&
    modKalender.parseInputTitiMangsa(input)
  ) {
    return input;
  }
  return null;
}

function inputKalenderDariHasilKalkulator(hasil) {
  if (!hasil?.hasil) return null;
  if (hasil.sistem === "Masehi") {
    return `${hasil.hasil.tanggal}/${hasil.hasil.bulan}/${hasil.hasil.tahun}`;
  }
  return hasil.hasil.teks;
}

export function registerCommands(bot) {
  if (BOT_SUDAH_DIDAFTARKAN.has(bot)) {
    console.warn(
      "Commands sudah terdaftar pada bot ini. Pendaftaran dilewati.",
    );
    return;
  }
  BOT_SUDAH_DIDAFTARKAN.add(bot);

  bot.command("start", (ctx) => {
    batalkanSesiSumare(ctx.chat?.id);
    return ctx.reply("Sugĕᶇ rawuꞕ iᶇ Almanak Jawa.", {
      reply_markup: keyboardMenuUtama(),
    });
  });

  bot.hears(MENU_UTAMA.titiMangsa, async (ctx) => {
    batalkanSesiSumare(ctx.chat?.id);
    if (typeof modKalender?.tampilTitiMangsa === "function") {
      await modKalender.tampilTitiMangsa(ctx, inlineTombolPenanggalan(0));
      return;
    }
    return ctx.reply("Modul kalender duruᶇ kaatur.", {
      reply_markup: keyboardMenuUtama(),
    });
  });

  bot.hears(MENU_UTAMA.titiKalaMangsa, async (ctx) => {
    batalkanSesiSumare(ctx.chat?.id);
    const pesan = await ctx.reply(PESAN_TITI_KALA_MANGSA, {
      parse_mode: "HTML",
      reply_markup: keyboardMenuUtama(),
    });
    simpanPesanPetunjuk(ctx.chat?.id, pesan?.message_id);
  });

  bot.hears(MENU_UTAMA.mumuleKangSumare, async (ctx) => {
    await mulaiMenuKangSumare(ctx);
  });

  bot.hears(MENU_UTAMA.pitulungan, (ctx) => {
    batalkanSesiSumare(ctx.chat?.id);
    const statusAktif = ambilStatusKiriman(ctx.from?.id);
    return ctx.reply(susunPesanPitulungan(statusAktif), {
      parse_mode: "HTML",
      reply_markup: inlineTombolPitulungan(statusAktif),
    });
  });

  bot.command("help", (ctx) => {
    batalkanSesiSumare(ctx.chat?.id);
    const statusAktif = ambilStatusKiriman(ctx.from?.id);
    return ctx.reply(susunPesanPitulungan(statusAktif), {
      parse_mode: "HTML",
      reply_markup: inlineTombolPitulungan(statusAktif),
    });
  });

  bot.command("ping", (ctx) =>
    ctx.reply("pong", { reply_markup: keyboardMenuUtama() }),
  );

  bot.command("id", (ctx) =>
    ctx.reply(
      `Chat id: ${ctx.chat.id}\nYour id: ${ctx.from?.id ?? "unknown"}`,
      { reply_markup: keyboardMenuUtama() },
    ),
  );

  bot.command("diagnostik_tumbuk_wuku", async (ctx) => {
    await ctx.reply("Sedang memeriksa modul Tumbuk Wuku. Mohon tunggu...");
    try {
      const hasil = await jalankanDiagnostikTumbukWuku();
      return kirimPesanTerpecah(ctx, hasil);
    } catch (error) {
      console.error("Kesalahan diagnostik Tumbuk Wuku:", error);
      return ctx.reply(
        "Diagnostik gagal dijalankan:\n" +
          `<pre>${escapeHtml(error?.stack ?? error)}</pre>`,
        { parse_mode: "HTML" },
      );
    }
  });

  bot.callbackQuery("toggle_kiriman_harian", async (ctx) => {
    const statusBaru = ubahStatusKiriman(ctx.from?.id);
    await ctx.answerCallbackQuery({
      text: statusBaru === "sĕdyå" ? "Kiriman padinan: sĕdyå" : "Kiriman padinan: suwuᶇ",
    });
    try {
      await ctx.editMessageText(susunPesanPitulungan(statusBaru), {
        parse_mode: "HTML",
        reply_markup: inlineTombolPitulungan(statusBaru),
      });
    } catch {
      await ctx.reply(susunPesanPitulungan(statusBaru), {
        parse_mode: "HTML",
        reply_markup: inlineTombolPitulungan(statusBaru),
      });
    }
  });

  bot.callbackQuery("pawukon", async (ctx) => {
    await jawabCallbackAman(ctx);
    if (typeof modPawukon?.tampilPawukon === "function") {
      const hasil = await modPawukon.tampilPawukon(ctx);
      if (hasil) {
        return kirimPesanTerpecah(ctx, hasil, undefined);
      }
    }
    return ctx.reply("Modul pawukon duruᶇ kaatur.");
  });

  bot.callbackQuery("tumbuk_wuku", async (ctx) => {
    await jawabCallbackAman(ctx);
    const chatId = ctx.chat?.id;
    const messageId = ctx.callbackQuery?.message?.message_id;
    const kunciTombol =
      chatId !== undefined && messageId
        ? `${chatId}:${messageId}`
        : String(ctx.callbackQuery?.id ?? "");
    if (TOMBOL_AWAL_TUMBUK_SUDAH_DIPAKAI.has(kunciTombol)) {
      await jawabCallbackAman(ctx, {
        text: "Pencarian dari tombol ini sudah dijalankan.",
      });
      return;
    }
    if (PROSES_TOMBOL_TUMBUK.has(kunciTombol)) {
      return;
    }
    PROSES_TOMBOL_TUMBUK.add(kunciTombol);
    try {
      if (typeof modTumbukWuku?.tampilTumbukWuku !== "function") {
        await ctx.reply(
          "Fungsi Tumbuk Wuku tidak ditemukan di dalam modul.",
        );
        return;
      }
      const hasil = await modTumbukWuku.tampilTumbukWuku(ctx);
      if (!hasil || typeof hasil !== "object") {
        await ctx.reply(
          "Tumbuk Wuku tidak menghasilkan data yang dapat dibaca.",
        );
        return;
      }
      await kirimHasilTumbukWuku(ctx, hasil);
      catatTombolAwalTumbuk(kunciTombol);
    } catch (error) {
      console.error("KESALAHAN FATAL TOMBOL TUMBUK WUKU:", error);
      try {
        await ctx.reply(
          "Tumbuk Wuku mengalami kesalahan saat diproses.\n\n" +
            `<pre>${escapeHtml(error?.stack ?? error?.message ?? error)}</pre>`,
          { parse_mode: "HTML" },
        );
      } catch (errorKirim) {
        console.error(
          "Pesan kesalahan Tumbuk Wuku juga gagal dikirim:",
          errorKirim,
        );
      }
    } finally {
      PROSES_TOMBOL_TUMBUK.delete(kunciTombol);
    }
  });

  bot.callbackQuery(/^tw:/, async (ctx) => {
    const callbackData = String(ctx.callbackQuery?.data ?? "");
    const bagian = callbackData.trim().split(":");
    const halaman = Number(bagian[1]);
    const tanggalAwal = ambilTanggalAwalDariCallback(callbackData);
    const chatId = ctx.chat?.id;
    const messageId = ctx.callbackQuery?.message?.message_id;
    if (
      bagian.length < 5 ||
      bagian[0] !== "tw" ||
      !Number.isInteger(halaman) ||
      halaman < 2 ||
      halaman > 4 ||
      !tanggalAwal ||
      chatId === undefined ||
      !messageId
    ) {
      await jawabCallbackAman(ctx);
      return;
    }
    const kunci = kunciSesiTumbuk(chatId, tanggalAwal);
    const sesi = SESI_TUMBUK_WUKU.get(kunci);
    if (
      !sesi ||
      sesi.halamanBerikutnya !== halaman ||
      sesi.messageId !== messageId ||
      sesi.sedangDiproses
    ) {
      await jawabCallbackAman(ctx);
      return;
    }
    const kunciProses = `${chatId}:${messageId}:${callbackData}`;
    if (PROSES_TOMBOL_TUMBUK.has(kunciProses)) {
      await jawabCallbackAman(ctx);
      return;
    }
    PROSES_TOMBOL_TUMBUK.add(kunciProses);
    sesi.sedangDiproses = true;
    try {
      await jawabCallbackAman(ctx);
      try {
        await ctx.editMessageReplyMarkup({ reply_markup: markupKosong() });
      } catch (error) {
        console.warn(
          "Tombol halaman lama tidak dapat dihapus:",
          error?.description ?? error?.message ?? error,
        );
      }
      if (typeof modTumbukWuku?.tampilTumbukWuku !== "function") {
        SESI_TUMBUK_WUKU.delete(kunci);
        await ctx.reply(
          "Fungsi Tumbuk Wuku tidak ditemukan di dalam modul.",
        );
        return;
      }
      const hasil = await modTumbukWuku.tampilTumbukWuku(ctx);
      if (!hasil || hasil.halaman !== halaman) {
        SESI_TUMBUK_WUKU.delete(kunci);
        if (hasil?.teks) {
          await kirimPesanTerpecah(ctx, hasil.teks, undefined);
        } else {
          await ctx.reply("Hasil halaman Tumbuk Wuku tidak sesuai.");
        }
        return;
      }
      await kirimHasilTumbukWuku(ctx, hasil);
      if (!hasil.callbackData) {
        SESI_TUMBUK_WUKU.delete(kunci);
      }
    } catch (error) {
      console.error("Kesalahan halaman Tumbuk Wuku:", error);
      SESI_TUMBUK_WUKU.delete(kunci);
      try {
        await ctx.reply(
          "Halaman Tumbuk Wuku mengalami kesalahan.\n\n" +
            `<pre>${escapeHtml(error?.stack ?? error?.message ?? error)}</pre>`,
          { parse_mode: "HTML" },
        );
      } catch (errorKirim) {
        console.error(
          "Pesan kesalahan halaman Tumbuk Wuku juga gagal dikirim:",
          errorKirim,
        );
      }
    } finally {
      PROSES_TOMBOL_TUMBUK.delete(kunciProses);
    }
  });

  bot.callbackQuery(/^watak(?::(kelahiran|mangsa))?$/, async (ctx) => {
    const chatId = ctx.chat?.id ?? ctx.callbackQuery?.message?.chat?.id;
    const messageId = ctx.callbackQuery?.message?.message_id;
    const kunciPesan =
      chatId !== undefined && messageId !== undefined
        ? `${chatId}:${messageId}`
        : String(ctx.callbackQuery?.id ?? "");
    const tahapSaatIni = STATUS_TOMBOL_WATAK.get(kunciPesan) ?? 0;
    if (tahapSaatIni >= 2) {
      await jawabCallbackAman(ctx);
      return;
    }
    if (PROSES_TOMBOL_WATAK.has(kunciPesan)) {
      await jawabCallbackAman(ctx);
      return;
    }
    PROSES_TOMBOL_WATAK.add(kunciPesan);
    let teksWatak = "Modul watak duruᶇ kaatur.";
    try {
      await jawabCallbackAman(ctx);
      const teksSumber =
        ctx.callbackQuery?.message?.text ??
        ctx.callbackQuery?.message?.caption ??
        ctx.callbackQuery?.message?.reply_to_message?.text ??
        ctx.callbackQuery?.message?.reply_to_message?.caption ??
        "";
      if (
        chatId !== undefined &&
        teksSumber &&
        typeof modWatak1?.catatDataPawukon === "function"
      ) {
        modWatak1.catatDataPawukon(chatId, teksSumber);
      }
      const dataCallback = String(ctx.callbackQuery?.data ?? "");
      const jenisDiminta =
        dataCallback === "watak:mangsa" || tahapSaatIni === 1
          ? "mangsa"
          : "kelahiran";
      const tahapBerikutnya = jenisDiminta === "kelahiran" ? 1 : 2;
      let hasil = null;
      if (jenisDiminta === "kelahiran") {
        if (typeof modWatak?.tampilWatakKelahiran === "function") {
          hasil = await modWatak.tampilWatakKelahiran(ctx);
        } else if (typeof modWatak?.tampilWatak === "function") {
          hasil = await modWatak.tampilWatak(ctx, "kelahiran");
        }
      } else {
        if (typeof modWatak1?.tampilWatakMangsa === "function") {
          hasil = await modWatak1.tampilWatakMangsa(ctx);
        } else if (typeof modWatak1?.tampilWatak === "function") {
          hasil = await modWatak1.tampilWatak(ctx, "mangsa");
        } else if (typeof modWatak?.tampilWatakMangsa === "function") {
          hasil = await modWatak.tampilWatakMangsa(ctx);
        } else if (typeof modWatak?.tampilWatak === "function") {
          hasil = await modWatak.tampilWatak(ctx, "mangsa");
        }
      }
      teksWatak = hasil
        ? String(hasil).replace(/\\n/g, "\n")
        : "Modul watak duruᶇ kaatur.";
      try {
        await ctx.editMessageReplyMarkup({
          reply_markup:
            tahapBerikutnya === 1
              ? inlineTombolPenanggalan(1)
              : inlineTombolPawukonSaja(),
        });
      } catch {}
      simpanStatusTombolWatak(kunciPesan, tahapBerikutnya);
      await kirimPesanTerpecah(ctx, teksWatak, undefined, BATAS_PECAH_WATAK);
    } catch (error) {
      console.error("Kesalahan tombol Watak:", error);
      const cadanganPolos = htmlKeTeksPolos(teksWatak);
      if (cadanganPolos) {
        try {
          const potonganPolos = pecahPesan(cadanganPolos, BATAS_PECAH_WATAK);
          for (let i = 0; i < potonganPolos.length; i++) {
            const teksKirimPolos =
              potonganPolos.length === 1
                ? potonganPolos[i]
                : `[${i + 1}/${potonganPolos.length}]\n${potonganPolos[i]}`;
            await ctx.reply(teksKirimPolos);
          }
          return;
        } catch (errPolos) {
          console.error("Gagal mengirim cadangan teks polos Watak:", errPolos);
        }
      }
      await ctx.reply("Wewatakan manggihi gangguan nalikå dipun-waos.");
    } finally {
      PROSES_TOMBOL_WATAK.delete(kunciPesan);
    }
  });

  bot.on("message:text", async (ctx) => {
    const teks = ctx.message.text ?? "";
    if (teks.startsWith("/")) return;
    const chatId = ctx.chat?.id;
    if (
      chatId !== undefined &&
      typeof modWatak1?.catatDataPawukon === "function"
    ) {
      modWatak1.catatDataPawukon(chatId, teks);
    }

    if (isMenungguInputSumare(chatId)) {
      const kunciSumare = `sumare:${chatId}:${teks.trim()}`;
      if (PROSES_SEDANG_BERJALAN.has(kunciSumare)) {
        return;
      }
      PROSES_SEDANG_BERJALAN.set(kunciSumare, true);
      try {
        await prosesInputKangSumare(teks, ctx, keyboardMenuUtama());
      } catch (error) {
        console.error("Kesalahan Mumulé Kaᶇ Sumaré:", error);
        await ctx.reply(
          "Pétangan Mumulé Kaᶇ Sumaré manggihi gangguan. Manggå dipun-cobi malih.",
        );
      } finally {
        PROSES_SEDANG_BERJALAN.delete(kunciSumare);
      }
      return;
    }

    if (typeof modKalender?.prosesInputKalender !== "function") {
      return;
    }

    // Kalkulator geser hari (+/- N hari) untuk Masehi, Jawa, & Hijriah
    const bersihKalkulator = bersihkanInputMentah(teks);
    if (/[+-]\s*\d+\s*$/.test(bersihKalkulator)) {
      const kunciKalkulator = `${ctx.chat.id}:kalkulator:${bersihKalkulator}`;
      if (PROSES_SEDANG_BERJALAN.has(kunciKalkulator)) {
        return;
      }
      PROSES_SEDANG_BERJALAN.set(kunciKalkulator, true);
      try {
        const hasilKalkulator = hitungDariEkspresi(bersihKalkulator);
        if (hasilKalkulator) {
          await ctx.reply(formatHasilKalkulator(hasilKalkulator), {
            parse_mode: "HTML",
          });
          const inputHasil = inputKalenderDariHasilKalkulator(hasilKalkulator);
          if (inputHasil) {
            await modKalender.prosesInputKalender(
              inputHasil,
              ctx,
              inlineTombolPenanggalan(0),
            );
          }
          return;
        }
      } catch (error) {
        console.error("Kesalahan kalkulator tanggal:", error);
        await ctx.reply(
          "Perhitungan tanggal mengalami gangguan.\n" +
            `Keterangan: ${escapeHtml(String(error?.message ?? error))}`,
          { parse_mode: "HTML" },
        );
        return;
      } finally {
        PROSES_SEDANG_BERJALAN.delete(kunciKalkulator);
        await hapusPesanPetunjuk(ctx);
      }
    }

    const inputTanggal = periksaApakahInputTanggal(teks);
    if (inputTanggal) {
      const kunci = `${ctx.chat.id}:${inputTanggal}`;
      if (PROSES_SEDANG_BERJALAN.has(kunci)) {
        return;
      }
      PROSES_SEDANG_BERJALAN.set(kunci, true);
      try {
        await modKalender.prosesInputKalender(
          inputTanggal,
          ctx,
          inlineTombolPenanggalan(0),
        );
      } catch (error) {
        console.error("Kesalahan pencarian kalender:", error);
        await ctx.reply(
          "Pencarian tanggal mengalami gangguan. Silakan coba kembali.",
        );
      } finally {
        PROSES_SEDANG_BERJALAN.delete(kunci);
        await hapusPesanPetunjuk(ctx);
      }
      return;
    }

    const infoWuku = parseInputWuku(teks);
    if (infoWuku) {
      const kunciWuku = `${ctx.chat.id}:wuku:${infoWuku.nomor}`;
      if (PROSES_SEDANG_BERJALAN.has(kunciWuku)) {
        return;
      }
      PROSES_SEDANG_BERJALAN.set(kunciWuku, true);
      try {
        const hasilWuku = await cariTanggalHariPertamaWukuTerdekat(
          infoWuku,
          modKalender,
        );
        if (!hasilWuku?.teksTanggalMasehi) {
          await ctx.reply(
            "Tanggal hari pertama wuku tersebut belum dapat dihitung.",
          );
          return;
        }
        await modKalender.prosesInputKalender(
          hasilWuku.teksTanggalMasehi,
          ctx,
          inlineTombolPenanggalan(0),
        );
      } catch (error) {
        console.error("Kesalahan pencarian wuku:", error);
        await ctx.reply(
          "Pencarian wuku mengalami gangguan. Silakan coba kembali.",
        );
      } finally {
        PROSES_SEDANG_BERJALAN.delete(kunciWuku);
        await hapusPesanPetunjuk(ctx);
      }
      return;
    }

    const infoTahunWindu = parseInputTahunWindu(teks);
    if (infoTahunWindu) {
      const kunciTahun = `${ctx.chat.id}:windu:${infoTahunWindu.urutan}`;
      if (PROSES_SEDANG_BERJALAN.has(kunciTahun)) {
        return;
      }
      PROSES_SEDANG_BERJALAN.set(kunciTahun, true);
      try {
        const hasilTahun = await cariTanggalTahunWinduTerdekat(
          infoTahunWindu,
          modKalender,
        );
        if (!hasilTahun?.teksTanggalMasehi) {
          await ctx.reply(
            "Tanggal awal tahun windu tersebut belum dapat dihitung.",
          );
          return;
        }
        await modKalender.prosesInputKalender(
          hasilTahun.teksTanggalMasehi,
          ctx,
          inlineTombolPenanggalan(0),
        );
      } catch (error) {
        console.error("Kesalahan cari tahun windu:", error);
        await ctx.reply(
          "Pencarian tahun windu mengalami gangguan. Silakan coba kembali.",
        );
      } finally {
        PROSES_SEDANG_BERJALAN.delete(kunciTahun);
        await hapusPesanPetunjuk(ctx);
      }
      return;
    }

    const infoKurup = parseInputKurup(teks);
    if (infoKurup) {
      const kunciKurup = `${ctx.chat.id}:kurup:${infoKurup.nomor}`;
      if (PROSES_SEDANG_BERJALAN.has(kunciKurup)) {
        return;
      }
      PROSES_SEDANG_BERJALAN.set(kunciKurup, true);
      try {
        await modKalender.prosesInputKalender(
          infoKurup.inputJawaSatuSura,
          ctx,
          inlineTombolPenanggalan(0),
        );
      } catch (error) {
        console.error("Kesalahan cari kurup:", error);
        await ctx.reply(
          "Pencarian kurup mengalami gangguan. Silakan coba kembali.",
        );
      } finally {
        PROSES_SEDANG_BERJALAN.delete(kunciKurup);
        await hapusPesanPetunjuk(ctx);
      }
      return;
    }

    const infoTahunWukuEmpat = parseInputTahunWukuEmpat(teks);
    if (infoTahunWukuEmpat) {
      const kunciThnWuku = `${ctx.chat.id}:thnwuku:${infoTahunWukuEmpat.kunci}`;
      if (PROSES_SEDANG_BERJALAN.has(kunciThnWuku)) {
        return;
      }
      PROSES_SEDANG_BERJALAN.set(kunciThnWuku, true);
      try {
        const hasilThnWuku = await cariTanggalBerdasarkanTahunWuku(infoTahunWukuEmpat);
        if (!hasilThnWuku?.ditemukan) {
          await ctx.reply(
            `Data untuk Tahun Wuku <b>${escapeHtml(infoTahunWukuEmpat.kunci)}</b> tidak ditemukan.`,
            { parse_mode: "HTML" },
          );
          return;
        }
        if (!hasilThnWuku.teksTanggalMasehi) {
          await ctx.reply(
            `Tahun Wuku <b>${escapeHtml(infoTahunWukuEmpat.kunci)}</b> ditemukan (tab ${escapeHtml(hasilThnWuku.tab)}, baris ${hasilThnWuku.nomorBarisData}), tetapi tanggal Masehi pada baris tersebut belum dapat dibaca.`,
            { parse_mode: "HTML" },
          );
          return;
        }
        await modKalender.prosesInputKalender(
          hasilThnWuku.teksTanggalMasehi,
          ctx,
          inlineTombolPenanggalan(0),
        );
      } catch (error) {
        console.error("Kesalahan pencarian Tahun Wuku:", error);
        await ctx.reply(
          "Pencarian Tahun Wuku mengalami gangguan. Silakan coba kembali.",
        );
      } finally {
        PROSES_SEDANG_BERJALAN.delete(kunciThnWuku);
        await hapusPesanPetunjuk(ctx);
      }
    }
  });
}
