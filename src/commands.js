// Your bot's behaviour. Add commands here; grammY's docs (grammy.dev) cover
// keyboards, sessions, files, inline queries and everything else.

import { InlineKeyboard } from "grammy";

const ADMIN_ID = 8276444650;

const products = [
  { id: "stars", name: "⭐ Telegram Stars", description: "خرید استارز تلگرام" },
  { id: "ton", name: "💎 TON", description: "خدمات مرتبط با TON" },
  { id: "premium", name: "👑 Telegram Premium", description: "اشتراک تلگرام پرمیوم" },
  { id: "gifts", name: "🎁 Telegram Gifts", description: "انواع گیفت تلگرام" },
  { id: "boost", name: "🚀 Telegram Boost", description: "خدمات بوست تلگرام" },
  { id: "reactions", name: "❤️ Post Reactions", description: "ری‌اکشن پست تلگرام" },
  { id: "polls", name: "📊 Poll Services", description: "خدمات نظرسنجی" },
  { id: "instagram", name: "📸 Instagram Services", description: "خدمات محتوایی اینستاگرام" }
];

const requests = new Map();

export function registerCommands(bot) {

  bot.command("start", async (ctx) => {
    const keyboard = new InlineKeyboard()
      .text("🛍 مشاهده محصولات", "products")
      .row()
      .text("📦 درخواست‌های من", "myrequests")
      .row()
      .text("📞 پشتیبانی", "support");

    await ctx.reply(
      "💎 به SOSHIANCE SHOP خوش آمدید!\n\n" +
      "فروشگاه خدمات دیجیتال تلگرام\n\n" +
      "برای مشاهده محصولات از منوی زیر استفاده کنید.",
      { reply_markup: keyboard }
    );
  });

  bot.command("help", async (ctx) => {
    await ctx.reply(
      "راهنمای ربات SOSHIANCE SHOP\n\n" +
      "/start - منوی اصلی\n" +
      "/help - راهنما\n\n" +
      "برای ثبت درخواست، محصول موردنظر را انتخاب کنید."
    );
  });

  bot.callbackQuery("products", async (ctx) => {
    const keyboard = new InlineKeyboard();

    for (const product of products) {
      keyboard.text(product.name, `product:${product.id}`).row();
    }

    keyboard.text("🔙 بازگشت", "home");

    await ctx.editMessageText(
      "🛍 فهرست محصولات SOSHIANCE SHOP\n\nمحصول موردنظر را انتخاب کنید:",
      { reply_markup: keyboard }
    );

    await ctx.answerCallbackQuery();
  });

  bot.callbackQuery(/^product:(.+)$/, async (ctx) => {
    const id = ctx.match[1];
    const product = products.find(p => p.id === id);

    if (!product) {
      return ctx.answerCallbackQuery({
        text: "محصول پیدا نشد.",
        show_alert: true
      });
    }

    const keyboard = new InlineKeyboard()
      .text("📝 ثبت درخواست", `request:${id}`)
      .row()
      .text("🔙 محصولات", "products");

    await ctx.editMessageText(
      `${product.name}\n\n` +
      `${product.description}\n\n` +
      "برای دریافت اطلاعات و ثبت درخواست، دکمه زیر را بزنید.",
      { reply_markup: keyboard }
    );

    await ctx.answerCallbackQuery();
  });

  bot.callbackQuery(/^request:(.+)$/, async (ctx) => {
    const id = ctx.match[1];
    const product = products.find(p => p.id === id);

    if (!product) {
      return ctx.answerCallbackQuery({ text: "محصول پیدا نشد." });
    }

    const requestId = `${Date.now()}-${ctx.from.id}`;

    requests.set(requestId, {
      userId: ctx.from.id,
      username: ctx.from.username || "بدون نام کاربری",
      product: product.name,
      status: "در انتظار بررسی"
    });

    await bot.api.sendMessage(
      ADMIN_ID,
      "📥 درخواست جدید SOSHIANCE SHOP\n\n" +
      `🆔 کد درخواست: ${requestId}\n` +
      `👤 نام: ${ctx.from.first_name || "نامشخص"}\n` +
      `🔗 آیدی: @${ctx.from.username || "ندارد"}\n` +
      `🆔 شناسه کاربر: ${ctx.from.id}\n` +
      `🛍 محصول: ${product.name}\n\n` +
      "وضعیت: در انتظار بررسی"
    );

    await ctx.editMessageText(
      "✅ درخواست شما ثبت شد!\n\n" +
      `محصول: ${product.name}\n` +
      `کد پیگیری: ${requestId}\n\n` +
      "درخواست برای مدیریت فروشگاه ارسال شد."
    );

    await ctx.answerCallbackQuery("درخواست ثبت شد.");
  });

  bot.callbackQuery("myrequests", async (ctx) => {
    const userRequests = [...requests.entries()]
      .filter(([id, item]) => item.userId === ctx.from.id);

    if (userRequests.length === 0) {
      await ctx.answerCallbackQuery({
        text: "هنوز درخواستی ثبت نکرده‌اید.",
        show_alert: true
      });
      return;
    }

    const text = userRequests.map(([id, item]) =>
      `🛍 ${item.product}\n🆔 ${id}\n📌 ${item.status}`
    ).join("\n\n");

    await ctx.reply("📦 درخواست‌های شما:\n\n" + text);
    await ctx.answerCallbackQuery();
  });

  bot.callbackQuery("support", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("📞 پشتیبانی فروشگاه:\n@Soshiance_Of");
  });

  bot.callbackQuery("home", async (ctx) => {
    const keyboard = new InlineKeyboard()
      .text("🛍 مشاهده محصولات", "products")
      .row()
      .text("📦 درخواست‌های من", "myrequests")
      .row()
      .text("📞 پشتیبانی", "support");

    await ctx.editMessageText(
      "💎 به SOSHIANCE SHOP خوش آمدید!",
      { reply_markup: keyboard }
    );

    await ctx.answerCallbackQuery();
  });

  bot.command("orders", async (ctx) => {
    if (ctx.from.id !== ADMIN_ID) {
      return ctx.reply("⛔ دسترسی ندارید.");
    }

    if (requests.size === 0) {
      return ctx.reply("هنوز درخواستی ثبت نشده است.");
    }

    const text = [...requests.entries()].map(([id, item]) =>
      `🆔 ${id}\n👤 ${item.username}\n🛍 ${item.product}\n📌 ${item.status}`
    ).join("\n\n");

    await ctx.reply("📋 درخواست‌های ثبت‌شده:\n\n" + text);
  });

  bot.command("ping", (ctx) => ctx.reply("Pong! 🟢"));
}
