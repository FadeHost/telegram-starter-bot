
import { InlineKeyboard } from "grammy"

const users = new Map()

function getSettings(id) {
  if (!users.has(id)) {
    users.set(id, {
      monitoring: false,
      discount: 10,
    })
  }
  return users.get(id)
}

function menu() {
  return new InlineKeyboard()
    .text("▶️ Начать мониторинг", "monitor_on")
    .row()
    .text("⏹ Остановить мониторинг", "monitor_off")
    .row()
    .text("⚙️ Фильтры", "filters")
    .row()
    .text("📊 Статус", "status")
    .row()
    .text("🆘 Помощь", "help")
}

export function registerCommands(bot) {

  bot.command("start", async (ctx) => {
    getSettings(ctx.from.id)

    await ctx.reply(
      "💎 MRKT NFT CATCHER\n\n" +
      "Добро пожаловать!\n\n" +
      "🤖 Мониторинг NFT на MRKT\n" +
      "📉 Поиск предложений ниже рынка\n" +
      "🎯 Минимальная скидка: 10%\n\n" +
      "Выбери действие:",
      { reply_markup: menu() }
    )
  })

  bot.command("help", async (ctx) => {
    await ctx.reply(
      "💎 MRKT NFT CATCHER\n\n" +
      "/start — главное меню\n" +
      "/status — состояние бота\n" +
      "/help — помощь"
    )
  })

  bot.command("status", async (ctx) => {
    const settings = getSettings(ctx.from.id)

    await ctx.reply(
      "📊 СТАТУС\n\n" +
      `Мониторинг: ${settings.monitoring ? "Включён" : "Выключен"}\n` +
      `Минимальная скидка: ${settings.discount}%\n` +
      "Маркет: MRKT\n" +
      "Категория: Все NFT"
    )
  })

  bot.callbackQuery("monitor_on", async (ctx) => {
    const settings = getSettings(ctx.from.id)
    settings.monitoring = true

    await ctx.answerCallbackQuery({
      text: "Мониторинг включён"
    })

    await ctx.reply(
      "▶️ Мониторинг активирован!\n\n" +
      "Ожидается подключение MRKT API."
    )
  })

  bot.callbackQuery("monitor_off", async (ctx) => {
    const settings = getSettings(ctx.from.id)
    settings.monitoring = false

    await ctx.answerCallbackQuery({
      text: "Мониторинг остановлен"
    })

    await ctx.reply("⏹ Мониторинг остановлен.")
  })

  bot.callbackQuery("filters", async (ctx) => {
    const settings = getSettings(ctx.from.id)

    const keyboard = new InlineKeyboard()
      .text("5%", "discount_5")
      .text("10%", "discount_10")
      .text("15%", "discount_15")
      .row()
      .text("20%", "discount_20")
      .text("30%", "discount_30")
      .row()
      .text("⬅️ Главное меню", "main_menu")

    await ctx.answerCallbackQuery()

    await ctx.reply(
      `⚙️ ФИЛЬТРЫ\n\nТекущая скидка: ${settings.discount}%\nКоллекции: Все NFT\n\nВыбери минимальную скидку:`,
      { reply_markup: keyboard }
    )
  })

  for (const value of [5, 10, 15, 20, 30]) {
    bot.callbackQuery(`discount_${value}`, async (ctx) => {
      const settings = getSettings(ctx.from.id)
      settings.discount = value

      await ctx.answerCallbackQuery({
        text: `Скидка установлена: ${value}%`
      })

      await ctx.reply(`✅ Минимальная скидка теперь ${value}%.`)
    })
  }

  bot.callbackQuery("status", async (ctx) => {
    const settings = getSettings(ctx.from.id)

    await ctx.answerCallbackQuery()

    await ctx.reply(
      `📊 Статус MRKT NFT CATCHER\n\n` +
      `Мониторинг: ${settings.monitoring ? "Включён" : "Выключен"}\n` +
      `Скидка: ${settings.discount}%\n` +
      `Коллекции: Все NFT\n` +
      `Подключение MRKT API: Не настроено`
    )
  })

  bot.callbackQuery("main_menu", async (ctx) => {
    await ctx.answerCallbackQuery()
    await ctx.reply("💎 Главное меню:", {
      reply_markup: menu()
    })
  })

  bot.callbackQuery("help", async (ctx) => {
    await ctx.answerCallbackQuery()
    await ctx.reply(
      "🆘 Помощь\n\n" +
      "Выбери минимальную скидку в фильтрах.\n" +
      "После подключения MRKT API бот сможет искать выгодные NFT."
    )
  })
}

