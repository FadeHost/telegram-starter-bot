// 
import { InlineKeyboard } from "grammy";

export function registerCommands(bot) {

  bot.command("start", async (ctx) => {
    const keyboard = new InlineKeyboard()
      .text("📊 XAUUSD", "gold").row()
      .text("📈 RSI", "rsi")
      .text("📉 MACD", "macd").row()
      .text("📐 Fibonacci", "fib")
      .text("📰 Gold News", "news").row()
      .text("📚 Trading darslari", "lessons");

    await ctx.reply(
      "🥇 TANTO FX PRO\n\nXAUUSD o‘rganish botiga xush kelibsiz!",
      { reply_markup: keyboard }
    );
  });

  bot.command("help", (ctx) =>
    ctx.reply(
      "/start - Bosh menyu\n" +
      "/gold - Gold haqida\n" +
      "/rsi - RSI tushunchasi\n" +
      "/macd - MACD tushunchasi\n" +
      "/fib - Fibonacci tushunchasi\n" +
      "/lessons - Trading darslari"
    )
  );

  bot.command("gold", (ctx) =>
    ctx.reply("🥇 XAUUSD — oltinning AQSH dollariga nisbatan narxi.\n\nReal narxni ko‘rsatish uchun alohida narx API ulash kerak.")
  );

  bot.command("rsi", (ctx) =>
    ctx.reply("📈 RSI\n\nRSI 0 dan 100 gacha o‘lchanadi.\n\n70 dan yuqori — yuqori momentum.\n30 dan past — past momentum.\n\nBu darajalar yakka holda savdo signali emas.")
  );

  bot.command("macd", (ctx) =>
    ctx.reply("📉 MACD\n\nMACD trend va momentumni o‘rganish indikatori.\n\nMACD line, Signal line va Histogram qismlaridan iborat.")
  );

  bot.command("fib", (ctx) =>
    ctx.reply("📐 Fibonacci\n\n0.236\n0.382\n0.500\n0.618\n0.786\n\nFibonacci narx harakatini tahlil qilishda ishlatiladi.")
  );

  bot.command("lessons", (ctx) =>
    ctx.reply(
      "📚 TRADING DARSLARI\n\n" +
      "1. BUY va SELL\n" +
      "2. Pip va Point\n" +
      "3. Lot nima?\n" +
      "4. Support va Resistance\n" +
      "5. Fibonacci\n" +
      "6. RSI va MACD\n" +
      "7. Risk boshqaruvi"
    )
  );

  bot.callbackQuery("gold", (ctx) => ctx.reply("🥇 XAUUSD — Gold"));
  bot.callbackQuery("rsi", (ctx) => ctx.reply("RSI — Relative Strength Index."));
  bot.callbackQuery("macd", (ctx) => ctx.reply("MACD — Moving Average Convergence Divergence."));
  bot.callbackQuery("fib", (ctx) => ctx.reply("Fibonacci — narx darajalarini tahlil qilish usuli."));
  bot.callbackQuery("news", (ctx) => ctx.reply("📰 Yangiliklar bo‘limi uchun iqtisodiy yangiliklar API kerak."));
  bot.callbackQuery("lessons", (ctx) => ctx.reply("📚 Darslar uchun /lessons buyrug‘ini yuboring."));

}
