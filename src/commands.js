
import { InlineKeyboard } from "grammy";

export function registerCommands(bot) {
  const menu = new InlineKeyboard()
    .text("📐 الرياضيات", "math").row()
    .text("🧬 العلوم الطبيعية", "science").row()
    .text("⚡ الفيزياء", "physics").row()
    .text("📚 الدروس", "lessons").row()
    .text("📝 الملخصات", "summaries").row()
    .text("📋 الامتحانات", "exams").row()
    .text("⭐ الاشتراك", "subscribe").row();

  bot.command("start", async (ctx) => {
    await ctx.reply(
      "🎓 مرحباً بك في AEHG BAC 2027!\n\n" +
      "منصتك للتحضير لبكالوريا الجزائر 2027.\n\n" +
      "اختر القسم الذي تريد:",
      { reply_markup: menu }
    );
  });

  bot.command("subjects", async (ctx) => {
    await ctx.reply("📚 المواد الدراسية:", {
      reply_markup: menu
    });
  });

  bot.command("lessons", async (ctx) => {
    await ctx.reply("📖 قسم الدروس قيد التحضير.");
  });

  bot.command("summaries", async (ctx) => {
    await ctx.reply("📚 قسم الملخصات قيد التحضير.");
  });

  bot.command("exams", async (ctx) => {
    await ctx.reply("📝 قسم الامتحانات قيد التحضير.");
  });

  bot.command("subscribe", async (ctx) => {
    await ctx.reply("⭐ نظام الاشتراكات قيد التحضير.");
  });

  bot.command("help", async (ctx) => {
    await ctx.reply(
      "🎓 AEHG BAC 2027\n\n" +
      "/start - القائمة الرئيسية\n" +
      "/subjects - المواد الدراسية\n" +
      "/lessons - الدروس\n" +
      "/summaries - الملخصات\n" +
      "/exams - الامتحانات\n" +
      "/subscribe - الاشتراك"
    );
  });

  bot.callbackQuery("math", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("📐 قسم الرياضيات قيد التحضير.");
  });

  bot.callbackQuery("science", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("🧬 قسم العلوم الطبيعية قيد التحضير.");
  });

  bot.callbackQuery("physics", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("⚡ قسم الفيزياء قيد التحضير.");
  });

  bot.callbackQuery("lessons", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("📖 الدروس قيد التحضير.");
  });

  bot.callbackQuery("summaries", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("📚 الملخصات قيد التحضير.");
  });

  bot.callbackQuery("exams", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("📝 الامتحانات قيد التحضير.");
  });

  bot.callbackQuery("subscribe", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("⭐ الاشتراكات قيد التحضير.");
  });
}
