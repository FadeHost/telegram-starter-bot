const fs = require("fs");
const path = require("path");
const TelegramBot = require("node-telegram-bot-api");

const token = process.env.TELEGRAM_BOT_TOKEN || process.env.BOT_TOKEN;
if (!token) {
  console.error("Missing TELEGRAM_BOT_TOKEN");
  process.exit(1);
}

// ကိုယ့် Telegram Numeric ID ကို ဒီထဲမှာ ထည့်ပါ (ဥပမာ - [123456789])
const ADMIN_IDS = [5353353975];

const DATA_FILE = path.join(__dirname, "data.json");

const CATEGORIES = [
  "Music Video",
  "Wedding Video",
  "Commercial Video",
  "Event Video",
  "Documentary"
];

const defaultData = {
  settings: {
    about: "ကျွန်ုပ်တို့ Production House အကြောင်းကို Admin Panel မှ ပြင်ဆင်နိုင်ပါသည်။",
    services: "Music Video, Wedding Video, Commercial Video, Event Video, Documentary ဝန်ဆောင်မှုများ။",
    booking: "Booking တင်ရန် လိုအပ်သော အချက်အလက်များကို Admin Panel မှ ပြင်ဆင်နိုင်ပါသည်။",
    faq: "မေးမြန်းလိုသည်များကို ဒီမှာ ရေးပို့နိုင်ပါသည်။",
    contact: "ဆက်သွယ်ရန် ဖုန်းနံပါတ် / လိပ်စာကို Admin Panel မှ ပြင်ဆင်နိုင်ပါသည်။"
  },
  media: {
    "Music Video": [],
    "Wedding Video": [],
    "Commercial Video": [],
    "Event Video": [],
    "Documentary": []
  }
};

function loadData() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, JSON.stringify(defaultData, null, 2));
      return JSON.parse(JSON.stringify(defaultData));
    }
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    return {
      settings: { ...defaultData.settings, ...(raw.settings || {}) },
      media: { ...defaultData.media, ...(raw.media || {}) }
    };
  } catch (e) {
    console.error("loadData error:", e);
    return JSON.parse(JSON.stringify(defaultData));
  }
}

function saveData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

let db = loadData();
const adminState = new Map(); // userId -> { mode, category, settingKey }

const bot = new TelegramBot(token, { polling: true });

function isAdmin(userId) {
  return ADMIN_IDS.includes(userId);
}

const mainMenuKeyboard = {
  reply_markup: {
    keyboard: [
      [
        { text: "🏢 ကျွန်ုပ်တို့အကြောင်း:" },
        { text: "🎬 Video Gallery" }
      ],
      [
        { text: "🎥 ဝန်ဆောင်မှုများ" },
        { text: "📅 Booking လုပ်ရန်" }
      ],
      [
        { text: "💬 မေးမြန်းရန်" },
        { text: "📞 ဆက်သွယ်ရန်" }
      ]
    ],
    resize_keyboard: true
  }
};

function getCategoryInlineKeyboard() {
  const rows = CATEGORIES.map((cat) => [
    { text: cat, callback_data: `cat:${cat}` }
  ]);
  rows.push([{ text: "အားလုံး", callback_data: "cat:ALL" }]);
  return {
    reply_markup: {
      inline_keyboard: rows
    }
  };
}

function getAdminMenuKeyboard() {
  return {
    reply_markup: {
      inline_keyboard: [
        [{ text: "➕ Video / Photo ထည့်ရန်", callback_data: "adm:add_media" }],
        [{ text: "✏️ Menu စာသားများ (Settings) ပြင်ရန်", callback_data: "adm:settings" }],
        [{ text: "📊 Media စာရင်းကြည့်ရန်", callback_data: "adm:list_media" }],
        [{ text: "❌ Cancel Mode", callback_data: "adm:cancel" }]
      ]
    }
  };
}

function getAdminCategoryKeyboard(prefix) {
  return {
    reply_markup: {
      inline_keyboard: CATEGORIES.map((cat) => [
        { text: cat, callback_data: `${prefix}:${cat}` }
      ])
    }
  };
}

function getSettingsEditKeyboard() {
  return {
    reply_markup: {
      inline_keyboard: [
        [{ text: "🏢 ကျွန်ုပ်တို့အကြောင်း:", callback_data: "set:about" }],
        [{ text: "🎥 ဝန်ဆောင်မှုများ", callback_data: "set:services" }],
        [{ text: "📅 Booking လုပ်ရန်", callback_data: "set:booking" }],
        [{ text: "💬 မေးမြန်းရန်", callback_data: "set:faq" }],
        [{ text: "📞 ဆက်သွယ်ရန်", callback_data: "set:contact" }]
      ]
    }
  };
}

async function sendMediaList(chatId, category) {
  db = loadData();
  const targetCats = category === "ALL" ? CATEGORIES : [category];
  let foundCount = 0;

  for (const cat of targetCats) {
    const items = db.media[cat] || [];
    for (const item of items) {
      foundCount++;
      const caption = `📁 *${cat}*\n${item.caption || ""}`.trim();
      if (item.type === "video") {
        await bot.sendVideo(chatId, item.fileId, { caption, parse_mode: "Markdown" });
      } else if (item.type === "photo") {
        await bot.sendPhoto(chatId, item.fileId, { caption, parse_mode: "Markdown" });
      }
    }
  }

  if (foundCount === 0) {
    await bot.sendMessage(chatId, "ဒီအမျိုးအစားအတွက် Video မတင်ရသေးပါ။");
  }
}

bot.onText(/\/start/, (msg) => {
  adminState.delete(msg.from.id);
  bot.sendMessage(
    msg.chat.id,
    "မင်္ဂလာပါ။ အောက်ပါ Menu မှတစ်ဆင့် ရွေးချယ်နိုင်ပါသည်။",
    mainMenuKeyboard
  );
});

bot.onText(/\/admin/, (msg) => {
  if (!isAdmin(msg.from.id)) {
    return bot.sendMessage(msg.chat.id, "Admin အသုံးပြုခွင့် မရှိပါ။");
  }
  adminState.delete(msg.from.id);
  bot.sendMessage(msg.chat.id, "🛠 *Admin Control Panel*", {
    parse_mode: "Markdown",
    ...getAdminMenuKeyboard()
  });
});

bot.on("callback_query", async (query) => {
  const chatId = query.message.chat.id;
  const userId = query.from.id;
  const data = query.data || "";

  await bot.answerCallbackQuery(query.id);

  if (data.startsWith("cat:")) {
    const selectedCat = data.slice(4);
    await sendMediaList(chatId, selectedCat);
    return;
  }

  if (!isAdmin(userId)) return;

  if (data === "adm:cancel") {
    adminState.delete(userId);
    return bot.sendMessage(chatId, "လုပ်ဆောင်ချက်ကို ပယ်ဖျက်လိုက်ပါပြီ။");
  }

  if (data === "adm:add_media") {
    return bot.sendMessage(
      chatId,
      "ဘယ် Category ထဲ Video / Photo ထည့်မလဲ ရွေးပါ —",
      getAdminCategoryKeyboard("addcat")
    );
  }

  if (data.startsWith("addcat:")) {
    const category = data.slice(7);
    adminState.set(userId, { mode: "WAITING_MEDIA", category });
    return bot.sendMessage(
      chatId,
      `*${category}* ထဲ ထည့်လိုသော *Video* သို့မဟုတ် *Photo* ကို ယခု ပို့ပေးပါ (Caption ထည့်လိုပါက တွဲပို့နိုင်ပါသည်)။`,
      { parse_mode: "Markdown" }
    );
  }

  if (data === "adm:settings") {
    return bot.sendMessage(
      chatId,
      "ဘယ် Menu စာသား (Setting) ကို ပြင်ချင်လဲ ရွေးပါ —",
      getSettingsEditKeyboard()
    );
  }

  if (data.startsWith("set:")) {
    const settingKey = data.slice(4);
    adminState.set(userId, { mode: "WAITING_SETTING", settingKey });
    const currentVal = db.settings[settingKey] || "";
    return bot.sendMessage(
      chatId,
      `လက်ရှိ စာသား —\n${currentVal}\n\nစာသားအသစ်ကို ရိုက်ပို့ပေးပါ —`
    );
  }

  if (data === "adm:list_media") {
    db = loadData();
    const summary = CATEGORIES.map(
      (cat) => `• *${cat}:* ${(db.media[cat] || []).length} ခု`
    ).join("\n");
    return bot.sendMessage(chatId, `📊 *ထည့်သွင်းထားသော Media စာရင်း*\n\n${summary}`, {
      parse_mode: "Markdown"
    });
  }
});

bot.on("message", async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const text = msg.text;

  // Admin state handling first
  const state = adminState.get(userId);
  if (state && isAdmin(userId)) {
    if (state.mode === "WAITING_MEDIA") {
      let mediaType = null;
      let fileId = null;

      if (msg.video) {
        mediaType = "video";
        fileId = msg.video.file_id;
      } else if (msg.photo && msg.photo.length > 0) {
        mediaType = "photo";
        fileId = msg.photo[msg.photo.length - 1].file_id;
      }

      if (!mediaType || !fileId) {
        return bot.sendMessage(chatId, "ကျေးဇူးပြု၍ Video သို့မဟုတ် Photo ဖိုင်ကို ပို့ပေးပါ။");
      }

      db = loadData();
      if (!db.media[state.category]) db.media[state.category] = [];
      db.media[state.category].push({
        type: mediaType,
        fileId,
        caption: msg.caption || ""
      });
      saveData(db);
      adminState.delete(userId);

      return bot.sendMessage(
        chatId,
        `✅ *${state.category}* ထဲသို့ ${mediaType === "video" ? "Video" : "Photo"} ထည့်သွင်းပြီးပါပြီ။`,
        { parse_mode: "Markdown" }
      );
    }

    if (state.mode === "WAITING_SETTING" && text && !text.startsWith("/")) {
      db = loadData();
      db.settings[state.settingKey] = text;
      saveData(db);
      adminState.delete(userId);

      return bot.sendMessage(chatId, "✅ Menu စာသား (Setting) ကို ပြင်ဆင်ပြီးပါပြီ။");
    }
  }

  if (!text || text.startsWith("/")) return;

  db = loadData();

  if (text === "🏢 ကျွန်ုပ်တို့အကြောင်း:") {
    return bot.sendMessage(chatId, db.settings.about);
  }
  if (text === "🎬 Video Gallery") {
    return bot.sendMessage(chatId, "အမျိုးအစားရွေးချယ်ပါ။", getCategoryInlineKeyboard());
  }
  if (text === "🎥 ဝန်ဆောင်မှုများ") {
    return bot.sendMessage(chatId, db.settings.services);
  }
  if (text === "📅 Booking လုပ်ရန်") {
    return bot.sendMessage(chatId, db.settings.booking);
  }
  if (text === "💬 မေးမြန်းရန်") {
    return bot.sendMessage(chatId, db.settings.faq);
  }
  if (text === "📞 ဆက်သွယ်ရန်") {
    return bot.sendMessage(chatId, db.settings.contact);
  }
});
