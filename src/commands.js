import { InlineKeyboard } from "grammy"

const OWNER_ID = 914919197

export function registerCommands(bot) {
  // Only the owner can use this bot.
  bot.use(async (ctx, next) => {
    if (ctx.from?.id !== OWNER_ID) return
    await next()
  })

  bot.command("start", (ctx) =>
    ctx.reply("Welcome to Kia Media Downloader!", {
      reply_markup: new InlineKeyboard().text("Ping me", "ping"),
    }),
  )

  bot.command("help", (ctx) =>
    ctx.reply(
      [
        "Kia Media Downloader",
        "/start - Start",
        "/help - Help",
        "/ping - Check bot",
        "/id - Show your ID",
      ].join("\n"),
    ),
  )

  bot.command("ping", (ctx) => ctx.reply("pong"))

  bot.command("id", (ctx) =>
    ctx.reply(`Your ID: ${ctx.from.id}`),
  )

  bot.callbackQuery("ping", (ctx) =>
    ctx.answerCallbackQuery({ text: "pong" }),
  )
}
