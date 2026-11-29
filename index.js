
const { Telegraf, Markup } = require("telegraf");
const fs = require("fs");
const path = require("path");

// ======================================
// 1. SETTINGS
// ======================================

const TOKEN =
  process.env.BOT_TOKEN ||
  process.env.TELEGRAM_BOT_TOKEN ||
  process.env.TELEGRAM_TOKEN ||
  process.env.TOKEN;

const ADMIN_ID = 6853868001;

const TRON_WALLET = "TY82m8V13p216g6KFWN6cagqKpko98bKFS";
const USDT_WALLET = "0xd8F0B7E7B4D6B881a9198B509eEa12ED0ebb6BA4";

const MIN_TRX = 2;
const MIN_USDT = 0.5;
const MIN_BALANCE = 100000;

if (!TOKEN) {
  throw new Error("BOT_TOKEN is missing in Environment Variables");
}

const DB_FILE = path.join(__dirname, "wallet-data.json");

// ======================================
// 2. DATABASE
// ======================================

function loadDB() {
  if (!fs.existsSync(DB_FILE)) {
    return {
      users: {},
      deposits: [],
      orders: [],
      nextDepositId: 1,
      nextOrderId: 1
    };
  }

  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}

let db = loadDB();

function saveDB() {
  const temp = DB_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(db, null, 2));
  fs.renameSync(temp, DB_FILE);
}

function getUser(id) {
  const key = String(id);

  if (!db.users[key]) {
    db.users[key] = { balance: 0, state: null };
    saveDB();
  }

  return db.users[key];
}

function money(value) {
  return Number(value).toLocaleString("en-US");
}

function isAdmin(ctx) {
  return ctx.from && ctx.from.id === ADMIN_ID;
}

function mainMenu() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback("💱 تبدیل به ووچر", "exchange"),
      Markup.button.callback("👛 کیف پول", "wallet")
    ],
    [
      Markup.button.callback("📜 تاریخچه تراکنش‌ها", "history")
    ]
  ]);
}

function backButton(target = "home") {
  return Markup.inlineKeyboard([
    [Markup.button.callback("🔙 بازگشت", target)]
  ]);
}

// ======================================
// 3. BOT START
// ======================================

const bot = new Telegraf(TOKEN);

bot.start(async (ctx) => {
  const user = getUser(ctx.from.id);
  user.state = null;
  saveDB();

  await ctx.reply(
    "🤖 به ربات هات ووچر خوش آمدید!\n\n" +
    "از منوی زیر گزینه موردنظر خود را انتخاب کنید.\n\n" +
    `💰 موجودی شما: ${money(user.balance)} تومان`,
    mainMenu()
  );
});

// ======================================
// 4. MAIN MENU
// ======================================

bot.action("home", async (ctx) => {
  await ctx.answerCbQuery();

  const user = getUser(ctx.from.id);
  user.state = null;
  saveDB();

  await ctx.editMessageText(
    "🏠 منوی اصلی\n\n" +
    `💰 موجودی شما: ${money(user.balance)} تومان`,
    mainMenu()
  );
});

// ======================================
// 5. WALLET
// ======================================

bot.action("wallet", async (ctx) => {
  await ctx.answerCbQuery();

  const user = getUser(ctx.from.id);
  user.state = null;
  saveDB();

  await ctx.editMessageText(
    "👛 کیف پول شما\n\n" +
    `💰 موجودی: ${money(user.balance)} تومان`,
    Markup.inlineKeyboard([
      [Markup.button.callback("➕ شارژ کیف پول", "charge")],
      [Markup.button.callback("🔙 بازگشت", "home")]
    ])
  );
});

bot.action("charge", async (ctx) => {
  await ctx.answerCbQuery();

  const user = getUser(ctx.from.id);
  user.state = null;
  saveDB();

  await ctx.editMessageText(
    "💳 ارز موردنظر برای شارژ را انتخاب کنید:",
    Markup.inlineKeyboard([
      [Markup.button.callback("🔺 ترون TRX | TRC20", "coin_trx")],
      [Markup.button.callback("₮ تتر USDT | BEP20", "coin_usdt")],
      [Markup.button.callback("🔙 بازگشت", "wallet")]
    ])
  );
});

// ======================================
// 6. TRON DEPOSIT
// ======================================

bot.action("coin_trx", async (ctx) => {
  await ctx.answerCbQuery();

  const user = getUser(ctx.from.id);
  user.state = "waiting_trx_amount";
  saveDB();

  await ctx.editMessageText(
    "🔺 شارژ کیف پول با ترون\n\n" +
    "لطفاً مقدار ترون موردنظر را به آدرس زیر واریز کنید:\n\n" +
    `📥 آدرس کیف پول:\n${TRON_WALLET}\n\n` +
    "🌐 شبکه: TRC20\n" +
    `حداقل واریز: ${MIN_TRX} TRX\n\n` +
    "⚠️ فقط از شبکه TRC20 استفاده کنید.\n\n" +
    "مقدار واریزی خود را به صورت عدد ارسال کنید.",
    backButton("charge")
  );
});

// ======================================
// 7. USDT DEPOSIT
// ======================================

bot.action("coin_usdt", async (ctx) => {
  await ctx.answerCbQuery();

  const user = getUser(ctx.from.id);
  user.state = "waiting_usdt_amount";
  saveDB();

  await ctx.editMessageText(
    "₮ شارژ کیف پول با تتر\n\n" +
    "لطفاً مقدار تتر موردنظر را به آدرس زیر واریز کنید:\n\n" +
    `📥 آدرس کیف پول:\n${USDT_WALLET}\n\n` +
    "🌐 شبکه: BEP20 (BSC)\n" +
    `حداقل واریز: ${MIN_USDT} USDT\n\n` +
    "⚠️ فقط از شبکه BEP20 استفاده کنید.\n\n" +
    "مقدار واریزی خود را به صورت عدد ارسال کنید.",
    backButton("charge")
  );
});

// ======================================
// 8. EXCHANGE
// ======================================

bot.action("exchange", async (ctx) => {
  await ctx.answerCbQuery();

  const user = getUser(ctx.from.id);
  user.state = null;
  saveDB();

  if (user.balance < MIN_BALANCE) {
    await ctx.editMessageText(
      "❌ موجودی شما کمتر از ۱۰۰٬۰۰۰ تومان است.\n\n" +
      "برای تبدیل ووچر لطفاً حساب خود را از طریق کیف پول شارژ کنید.",
      Markup.inlineKeyboard([
        [Markup.button.callback("👛 شارژ کیف پول", "charge")],
        [Markup.button.callback("🔙 بازگشت", "home")]
      ])
    );
    return;
  }

  user.state = "waiting_order_amount";
  saveDB();

  await ctx.editMessageText(
    "💱 خرید هات ووچر\n\n" +
    `💰 موجودی شما: ${money(user.balance)} تومان\n\n` +
    "مبلغ ووچر موردنظر را به تومان ارسال کنید.\n" +
    "حداقل سفارش: ۱۰۰٬۰۰۰ تومان"
  );
});

// ======================================
// 9. HISTORY
// ======================================

bot.action("history", async (ctx) => {
  await ctx.answerCbQuery();

  const uid = String(ctx.from.id);
  const user = getUser(uid);

  const deposits = db.deposits
    .filter(d => d.userId === uid)
    .slice(-5)
    .reverse();

  const orders = db.orders
    .filter(o => o.userId === uid)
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

  await ctx.editMessageText(msg, mainMenu());
});

// ======================================
// 10. ADMIN PANEL
// ======================================

bot.command("admin", async (ctx) => {
  if (!isAdmin(ctx)) return;

  const deposits = db.deposits.filter(d => d.status === "pending");
  const orders = db.orders.filter(o => o.status === "pending");

  let msg = "🛠 پنل مدیریت\n\n";
  msg += "واریزی‌های در انتظار:\n";

  if (!deposits.length) msg += "موردی وجود ندارد.\n";

  for (const d of deposits) {
    msg +=
      `\nشماره: ${d.id}\n` +
      `کاربر: ${d.userId}\n` +
      `ارز: ${d.coin}\n` +
      `مقدار اعلامی: ${d.cryptoAmount}\n` +
      `TXID: ${d.txid}\n`;
  }

  msg += "\nسفارش‌های در انتظار:\n";

  if (!orders.length) msg += "موردی وجود ندارد.\n";

  for (const o of orders) {
    msg +=
      `\nشماره: ${o.id}\n` +
      `کاربر: ${o.userId}\n` +
      `مبلغ: ${money(o.amount)} تومان\n`;
  }

  msg +=
    "\nدستورات:\n" +
    "/approve ID مبلغ_تومان\n" +
    "/reject ID\n" +
    "/deliver ID کد_ووچر\n" +
    "/refund ID";

  await ctx.reply(msg);
});

// ======================================
// 11. APPROVE DEPOSIT
// ======================================

bot.command("approve", async (ctx) => {
  if (!isAdmin(ctx)) return;

  const args = ctx.message.text.trim().split(/\s+/);
  const id = Number(args[1]);
  const amount = Number(args[2]);

  if (
    !Number.isSafeInteger(id) ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  ) {
    await ctx.reply("فرمت صحیح:\n/approve ID مبلغ_تومان");
    return;
  }

  const deposit = db.deposits.find(
    d => d.id === id && d.status === "pending"
  );

  if (!deposit) {
    await ctx.reply("واریزی پیدا نشد یا قبلاً بررسی شده است.");
    return;
  }

  const user = getUser(deposit.userId);

  deposit.status = "approved";
  deposit.amountToman = amount;
  user.balance += amount;

  saveDB();

  await ctx.reply(
    `✅ واریزی شماره ${id} تأیید شد.\n` +
    `مبلغ افزوده‌شده: ${money(amount)} تومان`
  );

  await ctx.telegram.sendMessage(
    Number(deposit.userId),
    "✅ واریزی شما تأیید شد.\n\n" +
    `مبلغ افزوده‌شده: ${money(amount)} تومان\n` +
    `موجودی جدید: ${money(user.balance)} تومان`
  );
});

// ======================================
// 12. REJECT DEPOSIT
// ======================================

bot.command("reject", async (ctx) => {
  if (!isAdmin(ctx)) return;

  const id = Number(ctx.message.text.trim().split(/\s+/)[1]);

  if (!Number.isSafeInteger(id)) {
    await ctx.reply("فرمت: /reject ID");
    return;
  }

  const deposit = db.deposits.find(
    d => d.id === id && d.status === "pending"
  );

  if (!deposit) {
    await ctx.reply("واریزی پیدا نشد.");
    return;
  }

  deposit.status = "rejected";
  saveDB();

  await ctx.reply("❌ واریزی رد شد.");

  await ctx.telegram.sendMessage(
    Number(deposit.userId),
    "❌ واریزی شما تأیید نشد."
  );
});

// ======================================
// 13. DELIVER VOUCHER
// ======================================

bot.command("deliver", async (ctx) => {
  if (!isAdmin(ctx)) return;

  const args = ctx.message.text.trim().split(/\s+/);
  const id = Number(args[1]);
  const code = args.slice(2).join(" ");

  if (!Number.isSafeInteger(id) || !code) {
    await ctx.reply("فرمت:\n/deliver ID کد_ووچر");
    return;
  }

  const order = db.orders.find(
    o => o.id === id && o.status === "pending"
  );

  if (!order) {
    await ctx.reply("سفارش پیدا نشد.");
    return;
  }

  try {
    await ctx.telegram.sendMessage(
      Number(order.userId),
      "🎉 سفارش شما تکمیل شد!\n\n" +
      `🎁 کد هات ووچر:\n${code}`
    );

    order.status = "delivered";
    order.deliveredAt = new Date().toISOString();
    saveDB();

    await ctx.reply("✅ کد ووچر ارسال شد.");
  } catch (error) {
    console.error(error);
    await ctx.reply("ارسال کد انجام نشد. سفارش همچنان در انتظار است.");
  }
});

// ======================================
// 14. REFUND ORDER
// ======================================

bot.command("refund", async (ctx) => {
  if (!isAdmin(ctx)) return;

  const id = Number(ctx.message.text.trim().split(/\s+/)[1]);

  if (!Number.isSafeInteger(id)) {
    await ctx.reply("فرمت: /refund ID");
    return;
  }

  const order = db.orders.find(
    o => o.id === id && o.status === "pending"
  );

  if (!order) {
    await ctx.reply("سفارش پیدا نشد.");
    return;
  }

  const user = getUser(order.userId);

  user.balance += order.amount;
  order.status = "refunded";
  saveDB();

  await ctx.reply("✅ مبلغ سفارش بازگردانده شد.");

  await ctx.telegram.sendMessage(
    Number(order.userId),
    `سفارش لغو شد.\n${money(order.amount)} تومان به کیف پول شما برگشت.`
  );
});

// ======================================
// 15. CANCEL
// ======================================

bot.command("cancel", async (ctx) => {
  const user = getUser(ctx.from.id);
  user.state = null;
  saveDB();

  await ctx.reply("عملیات لغو شد.", mainMenu());
});

// ======================================
// 16. USER TEXT MESSAGES
// ======================================

bot.on("text", async (ctx) => {
  const uid = String(ctx.from.id);
  const user = getUser(uid);
  const message = ctx.message.text.trim();

  if (message.startsWith("/")) return;

  // Deposit amount
  if (
    user.state === "waiting_trx_amount" ||
    user.state === "waiting_usdt_amount"
  ) {
    const coin = user.state === "waiting_trx_amount" ? "TRX" : "USDT";
    const amount = Number(message.replace(",", "."));
    const minimum = coin === "TRX" ? MIN_TRX : MIN_USDT;

    if (!Number.isFinite(amount) || amount < minimum) {
      await ctx.reply(
        `❌ حداقل واریز ${minimum} ${coin} است. دوباره مقدار را ارسال کنید.`
      );
      return;
    }

    user.pendingAmount = amount;
    user.state = coin === "TRX" ? "waiting_trx_txid" : "waiting_usdt_txid";
    saveDB();

    await ctx.reply(
      `مقدار اعلامی: ${amount} ${coin}\n\n` +
      "حالا شناسه تراکنش (TXID) را ارسال کنید."
    );
    return;
  }

  // Deposit TXID
  if (
    user.state === "waiting_trx_txid" ||
    user.state === "waiting_usdt_txid"
  ) {
    const coin = user.state === "waiting_trx_txid" ? "TRX" : "USDT";

    if (message.length < 20 || message.length > 150) {
      await ctx.reply("❌ شناسه تراکنش صحیح نیست. دوباره ارسال کنید.");
      return;
    }

    if (db.deposits.some(d => d.txid === message)) {
      await ctx.reply("❌ این شناسه قبلاً ثبت شده است.");
      return;
    }

    const deposit = {
      id: db.nextDepositId++,
      userId: uid,
      coin,
      cryptoAmount: user.pendingAmount,
      txid: message,
      status: "pending",
      createdAt: new Date().toISOString()
    };

    db.deposits.push(deposit);
    user.state = null;
    user.pendingAmount = null;
    saveDB();

    await ctx.reply(
      `✅ درخواست واریز ثبت شد.\nشماره پیگیری: ${deposit.id}\n\n` +
      "پس از بررسی تراکنش توسط مدیریت، نتیجه اعلام می‌شود.",
      mainMenu()
    );

    await ctx.telegram.sendMessage(
      ADMIN_ID,
      "🔔 واریزی جدید\n\n" +
      `شماره: ${deposit.id}\n` +
      `کاربر: ${uid}\n` +
      `ارز: ${coin}\n` +
      `مقدار اعلامی: ${deposit.cryptoAmount}\n` +
      `TXID: ${message}\n\n` +
      `/approve ${deposit.id} مبلغ_تومان\n` +
      `/reject ${deposit.id}`
    );
    return;
  }

  // Voucher order
  if (user.state === "waiting_order_amount") {
    const amount = Number(message.replace(/[,\s٬]/g, ""));

    if (!Number.isSafeInteger(amount) || amount <= 0) {
      await ctx.reply("❌ مبلغ را به صورت عدد صحیح وارد کنید.");
      return;
    }

    if (amount < MIN_BALANCE) {
      await ctx.reply("حداقل سفارش ۱۰۰٬۰۰۰ تومان است.");
      return;
    }

    if (amount > user.balance) {
      await ctx.reply(
        `❌ موجودی کافی نیست.\nموجودی: ${money(user.balance)} تومان`
      );
      return;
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
    user.state = null;
    saveDB();

    await ctx.reply(
      "✅ سفارش شما ثبت شد.\n\n" +
      `شماره سفارش: ${order.id}\n` +
      `مبلغ: ${money(amount)} تومان\n\n` +
      "پس از بررسی مدیریت، کد ووچر برای شما ارسال می‌شود.",
      mainMenu()
    );

    await ctx.telegram.sendMessage(
      ADMIN_ID,
      "🛒 سفارش جدید\n\n" +
      `شماره: ${order.id}\n` +
      `کاربر: ${uid}\n` +
      `مبلغ: ${money(amount)} تومان\n\n` +
      `/deliver ${order.id} کد_ووچر\n` +
      `/refund ${order.id}`
    );
    return;
  }

  await ctx.reply("لطفاً از منوی ربات استفاده کنید.", mainMenu());
});

// ======================================
// 17. ERROR HANDLING
// ======================================

bot.catch((err) => {
  console.error("Telegram bot error:", err);
});

// ======================================
// 18. START BOT
// ======================================

bot.launch()
  .then(() => console.log("Hot Voucher Bot is running!"))
  .catch((err) => console.error("Startup error:", err));

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));

