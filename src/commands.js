
import { InlineKeyboard } from "grammy";

export function registerCommands(bot) {
  const mainMenu = new InlineKeyboard()
    .text("🛍 خرید اشتراک", "buy")
    .text("🔄 تمدید اشتراک", "renew")
    .row()
    .text("👤 حساب کاربری", "account")
    .text("💰 کیف پول", "wallet")
    .row()
    .text("🎧 پشتیبانی", "support")
    .text("📚 آموزش اتصال", "guide");

  bot.command("start", async (ctx) => {
    await ctx.reply(
      `💜 به نکسورا وی‌پی‌ان خوش آمدید!

⚡ خرید آسان و سریع
📦 مشاهده پلن‌های اشتراک
🔄 تمدید سرویس
🎧 پشتیبانی مشتریان

یکی از گزینه‌های زیر را انتخاب کنید 👇`,
      { reply_markup: mainMenu }
    );
  });

  bot.callbackQuery("buy", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("🛍 پلن‌های خرید به‌زودی اضافه می‌شوند.");
  });

  bot.callbackQuery("renew", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("🔄 برای تمدید با پشتیبانی تماس بگیرید.");
  });

  bot.callbackQuery("account", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply(
      `👤 حساب کاربری
شناسه: ${ctx.from.id}
نام: ${ctx.from.first_name}`
    );
  });

  bot.callbackQuery("wallet", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("💰 موجودی کیف پول: صفر");
  });

  bot.callbackQuery("support", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("🎧 پیام خود را برای پشتیبانی ارسال کنید.");
  });

  bot.callbackQuery("guide", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("📚 آموزش اتصال به‌زودی اضافه می‌شود.");
  });

  bot.command("help", async (ctx) => {
    await ctx.reply("برای نمایش منوی اصلی /start را بزنید.");
  });
}
