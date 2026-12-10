
import { InlineKeyboard } from "grammy";

export function registerCommands(bot) {
  bot.command("start", (ctx) =>
    ctx.reply(
      "🚀 XAUUSD AI SIGNAL BOT\n\nXush kelibsiz!\n\nAI + RSI + EMA + MACD tizimi.\n\nKerakli bo'limni tanlang:",
      {
        reply_markup: new InlineKeyboard()
          .text("📊 XAUUSD SIGNAL", "signal")
          .row()
          .text("📈 TAHLIL", "analysis")
          .row()
          .text("ℹ️ YORDAM", "help"),
      }
    )
  );

  bot.command("help", (ctx) =>
    ctx.reply(
      "BUYRUQLAR:\n\n/start - Bosh menyu\n/signal - XAUUSD signal\n/analysis - Tahlil\n/help - Yordam\n/id - Telegram ID"
    )
  );

  bot.command("signal", (ctx) =>
    ctx.reply("⏳ XAUUSD bozor ma'lumotlari ulanmoqda. Hozircha real signal mavjud emas.")
  );

  bot.command("analysis", (ctx) =>
    ctx.reply("📈 RSI + EMA + MACD + AI tahlil moduli tayyorlanmoqda.")
  );

  bot.command("id", (ctx) =>
    ctx.reply(`Chat ID: ${ctx.chat.id}\nUser ID: ${ctx.from?.id}`)
  );

  bot.callbackQuery("signal", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("⏳ XAUUSD signal moduli tayyorlanmoqda.");
  });

  bot.callbackQuery("analysis", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("📈 Tahlil moduli tayyorlanmoqda.");
  });

  bot.callbackQuery("help", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("/start /signal /analysis /help /id");
  });
}

