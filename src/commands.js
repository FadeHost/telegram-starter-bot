
import { InlineKeyboard } from "grammy"
import { readFile, writeFile } from "node:fs/promises"

const ADMIN_ID = 6853868001

const WALLETS = {
  trx: "TY82m8V13p216g6KFWN6cagqKpko98bKFS",
  usdt: "0xd8F0B7E7B4D6B881a9198B509eEa12ED0ebb6BA4",
}

const DATA_FILE = new URL("../wallet-data.json", import.meta.url)
const sessions = new Map()

let db
try {
  db = JSON.parse(await readFile(DATA_FILE, "utf8"))
} catch {
  db = { users: {}, deposits: [], exchanges: [], history: [], nextId: 1 }
}

async function save() {
  await writeFile(DATA_FILE, JSON.stringify(db, null, 2))
}

function user(id) {
  const key = String(id)
  if (!db.users[key]) db.users[key] = { balance: 0 }
  return db.users[key]
}

function menu() {
  return new InlineKeyboard()
    .text("💱 تبدیل به ووچر", "exchange").row()
    .text("👛 کیف پول", "wallet").row()
    .text("📜 تاریخچه تراکنش‌ها", "history")
}

function walletMenu() {
  return new InlineKeyboard()
    .text("➕ شارژ با TRX", "deposit_trx").row()
    .text("➕ شارژ با USDT", "deposit_usdt").row()
    .text("🔙 بازگشت", "home")
}

async function notifyAdmin(bot, message) {
  try {
    await bot.api.sendMessage(ADMIN_ID, message)
  } catch (e) {
    console.error("Admin notification failed:", e.message)
  }
}

export function registerCommands(bot) {
  bot.command("start", async (ctx) => {
    user(ctx.from.id)
    await save()
    await ctx.reply(
      `سلام ${ctx.from.first_name} 🌹\nبه ربات تبدیل ووچر خوش آمدی.`,
      { reply_markup: menu() }
    )
  })

  bot.command("help", (ctx) =>
    ctx.reply("برای استفاده از ربات از دکمه‌های منوی اصلی استفاده کن.")
  )

  bot.command("admin", async (ctx) => {
    if (ctx.from.id !== ADMIN_ID) return
    await ctx.reply(
      "پنل مدیریت:\n" +
      "/approve ID AMOUNT — تأیید شارژ و تعیین مبلغ تومان\n" +
      "/reject ID — رد شارژ\n" +
      "/deliver ID CODE — تحویل کد ووچر\n" +
      "/refund ID — بازگرداندن مبلغ درخواست تبدیل"
    )
  })

  bot.callbackQuery("home", async (ctx) => {
    await ctx.answerCallbackQuery()
    await ctx.editMessageText("منوی اصلی ربات:", { reply_markup: menu() })
  })

  bot.callbackQuery("wallet", async (ctx) => {
    await ctx.answerCallbackQuery()
    const balance = user(ctx.from.id).balance
    await ctx.editMessageText(
      `👛 کیف پول شما\n\nموجودی: ${balance.toLocaleString("en-US")} تومان\n\nبرای شارژ انتخاب کن:`,
      { reply_markup: walletMenu() }
    )
  })

  bot.callbackQuery("history", async (ctx) => {
    await ctx.answerCallbackQuery()
    const items = db.history.filter(x => x.userId === ctx.from.id).slice(-10).reverse()
    const result = items.length
      ? items.map(x => `${x.date}\n${x.text}`).join("\n\n")
      : "هنوز تراکنشی ثبت نکرده‌ای."
    await ctx.reply(`📜 تاریخچه تراکنش‌ها:\n\n${result}`, {
      reply_markup: new InlineKeyboard().text("🔙 منوی اصلی", "home")
    })
  })

  bot.callbackQuery("exchange", async (ctx) => {
    await ctx.answerCallbackQuery()
    const balance = user(ctx.from.id).balance

    if (balance < 100000) {
      return ctx.reply(
        `موجودی شما کمتر از ۱۰۰ هزار تومان است.\nموجودی فعلی: ${balance.toLocaleString("en-US")} تومان\n\nابتدا کیف پول خود را شارژ کن.`,
        { reply_markup: walletMenu() }
      )
    }

    sessions.set(ctx.from.id, { step: "exchange_amount" })
    await ctx.reply(`موجودی شما: ${balance.toLocaleString("en-US")} تومان\n\nمبلغ موردنظر برای تبدیل را به تومان وارد کن:`)
  })

  bot.callbackQuery(["deposit_trx", "deposit_usdt"], async (ctx) => {
    await ctx.answerCallbackQuery()
    const method = ctx.callbackQuery.data === "deposit_trx" ? "TRX" : "USDT"
    sessions.set(ctx.from.id, { step: "deposit_amount", method })

    if (method === "TRX") {
      await ctx.reply(
        `شبکه: TRON (TRC20)\nحداقل واریز: 2 TRX\n\nآدرس کیف پول:\n${WALLETS.trx}\n\nمبلغی که می‌خواهی واریز کنی را وارد کن:`
      )
    } else {
      await ctx.reply(
        `شبکه: BEP20\nحداقل واریز: 0.5 USDT\n\nآدرس کیف پول:\n${WALLETS.usdt}\n\nمبلغی که می‌خواهی واریز کنی را وارد کن:`
      )
    }
  })

  bot.command("approve", async (ctx) => {
    if (ctx.from.id !== ADMIN_ID) return
    const [, id, amount] = ctx.message.text.trim().split(/\s+/)
    const deposit = db.deposits.find(x => x.id === Number(id) && x.status === "pending")
    const toman = Number(amount)

    if (!deposit || !Number.isFinite(toman) || toman <= 0) {
      return ctx.reply("فرمت صحیح:\n/approve ID AMOUNT")
    }

    user(deposit.userId).balance += toman
    deposit.status = "approved"
    deposit.toman = toman

    db.history.push({
      userId: deposit.userId,
      date: new Date().toLocaleString("fa-IR"),
      text: `شارژ کیف پول: ${toman.toLocaleString("en-US")} تومان`
    })

    await save()
    await ctx.reply("شارژ تأیید شد و موجودی کاربر افزایش یافت.")
    await bot.api.sendMessage(
      deposit.userId,
      `✅ شارژ شما تأیید شد.\nمبلغ افزوده‌شده: ${toman.toLocaleString("en-US")} تومان`
    )
  })

  bot.command("reject", async (ctx) => {
    if (ctx.from.id !== ADMIN_ID) return
    const id = Number(ctx.message.text.trim().split(/\s+/)[1])
    const deposit = db.deposits.find(x => x.id === id && x.status === "pending")
    if (!deposit) return ctx.reply("درخواست شارژ پیدا نشد.")

    deposit.status = "rejected"
    await save()
    await ctx.reply("درخواست رد شد.")
    await bot.api.sendMessage(deposit.userId, "❌ درخواست شارژ شما رد شد.")
  })

  bot.command("deliver", async (ctx) => {
    if (ctx.from.id !== ADMIN_ID) return
    const parts = ctx.message.text.trim().split(/\s+/)
    const id = Number(parts[1])
    const code = parts.slice(2).join(" ")
    const exchange = db.exchanges.find(x => x.id === id && x.status === "pending")

    if (!exchange || !code) {
      return ctx.reply("فرمت صحیح:\n/deliver ID VOUCHER_CODE")
    }

    exchange.status = "delivered"
    exchange.code = code
    await save()
    await ctx.reply("کد ووچر ارسال شد.")
    await bot.api.sendMessage(
      exchange.userId,
      `🎉 درخواست تبدیل شما انجام شد.\n\nکد ووچر:\n${code}`
    )
  })

  bot.command("refund", async (ctx) => {
    if (ctx.from.id !== ADMIN_ID) return
    const id = Number(ctx.message.text.trim().split(/\s+/)[1])
    const exchange = db.exchanges.find(x => x.id === id && x.status === "pending")
    if (!exchange) return ctx.reply("درخواست تبدیل پیدا نشد.")

    user(exchange.userId).balance += exchange.amount
    exchange.status = "refunded"
    await save()
    await ctx.reply("مبلغ به کیف پول کاربر برگشت داده شد.")
    await bot.api.sendMessage(exchange.userId, "مبلغ درخواست تبدیل به کیف پول شما برگشت داده شد.")
  })

  bot.on("message:text", async (ctx) => {
    if (ctx.from.id === ADMIN_ID && ctx.message.text.startsWith("/")) return

    const session = sessions.get(ctx.from.id)
    if (!session) return

    const value = ctx.message.text.trim()

    if (session.step === "deposit_amount") {
      const amount = Number(value.replace(",", "."))
      const minimum = session.method === "TRX" ? 2 : 0.5

      if (!Number.isFinite(amount) || amount < minimum) {
        return ctx.reply(`مبلغ معتبر نیست. حداقل واریز ${minimum} ${session.method} است.`)
      }

      sessions.set(ctx.from.id, { ...session, step: "deposit_txid", amount })
      return ctx.reply("حالا شناسه تراکنش (TXID) را ارسال کن:")
    }

    if (session.step === "deposit_txid") {
      const deposit = {
        id: db.nextId++,
        userId: ctx.from.id,
        method: session.method,
        amount: session.amount,
        txid: value,
        status: "pending"
      }

      db.deposits.push(deposit)
      await save()
      sessions.delete(ctx.from.id)

      await ctx.reply(`درخواست شارژ شما ثبت شد.\nشماره درخواست: ${deposit.id}\nپس از بررسی دستی، نتیجه اعلام می‌شود.`)

      await notifyAdmin(bot,
        `📥 درخواست شارژ جدید\nشماره: ${deposit.id}\nکاربر: ${ctx.from.id}\nروش: ${deposit.method}\nمبلغ: ${deposit.amount}\nTXID: ${deposit.txid}\n\nبرای تأیید:\n/approve ${deposit.id} مبلغ_تومان\nبرای رد:\n/reject ${deposit.id}`
      )
      return
    }

    if (session.step === "exchange_amount") {
      const amount = Number(value.replace(/,/g, ""))
      const account = user(ctx.from.id)

      if (!Number.isInteger(amount) || amount < 100000) {
        return ctx.reply("مبلغ باید عدد صحیح و حداقل ۱۰۰ هزار تومان باشد.")
      }

      if (amount > account.balance) {
        return ctx.reply(`موجودی کافی نیست. موجودی شما: ${account.balance.toLocaleString("en-US")} تومان`)
      }

      account.balance -= amount
      const exchange = {
        id: db.nextId++,
        userId: ctx.from.id,
        amount,
        status: "pending"
      }

      db.exchanges.push(exchange)
      db.history.push({
        userId: ctx.from.id,
        date: new Date().toLocaleString("fa-IR"),
        text: `ثبت درخواست تبدیل: ${amount.toLocaleString("en-US")} تومان`
      })

      await save()
      sessions.delete(ctx.from.id)

      await ctx.reply(`درخواست تبدیل ثبت شد.\nشماره درخواست: ${exchange.id}\nکد ووچر پس از بررسی توسط ادمین ارسال می‌شود.`)

      await notifyAdmin(bot,
        `💱 درخواست تبدیل جدید\nشماره: ${exchange.id}\nکاربر: ${ctx.from.id}\nمبلغ: ${amount.toLocaleString("en-US")} تومان\n\nبرای تحویل:\n/deliver ${exchange.id} کد_ووچر\nبرای برگشت وجه:\n/refund ${exchange.id}`
      )
    }
  })
          }
