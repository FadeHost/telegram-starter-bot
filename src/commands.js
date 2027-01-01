
import { InlineKeyboard } from "grammy"
import fs from "node:fs"

const ADMIN_ID = 8105385652
const FILE = "./products.json"

const categories = [
  "بيع حسابات",
  "شحن جواهر وشدات",
  "ألعاب وتطبيقات ودردشات",
  "أكواد جواهر وشدات",
  "أرقام افتراضية"
]

let products = []
const carts = new Map()
const orders = new Map()
const adding = new Set()

try {
  if (fs.existsSync(FILE)) {
    products = JSON.parse(fs.readFileSync(FILE, "utf8"))
  }
} catch (error) {
  console.error("Products loading error:", error)
}

function saveProducts() {
  fs.writeFileSync(FILE, JSON.stringify(products, null, 2))
}

function mainMenu() {
  const kb = new InlineKeyboard()

  categories.forEach((category, index) => {
    kb.text(category, `cat_${index}`).row()
  })

  kb.text("🛒 سلة المشتريات", "cart")
  return kb
}

export function registerCommands(bot) {
  bot.command("start", async ctx => {
    await ctx.reply(
      "👑 أهلاً بك في VEXO STORE\n\nاختر القسم الذي تريده:",
      { reply_markup: mainMenu() }
    )
  })

  bot.command("help", ctx =>
    ctx.reply("استخدم /start لفتح المتجر.\nاستخدم /admin للإدارة.")
  )

  bot.command("admin", async ctx => {
    if (ctx.from.id !== ADMIN_ID) return

    await ctx.reply("لوحة تحكم VEXO STORE", {
      reply_markup: new InlineKeyboard()
        .text("➕ إضافة منتج", "add")
        .row()
        .text("📦 الطلبات", "orders")
    })
  })

  bot.command("cancel", ctx => {
    adding.delete(ctx.from.id)
    return ctx.reply("تم إلغاء العملية.")
  })

  bot.callbackQuery(/^cat_(\d+)$/, async ctx => {
    const category = categories[Number(ctx.match[1])]
    const list = products.filter(p => p.category === category)

    await ctx.answerCallbackQuery()

    if (!list.length) {
      return ctx.reply("لا توجد منتجات في هذا القسم حالياً.")
    }

    for (const p of list) {
      const caption =
        `🛍 ${p.name}\n${p.description}\n\n` +
        `💵 ${p.usd}$\n💴 ${p.syp} ل.س`

      const kb = new InlineKeyboard()
        .text("🛒 أضف للسلة", `buy_${p.id}`)

      if (p.photo) {
        await ctx.replyWithPhoto(p.photo, {
          caption,
          reply_markup: kb
        })
      } else {
        await ctx.reply(caption, { reply_markup: kb })
      }
    }
  })

  bot.callbackQuery(/^buy_(\d+)$/, async ctx => {
    const id = Number(ctx.match[1])
    const product = products.find(p => p.id === id)

    if (!product) {
      return ctx.answerCallbackQuery({ text: "المنتج غير موجود" })
    }

    const cart = carts.get(ctx.from.id) || []
    cart.push(id)
    carts.set(ctx.from.id, cart)

    await ctx.answerCallbackQuery({ text: "تمت الإضافة للسلة" })
  })

  bot.callbackQuery("cart", async ctx => {
    const cart = carts.get(ctx.from.id) || []

    await ctx.answerCallbackQuery()

    if (!cart.length) {
      return ctx.reply("🛒 سلتك فارغة.")
    }

    let usd = 0
    let syp = 0
    const names = []

    for (const id of cart) {
      const p = products.find(x => x.id === id)
      if (!p) continue

      usd += Number(p.usd)
      syp += Number(p.syp)
      names.push(p.name)
    }

    await ctx.reply(
      `🛒 سلة مشترياتك:\n\n${names.join("\n")}\n\n` +
      `💵 الإجمالي: ${usd}$\n💴 الإجمالي: ${syp} ل.س`,
      {
        reply_markup: new InlineKeyboard()
          .text("✅ تأكيد الطلب", "checkout")
          .row()
          .text("🗑 إفراغ السلة", "clear")
      }
    )
  })

  bot.callbackQuery("clear", async ctx => {
    carts.delete(ctx.from.id)
    await ctx.answerCallbackQuery("تم إفراغ السلة")
    await ctx.reply("تم إفراغ سلتك.")
  })

  bot.callbackQuery("checkout", async ctx => {
    const cart = carts.get(ctx.from.id) || []

    if (!cart.length) {
      return ctx.answerCallbackQuery("السلة فارغة")
    }

    const id = Date.now()
    const names = cart
      .map(x => products.find(p => p.id === x)?.name)
      .filter(Boolean)

    if (!names.length) {
      return ctx.answerCallbackQuery("لا توجد منتجات صالحة")
    }

    orders.set(id, {
      user: ctx.from.id,
      names,
      status: "قيد الانتظار"
    })

    carts.delete(ctx.from.id)

    await ctx.answerCallbackQuery("تم إرسال الطلب")
    await ctx.reply(`✅ تم إرسال طلبك رقم #${id}`)

    await bot.api.sendMessage(
      ADMIN_ID,
      `📦 طلب جديد #${id}\n\n${names.join("\n")}`,
      {
        reply_markup: new InlineKeyboard()
          .text("✅ قبول", `accept_${id}`)
          .text("❌ رفض", `reject_${id}`)
      }
    )
  })

  bot.callbackQuery("add", async ctx => {
    if (ctx.from.id !== ADMIN_ID) {
      return ctx.answerCallbackQuery("غير مسموح")
    }

    adding.add(ctx.from.id)
    await ctx.answerCallbackQuery()

    await ctx.reply(
      "أرسل بيانات المنتج، كل معلومة بسطر:\n\n" +
      "اسم المنتج\n" +
      "اسم القسم\n" +
      "الوصف\n" +
      "السعر بالدولار\n" +
      "السعر بالليرة\n" +
      "رابط الصورة (اختياري)\n\n" +
      "للإلغاء أرسل /cancel"
    )
  })

  bot.callbackQuery("orders", async ctx => {
    if (ctx.from.id !== ADMIN_ID) {
      return ctx.answerCallbackQuery("غير مسموح")
    }

    await ctx.answerCallbackQuery()

    if (!orders.size) {
      return ctx.reply("لا توجد طلبات حالياً.")
    }

    for (const [id, order] of orders) {
      await ctx.reply(
        `📦 الطلب #${id}\n` +
        `${order.names.join("\n")}\n` +
        `الحالة: ${order.status}`,
        {
          reply_markup: new InlineKeyboard()
            .text("✅ قبول", `accept_${id}`)
            .text("❌ رفض", `reject_${id}`)
        }
      )
    }
  })

  bot.callbackQuery(/^accept_(\d+)$/, async ctx => {
    if (ctx.from.id !== ADMIN_ID) {
      return ctx.answerCallbackQuery("غير مسموح")
    }

    const id = Number(ctx.match[1])
    const order = orders.get(id)

    if (!order) return ctx.answerCallbackQuery("الطلب غير موجود")

    order.status = "مقبول"

    await bot.api.sendMessage(
      order.user,
      `✅ تم قبول طلبك #${id}`
    )

    await ctx.answerCallbackQuery("تم قبول الطلب")
  })

  bot.callbackQuery(/^reject_(\d+)$/, async ctx => {
    if (ctx.from.id !== ADMIN_ID) {
      return ctx.answerCallbackQuery("غير مسموح")
    }

    const id = Number(ctx.match[1])
    const order = orders.get(id)

    if (!order) return ctx.answerCallbackQuery("الطلب غير موجود")

    order.status = "مرفوض"

    await bot.api.sendMessage(
      order.user,
      `❌ تم رفض طلبك #${id}`
    )

    await ctx.answerCallbackQuery("تم رفض الطلب")
  })

  bot.on("message:text", async ctx => {
    if (ctx.from.id !== ADMIN_ID) return
    if (!adding.has(ctx.from.id)) return

    const lines = ctx.message.text.split("\n")

    if (lines[0].trim() === "/cancel") {
      adding.delete(ctx.from.id)
      return ctx.reply("تم الإلغاء.")
    }

    if (lines.length < 5) {
      return ctx.reply("البيانات ناقصة. أرسلها من جديد.")
    }

    const [name, category, description, usd, syp, photo = ""] = lines

    if (!categories.includes(category.trim())) {
      return ctx.reply("اسم القسم غير صحيح. استخدم الاسم الموجود بالقائمة.")
    }

    if (
      !Number.isFinite(Number(usd)) ||
      !Number.isFinite(Number(syp)) ||
      Number(usd) < 0 ||
      Number(syp) < 0
    ) {
      return ctx.reply("الأسعار غير صحيحة.")
    }

    products.push({
      id: Date.now(),
      name: name.trim(),
      category: category.trim(),
      description: description.trim(),
      usd: Number(usd),
      syp: Number(syp),
      photo: photo.trim()
    })

    saveProducts()
    adding.delete(ctx.from.id)

    await ctx.reply("✅ تمت إضافة المنتج بنجاح.")
  })
}
