
const TelegramBot = require('node-telegram-bot-api');

const token = process.env.BOT_TOKEN;
if (!token) throw new Error('BOT_TOKEN is missing');

const bot = new TelegramBot(token, { polling: true });

const warnings = new Map();
const spam = new Map();

const linkRegex = /(https?:\/\/|www\.|t\.me\/|telegram\.me\/|bit\.ly\/)/i;

bot.onText(/\/start/, (msg) => {
  bot.sendMessage(
    msg.chat.id,
    '🛡️ Zeyad Group Manager\nبوت حماية وإدارة الجروبات جاهز!'
  );
});

bot.onText(/\/help/, (msg) => {
  bot.sendMessage(msg.chat.id,
    'أوامر المشرفين:\n/locklinks - منع الروابط\n/warn - تحذير عضو بالرد على رسالته\n/mute - كتم عضو بالرد على رسالته\n/unmute - إلغاء الكتم\n/warnings - عرض تحذيرات العضو'
  );
});

bot.on('message', async (msg) => {
  if (!msg.chat || !msg.from || msg.from.is_bot) return;
  if (msg.chat.type === 'private') return;

  const chatId = msg.chat.id;
  const userId = msg.from.id;

  let admins;
  try {
    admins = await bot.getChatAdministrators(chatId);
  } catch {
    return;
  }

  const isAdmin = admins.some(a => a.user.id === userId);
  if (isAdmin) return;

  const settings = warnings.get(`links:${chatId}`);
  const text = msg.text || msg.caption || '';

  if (settings && linkRegex.test(text)) {
    try {
      await bot.deleteMessage(chatId, msg.message_id);
      const key = `${chatId}:${userId}`;
      const count = (warnings.get(key) || 0) + 1;
      warnings.set(key, count);

      if (count >= 3) {
        await bot.restrictChatMember(chatId, userId, {
          permissions: { can_send_messages: false },
          until_date: Math.floor(Date.now() / 1000) + 3600
        });
        await bot.sendMessage(chatId,
          `🔇 تم كتم ${msg.from.first_name} لمدة ساعة بعد 3 مخالفات.`
        );
        warnings.set(key, 0);
      } else {
        await bot.sendMessage(chatId,
          `⚠️ تحذير ${count}/3 لـ ${msg.from.first_name} بسبب إرسال رابط.`
        );
      }
    } catch (e) {
      console.log('Moderation error:', e.message);
    }
    return;
  }

  const now = Date.now();
  const key = `${chatId}:${userId}`;
  const history = (spam.get(key) || []).filter(t => now - t < 5000);
  history.push(now);
  spam.set(key, history);

  if (history.length >= 5) {
    try {
      await bot.deleteMessage(chatId, msg.message_id);
      await bot.restrictChatMember(chatId, userId, {
        permissions: { can_send_messages: false },
        until_date: Math.floor(now / 1000) + 60
      });
      spam.set(key, []);
      await bot.sendMessage(chatId, '⚠️ تم تقييد عضو بسبب تكرار الرسائل.');
    } catch (e) {
      console.log('Spam error:', e.message);
    }
  }
});

bot.onText(/\/locklinks/, async (msg) => {
  const admins = await bot.getChatAdministrators(msg.chat.id);
  if (!admins.some(a => a.user.id === msg.from.id)) return;
  warnings.set(`links:${msg.chat.id}`, true);
  bot.sendMessage(msg.chat.id, '🔒 تم تفعيل منع الروابط.');
});

bot.onText(/\/unlocklinks/, async (msg) => {
  const admins = await bot.getChatAdministrators(msg.chat.id);
  if (!admins.some(a => a.user.id === msg.from.id)) return;
  warnings.delete(`links:${msg.chat.id}`);
  bot.sendMessage(msg.chat.id, '🔓 تم السماح بالروابط.');
});

bot.onText(/\/warn/, async (msg) => {
  if (!msg.reply_to_message) {
    return bot.sendMessage(msg.chat.id, 'رد على رسالة العضو بالأمر /warn');
  }

  const admins = await bot.getChatAdministrators(msg.chat.id);
  if (!admins.some(a => a.user.id === msg.from.id)) return;

  const target = msg.reply_to_message.from;
  const key = `${msg.chat.id}:${target.id}`;
  const count = (warnings.get(key) || 0) + 1;
  warnings.set(key, count);

  bot.sendMessage(msg.chat.id, `⚠️ تحذير ${count}/3 لـ ${target.first_name}`);
});

bot.onText(/\/warnings/, async (msg) => {
  if (!msg.reply_to_message) {
    return bot.sendMessage(msg.chat.id, 'رد على رسالة العضو بالأمر /warnings');
  }
  const target = msg.reply_to_message.from;
  const count = warnings.get(`${msg.chat.id}:${target.id}`) || 0;
  bot.sendMessage(msg.chat.id, `عدد التحذيرات: ${count}/3`);
});

bot.onText(/\/mute/, async (msg) => {
  if (!msg.reply_to_message) {
    return bot.sendMessage(msg.chat.id, 'رد على رسالة العضو بالأمر /mute');
  }
  const admins = await bot.getChatAdministrators(msg.chat.id);
  if (!admins.some(a => a.user.id === msg.from.id)) return;

  const target = msg.reply_to_message.from;
  await bot.restrictChatMember(msg.chat.id, target.id, {
    permissions: { can_send_messages: false }
  });
  bot.sendMessage(msg.chat.id, `🔇 تم كتم ${target.first_name}`);
});

bot.onText(/\/unmute/, async (msg) => {
  if (!msg.reply_to_message) {
    return bot.sendMessage(msg.chat.id, 'رد على رسالة العضو بالأمر /unmute');
  }
  const admins = await bot.getChatAdministrators(msg.chat.id);
  if (!admins.some(a => a.user.id === msg.from.id)) return;

  const target = msg.reply_to_message.from;
  await bot.restrictChatMember(msg.chat.id, target.id, {
    permissions: {
      can_send_messages: true,
      can_send_audios: true,
      can_send_documents: true,
      can_send_photos: true,
      can_send_videos: true,
      can_send_polls: true,
      can_send_other_messages: true,
      can_add_web_page_previews: true
    }
  });
  bot.sendMessage(msg.chat.id, `🔊 تم إلغاء كتم ${target.first_name}`);
});

bot.on('polling_error', err => console.log(err.message));

console.log('Zeyad Group Manager is running!');
