
import { InlineKeyboard } from "grammy";
import { readFile, writeFile } from "node:fs/promises";

const ADMIN_ID = process.env.ADMIN_ID;
const PAYMENT_DETAILS =
  process.env.PAYMENT_DETAILS || "Платёжная информация уточняется у администратора";

const DB_FILE = "./orders.json";

const STARS = {
  50: 40,
  100: 80,
  250: 200,
  500: 400,
  1000: 800,
};

let orders = {};
let nextOrder = 1001;

async function saveOrders() {
  await writeFile(
    DB_FILE,
    JSON.stringify({ orders, nextOrder }, null, 2),
  );
}

async function loadOrders() {
  try {
    const data = JSON.parse(await readFile(DB_FILE, "utf8"));
    orders = data.orders || {};
    nextOrder = data.nextOrder || 1001;
  } catch {
    orders = {};
    nextOrder = 1001;
    await saveOrders();
  }
}

function isAdmin(ctx) {
  return Boolean(
    ADMIN_ID && String(ctx.from?.id) === String(ADMIN_ID),
  );
}

function mainMenu() {
  return new InlineKeyboard()
    .text("⭐ Купить Stars", "stars").row()
    .text("💎 Premium", "premium").row()
    .text("💠 GRAM", "gram").row()
    .text("🧮 Калькулятор", "calc").row()
    .text("👤 Профиль", "profile").row()
    .text("📦 Мои заказы", "orders").row()
    .text("💬 Поддержка", "support");
}

function backButton() {
  return new InlineKeyboard().text("⬅️ Главное меню", "home");
}

function getMyOrders(userId) {
  return Object.values(orders).filter(
    (order) => order.userId === userId,
  );
}

function orderText(order) {
  return (
    `📦 Заказ #${order.id}\n` +
    `Товар: ${order.product}\n` +
    `Сумма: ${order.price}\n` +
    `Статус: ${order.status}`
  );
}

export async function registerCommands(bot) {
  await loadOrders();

  // ГЛАВНОЕ МЕНЮ
  bot.command("start", async (ctx) => {
    await ctx.reply(
      `🌌 NEBULA SHOP

Добро пожаловать, ${ctx.from.first_name}!

⭐ Telegram Stars
💎 Telegram Premium
💠 GRAM

Выбери нужный раздел:`,
      { reply_markup: mainMenu() },
    );
  });

  // ПОМОЩЬ
  bot.command("help", async (ctx) => {
    await ctx.reply(
      "🌌 NEBULA SHOP\n\n/start — главное меню\n/orders — мои заказы\n/admin — админ-панель\n/id — узнать свой ID",
    );
  });

  // ID
  bot.command("id", async (ctx) => {
    await ctx.reply(`Твой Telegram ID: ${ctx.from.id}`);
  });

  // МОИ ЗАКАЗЫ
  bot.command("orders", async (ctx) => {
    const mine = getMyOrders(ctx.from.id);

    await ctx.reply(
      mine.length
        ? "📦 ТВОИ ЗАКАЗЫ\n\n" + mine.map(orderText).join("\n\n")
        : "📦 У тебя пока нет заказов.",
    );
  });

  // АДМИН-ПАНЕЛЬ
  bot.command("admin", async (ctx) => {
    if (!isAdmin(ctx)) {
      return ctx.reply("⛔ Нет доступа.");
    }

    const all = Object.values(orders);

    await ctx.reply(
      `👑 NEBULA ADMIN

Всего заказов: ${all.length}
Ожидают проверки: ${
        all.filter((o) => o.status === "Чек отправлен").length
      }`,
    );
  });

  // НАЗАД В МЕНЮ
  bot.callbackQuery("home", async (ctx) => {
    await ctx.answerCallbackQuery();

    await ctx.editMessageText(
      "🌌 NEBULA SHOP\n\nГлавное меню:",
      { reply_markup: mainMenu() },
    );
  });

  // TELEGRAM STARS
  bot.callbackQuery("stars", async (ctx) => {
    await ctx.answerCallbackQuery();

    await ctx.editMessageText(
      `⭐ TELEGRAM STARS

50 ⭐ — 40 грн
100 ⭐ — 80 грн
250 ⭐ — 200 грн
500 ⭐ — 400 грн
1000 ⭐ — 800 грн

Выбери количество:`,
      {
        reply_markup: new InlineKeyboard()
          .text("50 ⭐", "buy_50")
          .text("100 ⭐", "buy_100").row()
          .text("250 ⭐", "buy_250")
          .text("500 ⭐", "buy_500").row()
          .text("1000 ⭐", "buy_1000").row()
          .text("⬅️ Назад", "home"),
      },
    );
  });

  // PREMIUM
  bot.callbackQuery("premium", async (ctx) => {
    await ctx.answerCallbackQuery();

    await ctx.editMessageText(
      "💎 TELEGRAM PREMIUM\n\nКаталог скоро появится.",
      { reply_markup: backButton() },
    );
  });

  // GRAM
  bot.callbackQuery("gram", async (ctx) => {
    await ctx.answerCallbackQuery();

    await ctx.editMessageText(
      "💠 GRAM\n\nКаталог скоро появится.",
      { reply_markup: backButton() },
    );
  });

  // КАЛЬКУЛЯТОР
  bot.callbackQuery("calc", async (ctx) => {
    await ctx.answerCallbackQuery();

    await ctx.editMessageText(
      `🧮 КАЛЬКУЛЯТОР

50 ⭐ = 40 грн
100 ⭐ = 80 грн
250 ⭐ = 200 грн
500 ⭐ = 400 грн
1000 ⭐ = 800 грн`,
      { reply_markup: backButton() },
    );
  });

  // ПРОФИЛЬ
  bot.callbackQuery("profile", async (ctx) => {
    await ctx.answerCallbackQuery();

    const mine = getMyOrders(ctx.from.id);

    await ctx.editMessageText(
      `👤 МОЙ ПРОФИЛЬ

Имя: ${ctx.from.first_name}
ID: ${ctx.from.id}
Заказов: ${mine.length}

🌌 NEBULA SHOP`,
      { reply_markup: backButton() },
    );
  });

  // СПИСОК ЗАКАЗОВ
  bot.callbackQuery("orders", async (ctx) => {
    await ctx.answerCallbackQuery();

    const mine = getMyOrders(ctx.from.id);

    await ctx.editMessageText(
      mine.length
        ? "📦 МОИ ЗАКАЗЫ\n\n" + mine.map(orderText).join("\n\n")
        : "📦 У тебя пока нет заказов.",
      { reply_markup: backButton() },
    );
  });

  // ПОДДЕРЖКА
  bot.callbackQuery("support", async (ctx) => {
    await ctx.answerCallbackQuery();

    await ctx.editMessageText(
      "💬 ПОДДЕРЖКА\n\nОбратись к администратору NEBULA.",
      { reply_markup: backButton() },
    );
  });

  // СОЗДАНИЕ ЗАКАЗА
  bot.callbackQuery(/^buy_(50|100|250|500|1000)$/, async (ctx) => {
    await ctx.answerCallbackQuery();

    const amount = Number(ctx.callbackQuery.data.split("_")[1]);
    const price = STARS[amount];
    const id = nextOrder++;
    const product = `${amount} Telegram Stars`;

    orders[id] = {
      id,
      userId: ctx.from.id,
      username: ctx.from.username || "не указан",
      product,
      price: `${price} грн`,
      status: "Ожидает оплаты",
      receiptRequested: false,
      createdAt: new Date().toISOString(),
    };

    await saveOrders();

    const keyboard = new InlineKeyboard()
      .text("🧾 Отправить квитанцию", `receipt_${id}`).row()
      .text("🏠 Главное меню", "home");

    await ctx.editMessageText(
      `🌌 NEBULA SHOP

📦 ЗАКАЗ #${id}
⭐ Товар: ${product}
💰 Сумма: ${price} грн

Платёжная информация:
${PAYMENT_DETAILS}

После оплаты нажми кнопку ниже.
Квитанция будет проверена администратором.`,
      { reply_markup: keyboard },
    );

    if (ADMIN_ID) {
      await bot.api.sendMessage(
        ADMIN_ID,
        `🛒 НОВЫЙ ЗАКАЗ #${id}

Покупатель: ${ctx.from.first_name}
ID: ${ctx.from.id}
Товар: ${product}
Сумма: ${price} грн`,
      );
    }
  });

  // ЗАПРОС КВИТАНЦИИ
  bot.callbackQuery(/^receipt_(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();

    const id = ctx.callbackQuery.data.split("_")[1];
    const order = orders[id];

    if (!order || order.userId !== ctx.from.id) {
      return ctx.reply("❌ Заказ не найден.");
    }

    if (order.status !== "Ожидает оплаты") {
      return ctx.reply("❌ Заказ уже обрабатывается.");
    }

    order.receiptRequested = true;
    await saveOrders();

    await ctx.reply(
      `🧾 Отправь фотографию квитанции для заказа #${id}.`,
    );
  });

  // ПОЛУЧЕНИЕ ФОТО КВИТАНЦИИ
  bot.on("message:photo", async (ctx) => {
    const order = Object.values(orders).find(
      (o) =>
        o.userId === ctx.from.id &&
        o.receiptRequested &&
        o.status === "Ожидает оплаты",
    );

    if (!order) return;

    order.receiptRequested = false;
    order.status = "Чек отправлен";

    await saveOrders();

    if (ADMIN_ID) {
      await bot.api.sendPhoto(
        ADMIN_ID,
        ctx.message.photo.at(-1).file_id,
        {
          caption:
            `🧾 ЧЕК ЗАКАЗА #${order.id}\n\n` +
            `Покупатель: ${ctx.from.first_name}\n` +
            `ID: ${ctx.from.id}\n` +
            `Товар: ${order.product}\n` +
            `Сумма: ${order.price}`,
          reply_markup: new InlineKeyboard()
            .text("✅ Подтвердить", `approve_${order.id}`)
            .text("❌ Отклонить", `reject_${order.id}`),
        },
      );
    }

    await ctx.reply(
      `✅ Квитанция получена!

📦 Заказ: #${order.id}
Статус: Проверяется.

Ожидай уведомления администратора.`,
    );
  });

  // ПОДТВЕРЖДЕНИЕ ОПЛАТЫ
  bot.callbackQuery(/^approve_(\d+)$/, async (ctx) => {
    if (!isAdmin(ctx)) {
      return ctx.answerCallbackQuery({ text: "Нет доступа." });
    }

    const id = ctx.callbackQuery.data.split("_")[1];
    const order = orders[id];

    if (!order || order.status !== "Чек отправлен") {
      return ctx.answerCallbackQuery({
        text: "Заказ уже обработан.",
      });
    }

    order.status = "Оплата подтверждена";
    await saveOrders();

    await bot.api.sendMessage(
      order.userId,
      `✅ Оплата заказа #${id} подтверждена!

Товар: ${order.product}
Ожидай выполнения заказа.`,
    );

    await ctx.answerCallbackQuery({
      text: "Оплата подтверждена.",
    });

    await ctx.editMessageCaption({
      caption: `✅ ОПЛАТА ПОДТВЕРЖДЕНА

Заказ #${id}
Товар: ${order.product}`,
    });
  });

  // ОТКЛОНЕНИЕ ОПЛАТЫ
  bot.callbackQuery(/^reject_(\d+)$/, async (ctx) => {
    if (!isAdmin(ctx)) {
      return ctx.answerCallbackQuery({ text: "Нет доступа." });
    }

    const id = ctx.callbackQuery.data.split("_")[1];
    const order = orders[id];

    if (!order || order.status !== "Чек отправлен") {
      return ctx.answerCallbackQuery({
        text: "Заказ уже обработан.",
      });
    }

    order.status = "Оплата отклонена";
    await saveOrders();

    await bot.api.sendMessage(
      order.userId,
      `❌ Квитанция заказа #${id} не подтверждена.

Обратись в поддержку NEBULA.`,
    );

    await ctx.answerCallbackQuery({
      text: "Заказ отклонён.",
    });

    await ctx.editMessageCaption({
      caption: `❌ ОПЛАТА ОТКЛОНЕНА

Заказ #${id}
Товар: ${order.product}`,
    });
  });

  // ОБЫЧНЫЕ СООБЩЕНИЯ
  bot.on("message:text", async (ctx) => {
    if (ctx.message.text.startsWith("/")) return;

    await ctx.reply(
      "🌌 NEBULA SHOP\nИспользуй /start для открытия меню.",
    );
  });
}
