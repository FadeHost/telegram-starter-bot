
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

⚡ خرید و مدیریت اشتراک
📦 مشاهده پلن‌های موجود
🔄 تمدید سرویس
🎧 پشتیبانی مشتریان

برای شروع یکی از گزینه‌های زیر را انتخاب کنید 👇`,
      { reply_markup: mainMenu }
    );
  });

  bot.callbackQuery("buy", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply(
      "🛍 بخش خرید اشتراک\n\nبه‌زودی پلن‌های قابل خرید در این قسمت نمایش داده می‌شوند."
    );
  });

  bot.callbackQuery("renew", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("🔄 برای تمدید اشتراک، لطفاً با پشتیبانی تماس بگیرید.");
  });

  bot.callbackQuery("account", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply(
      `👤 حساب کاربری شما

شناسه تلگرام: ${ctx.from.id}
نام: ${ctx.from.first_name}`
    );
  });

  bot.callbackQuery("wallet", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("💰 موجودی کیف پول: در حال حاضر قابل نمایش نیست.");
  });

  bot.callbackQuery("support", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("🎧 برای دریافت پشتیبانی، پیام خود را ارسال کنید.");
  });

  bot.callbackQuery("guide", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("📚 آموزش اتصال به‌زودی در این قسمت قرار می‌گیرد.");
  });

  bot.command("help", async (ctx) => {
    await ctx.reply("برای نمایش منوی اصلی دستور /start را ارسال کنید.");
  });
}
