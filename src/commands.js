// NexusClient Telegram bot для FadeHost (Node.js / grammY).
// ПОЛНОСТЬЮ заменяет шаблонный файл с export function registerCommands(bot).
// Дополнительные npm-пакеты не нужны: только grammy из шаблона + встроенные модули Node.
// Данные (ключи, платежи) хранятся в JSON: /data/nexus-data.json на FadeHost
// (или в текущей папке, если /data недоступна; путь можно задать в DATA_FILE).

import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { InlineKeyboard } from "grammy"

// --------------------------------------------------------------------------- //
// Настройки
// --------------------------------------------------------------------------- //

const ADMIN_ID = Number(process.env.ADMIN_ID || 7506477840)
const SUPPORT_USERNAME = String(process.env.SUPPORT_USERNAME || "Faner1488").replace(/^@/, "")
// Цена в звёздах: на сервере можно задать PRICE=15. Сейчас по умолчанию 1 — тестовая.
const PRICE = Number.parseInt(process.env.PRICE || "1", 10) || 1
const CURRENCY = "XTR"
const PAYLOAD_PREFIX = "nexus_"
const BUY_COOLDOWN_MS = 3000
const KEY_RE = /^[A-Za-z0-9]{7}-[A-Za-z0-9]{8}$/

// Демо-ключи (использованный в тесте NX7K2A9-4fH8mQ2z сюда не входит).
// Свои ключи можно добавить командой /addkeys или файлом keys.txt рядом с проектом.
const DEMO_KEYS = [
  "NEXUS01-b7Tq3Lm9",
  "RbXk3P1-Zx9cV4nB",
  "Nx9aB2c-Kd7Lm3Pq",
  "Nex7Qw2-8rTs5YhJ",
  "NX4mN8v-2bG6kLpR",
  "NexK5r8-T7yU3wQa",
  "Nx2Bd6F-P9sC4mVx",
  "NX8tY3u-6hJ2kLmN",
  "Nex9Zx4-3cV7bNmQ",
  "NX5pQ7r-8sT2uVwX",
  "Nex3Lm6-9aB4cDeF",
]

const WELCOME = [
  "NexusClient — покупка клиента для Roblox.",
  "Мгновенная выдача ключа после оплаты через Telegram Stars.",
  `Цена: ${PRICE} ⭐`,
].join("\n")

// --------------------------------------------------------------------------- //
// Хранилище (JSON)
// --------------------------------------------------------------------------- //

function resolveDataFile() {
  if (process.env.DATA_FILE) return process.env.DATA_FILE
  try {
    if (fs.existsSync("/data")) {
      fs.accessSync("/data", fs.constants.W_OK)
      return "/data/nexus-data.json"
    }
  } catch {
    // /data недоступна — используем папку проекта
  }
  return path.join(process.cwd(), "nexus-data.json")
}

const DATA_FILE = resolveDataFile()

function loadState() {
  try {
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"))
    if (parsed && Array.isArray(parsed.keys) && Array.isArray(parsed.payments)) {
      return { keys: parsed.keys, payments: parsed.payments }
    }
    console.error("Некорректный формат", DATA_FILE)
  } catch (err) {
    if (err?.code !== "ENOENT") console.error("Не удалось прочитать", DATA_FILE, err)
  }
  return { keys: [], payments: [] }
}

const state = loadState()

function saveState() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true })
  const tmp = `${DATA_FILE}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(state))
  fs.renameSync(tmp, DATA_FILE)
}

function readKeysFromFiles() {
  const result = []
  for (const file of ["/data/keys.txt", path.join(process.cwd(), "keys.txt")]) {
    try {
      if (fs.existsSync(file)) {
        result.push(...fs.readFileSync(file, "utf8").split(/[\s,;]+/))
      }
    } catch (err) {
      console.error("Не удалось прочитать", file, err)
    }
  }
  return result
}

function addKeys(tokens) {
  let added = 0
  let invalid = 0
  let duplicates = 0

  for (const raw of tokens) {
    const key = String(raw).trim()
    if (!key) continue
    if (!KEY_RE.test(key)) {
      invalid++
      continue
    }
    if (state.keys.some((item) => item.key === key)) {
      duplicates++
      continue
    }
    state.keys.push({
      key,
      isUsed: false,
      userId: null,
      username: null,
      chargeId: null,
      purchasedAt: null,
    })
    added++
  }

  if (added > 0) saveState()
  return { added, invalid, duplicates }
}

function seedKeys() {
  const tokens = [...DEMO_KEYS, ...readKeysFromFiles()]
  const { added } = addKeys(tokens)
  if (added === 0 && !fs.existsSync(DATA_FILE)) saveState()
  if (added > 0) console.log(`[nexus] загружено новых ключей: ${added}`)
}

function stock() {
  let free = 0
  for (const item of state.keys) if (!item.isUsed) free++
  const total = state.keys.length
  return { free, sold: total - free, total }
}

// Все функции ниже синхронные: Node выполняет их без переключений,
// поэтому гонка между одновременными платежами исключена.
function assignKey({ userId, username, chargeId, payload, amount, currency }) {
  const existing = state.payments.find((p) => p.chargeId === chargeId)
  if (existing) return { status: "duplicate", key: existing.key }

  const freeKey = state.keys.find((item) => !item.isUsed)
  if (!freeKey) return { status: "no_keys", key: null }

  const now = new Date().toISOString()
  freeKey.isUsed = true
  freeKey.userId = userId
  freeKey.username = username ?? null
  freeKey.chargeId = chargeId
  freeKey.purchasedAt = now

  state.payments.push({
    chargeId,
    userId,
    username: username ?? null,
    payload,
    amount,
    currency,
    key: freeKey.key,
    createdAt: now,
  })
  saveState()
  return { status: "ok", key: freeKey.key }
}

function getUserKeys(userId) {
  return state.keys.filter((item) => item.isUsed && item.userId === userId)
}

// --------------------------------------------------------------------------- //
// Вспомогательные функции
// --------------------------------------------------------------------------- //

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
}

function formatDt(isoValue) {
  if (!isoValue) return "—"
  const d = new Date(isoValue)
  if (Number.isNaN(d.getTime())) return String(isoValue)
  const pad = (n) => String(n).padStart(2, "0")
  return `${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}.${d.getUTCFullYear()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`
}

function mainMenuKb() {
  return new InlineKeyboard()
    .text(`Купить ключ — ${PRICE} ⭐`, "buy_key").row()
    .text("Мои ключи", "my_keys").row()
    .text("Поддержка", "support")
}

function backKb() {
  return new InlineKeyboard().text("Назад", "menu")
}

// --------------------------------------------------------------------------- //
// Обработчики
// --------------------------------------------------------------------------- //

export function registerCommands(bot) {
  seedKeys()

  const lastBuy = new Map()
  const isAdmin = (ctx) => Boolean(ctx.from && ctx.from.id === ADMIN_ID)

  async function editMenu(ctx, text, keyboard) {
    try {
      await ctx.api.raw.editMessageText({
        chat_id: ctx.chat.id,
        message_id: ctx.callbackQuery.message.message_id,
        text,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: keyboard.inline_keyboard },
      })
    } catch (err) {
      const message = String(err?.description || err?.message || err)
      if (!message.includes("message is not modified")) throw err
    }
  }

  // /start — наше приветствие и три inline-кнопки
  bot.command("start", async (ctx) => {
    await ctx.reply(WELCOME, { reply_markup: mainMenuKb() })
  })

  // /stock — только админ
  bot.command("stock", async (ctx) => {
    if (!isAdmin(ctx)) return
    const { free, sold, total } = stock()
    await ctx.reply(
      `📦 Свободно: <b>${free}</b>\n✅ Продано: <b>${sold}</b>\n🗂 Всего: <b>${total}</b>`,
      { parse_mode: "HTML" },
    )
  })

  // /addkeys — только админ: текстом или .txt-документом
  bot.command("addkeys", async (ctx) => {
    if (!isAdmin(ctx)) return
    await handleAddKeys(ctx)
  })

  bot.on("message:document", async (ctx) => {
    if (!isAdmin(ctx)) return
    const caption = ctx.message.caption || ""
    if (!/^\/addkeys(?:@\w+)?(?:\s|$)/.test(caption)) return
    await handleAddKeys(ctx)
  })

  async function handleAddKeys(ctx) {
    const message = ctx.message
    if (!message) return
    let raw = ""

    if (message.document) {
      const filename = (message.document.file_name || "").toLowerCase()
      if (!filename.endsWith(".txt")) {
        await ctx.reply("Пришлите .txt файл с ключами (по одному в строке).")
        return
      }
      try {
        const file = await ctx.api.raw.getFile({ file_id: message.document.file_id })
        const token = process.env.BOT_TOKEN || bot.token
        const response = await fetch(`https://api.telegram.org/file/bot${token}/${file.file_path}`)
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        raw = await response.text()
      } catch (err) {
        console.error("[nexus] не удалось скачать файл с ключами", err)
        await ctx.reply("Не удалось прочитать файл. Попробуйте ещё раз.")
        return
      }
    } else {
      const text = message.text || ""
      const match = text.match(/^\/addkeys(?:@\w+)?(?:\s+([\s\S]+))?$/)
      const rest = match && match[1] ? match[1].trim() : ""
      if (!rest) {
        await ctx.reply(
          "Использование:\n<code>/addkeys КЛЮЧ1 КЛЮЧ2 ...</code>\nили пришлите .txt файл (ключи по одному в строке).",
          { parse_mode: "HTML" },
        )
        return
      }
      raw = rest
    }

    const tokens = raw.split(/[\s,;]+/).filter(Boolean)
    if (tokens.length === 0) {
      await ctx.reply("Не нашёл ни одного ключа.")
      return
    }

    const { added, invalid, duplicates } = addKeys(tokens)
    const { free, sold, total } = stock()
    await ctx.reply(
      `✅ Добавлено: <b>${added}</b>\n` +
        `♻️ Уже были в базе: <b>${duplicates}</b>\n` +
        `⛔ Неверный формат: <b>${invalid}</b>\n\n` +
        `📦 Свободно: <b>${free}</b> · продано: <b>${sold}</b> · всего: <b>${total}</b>`,
      { parse_mode: "HTML" },
    )
  }

  // «Назад» в главное меню
  bot.callbackQuery("menu", async (ctx) => {
    await editMenu(ctx, WELCOME, mainMenuKb())
    await ctx.answerCallbackQuery()
  })

  // «Поддержка»
  bot.callbackQuery("support", async (ctx) => {
    const text =
      "🛟 <b>Поддержка NexusClient</b>\n\n" +
      "По вопросам оплаты, выдачи ключа или работы клиента напишите:\n" +
      `@${escapeHtml(SUPPORT_USERNAME)}`
    await editMenu(ctx, text, backKb())
    await ctx.answerCallbackQuery()
  })

  // «Мои ключи»
  bot.callbackQuery("my_keys", async (ctx) => {
    const rows = getUserKeys(ctx.from.id)
    let text
    if (rows.length === 0) {
      text =
        "🔑 <b>Мои ключи</b>\n\n" +
        "У вас пока нет купленных ключей.\n" +
        "Нажмите «Купить ключ», чтобы приобрести."
    } else {
      const lines = ["🔑 <b>Мои ключи</b>", ""]
      rows.forEach((item, index) => {
        lines.push(`${index + 1}. <code>${escapeHtml(item.key)}</code>`)
        lines.push(`    📅 ${formatDt(item.purchasedAt)}`)
      })
      text = lines.join("\n")
    }
    await editMenu(ctx, text, backKb())
    await ctx.answerCallbackQuery()
  })

  // «Купить ключ»
  bot.callbackQuery("buy_key", async (ctx) => {
    const user = ctx.from
    const now = Date.now()
    if (now - (lastBuy.get(user.id) ?? 0) < BUY_COOLDOWN_MS) {
      await ctx.answerCallbackQuery({
        text: "Слишком часто. Попробуйте через пару секунд.",
        show_alert: true,
      })
      return
    }
    lastBuy.set(user.id, now)

    if (stock().free <= 0) {
      await ctx.answerCallbackQuery({ text: "Ключи временно закончились", show_alert: true })
      return
    }

    const payload = `${PAYLOAD_PREFIX}${user.id}_${crypto.randomUUID().replace(/-/g, "")}`

    try {
      await ctx.api.raw.sendInvoice({
        chat_id: ctx.chat.id,
        title: "Ключ NexusClient",
        description: "Лицензионный ключ NexusClient для Roblox. Выдаётся автоматически после оплаты.",
        payload,
        provider_token: "",
        currency: CURRENCY,
        prices: [{ label: "Ключ NexusClient", amount: PRICE }],
      })
    } catch (err) {
      console.error("[nexus] sendInvoice failed", err)
      await ctx.answerCallbackQuery({
        text: "Не удалось выставить счёт. Попробуйте позже.",
        show_alert: true,
      })
      return
    }

    await ctx.answerCallbackQuery()
  })

  // Проверка перед оплатой
  bot.on("pre_checkout_query", async (ctx) => {
    const q = ctx.preCheckoutQuery
    const payload = q.invoice_payload || ""
    const parts = payload.split("_")
    let error = ""

    if (!(payload.startsWith(PAYLOAD_PREFIX) && parts.length === 3 && /^\d+$/.test(parts[1]))) {
      error = "Некорректный платёж."
    } else if (Number(parts[1]) !== q.from.id) {
      error = "Некорректный платёж."
    } else if (q.currency !== CURRENCY) {
      error = "Неверная валюта платежа."
    } else if (q.total_amount !== PRICE) {
      error = "Неверная сумма платежа."
    } else if (stock().free <= 0) {
      error = "Ключи временно закончились. Попробуйте позже."
    }

    if (error) {
      await ctx.api.raw.answerPreCheckoutQuery({
        pre_checkout_query_id: q.id,
        ok: false,
        error_message: error,
      })
    } else {
      await ctx.api.raw.answerPreCheckoutQuery({ pre_checkout_query_id: q.id, ok: true })
    }
  })

  // Успешная оплата: выдаём ключ либо возвращаем звёзды
  bot.on("message:successful_payment", async (ctx) => {
    const payment = ctx.message.successful_payment
    const user = ctx.from
    console.log(
      `[nexus] successful_payment user=${user.id} amount=${payment.total_amount} ${payment.currency} charge=${payment.telegram_payment_charge_id}`,
    )

    const parts = (payment.invoice_payload || "").split("_")
    const payloadOk =
      parts.length === 3 &&
      parts[0] === PAYLOAD_PREFIX.replace(/_$/, "") &&
      /^\d+$/.test(parts[1]) &&
      Number(parts[1]) === user.id

    if (!payloadOk) {
      await refundWithoutKey(ctx, payment, "payload не совпадает с покупателем")
      return
    }

    const result = assignKey({
      userId: user.id,
      username: user.username,
      chargeId: payment.telegram_payment_charge_id,
      payload: payment.invoice_payload,
      amount: payment.total_amount,
      currency: payment.currency,
    })

    if (result.status === "ok" && result.key) {
      await ctx.reply(
        "✅ <b>Оплата получена!</b>\n\n" +
          "Ваш ключ NexusClient:\n" +
          `<code>${escapeHtml(result.key)}</code>\n\n` +
          "Сохраните ключ — он понадобится для активации клиента.",
        { parse_mode: "HTML" },
      )
      return
    }

    if (result.status === "duplicate" && result.key) {
      await ctx.reply(
        "ℹ️ Этот платёж уже был обработан ранее.\n\n" +
          "Ваш ключ NexusClient:\n" +
          `<code>${escapeHtml(result.key)}</code>`,
        { parse_mode: "HTML" },
      )
      return
    }

    await refundWithoutKey(ctx, payment, "ключи закончились")
  })

  async function refundWithoutKey(ctx, payment, reason) {
    const user = ctx.from
    let refunded = false
    let refundError = ""

    try {
      await ctx.api.raw.refundStarPayment({
        user_id: user.id,
        telegram_payment_charge_id: payment.telegram_payment_charge_id,
      })
      refunded = true
    } catch (err) {
      refundError = String(err?.description || err?.message || err)
      console.error("[nexus] refundStarPayment failed", err)
    }

    try {
      if (refunded) {
        await ctx.reply(
          "⚠️ Оплата получена, но свободные ключи закончились.\n" +
            `${PRICE} ⭐ возвращены вам автоматически.`,
        )
      } else {
        await ctx.reply(
          "⚠️ Оплата получена, но выдать ключ не удалось.\n" +
            `Напишите в поддержку @${escapeHtml(SUPPORT_USERNAME)} и укажите номер платежа:\n` +
            `<code>${escapeHtml(payment.telegram_payment_charge_id)}</code>`,
          { parse_mode: "HTML" },
        )
      }
    } catch (err) {
      console.error("[nexus] не удалось ответить пользователю", err)
    }

    const adminText =
      "⚠️ <b>Проблема с выдачей ключа</b>\n" +
      `Причина: ${escapeHtml(reason)}\n` +
      `Пользователь: <code>${user.id}</code> @${escapeHtml(user.username || "—")}\n` +
      `Сумма: ${payment.total_amount} ${escapeHtml(payment.currency)}\n` +
      `charge_id: <code>${escapeHtml(payment.telegram_payment_charge_id)}</code>\n` +
      `Возврат: ${refunded ? "выполнен" : "ОШИБКА: " + escapeHtml(refundError)}`

    try {
      await ctx.api.raw.sendMessage({
        chat_id: ADMIN_ID,
        text: adminText,
        parse_mode: "HTML",
      })
    } catch (err) {
      console.error("[nexus] не удалось уведомить администратора", err)
    }
  }
}
