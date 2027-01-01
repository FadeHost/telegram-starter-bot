
import { InlineKeyboard } from "grammy";

const ADMIN_ID = Number(process.env.ADMIN_ID || 8276444650);

const products = [
  {
    id: "stars",
    name: "⭐ Telegram Stars",
    description: "اطلاعات و ثبت درخواست خدمات استارز تلگرام"
  },
  {
    id: "ton",
    name: "💎 TON",
    description: "اطلاعات خدمات مرتبط با TON"
  },
  {
    id: "premium",
    name: "👑 Telegram Premium",
    description: "اطلاعات اشتراک تلگرام پرمیوم"
  },
  {
    id: "gifts",
    name: "🎁 Telegram Gifts",
    description: "اطلاعات انواع گیفت تلگرام"
  },
  {
    id: "boost",
    name: "🚀 Telegram Boost",
    description: "اطلاعات خدمات بوست تلگرام"
  },
  {
    id: "reactions",
    name: "❤️ Post Reactions",
    description: "اطلاعات خدمات ری‌اکشن پست"
  }
];

const requests = new Map();

function mainKeyboard() {
  return new InlineKeyboard()
    .text("🛍 مشاهده محصولات", "products")
    .row()
    .text("📦 درخواست‌های من", "myrequests")
    .row()
    .text("📞 پشتیبانی", "support");
}

export function registerCommands(bot) {

  bot.command("start", async (ctx) => {
    await ctx.reply(
      "💎 به SOSHIANCE SHOP خوش آمدید!\n\n" +
      "فروشگاه خدمات دیجیتال تلگرام\n\n" +
      "برای مشاهده محصولات، از منوی زیر استفاده کنید.",
      { reply_markup: mainKeyboard() }
    );
  });

  bot.command("help", async (ctx) => {
    await ctx.reply(
      "📚 راهنمای ربات\n\n" +
      "/start - منوی اصلی\n" +
      "/help - راهنما\n" +
      "/orders - مدیریت درخواست‌ها (مدیر)"
    );
  });

  bot.callbackQuery("products", async (ctx) => {
    const keyboard = new InlineKeyboard();

    for (const product of products) {
      keyboard.text(product.name, `product:${product.id}`).row();
    }

    keyboard.text("🔙 بازگشت", "home");

    await ctx.editMessageText(
      "🛍 محصولات SOSHIANCE SHOP\n\nمحصول موردنظر را انتخاب کن:",
      { reply_markup: keyboard }
    );

    await ctx.answerCallbackQuery();
  });

  bot.callbackQuery(/^product:(.+)$/, async (ctx) => {
    const product = products.find(p => p.id === ctx.match[1]);

    if (!product) {
      await ctx.answerCallbackQuery({
        text: "محصول پیدا نشد.",
        show_alert: true
      });
      return;
    }

    const keyboard = new InlineKeyboard()
      .text("📝 ثبت درخواست", `request:${product.id}`)
      .row()
      .text("🔙 بازگشت به محصولات", "products");

    await ctx.editMessageText(
      `${product.name}\n\n${product.description}\n\n` +
      "برای ثبت درخواست، دکمه زیر را انتخاب کن.",
      { reply_markup: keyboard }
    );

    await ctx.answerCallbackQuery();
  });

  bot.callbackQuery(/^request:(.+)$/, async (ctx) => {
    const product = products.find(p => p.id === ctx.match[1]);

    if (!product) {
      await ctx.answerCallbackQuery({
        text: "محصول پیدا نشد."
      });
      return;
    }

    const requestId = `${Date.now()}-${ctx.from.id}`;

    const item = {
      userId: ctx.from.id,
      name: ctx.from.first_name || "نامشخص",
      username: ctx.from.username || "ندارد",
      product: product.name,
      status: "در انتظار بررسی"
    };

    requests.set(requestId, item);

    try {
      await bot.api.sendMessage(
        ADMIN_ID,
        "📥 درخواست جدید SOSHIANCE SHOP\n\n" +
        `🆔 کد درخواست: ${requestId}\n` +
        `👤 نام: ${item.name}\n` +
        `🔗 آیدی: @${item.username}\n` +
        `🛍 محصول: ${item.product}\n` +
        `📌 وضعیت: ${item.status}`
      );

      await ctx.editMessageText(
        "✅ درخواست شما ثبت شد!\n\n" +
        `🛍 محصول: ${product.name}\n` +
        `🆔 کد پیگیری: ${requestId}\n\n` +
        "درخواست برای مدیریت فروشگاه ارسال شد."
      );

      await ctx.answerCallbackQuery("درخواست ثبت شد.");

    } catch (error) {
      requests.delete(requestId);

      await ctx.answerCallbackQuery({
        text: "ارسال درخواست ناموفق بود. دوباره تلاش کن.",
        show_alert: true
      });
    }
  });

  bot.callbackQuery("myrequests", async (ctx) => {
    const userRequests = [...requests.entries()]
      .filter(([id, item]) => item.userId === ctx.from.id);

    if (userRequests.length === 0) {
      await ctx.answerCallbackQuery({
        text: "هنوز درخواستی ثبت نکرده‌ای.",
        show_alert: true
      });
      return;
    }

    const message = userRequests.map(([id, item]) =>
      `🛍 ${item.product}\n🆔 ${id}\n📌 ${item.status}`
    ).join("\n\n");

    await ctx.reply("📦 درخواست‌های شما:\n\n" + message);
    await ctx.answerCallbackQuery();
  });

  bot.callbackQuery("support", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("📞 پشتیبانی SOSHIANCE SHOP:\n@Soshiance_Of");
  });

  bot.callbackQuery("home", async (ctx) => {
    await ctx.editMessageText(
      "💎 به SOSHIANCE SHOP خوش آمدید!",
      { reply_markup: mainKeyboard() }
    );

    await ctx.answerCallbackQuery();
  });

  bot.command("orders", async (ctx) => {
    if (ctx.from.id !== ADMIN_ID) {
      await ctx.reply("⛔ شما اجازه دسترسی ندارید.");
      return;
    }

    if (requests.size === 0) {
      await ctx.reply("هنوز درخواستی ثبت نشده است.");
      return;
    }

    const message = [...requests.entries()].map(([id, item]) =>
      `🆔 ${id}\n` +
      `👤 ${item.name}\n` +
      `🛍 ${item.product}\n` +
      `📌 ${item.status}`
    ).join("\n\n");

    await ctx.reply("📋 درخواست‌های فروشگاه:\n\n" + message);
  });

  bot.command("ping", async (ctx) => {
    await ctx.reply("🟢 SOSHIANCE SHOP فعال است!");
  });
}
