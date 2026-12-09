
import { InlineKeyboard } from "grammy";

export function registerCommands(bot) {
  bot.command("start", async (ctx) => {
    const keyboard = new InlineKeyboard()
      .text("توليد ثلاثي", "gen3")
      .row()
      .text("توليد رباعي", "gen4");

    await ctx.reply(
      "مرحباً بك في مولد يوزرات TikTok!\nاختر نوع اليوزر:",
      { reply_markup: keyboard }
    );
  });

  bot.command("help", (ctx) =>
    ctx.reply(
      "الأوامر:\n/start تشغيل البوت\n/triple توليد ثلاثي\n/quad توليد رباعي\n/help المساعدة"
    )
  );

  function generate(length) {
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789_";
    const results = new Set();

    while (results.size < 100) {
      let username = "";
      for (let i = 0; i < length; i++) {
        username += chars[Math.floor(Math.random() * chars.length)];
      }
      results.add("@" + username);
    }

    return [...results];
  }

  async function sendNames(ctx, length) {
    const names = generate(length);
    const title = length === 3 ? "ثلاثية" : "رباعية";

    await ctx.reply(
      `تم توليد 100 يوزر ${title}:\n\n` +
      names.join("\n") +
      "\n\nملاحظة: هذه أسماء مولّدة وليست مؤكدة التوفر."
    );
  }

  bot.command("triple", (ctx) => sendNames(ctx, 3));
  bot.command("quad", (ctx) => sendNames(ctx, 4));

  bot.callbackQuery("gen3", async (ctx) => {
    await ctx.answerCallbackQuery();
    await sendNames(ctx, 3);
  });

  bot.callbackQuery("gen4", async (ctx) => {
    await ctx.answerCallbackQuery();
    await sendNames(ctx, 4);
  });

  bot.command("ping", (ctx) => ctx.reply("pong"));

  bot.command("id", (ctx) =>
    ctx.reply(`Chat ID: ${ctx.chat.id}`)
  );

  bot.on("message:text", (ctx) => {
    if (ctx.message.text.startsWith("/")) return;
    return ctx.reply(ctx.message.text);
  });
}
