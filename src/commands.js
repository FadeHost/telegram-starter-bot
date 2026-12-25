

import { InlineKeyboard } from "grammy"

export function registerCommands(bot) {
  bot.command("start", (ctx) =>
    ctx.reply("سلام! لینک یوتیوب رو بفرست تا کیفیت دانلود رو انتخاب کنی.")
  )

  bot.command("help", (ctx) =>
    ctx.reply("لینک یوتیوب رو ارسال کن تا کیفیت رو انتخاب کنی.")
  )

  bot.command("ping", (ctx) => ctx.reply("pong"))

  bot.command("id", (ctx) =>
    ctx.reply(`Chat id: ${ctx.chat.id}\nYour id: ${ctx.from?.id ?? "unknown"}`)
  )

  bot.callbackQuery("quality_480", (ctx) => {
    ctx.answerCallbackQuery()
    ctx.reply("کیفیت 480p انتخاب شد. مرحله دانلود هنوز وصل نشده.")
  })

  bot.callbackQuery("quality_720", (ctx) => {
    ctx.answerCallbackQuery()
    ctx.reply("کیفیت 720p انتخاب شد. مرحله دانلود هنوز وصل نشده.")
  })

  bot.callbackQuery("quality_1080", (ctx) => {
    ctx.answerCallbackQuery()
    ctx.reply("کیفیت 1080p انتخاب شد. مرحله دانلود هنوز وصل نشده.")
  })

  bot.on("message:text", (ctx) => {
    const text = ctx.message.text

    if (text.includes("youtube.com") || text.includes("youtu.be")) {
      const keyboard = new InlineKeyboard()
        .text("480p", "quality_480")
        .text("720p", "quality_720")
        .text("1080p", "quality_1080")

      return ctx.reply("کیفیت مورد نظر رو انتخاب کن:", {
        reply_markup: keyboard,
      })
    }

    return ctx.reply("لینک یوتیوب رو بفرست.")
  })
}
