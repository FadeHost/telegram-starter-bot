
import { InlineKeyboard } from "grammy"
import fs from "node:fs/promises"
import path from "node:path"

const FILE = path.join(process.cwd(), "love-data.json")
const ZONE = "Europe/Moscow"

const letters = [
  "Если бы мне пришлось выбирать заново, я бы снова выбрал тебя. ❤️",
  "Ты делаешь мои обычные дни особенными. Я очень дорожу тобой.",
  "Мне не нужно идеальное счастье. Мне достаточно знать, что ты рядом.",
  "Я хочу быть человеком, которому ты можешь рассказать абсолютно всё.",
  "Даже на расстоянии ты остаёшься очень близким моему сердцу.",
  "Если сегодня был трудный день, помни: ты заслуживаешь нежности и заботы.",
  "Мне нравится не только твоя улыбка, но и то, какая ты внутри.",
  "Я хочу собирать с тобой не только красивые моменты, но и обычные дни.",
  "Ты — одна из самых прекрасных частей моей жизни.",
  "Я бы сейчас с удовольствием обнял тебя и никуда не отпускал.",
  "Мне хочется узнавать тебя снова и снова, даже спустя много лет.",
  "Спасибо, что ты есть в моей жизни. ❤️",
  "Я хочу быть рядом не только в счастливые дни, но и в сложные моменты.",
  "Твоя улыбка — мой любимый повод улыбнуться самому.",
  "Я не обещаю быть идеальным, но обещаю стараться понимать тебя.",
  "Если бы любовь была местом, я бы всегда выбирал быть рядом с тобой.",
  "Ты заслуживаешь цветов, заботы, спокойствия и тысячи счастливых моментов.",
  "Я люблю наши разговоры, даже когда мы говорим совершенно ни о чём.",
  "Пусть сегодня у тебя будет хотя бы одна причина улыбнуться. И пусть я буду этой причиной.",
  "Ты не должна быть сильной каждую минуту. Иногда просто позволь себе отдохнуть.",
  "Мне хочется узнавать все твои мечты и помогать им сбываться.",
  "Я выбираю тебя не только в красивые моменты, но и каждый обычный день.",
  "Если бы я мог подарить тебе что-то прямо сейчас, это были бы мои объятия.",
  "Ты важна для меня. Не забывай об этом, пожалуйста.",
  "Я хочу, чтобы рядом со мной ты всегда могла оставаться собой.",
  "Мне повезло встретить человека, о котором хочется заботиться.",
  "Пусть расстояние никогда не заставляет тебя сомневаться в моём отношении к тебе.",
  "Я хочу чаще говорить тебе приятные слова, а ещё чаще подтверждать их поступками.",
  "Ты — моя любимая причина верить в красивые истории.",
  "И ещё одно напоминание: сегодня я снова выбираю тебя. ❤️"
]

const menu = new InlineKeyboard()
  .text("💌 Секретное письмо", "letter").row()
  .text("🫙 Причина любви", "reason").row()
  .text("🥺 У нас ссора", "fight")
  .text("💔 Мне обидно", "hurt").row()
  .text("❤️ Я выбираю тебя", "choose").row()
  .text("🌹 Мы помирились", "peace").row()
  .text("📊 Наша история", "stats")

const reasons = [
  "За твою улыбку ❤️",
  "За твою нежность 🌷",
  "За то, что ты умеешь делать день лучше.",
  "За твой характер и индивидуальность.",
  "За наши разговоры и общие воспоминания.",
  "За то, что рядом с тобой хочется становиться лучше.",
  "За твою искренность.",
  "За то, что ты — это ты. ❤️"
]

let data = {
  subscribers: [],
  fights: 0,
  hurts: 0,
  reconciliations: 0,
  usedLetters: [],
  lastSentDate: ""
}

async function loadData() {
  try {
    data = { ...data, ...JSON.parse(await fs.readFile(FILE, "utf8")) }
  } catch {
    await saveData()
  }
}

async function saveData() {
  await fs.writeFile(FILE, JSON.stringify(data, null, 2), "utf8")
}

function moscowDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date())
}

function moscowTime() {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).format(new Date())
}

function getLetter() {
  if (data.usedLetters.length >= letters.length) {
    data.usedLetters = []
  }

  const available = letters
    .map((_, index) => index)
    .filter(index => !data.usedLetters.includes(index))

  const index = available[Math.floor(Math.random() * available.length)]
  data.usedLetters.push(index)
  return letters[index]
}

async function sendDailyLetter(bot) {
  const recipient = process.env.LOVE_CHAT_ID
  const today = moscowDate()

  if (!recipient || data.lastSentDate === today) return

  try {
    await bot.api.sendMessage(
      recipient,
      `💌 Секретное послание для Любови\n\n${getLetter()}\n\nС любовью, от человека, который выбирает тебя. ❤️`
    )
    data.lastSentDate = today
    await saveData()
    console.log("[love] Daily letter sent")
  } catch (error) {
    console.error("[love] Daily message failed:", error.message)
  }
}

export function registerCommands(bot) {
  bot.command("start", async ctx => {
    const id = ctx.chat.id
    if (!data.subscribers.includes(id)) {
      data.subscribers.push(id)
      await saveData()
    }

    await ctx.reply(
      `Привет, ${ctx.from?.first_name ?? "Любовь"}! ❤️\n\nДобро пожаловать в наше маленькое пространство нежности.\nЗдесь всегда найдётся доброе слово для тебя.`,
      { reply_markup: menu }
    )
  })

  bot.command("help", ctx =>
    ctx.reply("Нажимай кнопки меню, чтобы открывать письма, получать комплименты и отмечать ваши примирения. ❤️")
  )

  bot.command("id", ctx =>
    ctx.reply(`Твой Telegram ID: ${ctx.chat.id}\nСохрани этот номер для настройки ежедневных писем.`)
  )

  bot.callbackQuery("letter", async ctx => {
    await ctx.answerCallbackQuery()
    await ctx.reply(`💌 Только для тебя:\n\n${getLetter()}`, { reply_markup: menu })
    await saveData()
  })

  bot.callbackQuery("reason", async ctx => {
    await ctx.answerCallbackQuery()
    const reason = reasons[Math.floor(Math.random() * reasons.length)]
    await ctx.reply(`🫙 Ещё одна причина, почему я тебя люблю:\n\n${reason}`, { reply_markup: menu })
  })

  bot.callbackQuery("fight", async ctx => {
    data.fights++
    await saveData()
    await ctx.answerCallbackQuery({ text: "Записали. Главное — услышать друг друга ❤️" })
    await ctx.reply("🥺 У нас произошла ссора.\n\nНе ищем виноватых. Давайте попробуем спокойно поговорить.", { reply_markup: menu })
  })

  bot.callbackQuery("hurt", async ctx => {
    data.hurts++
    await saveData()
    await ctx.answerCallbackQuery({ text: "Твои чувства важны ❤️" })
    await ctx.reply("💔 Мне стало обидно.\n\nПожалуйста, давай выслушаем друг друга и постараемся понять, что случилось.", { reply_markup: menu })
  })

  bot.callbackQuery("choose", async ctx => {
    await ctx.answerCallbackQuery()
    await ctx.reply(
      "❤️ Я выбираю тебя.\n\nДавай просто поговорим и всё решим вместе. Я не хочу ссориться с тобой — я хочу быть рядом, слышать тебя и понимать. Ты важнее любой ссоры.",
      { reply_markup: menu }
    )
  })

  bot.callbackQuery("peace", async ctx => {
    data.reconciliations++
    await saveData()
    await ctx.answerCallbackQuery({ text: "Пусть между вами снова будет тепло ❤️" })
    await ctx.reply("🌹 Мы помирились!\n\nСпасибо, что выбираем любовь, диалог и понимание. Обнимаю! ❤️", { reply_markup: menu })
  })

  bot.callbackQuery("stats", async ctx => {
    await ctx.answerCallbackQuery()
    await ctx.reply(
      `❤️ Ваша история\n\n🥺 Ссор: ${data.fights}\n💔 Обид: ${data.hurts}\n🌹 Примирений: ${data.reconciliations}\n\nПомните: вы не против друг друга, вы вместе против проблемы.`,
      { reply_markup: menu }
    )
  })

  // Check the Moscow clock every 15 seconds.
  setInterval(() => {
    if (moscowTime() === "09:00") {
      sendDailyLetter(bot).catch(console.error)
    }
  }, 15_000)
  
  console.log("[love] Romantic features loaded")
}

await loadData()
