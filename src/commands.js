
import { InlineKeyboard } from "grammy"

const users = new Map()
const games = new Map()
const lastBonus = new Map()

function getUser(ctx) {
  const id = ctx.from.id
  if (!users.has(id)) {
    users.set(id, {
      id,
      name: ctx.from.first_name || "Player",
      dollars: 100,
      diamonds: 5,
    })
  }
  return users.get(id)
}

function menu() {
  return new InlineKeyboard()
    .text("👤 Profil", "profile").text("🎁 Bonus", "bonus").row()
    .text("💎 Olmos", "diamonds").text("💵 Dollar", "dollars").row()
    .text("🎮 O‘yin yaratish", "create").row()
    .text("🚪 O‘yinga qo‘shilish", "join").row()
    .text("🛒 Do‘kon", "shop").text("🏆 Reyting", "rating")
}

export function registerCommands(bot) {
  bot.command("start", async (ctx) => {
    getUser(ctx)
    await ctx.reply(
      "🎭 MWP MAFIYA BOTga xush kelibsiz!\n\nO‘yin dunyosiga tayyormisiz?",
      { reply_markup: menu() }
    )
  })

  bot.command("help", (ctx) =>
    ctx.reply(
      "📌 Buyruqlar:\n/start — Bosh menyu\n/profile — Profil\n/players — O‘yinchilar\n/begin — O‘yinni boshlash"
    )
  )

  bot.command("profile", async (ctx) => {
    const u = getUser(ctx)
    await ctx.reply(
      `👤 PROFIL\n\nIsm: ${u.name}\n🆔 ID: ${u.id}\n💵 Dollar: ${u.dollars}\n💎 Olmos: ${u.diamonds}`
    )
  })

  bot.callbackQuery("profile", async (ctx) => {
    const u = getUser(ctx)
    await ctx.answerCallbackQuery()
    await ctx.reply(
      `👤 PROFIL\n\nIsm: ${u.name}\n🆔 ID: ${u.id}\n💵 Dollar: ${u.dollars}\n💎 Olmos: ${u.diamonds}`
    )
  })

  bot.callbackQuery("bonus", async (ctx) => {
    const u = getUser(ctx)
    const now = Date.now()
    const last = lastBonus.get(u.id) || 0

    if (now - last < 24 * 60 * 60 * 1000) {
      await ctx.answerCallbackQuery({
        text: "⏳ Bonusni olish uchun 24 soat kuting.",
        show_alert: true
      })
      return
    }

    u.dollars += 100
    u.diamonds += 2
    lastBonus.set(u.id, now)

    await ctx.answerCallbackQuery({ text: "🎁 Bonus olindi!" })
    await ctx.reply("Sizga 100 💵 dollar va 2 💎 olmos berildi!")
  })

  bot.callbackQuery("diamonds", async (ctx) => {
    const u = getUser(ctx)
    await ctx.answerCallbackQuery()
    await ctx.reply(`💎 Sizda ${u.diamonds} ta olmos bor.`)
  })

  bot.callbackQuery("dollars", async (ctx) => {
    const u = getUser(ctx)
    await ctx.answerCallbackQuery()
    await ctx.reply(`💵 Sizda ${u.dollars} dollar bor.`)
  })

  bot.callbackQuery("create", async (ctx) => {
    const chatId = ctx.chat.id

    if (games.has(chatId)) {
      await ctx.answerCallbackQuery({
        text: "Bu chatda o‘yin allaqachon mavjud!",
        show_alert: true
      })
      return
    }

    games.set(chatId, {
      owner: ctx.from.id,
      players: [ctx.from.id],
      started: false
    })

    await ctx.answerCallbackQuery({ text: "O‘yin yaratildi!" })
    await ctx.reply(
      "🎮 Yangi mafiya o‘yini yaratildi!\n\nO‘yinchilar /join orqali qo‘shilishlari mumkin."
    )
  })

  bot.callbackQuery("join", async (ctx) => {
    const game = games.get(ctx.chat.id)

    if (!game) {
      await ctx.answerCallbackQuery({
        text: "Avval o‘yin yarating!",
        show_alert: true
      })
      return
    }

    if (game.started) {
      await ctx.answerCallbackQuery({
        text: "O‘yin boshlangan!",
        show_alert: true
      })
      return
    }

    if (!game.players.includes(ctx.from.id)) {
      game.players.push(ctx.from.id)
    }

    getUser(ctx)
    await ctx.answerCallbackQuery({ text: "O‘yinga qo‘shildingiz!" })
    await ctx.reply(`✅ ${ctx.from.first_name} o‘yinga qo‘shildi!`)
  })

  bot.command("join", async (ctx) => {
    const game = games.get(ctx.chat.id)

    if (!game) return ctx.reply("Avval o‘yin yarating.")

    if (game.started) return ctx.reply("O‘yin allaqachon boshlangan.")

    if (!game.players.includes(ctx.from.id)) {
      game.players.push(ctx.from.id)
    }

    getUser(ctx)
    await ctx.reply("✅ Siz o‘yinga qo‘shildingiz!")
  })

  bot.command("players", async (ctx) => {
    const game = games.get(ctx.chat.id)

    if (!game) return ctx.reply("Hozircha o‘yin mavjud emas.")

    await ctx.reply(`👥 O‘yinchilar soni: ${game.players.length}`)
  })

  bot.command("begin", async (ctx) => {
    const game = games.get(ctx.chat.id)

    if (!game) return ctx.reply("Avval o‘yin yarating.")

    if (game.owner !== ctx.from.id) {
      return ctx.reply("Faqat o‘yin yaratuvchisi boshlashi mumkin.")
    }

    if (game.players.length < 4) {
      return ctx.reply("O‘yinni boshlash uchun kamida 4 o‘yinchi kerak.")
    }

    if (game.started) return ctx.reply("O‘yin boshlangan.")

    game.started = true
    await ctx.reply("🎭 O‘yin boshlandi! Keyingi bosqichlar tez orada qo‘shiladi.")
  })

  bot.callbackQuery("shop", async (ctx) => {
    await ctx.answerCallbackQuery()
    await ctx.reply("🛒 Do‘kon hozircha tayyorlanmoqda.")
  })

  bot.callbackQuery("rating", async (ctx) => {
    await ctx.answerCallbackQuery()
    const ranking = [...users.values()]
      .sort((a, b) => b.dollars - a.dollars)
      .slice(0, 10)

    if (!ranking.length) return ctx.reply("Hozircha reyting bo‘sh.")

    const result = ranking
      .map((u, i) => `${i + 1}. ${u.name} — ${u.dollars} 💵`)
      .join("\n")

    await ctx.reply(`🏆 TOP 10 O‘YINCHI\n\n${result}`)
  })
}
