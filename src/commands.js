
import { InlineKeyboard } from "grammy"

export function registerCommands(bot) {
  bot.command("start", (ctx) =>
    ctx.reply(
      `سلام ${ctx.from?.first_name ?? "دوست من"} 🌱

من دستیار هوشمند تحصیلی تو هستم.

قراره در برنامه‌ریزی درسی، مدیریت امتحانات، آموزش حسابداری و آزمون‌گیری کمکت کنم.

برای دیدن امکاناتم /help رو بزن.`,
      {
        reply_markup: new InlineKeyboard().text("آزمایش ربات", "ping"),
      },
    ),
  )

  bot.command("help", (ctx) =>
    ctx.reply(
      [
        "📚 راهنمای دستیار تحصیلی",
        "",
        "/start - شروع کار",
        "/help - راهنما",
        "/ping - آزمایش اتصال",
        "/id - شناسه کاربری",
        "",
        "امکانات هوشمند به‌زودی فعال می‌شوند."
      ].join("\n"),
    ),
  )

  bot.command("ping", (ctx) => ctx.reply("ربات فعاله و آماده کاره ✅"))

  bot.command("id", (ctx) =>
    ctx.reply(`شناسه گفتگو: ${ctx.chat.id}\nشناسه کاربر: ${ctx.from?.id ?? "نامشخص"}`),
  )

  bot.callbackQuery("ping", async (ctx) => {
    await ctx.answerCallbackQuery({ text: "ربات فعاله!" })
  })

  bot.on("message:text", (ctx) => {
    ctx.reply("پیامت دریافت شد. 📝 قابلیت هوشمند من در حال آماده‌سازی است.")
  })
}

