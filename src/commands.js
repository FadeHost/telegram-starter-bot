import { InlineKeyboard } from "grammy"

export function registerCommands(bot) {
  const keyboard = new InlineKeyboard()
    .url("🌐 Official Website", "https://chillbara.com")
    .row()
    .url("𝕏 Official X", "https://x.com/RealChillbara")
    .row()
    .url("🚀 Pump.fun", "https://pump.fun/u/j_m13")

  bot.command("start", async (ctx) => {
    await ctx.reply(
      `🐻 WELCOME TO CHILLBARA!

Welcome to the official Chillbara community.

Chillbara is more than a token. It's a community built around a chill spirit.

🌿 Stay calm.
🐻 Stay chill.
🚀 Be part of the journey!

Follow our official pages below.`,
      { reply_markup: keyboard }
    )
  })

  bot.command("help", (ctx) =>
    ctx.reply(
      "🐻 CHILLBARA COMMANDS\n\n/start - Welcome to Chillbara\n/about - About the project\n/links - Official links\n/help - Show commands"
    )
  )

  bot.command("about", (ctx) =>
    ctx.reply(
      "🐻 ABOUT CHILLBARA\n\nA community-driven project with a chill personality.\n\nStay tuned for official updates!"
    )
  )

  bot.command("links", (ctx) =>
    ctx.reply("🐻 Official Chillbara links:", {
      reply_markup: keyboard
    })
  )

  bot.command("ping", (ctx) => ctx.reply("🐻 Chillbara is online!"))

  bot.on("message:text", (ctx) => {
    if (!ctx.message.text.startsWith("/")) {
      return ctx.reply("🐻 Thanks for messaging Chillbara! Use /help to explore.")
    }
  })
}
