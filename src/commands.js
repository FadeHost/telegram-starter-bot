import { InlineKeyboard } from "grammy";

export function registerCommands(bot) {

  // منوی اصلی نکسورا
  const mainMenu = new InlineKeyboard()
    .text("🛍 خرید اشتراک", "buy")
    .text("🔄 تمدید اشتراک", "renew")
    .row()
    .text("👤 حساب کاربری", "account")
    .text("💰 کیف پول", "wallet")
    .row()
    .text("🎧 پشتیبانی", "support")
    .text("📚 آموزش اتصال", "guide");

  // دستور شروع
  bot.command("start", async (ctx) => {
    await ctx.reply(
      `💜 به نکسورا وی‌پی‌ان خوش آمدید!

⚡ خرید آسان و سریع
📦 مشاهده پلن‌های اشتراک
🔄 تمدید سرویس
🎧 پشتیبانی مشتریان

برای شروع یکی از گزینه‌های زیر را انتخاب کنید 👇`,
      { reply_markup: mainMenu }
    );
  });

  // خرید اشتراک
  bot.callbackQuery("buy", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply(
      "🛍 بخش خرید اشتراک\n\nپلن‌های فروش به‌زودی اضافه می‌شوند."
    );
  });

  // تمدید اشتراک
  bot.callbackQuery("renew", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply(
      "🔄 برای تمدید اشتراک، با پشتیبانی تماس بگیرید."
    );
  });

  // حساب کاربری
  bot.callbackQuery("account", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply(
      `👤 حساب کاربری

شناسه تلگرام: ${ctx.from.id}
نام: ${ctx.from.first_name}`
    );
  });

  // کیف پول
  bot.callbackQuery("wallet", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply(
      "💰 کیف پول شما\n\nموجودی: صفر"
    );
  });

  // پشتیبانی
  bot.callbackQuery("support", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply(
      "🎧 پیام خود را برای پشتیبانی ارسال کنید."
    );
  });

  // آموزش اتصال
  bot.callbackQuery("guide", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply(
      "📚 آموزش اتصال به‌زودی در این قسمت قرار می‌گیرد."
    );
  });

  // راهنما
  bot.command("help", async (ctx) => {
    await ctx.reply(
      "برای نمایش منوی اصلی، دستور /start را ارسال کنید."
    );
  });

}
