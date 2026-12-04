import { InlineKeyboard } from "grammy";

// FAST DANAT - Free Fire Shop

const RUB_PER_TJS = Number(process.env.RUB_PER_TJS || 0);

const products = [
  { id: "d110", type: "diamond", name: "110 💎", price: 9.50 },
  { id: "d310", type: "diamond", name: "310 💎", price: 28 },
  { id: "d526", type: "diamond", name: "526 💎", price: 50 },
  { id: "d1056", type: "diamond", name: "1056 💎", price: 90 },
  { id: "d2180", type: "diamond", name: "2180 💎", price: 175 },
  { id: "d5600", type: "diamond", name: "5600 💎", price: 435 },
  { id: "lite", type: "voucher", name: "Lite 🎟", price: 7.50 },
  { id: "weekly", type: "voucher", name: "Weekly 🎟", price: 18 },
  { id: "monthly", type: "voucher", name: "Monthly 🎟", price: 75 }
];

const users = new Map();

const words = {
  tj: {
    welcome: "💎 Хуш омадед ба FAST DANAT!",
    language: "🌐 Забонро интихоб кунед:",
    currency: "💱 Асъорро интихоб кунед:",
    menu: "🛍 Менюи асосӣ",
    diamonds: "💎 Алмосҳо",
    vouchers: "🎟 Ваучерҳо",
    orders: "📦 Фармоишҳои ман",
    settings: "⚙️ Танзимот",
    back: "⬅️ Бозгашт",
    choose: "Маҳсулотро интихоб кунед:",
    unavailable: "Қурби RUB ҳанӯз танзим нашудааст.",
    selected: "Шумо интихоб кардед:",
    info: "Барои харид API ва усули пардохт бояд пайваст карда шавад.",
    empty: "Ҳоло фармоише нест."
  },
  ru: {
    welcome: "💎 Добро пожаловать в FAST DANAT!",
    language: "🌐 Выберите язык:",
    currency: "💱 Выберите валюту:",
    menu: "🛍 Главное меню",
    diamonds: "💎 Алмазы",
    vouchers: "🎟 Ваучеры",
    orders: "📦 Мои заказы",
    settings: "⚙️ Настройки",
    back: "⬅️ Назад",
    choose: "Выберите товар:",
    unavailable: "Курс RUB ещё не настроен.",
    selected: "Вы выбрали:",
    info: "Для покупки необходимо подключить API и оплату.",
    empty: "Заказов пока нет."
  },
  en: {
    welcome: "💎 Welcome to FAST DANAT!",
    language: "🌐 Choose your language:",
    currency: "💱 Choose currency:",
    menu: "🛍 Main menu",
    diamonds: "💎 Diamonds",
    vouchers: "🎟 Vouchers",
    orders: "📦 My orders",
    settings: "⚙️ Settings",
    back: "⬅️ Back",
    choose: "Choose a product:",
    unavailable: "RUB exchange rate is not configured.",
    selected: "You selected:",
    info: "Payment and supplier API must be connected to complete purchases.",
    empty: "No orders yet."
  }
};

function getUser(id) {
  if (!users.has(id)) {
    users.set(id, { lang: "tj", currency: "TJS" });
  }
  return users.get(id);
}

function priceText(price, currency, t) {
  if (currency === "RUB") {
    if (!RUB_PER_TJS) return t.unavailable;
    return (price * RUB_PER_TJS).toFixed(2) + " RUB";
  }
  return price.toFixed(2) + " TJS";
}

function languageKeyboard() {
  return new InlineKeyboard()
    .text("🇹🇯 Тоҷикӣ", "lang:tj")
    .row()
    .text("🇷🇺 Русский", "lang:ru")
    .row()
    .text("🇬🇧 English", "lang:en");
}

function currencyKeyboard() {
  return new InlineKeyboard()
    .text("🇹🇯 TJS", "currency:TJS")
    .text("🇷🇺 RUB", "currency:RUB")
    .row()
    .text("⬅️", "home");
}

function mainKeyboard(t) {
  return new InlineKeyboard()
    .text(t.diamonds, "diamonds")
    .text(t.vouchers, "vouchers")
    .row()
    .text(t.orders, "orders")
    .text(t.settings, "settings");
}

function productKeyboard(type, currency, t) {
  const kb = new InlineKeyboard();

  for (const p of products.filter(x => x.type === type)) {
    kb.text(
      `${p.name} — ${priceText(p.price, currency, t)}`,
      `product:${p.id}`
    ).row();
  }

  kb.text(t.back, "home");
  return kb;
}

export function registerCommands(bot) {

  bot.command("start", async ctx => {
    const user = getUser(ctx.from.id);

    await ctx.reply(
      words[user.lang].language,
      { reply_markup: languageKeyboard() }
    );
  });

  bot.command("help", ctx =>
    ctx.reply("FAST DANAT Support")
  );

  bot.command("ping", ctx =>
    ctx.reply("FAST DANAT is online!")
  );

  bot.callbackQuery(/^lang:(tj|ru|en)$/, async ctx => {
    const user = getUser(ctx.from.id);
    user.lang = ctx.match[1];

    await ctx.answerCallbackQuery();
    await ctx.reply(
      words[user.lang].currency,
      { reply_markup: currencyKeyboard() }
    );
  });

  bot.callbackQuery(/^currency:(TJS|RUB)$/, async ctx => {
    const user = getUser(ctx.from.id);
    user.currency = ctx.match[1];

    await ctx.answerCallbackQuery();
    const t = words[user.lang];

    await ctx.reply(t.welcome, {
      reply_markup: mainKeyboard(t)
    });
  });

  bot.callbackQuery("home", async ctx => {
    const user = getUser(ctx.from.id);
    await ctx.answerCallbackQuery();

    await ctx.reply(words[user.lang].menu, {
      reply_markup: mainKeyboard(words[user.lang])
    });
  });

  bot.callbackQuery("diamonds", async ctx => {
    const user = getUser(ctx.from.id);
    const t = words[user.lang];

    await ctx.answerCallbackQuery();
    await ctx.reply(t.choose, {
      reply_markup: productKeyboard("diamond", user.currency, t)
    });
  });

  bot.callbackQuery("vouchers", async ctx => {
    const user = getUser(ctx.from.id);
    const t = words[user.lang];

    await ctx.answerCallbackQuery();
    await ctx.reply(t.choose, {
      reply_markup: productKeyboard("voucher", user.currency, t)
    });
  });

  bot.callbackQuery("settings", async ctx => {
    const user = getUser(ctx.from.id);
    await ctx.answerCallbackQuery();

    await ctx.reply(words[user.lang].language, {
      reply_markup: languageKeyboard()
    });
  });

  bot.callbackQuery("orders", async ctx => {
    const user = getUser(ctx.from.id);
    await ctx.answerCallbackQuery();
    await ctx.reply(words[user.lang].empty);
  });

  bot.callbackQuery(/^product:(.+)$/, async ctx => {
    const user = getUser(ctx.from.id);
    const t = words[user.lang];
    const item = products.find(p => p.id === ctx.match[1]);

    await ctx.answerCallbackQuery();

    if (!item) return;

    await ctx.reply(
      `${t.selected}\n${item.name}\n${priceText(item.price, user.currency, t)}\n\n${t.info}`,
      { reply_markup: new InlineKeyboard().text(t.back, "home") }
    );
  });
                                 }// A Telegram bot you can deploy in one click and then make your own.
//
// Two ways to receive updates:
//   polling (default): the bot asks Telegram for updates. Works everywhere,
//     needs no web address, fine for almost every bot.
//   webhook: Telegram pushes updates to https://<your app>/telegram. Set
//     TELEGRAM_MODE=webhook and WEBHOOK_URL to the app's public address.
//
// Handlers live in src/commands.js. This file only wires things up.

import http from "node:http"
import { Bot, webhookCallback } from "grammy"
import { registerCommands } from "./src/commands.js"

const token = process.env.TELEGRAM_BOT_TOKEN
if (!token) {
  console.error("TELEGRAM_BOT_TOKEN is missing. Open Telegram, talk to @BotFather, send /newbot, and set the token it gives you as an environment variable.")
  process.exit(1)
}

const mode = (process.env.TELEGRAM_MODE || "polling").trim().toLowerCase()
const bot = new Bot(token)

registerCommands(bot)

bot.catch((err) => {
  console.error("[bot] error while handling an update:", err.error ?? err)
})

function explain(err) {
  const code = err?.error_code ?? err?.response?.error_code
  if (code === 401) {
    console.error("Telegram rejected the token (401 Unauthorized). Copy it again from @BotFather; a revoked token stops working at once.")
  } else if (code === 404) {
    console.error("Telegram answered 404: the token is not a bot token. It looks like 123456789:AAF... and comes from @BotFather.")
  } else {
    console.error("[bot] could not reach Telegram:", err?.message ?? err)
  }
}

async function main() {
  let me
  try {
    me = await bot.api.getMe()
  } catch (err) {
    explain(err)
    process.exit(1)
  }
  console.log(`[bot] logged in as @${me.username} (${mode} mode)`)

  if (mode === "webhook") {
    const url = (process.env.WEBHOOK_URL || "").trim().replace(/\/$/, "")
    if (!url.startsWith("https://")) {
      console.error("WEBHOOK_URL is missing or not https. Set it to the app's public address, for example https://my-bot.fadehost.app")
      process.exit(1)
    }
    const secret = (process.env.WEBHOOK_SECRET || "").trim() || undefined
    const port = Number(process.env.PORT || 3000)
    const handle = webhookCallback(bot, "http", { secretToken: secret })

    http
      .createServer((req, res) => {
        if (req.method === "POST" && req.url === "/telegram") return handle(req, res)
        if (req.method === "GET" && req.url === "/") {
          res.writeHead(200, { "content-type": "text/plain" })
          return res.end(`@${me.username} is running`)
        }
        res.writeHead(404)
        res.end()
      })
      .listen(port, () => console.log(`[bot] webhook server listening on port ${port}`))

    await bot.api.setWebhook(`${url}/telegram`, { secret_token: secret })
    console.log(`[bot] webhook set to ${url}/telegram`)
    return
  }

  // Polling: make sure no webhook is left over from an earlier webhook run.
  await bot.api.deleteWebhook().catch(() => {})

  // Telegram gives a bot's updates to one poller at a time. When the same
  // token is already running somewhere else (your own computer, another
  // host, a second copy of this app), Telegram answers 409 and this copy
  // loses. It does not crash over that: it waits, asks again less and less
  // often, and takes over by itself once the other copy has stopped.
  let wait = 20
  let waitingForOther = false
  for (;;) {
    const began = Date.now()
    let settled
    try {
      await bot.start({
        onStart: () => {
          if (!waitingForOther) {
            console.log("[bot] polling for updates")
            return
          }
          // The library reports a start before the first poll is answered,
          // so only a poll that survives a while means the other copy is gone.
          settled = setTimeout(() => {
            waitingForOther = false
            wait = 20
            console.log("[bot] the other copy has stopped, this one is receiving updates now")
          }, 45_000)
        },
      })
      return
    } catch (err) {
      clearTimeout(settled)
      const code = err?.error_code ?? err?.response?.error_code
      if (code === 401 || code === 404) {
        explain(err)
        process.exit(1)
      }
      // It had been running fine for a while: this is a new episode.
      if (Date.now() - began > 120_000) {
        wait = 20
        waitingForOther = false
      }
      if (code === 409) {
        if (!waitingForOther) {
          console.error("[bot] another copy of this bot is running with the same token, and Telegram allows one at a time. Stop the other copy and this one takes over by itself. Nothing else needs to change here.")
          waitingForOther = true
        }
      } else {
        console.error("[bot] polling stopped:", err?.message ?? err)
      }
      console.error(`[bot] trying again in ${wait} seconds`)
      await new Promise((resolve) => setTimeout(resolve, wait * 1000))
      wait = Math.min(wait * 2, 300)
    }
  }
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    console.log(`[bot] ${signal}, stopping`)
    bot.stop().finally(() => process.exit(0))
  })
}

main()
