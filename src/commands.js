
# ============================================
# UNIVERSAL TELEGRAM BOT - PRO COMMANDS
# Python Telegram Bot 21.11+
# ============================================

import ast
import operator
import logging
from datetime import datetime
from zoneinfo import ZoneInfo

from telegram import (
    Update,
    InlineKeyboardButton,
    InlineKeyboardMarkup
)
from telegram.constants import ParseMode
from telegram.ext import (
    Application,
    CommandHandler,
    MessageHandler,
    CallbackQueryHandler,
    ContextTypes,
    filters
)

logger = logging.getLogger(__name__)

BOT_NAME = "PRO ASSISTANT"
TIMEZONE = ZoneInfo("Asia/Tashkent")


# ============================================
# KEYBOARDS
# ============================================

def main_keyboard():
    return InlineKeyboardMarkup([
        [
            InlineKeyboardButton("📚 Buyruqlar", callback_data="commands"),
            InlineKeyboardButton("ℹ️ Ma'lumot", callback_data="about")
        ],
        [
            InlineKeyboardButton("👤 Profil", callback_data="profile"),
            InlineKeyboardButton("🕒 Vaqt", callback_data="time")
        ]
    ])


# ============================================
# START
# ============================================

async def start(update: Update, context: ContextTypes.DEFAULT_TYPE):

    user = update.effective_user

    text = (
        f"👋 Assalomu alaykum, <b>{user.first_name}</b>!\n\n"
        f"🚀 <b>{BOT_NAME}</b> botiga xush kelibsiz!\n\n"
        "Men sizga turli xizmatlarda yordam beraman.\n\n"
        "👇 Kerakli bo'limni tanlang:"
    )

    await update.message.reply_text(
        text,
        parse_mode=ParseMode.HTML,
        reply_markup=main_keyboard()
    )


# ============================================
# HELP
# ============================================

async def help_command(update: Update, context: ContextTypes.DEFAULT_TYPE):

    text = (
        "📚 <b>BOT BUYRUQLARI</b>\n\n"
        "🚀 /start — Botni boshlash\n"
        "📚 /help — Buyruqlar ro'yxati\n"
        "ℹ️ /about — Bot haqida\n"
        "👤 /id — Telegram ID\n"
        "🕒 /time — Toshkent vaqti\n"
        "🧮 /calc — Kalkulyator\n"
        "👤 /info — Profil ma'lumotlari\n"
        "🔁 /echo — Matnni qaytarish\n\n"
        "💡 Buyruqlardan foydalanish uchun ularni yuboring."
    )

    await update.message.reply_text(
        text,
        parse_mode=ParseMode.HTML
    )


# ============================================
# ABOUT
# ============================================

async def about(update: Update, context: ContextTypes.DEFAULT_TYPE):

    await update.message.reply_text(
        "ℹ️ <b>BOT HAQIDA</b>\n\n"
        f"🤖 Nomi: {BOT_NAME}\n"
        "⚙️ Platforma: Telegram\n"
        "🐍 Dasturlash tili: Python\n"
        "🔧 Framework: python-telegram-bot\n"
        "🌐 Vaqt zonasi: Asia/Tashkent\n\n"
        "✨ Professional universal yordamchi.",
        parse_mode=ParseMode.HTML
    )


# ============================================
# USER ID
# ============================================

async def user_id(update: Update, context: ContextTypes.DEFAULT_TYPE):

    user = update.effective_user

    await update.message.reply_text(
        f"🆔 <b>Sizning ID:</b>\n"
        f"<code>{user.id}</code>",
        parse_mode=ParseMode.HTML
    )


# ============================================
# TIME
# ============================================

async def time_command(update: Update, context: ContextTypes.DEFAULT_TYPE):

    now = datetime.now(TIMEZONE)

    await update.message.reply_text(
        "🕒 <b>TOSHKENT VAQTI</b>\n\n"
        f"📅 Sana: <code>{now:%d.%m.%Y}</code>\n"
        f"⏰ Vaqt: <code>{now:%H:%M:%S}</code>\n"
        "🌍 Zona: Asia/Tashkent",
        parse_mode=ParseMode.HTML
    )


# ============================================
# USER PROFILE
# ============================================

async def info(update: Update, context: ContextTypes.DEFAULT_TYPE):

    user = update.effective_user

    username = (
        f"@{user.username}"
        if user.username
        else "Mavjud emas"
    )

    await update.message.reply_text(
        "👤 <b>FOYDALANUVCHI PROFILI</b>\n\n"
        f"📝 Ism: {user.first_name}\n"
        f"🔗 Username: {username}\n"
        f"🆔 ID: <code>{user.id}</code>\n"
        f"🌐 Til: {user.language_code or 'Noma’lum'}",
        parse_mode=ParseMode.HTML
    )


# ============================================
# SAFE CALCULATOR
# ============================================

OPERATORS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
    ast.USub: operator.neg,
    ast.UAdd: operator.pos
}


def calculate(expression):

    if len(expression) > 100:
        raise ValueError("Ifoda juda uzun.")

    tree = ast.parse(expression, mode="eval")

    def evaluate(node):

        if isinstance(node, ast.Expression):
            return evaluate(node.body)

        if isinstance(node, ast.Constant):
            if type(node.value) not in (int, float):
                raise ValueError("Faqat sonlardan foydalaning.")
            return node.value

        if isinstance(node, ast.BinOp):
            op = OPERATORS.get(type(node.op))

            if op is None:
                raise ValueError("Amal qo'llab-quvvatlanmaydi.")

            left = evaluate(node.left)
            right = evaluate(node.right)

            if isinstance(node.op, ast.Pow) and abs(right) > 10:
                raise ValueError("Daraja juda katta.")

            result = op(left, right)

            if abs(result) > 10**100:
                raise ValueError("Natija juda katta.")

            return result

        if isinstance(node, ast.UnaryOp):
            op = OPERATORS.get(type(node.op))

            if op is None:
                raise ValueError("Noto'g'ri amal.")

            return op(evaluate(node.operand))

        raise ValueError("Noto'g'ri matematik ifoda.")

    return evaluate(tree)


async def calc(update: Update, context: ContextTypes.DEFAULT_TYPE):

    expression = " ".join(context.args)

    if not expression:
        await update.message.reply_text(
            "🧮 Misol:\n<code>/calc 25 * 4 + 10</code>",
            parse_mode=ParseMode.HTML
        )
        return

    try:
        result = calculate(expression)

        await update.message.reply_text(
            f"🧮 <b>KALKULYATOR</b>\n\n"
            f"📥 Ifoda: <code>{expression}</code>\n"
            f"📤 Natija: <code>{result}</code>",
            parse_mode=ParseMode.HTML
        )

    except Exception:
        await update.message.reply_text(
            "❌ Hisoblashda xatolik. Ifodani tekshiring."
        )


# ============================================
# ECHO
# ============================================

async def echo(update: Update, context: ContextTypes.DEFAULT_TYPE):

    if not context.args:
        await update.message.reply_text(
            "✍️ Foydalanish: /echo Salom dunyo"
        )
        return

    await update.message.reply_text(
        "🔁 " + " ".join(context.args)
    )


# ============================================
# CALLBACK BUTTONS
# ============================================

async def button_handler(
    update: Update,
    context: ContextTypes.DEFAULT_TYPE
):

    query = update.callback_query
    await query.answer()

    if query.data == "commands":
        text = (
            "📚 <b>BUYRUQLAR</b>\n\n"
            "/start\n/help\n/about\n/id\n/time\n/calc\n/info\n/echo"
        )

    elif query.data == "about":
        text = (
            "🤖 <b>PRO ASSISTANT</b>\n\n"
            "Python asosida ishlaydigan universal Telegram bot."
        )

    elif query.data == "profile":
        user = query.from_user
        text = (
            "👤 <b>PROFIL</b>\n\n"
            f"Ism: {user.first_name}\n"
            f"ID: <code>{user.id}</code>"
        )

    elif query.data == "time":
        now = datetime.now(TIMEZONE)
        text = (
            f"🕒 Toshkent vaqti: <code>{now:%H:%M:%S}</code>"
        )

    else:
        text = "Noma'lum bo'lim."

    await query.edit_message_text(
        text,
        parse_mode=ParseMode.HTML,
        reply_markup=main_keyboard()
    )


# ============================================
# AUTO REPLY
# ============================================

async def auto_reply(
    update: Update,
    context: ContextTypes.DEFAULT_TYPE
):

    message = update.message

    if not message or not message.text:
        return

    text = message.text.lower().strip()

    responses = {
        "salom": "Va alaykum assalom! 👋",
        "assalomu alaykum": "Va alaykum assalom! 😊",
        "rahmat": "Arzimaydi! ❤️",
        "qalaysiz": "Yaxshi, rahmat! Sizchi? 😊",
        "yaxshimisiz": "Rahmat, hammasi yaxshi! 🤖",
        "xayr": "Xayr! Yana kutib qolamiz. 👋"
    }

    answer = responses.get(
        text,
        "📩 Xabaringiz qabul qilindi!\n"
        "Yordam uchun /help buyrug'idan foydalaning."
    )

    await message.reply_text(answer)


# ============================================
# ERROR HANDLER
# ============================================

async def error_handler(
    update: object,
    context: ContextTypes.DEFAULT_TYPE
):

    logger.error(
        "Bot xatoligi:",
        exc_info=context.error
    )


# ============================================
# REGISTER ALL COMMANDS
# ============================================

def register_commands(app: Application):

    app.add_handler(CommandHandler("start", start))
    app.add_handler(CommandHandler("help", help_command))
    app.add_handler(CommandHandler("about", about))
    app.add_handler(CommandHandler("id", user_id))
    app.add_handler(CommandHandler("time", time_command))
    app.add_handler(CommandHandler("info", info))
    app.add_handler(CommandHandler("calc", calc))
    app.add_handler(CommandHandler("echo", echo))

    app.add_handler(
        CallbackQueryHandler(button_handler)
    )

    app.add_handler(
        MessageHandler(
            filters.TEXT & ~filters.COMMAND,
            auto_reply
        )
    )

    app.add_error_handler(error_handler)
  
