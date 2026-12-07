

import { InlineKeyboard } from "grammy";

export function registerCommands(bot) {
  bot.command("start", async (ctx) => {
    const keyboard = new InlineKeyboard()
      .text("M1", "m1")
      .text("M5", "m5");

    await ctx.reply("PO SIGNAL BOT\nMüddəti seç:", {
      reply_markup: keyboard
    });
  });

  bot.callbackQuery(["m1", "m5"], async (ctx) => {
    const period = ctx.callbackQuery.data.toUpperCase();

    const keyboard = new InlineKeyboard()
      .text("EUR/USD", "eurusd")
      .text("BTC", "btc");

    await ctx.answerCallbackQuery();
    await ctx.reply(`${period} seçildi. Aktiv seç:`, {
      reply_markup: keyboard
    });
  });

  bot.callbackQuery(["eurusd", "btc"], async (ctx) => {
    const asset = ctx.callbackQuery.data.toUpperCase();

    await ctx.answerCallbackQuery();
    await ctx.reply(
      `${asset}\nAnaliz üçün məlumat gözlənilir.\nHələlik real siqnal yoxdur.`
    );
  });
}
