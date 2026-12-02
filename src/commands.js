export function registerCommands(bot) {

  // تحديد لغة المستخدم
  function getLanguage(text) {
    return /[\u0600-\u06FF]/.test(text) ? "ar" : "fr";
  }

  // نظام الردود التلقائية
  function getReply(text) {
    const msg = text.toLowerCase();
    const lang = getLanguage(text);

    // التحية
    if (/bonjour|salut|bonsoir|hello|salam|مرحبا|السلام|سلام/.test(msg)) {
      return lang === "ar"
        ? "مرحباً بك! 👋 نحن سعداء بتواصلك معنا. كيف يمكننا مساعدتك؟"
        : "Bonjour et bienvenue ! 👋 Notre équipe est à votre écoute. Comment pouvons-nous vous aider ?";
    }

    // الدفع
    if (/paiement|payment|payer|payé|دفع|الدفع|دفعت/.test(msg)) {
      return lang === "ar"
        ? "💳 شكراً لتواصلك معنا. إذا كانت عملية الدفع قيد المعالجة، يرجى الانتظار قليلاً. فريقنا يتابع طلبات المستخدمين. 🙏"
        : "💳 Merci pour votre message. Si votre paiement est en cours de traitement, nous vous invitons à patienter. Notre équipe reste attentive à votre demande. 🙏";
    }

    // التأخير
    if (/retard|retardé|attente|longtemps|تأخير|تأخر|انتظار/.test(msg)) {
      return lang === "ar"
        ? "⏳ نعتذر عن هذا التأخير. طلبك محل اهتمامنا، ونرجو منك التحلي بالصبر. شكراً لثقتك بنا. 🙏"
        : "⏳ Nous sommes désolés pour cette attente. Votre demande est importante pour nous. Merci pour votre patience et votre confiance. 🙏";
    }

    // الرصيد
    if (/solde|balance|crédit|wallet|رصيد|الرصيد/.test(msg)) {
      return lang === "ar"
        ? "💰 بخصوص رصيدك، يرجى التحقق من حسابك. إذا واجهت مشكلة، أرسل تفاصيل طلبك لفريق الدعم."
        : "💰 Concernant votre solde, veuillez vérifier votre compte. Si vous rencontrez un problème, contactez notre équipe avec les détails de votre demande.";
    }

    // مشكلة
    if (/problème|probleme|bug|erreur|مشكل|مشكلة|خطأ/.test(msg)) {
      return lang === "ar"
        ? "⚠️ نأسف لمواجهتك هذه المشكلة. نحن هنا لمساعدتك. يرجى شرح المشكلة بالتفصيل."
        : "⚠️ Nous sommes désolés pour ce problème. Nous sommes là pour vous aider. Pouvez-vous nous donner plus de détails ?";
    }

    // الشكر
    if (/merci|thanks|thank you|شكرا|شكراً/.test(msg)) {
      return lang === "ar"
        ? "العفو! 😊 نحن دائماً سعداء بخدمتك."
        : "Avec plaisir ! 😊 Nous sommes toujours heureux de vous aider.";
    }

    // طلب المساعدة
    if (/aide|help|support|مساعدة|ساعدني/.test(msg)) {
      return lang === "ar"
        ? "🤝 نحن هنا لمساعدتك. اكتب استفسارك وسنحاول توجيهك بالشكل المناسب."
        : "🤝 Nous sommes là pour vous aider. Expliquez-nous votre demande et nous vous orienterons.";
    }

    // الرد العام
    return lang === "ar"
      ? "👋 شكراً لرسالتك. لقد استلمنا استفسارك. فريق الدعم يهتم بطلبك. إذا كان الأمر يتعلق بالدفع، يرجى إرسال تفاصيل العملية. 🙏"
      : "👋 Merci pour votre message. Nous avons bien reçu votre demande. Notre équipe reste attentive à votre situation. Pour toute question concernant un paiement, merci de préciser les détails de l'opération. 🙏";
  }

  // البداية
  bot.command("start", (ctx) => {
    ctx.reply(
      "👋 Bienvenue ! Notre assistance est disponible pour répondre à vos questions.\n\nمرحباً بك! نحن هنا للإجابة عن استفساراتك."
    );
  });

  // المساعدة
  bot.command("help", (ctx) => {
    ctx.reply(
      "🤝 Service Client / خدمة العملاء\n\n" +
      "Vous pouvez nous envoyer vos questions à tout moment.\n" +
      "يمكنك إرسال استفساراتك في أي وقت."
    );
  });

  // فحص البوت
  bot.command("ping", (ctx) => ctx.reply("✅ Bot actif / البوت يعمل"));

  // معلومات الحساب
  bot.command("id", (ctx) => {
    ctx.reply(
      `Chat ID: ${ctx.chat.id}\nUser ID: ${ctx.from?.id ?? "unknown"}`
    );
  });

  // الرد التلقائي على الرسائل
  bot.on("message:text", async (ctx) => {
    const text = ctx.message.text;

    // تجاهل الأوامر
    if (text.startsWith("/")) return;

    const reply = getReply(text);

    await ctx.reply(reply, {
      reply_parameters: {
        message_id: ctx.message.message_id
      }
    });
  });

}
