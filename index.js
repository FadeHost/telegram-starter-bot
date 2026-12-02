
import { Bot } from "grammy";
import fs from "node:fs/promises";

const TOKEN =
  process.env.BOT_TOKEN ||
  process.env.TELEGRAM_BOT_TOKEN ||
  process.env.TOKEN;

const GROUP_LINK = "https://t.me/LoveLife0010";
const GROUP_NAME = "Love Life Chat";
const DATA_FILE = "./love_life_data.json";

if (!TOKEN) {
  throw new Error("Bot token is missing. Set BOT_TOKEN in hosting variables.");
}

const bot = new Bot(TOKEN);

let data = {
  points: {},
  names: {},
  warnings: {},
  lastPoint: {}
};

async function loadData() {
  try {
    const saved = await fs.readFile(DATA_FILE, "utf8");
    data = { ...data, ...JSON.parse(saved) };
  } catch {
    await saveData();
  }
}

async function saveData() {
  await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
}

function key(chatId, userId) {
  return `${chatId}:${userId}`;
}

function userName(user) {
  return [user.first_name, user.last_name]
    .filter(Boolean)
    .join(" ") || user.username || "عضو";
}

async function isAdmin(ctx, userId = ctx.from?.id) {
  if (!userId || !ctx.chat || ctx.chat.type === "private") {
    return false;
  }

  try {
    const member = await ctx.api.getChatMember(ctx.chat.id, userId);
    return ["creator", "administrator"].includes(member.status);
  } catch {
    return false;
  }
}

async function requireAdmin(ctx) {
  if (ctx.chat.type === "private") {
    await ctx.reply("هذا الأمر مخصص لإدارة المجموعة.");
    return false;
  }

  if (!(await isAdmin(ctx))) {
    await ctx.reply("هذا الأمر خاص بمشرفي المجموعة فقط.");
    return false;
  }

  return true;
}

function repliedUser(ctx) {
  return ctx.message?.reply_to_message?.from;
}

async function requireReply(ctx) {
  const user = repliedUser(ctx);

  if (!user) {
    await ctx.reply("يجب أن ترد على رسالة العضو المستهدف بهذا الأمر.");
    return null;
  }

  if (user.is_bot) {
    await ctx.reply("لا يمكن استخدام هذا الأمر على بوت.");
    return null;
  }

  return user;
}

function getArgument(ctx) {
  return (ctx.match || "").toString().trim();
}

// START
bot.command("start", async (ctx) => {
  await ctx.reply(
    `أهلاً بك في ${GROUP_NAME}! ❤️\n\n` +
    "مكان للدردشة والتعارف والصداقات.\n\n" +
    "انضم إلى مجموعتنا:\n" +
    GROUP_LINK +
    "\n\nأرسل /help لمعرفة الأوامر."
  );
});

// HELP
bot.command("help", async (ctx) => {
  await ctx.reply(
    "❤️ أوامر Love Life Bot ❤️\n\n" +
    "الأوامر العامة:\n" +
    "/start - الترحيب\n" +
    "/help - المساعدة\n" +
    "/rules - قوانين المجموعة\n" +
    "/ping - اختبار البوت\n" +
    "/id - معرفة المعرفات\n" +
    "/truth - سؤال صراحة\n" +
    "/challenge - تحدي\n" +
    "/event - فعالية عشوائية\n" +
    "/points - نقاطك\n" +
    "/top - ترتيب الأعضاء\n\n" +
    "أوامر الإدارة:\n" +
    "/announce - إعلان في المجموعة\n" +
    "/warn - تحذير عضو بالرد على رسالته\n" +
    "/warnings - معرفة تحذيرات عضو\n" +
    "/resetwarnings - تصفير التحذيرات\n" +
    "/mute - كتم عضو\n" +
    "/unmute - فك الكتم\n" +
    "/ban - حظر عضو\n" +
    "/kick - طرد عضو\n\n" +
    "❤️ استمتع بوقتك معنا!"
  );
});

// RULES
bot.command("rules", async (ctx) => {
  await ctx.reply(
    "📜 قوانين Love Life Chat\n\n" +
    "1. الاحترام المتبادل بين الجميع.\n" +
    "2. ممنوع السب والإهانة.\n" +
    "3. ممنوع التحرش أو الإزعاج.\n" +
    "4. ممنوع نشر الروابط دون إذن الإدارة.\n" +
    "5. احترام خصوصية الأعضاء.\n" +
    "6. ممنوع الإعلانات العشوائية.\n" +
    "7. استمتع بالدردشة والتعارف بأدب.\n\n" +
    "الإدارة تحتفظ بحق اتخاذ الإجراءات اللازمة."
  );
});

// PING
bot.command("ping", async (ctx) => {
  await ctx.reply("❤️ Love Life Bot يعمل بنجاح!");
});

// ID
bot.command("id", async (ctx) => {
  await ctx.reply(
    `Chat ID: ${ctx.chat.id}\n` +
    `User ID: ${ctx.from.id}`
  );
});

// TRUTH
const truthQuestions = [
  "ما أكثر شيء يجعلك سعيداً؟ ❤️",
  "هل تؤمن بالحب من أول نظرة؟",
  "ما أجمل ذكرى في حياتك؟",
  "ما الصفة التي تحبها في الأشخاص؟",
  "هل تفضل الحب أم الصداقة؟",
  "ما الشيء الذي لا تستطيع مسامحته؟",
  "هل سبق أن اشتقت لشخص ولم تخبره؟",
  "ما حلمك الذي تريد تحقيقه؟",
  "ما أكثر شيء يخيفك في العلاقات؟",
  "هل تفضل الصراحة حتى لو كانت مؤلمة؟"
];

bot.command("truth", async (ctx) => {
  const question =
    truthQuestions[Math.floor(Math.random() * truthQuestions.length)];

  await ctx.reply(`💭 سؤال صراحة:\n\n${question}`);
});

// CHALLENGE
const challenges = [
  "اكتب شيئاً جميلاً عن الشخص الذي تتحدث معه. ❤️",
  "أرسل ثلاث إيموجيات تصف شخصيتك.",
  "قل لنا ما هي أغنيتك المفضلة.",
  "صف نفسك بثلاث كلمات.",
  "اكتب رسالة إيجابية لجميع أعضاء المجموعة.",
  "اذكر شيئاً تتمنى تحقيقه هذا العام.",
  "اختر عضواً وقل له كلمة لطيفة.",
  "ما أفضل نصيحة تلقيتها في حياتك؟"
];

bot.command("challenge", async (ctx) => {
  const challenge =
    challenges[Math.floor(Math.random() * challenges.length)];

  await ctx.reply(`🔥 تحدي اليوم:\n\n${challenge}`);
});

// EVENT
const events = [
  "❤️ فعالية التعارف: عرفنا بنفسك في ثلاثة أسطر.",
  "🎭 فعالية الأسئلة: كل عضو يطرح سؤالاً على المجموعة.",
  "💬 فعالية الصراحة: شاركنا إجابة صادقة.",
  "🎵 فعالية الموسيقى: شاركنا أغنيتك المفضلة.",
  "🌟 فعالية الأصدقاء: اكتب كلمة جميلة لشخص هنا."
];

bot.command("event", async (ctx) => {
  const event = events[Math.floor(Math.random() * events.length)];
  await ctx.reply(`🎉 فعالية Love Life:\n\n${event}`);
});

// POINTS
bot.command("points", async (ctx) => {
  const id = key(ctx.chat.id, ctx.from.id);
  const points = data.points[id] || 0;

  await ctx.reply(
    `⭐ نقاطك في المجموعة: ${points}\nواصل المشاركة لتحصل على المزيد!`
  );
});

// TOP
bot.command("top", async (ctx) => {
  const prefix = `${ctx.chat.id}:`;

  const ranking = Object.entries(data.points)
    .filter(([id]) => id.startsWith(prefix))
    .map(([id, points]) => ({
      userId: id.slice(prefix.length),
      points
    }))
    .sort((a, b) => b.points - a.points)
    .slice(0, 10);

  if (!ranking.length) {
    await ctx.reply("لا توجد نقاط مسجلة بعد. ابدأ المشاركة! ❤️");
    return;
  }

  let message = "🏆 أفضل أعضاء Love Life\n\n";

  ranking.forEach((member, index) => {
    const name = data.names[key(ctx.chat.id, member.userId)] || "عضو";
    message += `${index + 1}. ${name} — ${member.points} نقطة\n`;
  });

  await ctx.reply(message);
});

// ANNOUNCE
bot.command("announce", async (ctx) => {
  if (!(await requireAdmin(ctx))) return;

  const message = getArgument(ctx);

  if (!message) {
    await ctx.reply("اكتب الإعلان بعد الأمر /announce");
    return;
  }

  await ctx.reply(`📢 إعلان من إدارة ${GROUP_NAME}\n\n${message}`);
});

// WARN
bot.command("warn", async (ctx) => {
  if (!(await requireAdmin(ctx))) return;

  const user = await requireReply(ctx);
  if (!user) return;

  const id = key(ctx.chat.id, user.id);
  data.warnings[id] = (data.warnings[id] || 0) + 1;
  await saveData();

  await ctx.reply(
    `⚠️ تم تحذير ${userName(user)}.\n` +
    `عدد التحذيرات: ${data.warnings[id]}`
  );
});

// WARNINGS
bot.command("warnings", async (ctx) => {
  if (!(await requireAdmin(ctx))) return;

  const user = await requireReply(ctx);
  if (!user) return;

  const count = data.warnings[key(ctx.chat.id, user.id)] || 0;

  await ctx.reply(
    `⚠️ تحذيرات ${userName(user)}: ${count}`
  );
});

// RESET WARNINGS
bot.command("resetwarnings", async (ctx) => {
  if (!(await requireAdmin(ctx))) return;

  const user = await requireReply(ctx);
  if (!user) return;

  data.warnings[key(ctx.chat.id, user.id)] = 0;
  await saveData();

  await ctx.reply(`تم تصفير تحذيرات ${userName(user)}.`);
});

// MUTE
bot.command("mute", async (ctx) => {
  if (!(await requireAdmin(ctx))) return;

  const user = await requireReply(ctx);
  if (!user) return;

  const minutes = Math.min(
    Math.max(parseInt(getArgument(ctx), 10) || 10, 1),
    10080
  );

  try {
    await ctx.api.restrictChatMember(ctx.chat.id, user.id, {
      permissions: {
        can_send_messages: false,
        can_send_audios: false,
        can_send_documents: false,
        can_send_photos: false,
        can_send_videos: false,
        can_send_video_notes: false,
        can_send_voice_notes: false,
        can_send_polls: false,
        can_send_other_messages: false,
        can_add_web_page_previews: false
      },
      until_date: Math.floor(Date.now() / 1000) + minutes * 60
    });

    await ctx.reply(
      `🔇 تم كتم ${userName(user)} لمدة ${minutes} دقيقة.`
    );
  } catch {
    await ctx.reply("تعذر الكتم. تأكد أن البوت مشرف ولديه صلاحية تقييد الأعضاء.");
  }
});

// UNMUTE
bot.command("unmute", async (ctx) => {
  if (!(await requireAdmin(ctx))) return;

  const user = await requireReply(ctx);
  if (!user) return;

  try {
    await ctx.api.restrictChatMember(ctx.chat.id, user.id, {
      permissions: {
        can_send_messages: true,
        can_send_audios: true,
        can_send_documents: true,
        can_send_photos: true,
        can_send_videos: true,
        can_send_video_notes: true,
        can_send_voice_notes: true,
        can_send_polls: true,
        can_send_other_messages: true,
        can_add_web_page_previews: true
      }
    });

    await ctx.reply(`🔊 تم فك كتم ${userName(user)}.`);
  } catch {
    await ctx.reply("تعذر فك الكتم. تحقق من صلاحيات البوت.");
  }
});

// BAN
bot.command("ban", async (ctx) => {
  if (!(await requireAdmin(ctx))) return;

  const user = await requireReply(ctx);
  if (!user) return;

  try {
    await ctx.api.banChatMember(ctx.chat.id, user.id);
    await ctx.reply(`🚫 تم حظر ${userName(user)}.`);
  } catch {
    await ctx.reply("تعذر الحظر. تحقق من صلاحيات البوت.");
  }
});

// KICK
bot.command("kick", async (ctx) => {
  if (!(await requireAdmin(ctx))) return;

  const user = await requireReply(ctx);
  if (!user) return;

  try {
    await ctx.api.banChatMember(ctx.chat.id, user.id);
    await ctx.api.unbanChatMember(ctx.chat.id, user.id);

    await ctx.reply(`👋 تم طرد ${userName(user)} من المجموعة.`);
  } catch {
    await ctx.reply("تعذر الطرد. تحقق من صلاحيات البوت.");
  }
});

// WELCOME NEW MEMBERS
bot.on("message:new_chat_members", async (ctx) => {
  for (const user of ctx.message.new_chat_members) {
    if (user.is_bot) continue;

    data.names[key(ctx.chat.id, user.id)] = userName(user);
    await saveData();

    await ctx.reply(
      `🌹 أهلاً وسهلاً ${userName(user)}!\n\n` +
      `نورت ${GROUP_NAME} ❤️\n` +
      "نتمنى لك وقتاً جميلاً وصداقات رائعة.\n" +
      "اقرأ القوانين باستخدام /rules"
    );
  }
});

// GROUP MESSAGES, ANTI-LINK AND POINTS
bot.on("message:text", async (ctx) => {
  if (ctx.chat.type === "private") return;

  const text = ctx.message.text;
  if (text.startsWith("/")) return;

  const user = ctx.from;
  if (!user || user.is_bot) return;

  data.names[key(ctx.chat.id, user.id)] = userName(user);

  const linkPattern =
    /(https?:\/\/|www\.|t\.me\/|telegram\.me\/|telegram\.dog\/)/i;

  if (linkPattern.test(text) && !(await isAdmin(ctx, user.id))) {
    try {
      await ctx.deleteMessage();
      await ctx.reply("⚠️ نشر الروابط غير مسموح به في المجموعة.");
    } catch {
      console.log("Could not delete link message. Check bot permissions.");
    }
    return;
  }

  const id = key(ctx.chat.id, user.id);
  const now = Date.now();
  const last = data.lastPoint[id] || 0;

  if (now - last >= 60000) {
    data.points[id] = (data.points[id] || 0) + 1;
    data.lastPoint[id] = now;
  }

  await saveData();
});

// ERROR HANDLING
bot.catch((error) => {
  console.error("Bot error:", error);
});

// START BOT
await loadData();

await bot.api.setMyCommands([
  { command: "start", description: "بدء البوت" },
  { command: "help", description: "قائمة الأوامر" },
  { command: "rules", description: "قوانين المجموعة" },
  { command: "ping", description: "اختبار البوت" },
  { command: "id", description: "معرفة المعرفات" },
  { command: "truth", description: "سؤال صراحة" },
  { command: "challenge", description: "تحدي" },
  { command: "event", description: "فعالية" },
  { command: "points", description: "نقاطك" },
  { command: "top", description: "ترتيب الأعضاء" }
]);

console.log("Love Life Bot is running!");

bot.start({
  allowed_updates: ["message"]
});
    
