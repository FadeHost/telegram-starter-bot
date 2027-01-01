
import { InlineKeyboard } from "grammy"
import { readFile, writeFile } from "node:fs/promises"

const ADMIN = 8105385652
const FILE = new URL("./products.json", import.meta.url)

const categories = [
  "حسابات وخدمات رقمية",
  "شحن جواهر وشدات",
  "ألعاب وتطبيقات واشتراكات",
  "أكواد رقمية",
  "خدمات رقمية أخرى"
]

let products = []
let loaded = false

const steps = new Map()
const carts = new Map()

async function load() {
  if (loaded) return
  try {
    products = JSON.parse(await readFile(FILE, "utf8"))
  } catch {
    products = []
  }
  loaded = true
}

async function save() {
  await writeFile(FILE, JSON.stringify(products, null, 2))
}

function isAdmin(ctx) {
  return ctx.from?.id === ADMIN
}

function menu() {
  return new InlineKeyboard()
    .text("🛍️ المنتجات", "categories").row()
    .text("🛒 سلة المشتريات", "cart").row()
    .text("📦 طلباتي", "myorders").row()
    .text("☎️ الدعم الفني", "support")
}

const orders = new Map()
let orderNumber = 1000

export function registerCommands(bot) {

  bot.command("start", async ctx => {
    await load()
    await ctx.reply(
      "مرحباً بك في VEXO STORE\n\n" +
      "متجرك للمنتجات والخدمات الرقمية.\n" +
      "اختر القسم الذي تريد تصفحه:",
      { reply_markup: menu() }
    )
  })

  bot.command("help", ctx =>
    ctx.reply("أهلاً بك في VEXO STORE.\nاستخدم الأزرار للتصفح والشراء.")
  )

  bot.command("admin", async ctx => {
    if (!isAdmin(ctx)) return ctx.reply("ليس لديك صلاحية.")
    await load()

    const kb = new InlineKeyboard()
      .text("➕ إضافة منتج", "admin_add").row()
      .text("📦 المنتجات", "admin_products").row()
      .text("📋 الطلبات", "admin_orders")

    await ctx.reply("لوحة تحكم VEXO STORE\nأهلاً بك يا مدير المتجر.", {
      reply_markup: kb
    })
  })

  bot.callbackQuery("categories", async ctx => {
    const kb = new InlineKeyboard()
    categories.forEach((c, i) => {
      kb.text(c, `cat:${i}`).row()
    })
    await ctx.answerCallbackQuery()
    await ctx.editMessageText("اختر القسم:", { reply_markup: kb })
  })

  bot.callbackQuery(/^cat:(\d+)$/, async ctx => {
    await load()
    const index = Number(ctx.match[1])
    const list = products.filter(p => p.category === index)
    const kb = new InlineKeyboard()

    if (!list.length) {
      await ctx.answerCallbackQuery()
      return ctx.editMessageText("لا توجد منتجات في هذا القسم حالياً.")
    }

    list.forEach(p => kb.text(p.name, `product:${p.id}`).row())
    kb.text("⬅️ الأقسام", "categories")

    await ctx.answerCallbackQuery()
    await ctx.editMessageText("المنتجات المتاحة:", { reply_markup: kb })
  })

  bot.callbackQuery(/^product:(\d+)$/, async ctx => {
    await load()
    const p = products.find(x => x.id === Number(ctx.match[1]))
    await ctx.answerCallbackQuery()

    if (!p) return ctx.reply("المنتج غير موجود.")

    const text =
      `🛍️ ${p.name}\n\n` +
      `${p.description}\n\n` +
      `💵 الدولار: $${p.usd}\n` +
      `💴 الليرة السورية: ${p.syp}\n`

    const kb = new InlineKeyboard()
      .text("🛒 أضف للسلة", `add:${p.id}`).row()
      .text("⬅️ رجوع", `cat:${p.category}`)

    if (p.photo) {
      await ctx.replyWithPhoto(p.photo, {
        caption: text,
        reply_markup: kb
      })
    } else {
      await ctx.reply(text, { reply_markup: kb })
    }
  })

  bot.callbackQuery(/^add:(\d+)$/, async ctx => {
    const id = Number(ctx.match[1])
    const cart = carts.get(ctx.from.id) || []
    cart.push(id)
    carts.set(ctx.from.id, cart)
    await ctx.answerCallbackQuery({ text: "تمت إضافة المنتج للسلة." })
  })

  bot.callbackQuery("cart", async ctx => {
    await load()
    const cart = carts.get(ctx.from.id) || []

    if (!cart.length) {
      await ctx.answerCallbackQuery()
      return ctx.editMessageText("سلتك فارغة حالياً.")
    }

    const items = cart.map(id => products.find(p => p.id === id)).filter(Boolean)
    const totalUsd = items.reduce((s, p) => s + Number(p.usd), 0)
    const totalSyp = items.reduce((s, p) => s + Number(p.syp), 0)

    const text = items.map(p => `• ${p.name}`).join("\n") +
      `\n\nالمجموع: $${totalUsd}\n${totalSyp} ليرة سورية`

    await ctx.answerCallbackQuery()
    await ctx.editMessageText(text, {
      reply_markup: new InlineKeyboard().text("✅ تأكيد الطلب", "checkout")
    })
  })

  bot.callbackQuery("checkout", async ctx => {
    const cart = carts.get(ctx.from.id) || []
    if (!cart.length) return ctx.answerCallbackQuery({ text: "السلة فارغة." })

    const id = ++orderNumber
    const names = cart.map(pid => products.find(p => p.id === pid)?.name).filter(Boolean)

    orders.set(id, {
      user: ctx.from.id,
      names,
      status: "pending"
    })

    carts.delete(ctx.from.id)

    const kb = new InlineKeyboard()
      .text("✅ قبول", `accept:${id}`)
      .text("❌ رفض", `reject:${id}`)

    await bot.api.sendMessage(
      ADMIN,
      `📦 طلب جديد رقم #${id}\n` +
      `الزبون: ${ctx.from.first_name}\n` +
      `ID: ${ctx.from.id}\n` +
      `المنتجات:\n${names.join("\n")}`,
      { reply_markup: kb }
    )

    await ctx.answerCallbackQuery()
    await ctx.editMessageText("تم إرسال طلبك للإدارة. انتظر تأكيد الطلب.")
  })

  bot.callbackQuery("admin_add", async ctx => {
    if (!isAdmin(ctx)) return ctx.answerCallbackQuery()
    steps.set(ctx.from.id, { step: "category" })

    const kb = new InlineKeyboard()
    categories.forEach((c, i) => kb.text(c, `newcat:${i}`).row())

    await ctx.answerCallbackQuery()
    await ctx.reply("اختر قسم المنتج:", { reply_markup: kb })
  })

  bot.callbackQuery(/^newcat:(\d+)$/, async ctx => {
    if (!isAdmin(ctx)) return ctx.answerCallbackQuery()
    steps.set(ctx.from.id, {
      step: "name",
      category: Number(ctx.match[1])
    })
    await ctx.answerCallbackQuery()
    await ctx.reply("أرسل اسم المنتج:")
  })

  bot.callbackQuery("admin_products", async ctx => {
    if (!isAdmin(ctx)) return ctx.answerCallbackQuery()
    await load()
    if (!products.length) {
      return ctx.answerCallbackQuery({ text: "لا توجد منتجات." })
    }
    const kb = new InlineKeyboard()
    products.forEach(p => kb.text("🗑️ " + p.name, `delete:${p.id}`).row())
    await ctx.answerCallbackQuery()
    await ctx.reply("اضغط على المنتج لحذفه:", { reply_markup: kb })
  })

  bot.callbackQuery(/^delete:(\d+)$/, async ctx => {
    if (!isAdmin(ctx)) return ctx.answerCallbackQuery()
    const id = Number(ctx.match[1])
    products = products.filter(p => p.id !== id)
    await save()
    await ctx.answerCallbackQuery({ text: "تم حذف المنتج." })
    await ctx.editMessageText("تم حذف المنتج بنجاح.")
  })

  bot.callbackQuery("admin_orders", async ctx => {
    if (!isAdmin(ctx)) return ctx.answerCallbackQuery()
    if (!orders.size) return ctx.answerCallbackQuery({ text: "لا توجد طلبات حالياً." })

    await ctx.answerCallbackQuery()
    for (const [id, o] of orders) {
      await ctx.reply(`#${id}\n${o.names.join("\n")}\nالحالة: ${o.status}`)
    }
  })

  bot.callbackQuery(/^accept:(\d+)$/, async ctx => {
    if (!isAdmin(ctx)) return ctx.answerCallbackQuery()
    const id = Number(ctx.match[1])
    const o = orders.get(id)
    if (!o) return ctx.answerCallbackQuery({ text: "الطلب غير موجود." })
    o.status = "accepted"
    await bot.api.sendMessage(o.user, `تم قبول طلبك رقم #${id}. تواصل مع الإدارة لإكمال الطلب.`)
    await ctx.answerCallbackQuery({ text: "تم قبول الطلب." })
    await ctx.editMessageText(`تم قبول الطلب #${id}.`)
  })

  bot.callbackQuery(/^reject:(\d+)$/, async ctx => {
    if (!isAdmin(ctx)) return ctx.answerCallbackQuery()
    const id = Number(ctx.match[1])
    const o = orders.get(id)
    if (!o) return ctx.answerCallbackQuery({ text: "الطلب غير موجود." })
    o.status = "rejected"
    await bot.api.sendMessage(o.user, `نعتذر، تم رفض طلبك رقم #${id}.`)
    await ctx.answerCallbackQuery({ text: "تم رفض الطلب." })
    await ctx.editMessageText(`تم رفض الطلب #${id}.`)
  })

  bot.callbackQuery("myorders", async ctx => {
    const mine = [...orders.entries()].filter(([id, o]) => o.user === ctx.from.id)
    await ctx.answerCallbackQuery()
    if (!mine.length) return ctx.reply("ليس لديك طلبات حتى الآن.")
    await ctx.reply(mine.map(([id, o]) => `#${id}: ${o.status}`).join("\n"))
  })

  bot.callbackQuery("support", async ctx => {
    await ctx.answerCallbackQuery()
    await ctx.reply("للتواصل مع إدارة المتجر، أرسل رسالة إلى المسؤول.")
  })

  bot.on("message", async ctx => {
    if (!isAdmin(ctx)) return
    const state = steps.get(ctx.from.id)
    if (!state) return

    if (state.step === "photo") {
      if (ctx.message.photo) {
        state.photo = ctx.message.photo.at(-1).file_id
      } else if (ctx.message.text !== "/skip") {
        return ctx.reply("أرسل صورة المنتج أو اكتب /skip.")
      }

      products.push({
        id: Date.now(),
        category: state.category,
        name: state.name,
        description: state.description,
        usd: state.usd,
        syp: state.syp,
        photo: state.photo || null
      })

      await save()
      steps.delete(ctx.from.id)
      return ctx.reply("✅ تمت إضافة المنتج إلى VEXO STORE.")
    }

    if (!ctx.message.text) return
    const value = ctx.message.text.trim()

    if (state.step === "name") {
      state.name = value
      state.step = "description"
      return ctx.reply("أرسل وصف المنتج:")
    }

    if (state.step === "description") {
      state.description = value
      state.step = "usd"
      return ctx.reply("أرسل السعر بالدولار:")
    }

    if (state.step === "usd") {
      if (!Number.isFinite(Number(value)) || Number(value) < 0)
        return ctx.reply("أرسل رقماً صحيحاً.")
      state.usd = value
      state.step = "syp"
      return ctx.reply("أرسل السعر بالليرة السورية:")
    }

    if (state.step === "syp") {
      if (!Number.isFinite(Number(value)) || Number(value) < 0)
        return ctx.reply("أرسل رقماً صحيحاً.")
      state.syp = value
      state.step = "photo"
      return ctx.reply("أرسل صورة المنتج، أو /skip بدون صورة:")
    }
  })
}
