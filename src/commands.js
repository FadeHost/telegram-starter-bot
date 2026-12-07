
import { InlineKeyboard } from "grammy"

export function registerCommands(bot) {
  const keyboard = new InlineKeyboard()
    .text("M1", "m1")
    .text("M5", "m5")
    .row()
    .text("EUR/USD", "eurusd")
    .row()
    .text("BTC", "btc")
    .text("SOL", "sol")

  bot.command("start", (ctx) =>
    ctx.reply("PO SIGNAL BOT\nVaxt intervalını və aktivini seç:", {
      reply_markup: keyboard,
    })
  )

  bot.command("help", (ctx) =>
    ctx.reply("Əsas menyu üçün /start yaz.")
  )

  bot.command("ping", (ctx) => ctx.reply("Bot aktivdir!"))

  bot.callbackQuery(["m1", "m5"], async (ctx) => {
    await ctx.answerCallbackQuery()
    await ctx.reply(
      `Seçilmiş interval: ${ctx.callbackQuery.data.toUpperCase()}`,
      {
        reply_markup: new InlineKeyboard()
          .text("EUR/USD", "eurusd")
          .row()
          .text("BTC", "btc")
          .text("SOL", "sol"),
      }
    )
  })

  bot.callbackQuery(["eurusd", "btc", "sol"], async (ctx) => {
    await ctx.answerCallbackQuery()
    await ctx.reply(
      `Seçilmiş aktiv: ${ctx.callbackQuery.data.toUpperCase()}`
    )
  })
}
