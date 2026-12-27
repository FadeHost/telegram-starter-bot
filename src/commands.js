```javascript
import { InlineKeyboard } from "grammy"

// ضع Telegram ID الخاص بالإدارة هنا لاحقاً
const ADMIN_ID = 0

// تخزين مؤقت للشكاوى أثناء تشغيل البوت
const complaints = new Map()

const mainMenu = new InlineKeyboard()
  .text("💳 أسعار الكروت", "prices")
  .row()
  .text("📶 مشكلة في الإنترنت", "internet")
  .row()
  .text("📢 تقديم شكوى", "complaint")
  .row()
  .text("👨‍💼 التواصل مع الإدارة", "admin")
  .row()
  .text("ℹ️ المساعدة", "help")

export function registerCommands(bot) {

  bot.command("start", async (ctx) => {
    complaints.delete(ctx.from.id)

    await ctx.reply(
      `مرحباً ${ctx.from?.first_name ?? "بك"} 👋

🌐 أهلاً بك في شبكة الأمير فيبر نت

نسعد بخدمتك، ونأمل أن نقدم لك أفضل تجربة إنترنت.

اختر الخدمة التي تحتاج إليها من القائمة التالية:`,
      { reply_markup: mainMenu }
    )
  })

  bot.command("help", async (ctx) => {
    await ctx.reply(
      "📌 خدمات شبكة الأمير فيبر نت\n\n/start - القائمة الرئيسية\n/id - معرفة رقم حسابك\n/cancel - إلغاء الشكوى"
    )
  })

  bot.command("id", async (ctx) => {
    await ctx.reply(
      `Telegram ID: ${ctx.from.id}\nChat ID: ${ctx.chat.id}`
    )
  })

  bot.command("cancel", async (ctx) => {
    complaints.delete(ctx.from.id)
    await ctx.reply("تم إلغاء العملية.", {
      reply_markup: mainMenu
    })
  })

  bot.callbackQuery("prices", async (ctx) => {
    await ctx.answerCallbackQuery()
    await ctx.reply(
      "💳 للاستعلام عن أسعار كروت شبكة الأمير فيبر نت، يرجى التواصل مع الإدارة أو زيارة نقاط البيع."
    )
  })

  bot.callbackQuery("internet", async (ctx) => {
    await ctx.answerCallbackQuery()
    await ctx.reply(
      "📶 لحل مشكلة الإنترنت، يرجى توضيح المشكلة التي تواجهك:\n\n1- متصل بدون إنترنت.\n2- الإنترنت بطيء.\n3- الكرت لا يعمل.\n4- مشكلة أخرى.\n\nيمكنك إرسال شكوى للإدارة من القائمة الرئيسية."
    )
  })

  bot.callbackQuery("admin", async (ctx) => {
    await ctx.answerCallbackQuery()
    await ctx.reply(
      "👨‍💼 للتواصل مع إدارة شبكة الأمير فيبر نت، يمكنك تقديم شكوى وسيتم تجهيزها للإدارة."
    )
  })

  bot.callbackQuery("help", async (ctx) => {
    await ctx.answerCallbackQuery()
    await ctx.reply(
      "اختر الخدمة المناسبة من القائمة الرئيسية، أو استخدم /start للعودة."
    )
  })

  bot.callbackQuery("complaint", async (ctx) => {
    await ctx.answerCallbackQuery()

    complaints.set(ctx.from.id, {
      step: "name",
      name: "",
      card: "",
      message: ""
    })

    await ctx.reply(
      "📢 تقديم شكوى\n\nمن فضلك أرسل اسمك حتى نتمكن من متابعة طلبك.\n\nللإلغاء أرسل /cancel"
    )
  })

  // استقبال بيانات الشكوى
  bot.on("message:text", async (ctx) => {
    const userId = ctx.from.id
    const complaint = complaints.get(userId)
    const message = ctx.message.text

    if (!complaint) {
      return ctx.reply(
        "أهلاً بك في شبكة الأمير فيبر نت 🌐\nاستخدم /start لعرض الخدمات."
      )
    }

    if (complaint.step === "name") {
      complaint.name = message
      complaint.step = "card"

      return ctx.reply(
        "شكراً لك.\n\n💳 الآن أرسل رقم الكرت إن كان متعلقاً بالشكوى، أو اكتب: لا يوجد."
      )
    }

    if (complaint.step === "card") {
      complaint.card = message
      complaint.step = "message"

      return ctx.reply(
        "📝 اكتب الآن تفاصيل الشكوى بالتفصيل حتى نتمكن من مساعدتك."
      )
    }

    if (complaint.step === "message") {
      complaint.message = message

      const report =
        `📢 شكوى جديدة - شبكة الأمير فيبر نت\n\n` +
        `👤 الاسم: ${complaint.name}\n` +
        `💳 رقم الكرت: ${complaint.card}\n` +
        `📝 الشكوى: ${complaint.message}\n\n` +
        `Telegram ID: ${userId}\n` +
        `اسم المستخدم: @${ctx.from.username ?? "غير متوفر"}`

      if (ADMIN_ID !== 0) {
        try {
          await bot.api.sendMessage(ADMIN_ID, report)
        } catch (error) {
          console.error("Admin notification failed:", error)
          await ctx.reply(
            "تعذر إرسال الشكوى للإدارة حالياً. يرجى المحاولة لاحقاً."
          )
          return
        }
      } else {
        console.log("NEW COMPLAINT:", report)
      }

      complaints.delete(userId)

      return ctx.reply(
        ADMIN_ID !== 0
          ? "✅ تم استلام شكواك وإرسالها للإدارة. شكراً لتواصلك معنا."
          : "✅ تم تسجيل الشكوى مؤقتاً.\nسيتم تفعيل الإرسال المباشر للإدارة بعد ضبط حساب الإدارة.",
        { reply_markup: mainMenu }
      )
    }
  })

}
```
