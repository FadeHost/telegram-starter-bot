
import { InlineKeyboard } from "grammy";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// ======================================
// 1. SETTINGS
// ======================================

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, "..", "wallet-data.json");

const ADMIN_ID = 6853868001;

const TRON_WALLET = "TY82m8V13p216g6KFWN6cagqKpko98bKFS";
const USDT_WALLET = "0xd8F0B7E7B4D6B881a9198B509eEa12ED0ebb6BA4";

const MIN_TRX = 2;
const MIN_USDT = 0.5;
const MIN_BALANCE = 100000;

// ======================================
// 2. DATABASE
// ======================================

function loadDB() {
  const empty = {
    users: {},
    deposits: [],
    orders: [],
    nextDepositId: 1,
    nextOrderId: 1
  };

  try {
    if (!fs.existsSync(DB_PATH)) return empty;

    const data = JSON.parse(fs.readFileSync(DB_PATH, "utf8"));

    const deposits = Array.isArray(data.deposits)
      ? data.deposits
      : Object.values(data.deposits || {});

    const orders = Array.isArray(data.orders)
      ? data.orders
      : Object.values(data.orders || {});

    return {
      users: data.users || {},
      deposits,
      orders,
      nextDepositId: Math.max(
        data.nextDepositId || 1,
        ...deposits.map(x => Number(x.id) + 1 || 1)
      ),
      nextOrderId: Math.max(
        data.nextOrderId || 1,
        ...orders.map(x => Number(x.id) + 1 || 1)
      )
    };
  } catch (error) {
    console.error("Database error:", error);
    return empty;
  }
}

let db = loadDB();

function saveDB() {
  const temp = DB_PATH + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(temp, DB_PATH);
}

function getUser(id) {
  const key = String(id);

  if (!db.users[key]) {
    db.users[key] = {
      balance: 0,
      state: null
    };
  }

  return db.users[key];
}

function money(value) {
  return Number(value || 0).toLocaleString("en-US");
}

function isAdmin(ctx) {
  return ctx.from?.id === ADMIN_ID;
}

const userStates = new Map();
const adminStates = new Map();

// ======================================
// 3. KEYBOARDS
// ======================================

function mainMenu() {
  return new InlineKeyboard()
    .text("💱 خرید هات ووچر", "exchange")
    .text("👛 کیف پول", "wallet")
    .row()
    .text("📜 تاریخچه تراکنش‌ها", "history");
}

function backButton(target = "home") {
  return new InlineKeyboard()
    .text("🔙 بازگشت", target);
}

function walletMenu() {
  return new InlineKeyboard()
    .text("➕ شارژ کیف پول", "charge")
    .row()
    .text("🔙 بازگشت", "home");
}

function coinMenu() {
  return new InlineKeyboard()
    .text("🔺 ترون TRX | TRC20", "coin_trx")
    .row()
    .text("₮ تتر USDT | BEP20", "coin_usdt")
    .row()
    .text("🔙 بازگشت", "wallet");
}

function depositAdminMenu(id) {
  return new InlineKeyboard()
    .text("✅ تأیید واریز", `approve:${id}`)
    .text("❌ رد واریز", `reject:${id}`);
}

function orderAdminMenu(id) {
  return new InlineKeyboard()
    .text("🎁 تحویل ووچر", `deliver:${id}`)
    .text("↩️ بازگشت وجه", `refund:${id}`);
}

// ======================================
// 4. SAFE MESSAGE EDIT
// ======================================

async function editMessage(ctx, message, keyboard) {
  try {
    await ctx.editMessageText(message, {
      reply_markup: keyboard
    });
  } catch (error) {
    await ctx.reply(message, {
      reply_markup: keyboard
    });
  }
}

// ======================================
// 5. START
// ======================================

export function registerCommands(bot) {

  bot.command("start", async (ctx) => {
    const user = getUser(ctx.from.id);

    userStates.delete(ctx.from.id);
    user.state = null;

    saveDB();

    await ctx.reply(
      "🤖 به ربات هات ووچر خوش آمدید!\n\n" +
      `💰 موجودی شما: ${money(user.balance)} تومان\n\n` +
      "از منوی زیر گزینه موردنظر را انتخاب کنید:",
      { reply_markup: mainMenu() }
    );
  });

  // ======================================
  // 6. ADMIN COMMAND
  // ======================================

  bot.command("admin", async (ctx) => {
    if (!isAdmin(ctx)) {
      return ctx.reply("⛔ دسترسی ندارید.");
    }

    const deposits = db.deposits.filter(x => x.status === "pending");
    const orders = db.orders.filter(x => x.status === "pending");

    await ctx.reply(
      "🛠 پنل مدیریت\n\n" +
      `💳 واریزی‌های در انتظار: ${deposits.length}\n` +
      `🛒 سفارش‌های در انتظار: ${orders.length}\n` +
      `👥 تعداد کاربران: ${Object.keys(db.users).length}\n\n` +
      "برای بررسی درخواست‌ها از دکمه‌های زیر پیام هر درخواست استفاده کنید."
    );

    for (const d of deposits) {
      await ctx.reply(
        "🔔 واریزی در انتظار بررسی\n\n" +
        `شماره: ${d.id}\n` +
        `کاربر: ${d.userId}\n` +
        `ارز: ${d.coin}\n` +
        `مقدار: ${d.cryptoAmount}\n` +
        `TXID:\n${d.txid}`,
        { reply_markup: depositAdminMenu(d.id) }
      );
    }

    for (const o of orders) {
      await ctx.reply(
        "🛒 سفارش در انتظار بررسی\n\n" +
        `شماره: ${o.id}\n` +
        `کاربر: ${o.userId}\n` +
        `مبلغ: ${money(o.amount)} تومان`,
        { reply_markup: orderAdminMenu(o.id) }
      );
    }
  });

  // ======================================
  // 7. MAIN MENU BUTTONS
  // ======================================

  bot.callbackQuery("home", async (ctx) => {
    await ctx.answerCallbackQuery();

    userStates.delete(ctx.from.id);

    const user = getUser(ctx.from.id);
    user.state = null;
    saveDB();

    await editMessage(
      ctx,
      "🏠 منوی اصلی\n\n" +
      `💰 موجودی: ${money(user.balance)} تومان`,
      mainMenu()
    );
  });

  bot.callbackQuery("wallet", async (ctx) => {
    await ctx.answerCallbackQuery();

    const user = getUser(ctx.from.id);
    userStates.delete(ctx.from.id);

    await editMessage(
      ctx,
      "👛 کیف پول شما\n\n" +
      `💰 موجودی: ${money(user.balance)} تومان`,
      walletMenu()
    );
  });

  bot.callbackQuery("charge", async (ctx) => {
    await ctx.answerCallbackQuery();

    await editMessage(
      ctx,
      "💳 ارز موردنظر برای شارژ را انتخاب کنید:",
      coinMenu()
    );
  });

  // ======================================
  // 8. TRX DEPOSIT
  // ======================================

  bot.callbackQuery("coin_trx", async (ctx) => {
    await ctx.answerCallbackQuery();

    userStates.set(ctx.from.id, {
      step: "trx_amount"
    });

    await editMessage(
      ctx,
      "🔺 شارژ کیف پول با ترون\n\n" +
      `📥 آدرس کیف پول:\n${TRON_WALLET}\n\n` +
      "🌐 شبکه: TRC20\n" +
      `حداقل واریز: ${MIN_TRX} TRX\n\n` +
      "مقدار ترون موردنظر را ارسال کنید.",
      backButton("charge")
    );
  });

  // ======================================
  // 9. USDT DEPOSIT
  // ======================================

  bot.callbackQuery("coin_usdt", async (ctx) => {
    await ctx.answerCallbackQuery();

    userStates.set(ctx.from.id, {
      step: "usdt_amount"
    });

    await editMessage(
      ctx,
      "₮ شارژ کیف پول با تتر\n\n" +
      `📥 آدرس کیف پول:\n${USDT_WALLET}\n\n` +
      "🌐 شبکه: BEP20 (BSC)\n" +
      `حداقل واریز: ${MIN_USDT} USDT\n\n` +
      "مقدار تتر موردنظر را ارسال کنید.",
      backButton("charge")
    );
  });

  // ======================================
  // 10. EXCHANGE
  // ======================================

  bot.callbackQuery("exchange", async (ctx) => {
    await ctx.answerCallbackQuery();

    const user = getUser(ctx.from.id);

    userStates.delete(ctx.from.id);

    if (user.balance < MIN_BALANCE) {
      await editMessage(
        ctx,
        "❌ موجودی شما کمتر از ۱۰۰٬۰۰۰ تومان است.\n\n" +
        "برای خرید ووچر ابتدا کیف پول خود را شارژ کنید.",
        new InlineKeyboard()
          .text("👛 شارژ کیف پول", "charge")
          .row()
          .text("🔙 بازگشت", "home")
      );

      return;
    }

    userStates.set(ctx.from.id, {
      step: "order_amount"
    });

    await editMessage(
      ctx,
      "💱 خرید هات ووچر\n\n" +
      `💰 موجودی شما: ${money(user.balance)} تومان\n\n` +
      "مبلغ سفارش را به تومان ارسال کنید.\n" +
      "حداقل سفارش: ۱۰۰٬۰۰۰ تومان",
      backButton("home")
    );
  });

  // ======================================
  // 11. HISTORY
  // ======================================

  bot.callbackQuery("history", async (ctx) => {
    await ctx.answerCallbackQuery();

    const uid = String(ctx.from.id);
    const user = getUser(uid);

    const deposits = db.deposits
      .filter(x => String(x.userId) === uid)
      .slice(-5)
      .reverse();

    const orders = db.orders
      .filter(x => String(x.userId) === uid)
      .slice(-5)
      .reverse();

    let msg = "📜 تاریخچه تراکنش‌ها\n\n";
    msg += `💰 موجودی: ${money(user.balance)} تومان\n\n`;
    msg += "واریزی‌ها:\n";

    if (!deposits.length) {
      msg += "واریزی ثبت نشده است.\n";
    }

    for (const d of deposits) {
      msg += `#${d.id} | ${d.coin} | ${d.status}\n`;
    }

    msg += "\nسفارش‌های ووچر:\n";

    if (!orders.length) {
      msg += "سفارشی ثبت نشده است.\n";
    }

    for (const o of orders) {
      msg += `#${o.id} | ${money(o.amount)} تومان | ${o.status}\n`;
    }

    await editMessage(ctx, msg, mainMenu());
  });

  // ======================================
  // 12. ADMIN APPROVE DEPOSIT BUTTON
  // ======================================

  bot.callbackQuery(/^approve:(\d+)$/, async (ctx) => {
    if (!isAdmin(ctx)) {
      return ctx.answerCallbackQuery({
        text: "دسترسی ندارید.",
        show_alert: true
      });
    }

    await ctx.answerCallbackQuery();

    const id = Number(ctx.match[1]);

    const deposit = db.deposits.find(
      x => x.id === id && x.status === "pending"
    );

    if (!deposit) {
      return ctx.reply("این واریزی قبلاً بررسی شده یا وجود ندارد.");
    }

    adminStates.set(ctx.from.id, {
      step: "approve_amount",
      id
    });

    await ctx.reply(
      `✅ تأیید واریزی شماره ${id}\n\n` +
      `کاربر: ${deposit.userId}\n` +
      `ارز: ${deposit.coin}\n` +
      `مقدار اعلامی: ${deposit.cryptoAmount}\n\n` +
      "مبلغ معادل به تومان را ارسال کنید.\n\n" +
      "⚠️ فقط پس از بررسی واقعی تراکنش، مبلغ را وارد کنید.\n" +
      "برای لغو از /cancel استفاده کنید."
    );
  });

  // ======================================
  // 13. ADMIN REJECT DEPOSIT BUTTON
  // ======================================

  bot.callbackQuery(/^reject:(\d+)$/, async (ctx) => {
    if (!isAdmin(ctx)) {
      return ctx.answerCallbackQuery({
        text: "دسترسی ندارید.",
        show_alert: true
      });
    }

    await ctx.answerCallbackQuery();

    const id = Number(ctx.match[1]);

    const deposit = db.deposits.find(
      x => x.id === id && x.status === "pending"
    );

    if (!deposit) {
      return ctx.reply("این درخواست قبلاً بررسی شده است.");
    }

    deposit.status = "rejected";
    deposit.reviewedAt = new Date().toISOString();

    saveDB();

    try {
      await ctx.api.sendMessage(
        Number(deposit.userId),
        `❌ واریزی شماره ${id} رد شد.`
      );
    } catch (error) {
      console.error(error);
    }

    await ctx.editMessageText(
      `❌ واریزی شماره ${id} رد شد.`
    );
  });

  // ======================================
  // 14. ADMIN DELIVER ORDER BUTTON
  // ======================================

  bot.callbackQuery(/^deliver:(\d+)$/, async (ctx) => {
    if (!isAdmin(ctx)) {
      return ctx.answerCallbackQuery({
        text: "دسترسی ندارید.",
        show_alert: true
      });
    }

    await ctx.answerCallbackQuery();

    const id = Number(ctx.match[1]);

    const order = db.orders.find(
      x => x.id === id && x.status === "pending"
    );

    if (!order) {
      return ctx.reply("این سفارش قبلاً بررسی شده است.");
    }

    adminStates.set(ctx.from.id, {
      step: "deliver_code",
      id
    });

    await ctx.reply(
      `🎁 تحویل سفارش شماره ${id}\n\n` +
      `کاربر: ${order.userId}\n` +
      `مبلغ: ${money(order.amount)} تومان\n\n` +
      "کد هات ووچر را ارسال کنید.\n" +
      "برای لغو از /cancel استفاده کنید."
    );
  });

  // ======================================
  // 15. ADMIN REFUND ORDER BUTTON
  // ======================================

  bot.callbackQuery(/^refund:(\d+)$/, async (ctx) => {
    if (!isAdmin(ctx)) {
      return ctx.answerCallbackQuery({
        text: "دسترسی ندارید.",
        show_alert: true
      });
    }

    await ctx.answerCallbackQuery();

    const id = Number(ctx.match[1]);

    const order = db.orders.find(
      x => x.id === id && x.status === "pending"
    );

    if (!order) {
      return ctx.reply("این سفارش قبلاً بررسی شده است.");
    }

    const user = getUser(order.userId);

    user.balance += order.amount;
    order.status = "refunded";
    order.reviewedAt = new Date().toISOString();

    saveDB();

    try {
      await ctx.api.sendMessage(
        Number(order.userId),
        "↩️ سفارش شما لغو شد.\n\n" +
        `${money(order.amount)} تومان به کیف پول شما برگشت داده شد.`
      );
    } catch (error) {
      console.error(error);
    }

    await ctx.editMessageText(
      `✅ سفارش شماره ${id} لغو شد و مبلغ برگشت داده شد.`
    );
  });

  // ======================================
  // 16. CANCEL COMMAND
  // ======================================

  bot.command("cancel", async (ctx) => {
    userStates.delete(ctx.from.id);
    adminStates.delete(ctx.from.id);

    await ctx.reply(
      "عملیات لغو شد.",
      { reply_markup: mainMenu() }
    );
  });

  // ======================================
  // 17. TEXT MESSAGES
  // ======================================

  bot.on("message:text", async (ctx) => {
    const uid = String(ctx.from.id);
    const userId = ctx.from.id;
    const message = ctx.message.text.trim();

    if (message.startsWith("/")) return;

    // ADMIN INPUTS
    if (isAdmin(ctx) && adminStates.has(userId)) {
      const state = adminStates.get(userId);

      // APPROVE DEPOSIT AMOUNT
      if (state.step === "approve_amount") {
        const amount = Number(
          message.replace(/[,\s٬]/g, "")
        );

        if (!Number.isSafeInteger(amount) || amount <= 0) {
          return ctx.reply("❌ مبلغ معتبر وارد کنید.");
        }

        const deposit = db.deposits.find(
          x => x.id === state.id && x.status === "pending"
        );

        if (!deposit) {
          adminStates.delete(userId);
          return ctx.reply("واریزی پیدا نشد یا قبلاً بررسی شده است.");
        }

        const user = getUser(deposit.userId);

        user.balance += amount;
        deposit.status = "approved";
        deposit.amountToman = amount;
        deposit.reviewedAt = new Date().toISOString();

        saveDB();
        adminStates.delete(userId);

        try {
          await ctx.api.sendMessage(
            Number(deposit.userId),
            "✅ واریزی شما تأیید شد.\n\n" +
            `مبلغ افزوده‌شده: ${money(amount)} تومان\n` +
            `موجودی جدید: ${money(user.balance)} تومان`
          );
        } catch (error) {
          console.error(error);
        }

        return ctx.reply(
          `✅ واریزی شماره ${deposit.id} تأیید شد.\n` +
          `مبلغ: ${money(amount)} تومان`
        );
      }

      // DELIVER VOUCHER CODE
      if (state.step === "deliver_code") {
        const order = db.orders.find(
          x => x.id === state.id && x.status === "pending"
        );

        if (!order) {
          adminStates.delete(userId);
          return ctx.reply("سفارش پیدا نشد یا قبلاً بررسی شده است.");
        }

        try {
          await ctx.api.sendMessage(
            Number(order.userId),
            "🎉 سفارش شما تکمیل شد!\n\n" +
            `🎁 کد هات ووچر:\n${message}`
          );

          order.status = "delivered";
          order.deliveredAt = new Date().toISOString();

          saveDB();
          adminStates.delete(userId);

          return ctx.reply("✅ کد ووچر با موفقیت ارسال شد.");
        } catch (error) {
          console.error(error);
          return ctx.reply("❌ ارسال کد انجام نشد.");
        }
      }
    }

    const user = getUser(userId);
    const state = userStates.get(userId);

    if (!state) {
      return ctx.reply(
        "لطفاً از منوی ربات استفاده کنید.",
        { reply_markup: mainMenu() }
      );
    }

    // DEPOSIT AMOUNT
    if (
      state.step === "trx_amount" ||
      state.step === "usdt_amount"
    ) {
      const coin = state.step === "trx_amount" ? "TRX" : "USDT";

      const amount = Number(message.replace(",", "."));
      const minimum = coin === "TRX" ? MIN_TRX : MIN_USDT;

      if (!Number.isFinite(amount) || amount < minimum) {
        return ctx.reply(
          `❌ حداقل واریز ${minimum} ${coin} است. دوباره مقدار را وارد کنید.`
        );
      }

      userStates.set(userId, {
        step: "deposit_txid",
        coin,
        amount
      });

      return ctx.reply(
        `مقدار اعلامی: ${amount} ${coin}\n\n` +
        "حالا شناسه تراکنش (TXID) را ارسال کنید.",
        { reply_markup: backButton("charge") }
      );
    }

    // DEPOSIT TXID
    if (state.step === "deposit_txid") {
      const coin = state.coin;
      const txid = message;

      if (txid.length < 20 || txid.length > 150) {
        return ctx.reply("❌ شناسه تراکنش معتبر نیست.");
      }

      const duplicate = db.deposits.some(
        x => x.txid.toLowerCase() === txid.toLowerCase()
      );

      if (duplicate) {
        return ctx.reply("❌ این شناسه تراکنش قبلاً ثبت شده است.");
      }

      const deposit = {
        id: db.nextDepositId++,
        userId: uid,
        coin,
        cryptoAmount: state.amount,
        txid,
        status: "pending",
        createdAt: new Date().toISOString()
      };

      db.deposits.push(deposit);

      userStates.delete(userId);
      saveDB();

      await ctx.reply(
        "✅ درخواست واریز شما ثبت شد.\n\n" +
        `شماره پیگیری: ${deposit.id}\n` +
        "پس از بررسی مدیر، نتیجه اعلام خواهد شد.",
        { reply_markup: mainMenu() }
      );

      await sendAdmin(
        ctx,
        "🔔 واریزی جدید\n\n" +
        `شماره: ${deposit.id}\n` +
        `نام کاربر: ${ctx.from.first_name || ""}\n` +
        `شناسه کاربر: ${uid}\n` +
        `ارز: ${coin}\n` +
        `مقدار: ${deposit.cryptoAmount}\n` +
        `TXID:\n${txid}\n\n` +
        "پس از بررسی تراکنش، تصمیم بگیرید.",
        depositAdminMenu(deposit.id)
      );

      return;
    }

    // VOUCHER ORDER AMOUNT
    if (state.step === "order_amount") {
      const amount = Number(
        message.replace(/[,\s٬]/g, "")
      );

      if (!Number.isSafeInteger(amount) || amount <= 0) {
        return ctx.reply("❌ مبلغ را به صورت عدد صحیح وارد کنید.");
      }

      if (amount < MIN_BALANCE) {
        return ctx.reply(
          `حداقل سفارش ${money(MIN_BALANCE)} تومان است.`
        );
      }

      if (amount > user.balance) {
        return ctx.reply(
          "❌ موجودی کافی نیست.\n\n" +
          `موجودی شما: ${money(user.balance)} تومان`,
          { reply_markup: walletMenu() }
        );
      }

      user.balance -= amount;

      const order = {
        id: db.nextOrderId++,
        userId: uid,
        amount,
        status: "pending",
        createdAt: new Date().toISOString()
      };

      db.orders.push(order);

      userStates.delete(userId);
      saveDB();

      await ctx.reply(
        "✅ سفارش شما ثبت شد.\n\n" +
        `شماره سفارش: ${order.id}\n` +
        `مبلغ: ${money(amount)} تومان\n\n` +
        "پس از بررسی مدیریت، کد ووچر برای شما ارسال می‌شود.",
        { reply_markup: mainMenu() }
      );

      await sendAdmin(
        ctx,
        "🛒 سفارش جدید\n\n" +
        `شماره: ${order.id}\n` +
        `کاربر: ${uid}\n` +
        `مبلغ: ${money(amount)} تومان`,
        orderAdminMenu(order.id)
      );

      return;
    }

    return ctx.reply(
      "لطفاً از منوی ربات استفاده کنید.",
      { reply_markup: mainMenu() }
    );
  });

  // ====================
