
import { InlineKeyboard } from "grammy";

export function registerCommands(bot) {
  bot.command("start", async (ctx) => {
    await ctx.reply(
      "سلام 👋 به Kia Media Downloader خوش اومدی!\n\nلینک ویدیوی یوتیوب رو ارسال کن تا کیفیت‌های قابل انتخاب رو ببینی."
    );
  });

  bot.command("help", async (ctx) => {
    await ctx.reply(
      "راهنمای ربات:\n\n/start - شروع\n/help - راهنما\n\nلینک ویدیو رو ارسال کن."
    );
  });

  bot.command("ping", (ctx) => ctx.reply("ربات فعاله ✅"));

  bot.on("message:text", async (ctx) => {
    const url = ctx.message.text.trim();

    if (!/^https?:\/\//i.test(url)) {
      return ctx.reply("لطفاً لینک ویدیو رو ارسال کن.");
    }

    if (!/(youtube\.com|youtu\.be)/i.test(url)) {
      return ctx.reply("فعلاً فقط لینک یوتیوب پشتیبانی می‌شه.");
    }

    const keyboard = new InlineKeyboard()
      .text("720p", "quality:720")
      .text("1080p", "quality:1080")
      .row()
      .text("دانلود ابری ☁️", "quality:cloud");

    await ctx.reply(
      "لینک دریافت شد! 🎬\n\nکیفیت موردنظرت رو انتخاب کن:",
      { reply_markup: keyboard }
    );
  });

  bot.callbackQuery(/^quality:/, async (ctx) => {
    const choice = ctx.callbackQuery.data.split(":")[1];

    const messages = {
      "720": "کیفیت 720p انتخاب شد.",
      "1080": "کیفیت 1080p انتخاب شد.",
      "cloud": "گزینه دانلود ابری انتخاب شد ☁️"
    };

    await ctx.answerCallbackQuery();
    await ctx.reply(
      messages[choice] + "\n\nموتور دانلود هنوز باید به ربات متصل بشه."
    );
  });
}
