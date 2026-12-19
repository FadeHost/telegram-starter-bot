import { InlineKeyboard } from "grammy"

export function registerCommands(bot) {
  const menu = new InlineKeyboard()
    .text("Купить видео", "buy").row()
    .text("Мои покупки", "purchases").row()
    .text("Поддержка", "support")

  bot.command("start", async (ctx) => {
    await ctx.reply("Добро пожаловать в магазин!\n\nВыберите действие:", {
      reply_markup: menu
    })
  })

  bot.callbackQuery("buy", async (ctx) => {
    await ctx.answerCallbackQuery()
    await ctx.reply("Здесь будет список доступных видео.")
  })

  bot.callbackQuery("purchases", async (ctx) => {
    await ctx.answerCallbackQuery()
    await ctx.reply("Здесь будут ваши покупки.")
  })

  bot.callbackQuery("support", async (ctx) => {
    await ctx.answerCallbackQuery()
    await ctx.reply("По вопросам работы бота обратитесь к администратору.")
  })
}
