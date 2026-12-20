import { Keyboard } from "grammy";

export function registerCommands(bot) {
  const menu = new Keyboard()
    .text("🔐 حماية الحسابات")
    .text("🎙️ تعديل الصوت")
    .row()
    .text("📨 النشر في الخاص")
    .text("🔗 ربط حسابي")
    .row()
    .text("📖 كيفية استخدام البوت")
    .text("🎭 تقليد شخصية")
    .resized();

  bot.command("start", async (ctx) => {
    await ctx.reply(
      "💜 أهلاً بك في DAHAR BOT\n\nاختر الخدمة التي تريدها:",
      { reply_markup: menu }
    );
  });

  bot.hears("🔐 حماية الحسابات", (ctx) =>
    ctx.reply("🔐 إرشادات حماية حسابك.")
  );

  bot.hears("🎙️ تعديل الصوت", (ctx) =>
    ctx.reply("🎙️ خدمة تعديل الصوت قيد التطوير.")
  );

  bot.hears("📨 النشر في الخاص", (ctx) =>
    ctx.reply("📨 النشر للمحادثات التي اخترتها ووافقت على استقبال رسائلك.")
  );

  bot.hears("🔗 ربط حسابي", (ctx) =>
    ctx.reply("🔗 الربط الآمن للحساب قيد التطوير.")
  );

  bot.hears("📖 كيفية استخدام البوت", (ctx) =>
    ctx.reply("📖 اختر الخدمة من القائمة الرئيسية.")
  );

  bot.hears("🎭 تقليد شخصية", (ctx) =>
    ctx.reply("🎭 اختر شخصية خيالية لنحاكي أسلوبها.")
  );
}
