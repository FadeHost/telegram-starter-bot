import { InlineKeyboard } from "grammy";

export function registerCommands(bot) {

  bot.command("start", async (ctx) => {
    await ctx.reply(
      `Привіт, ${ctx.from?.first_name ?? "друже"}! Я Forex-аналітик.

Я готовий аналізувати валютні пари EUR/USD та GBP/USD.

Натисни /help, щоб побачити команди.`,
      {
        reply_markup: new InlineKeyboard().text("Перевірити бота", "ping")
      }
    );
  });

  bot.command("help", (ctx) => {
    ctx.reply(
      "Команди:\n" +
      "/start — запуск бота\n" +
      "/help — допомога\n" +
      "/ping — перевірка роботи\n" +
      "/id — показати ID\n" +
      "/forex — Forex-аналіз (буде підключено наступним етапом)"
    );
  });

  bot.command("ping", (ctx) => ctx.reply("Бот працює! Pong!"));

  bot.command("id", (ctx) => {
    ctx.reply(
      `Chat ID: ${ctx.chat.id}\nYour ID: ${ctx.from?.id ?? "unknown"}`
    );
  });

  bot.command("forex", (ctx) => {
    ctx.reply("Forex-модуль поки налаштовується.");
  });

  bot.callbackQuery("ping", async (ctx) => {
    await ctx.answerCallbackQuery({ text: "Бот працює!" });
  });

  bot.on("message:text", (ctx) => {
    ctx.reply(ctx.message.text);
  });

}
