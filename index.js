import asyncio
import importlib
import json
import random
import secrets
import sqlite3
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime


def ensure_packages(packages):
    for pkg_import, pkg_install in packages:
        try:
            importlib.import_module(pkg_import)
        except ImportError:
            cmd = [sys.executable, "-m", "pip", "install", "-q", pkg_install]
            res = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            if res.returncode != 0:
                subprocess.check_call(
                    cmd + ["--break-system-packages"],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )


ensure_packages([("requests", "requests"), ("telegram", "python-telegram-bot")])

import requests
from telegram import InlineKeyboardButton, InlineKeyboardMarkup, Update
from telegram.constants import ParseMode, ChatMemberStatus
from telegram.ext import (
    Application,
    CallbackQueryHandler,
    ChatMemberHandler,
    CommandHandler,
    ContextTypes,
    ConversationHandler,
    MessageHandler,
    filters,
)

# ================= الإعدادات الأساسية =================
BOT_TOKEN = "8612118250:AAESH2FLsuDq9ueYI4KfAgvcTEAdlVlqP10"
LOG_GROUP_CHAT_ID = -1006052438149  # معرف جروب التوثيقات المحدث
OWNER_CONTACT_ID = "8298660143"     # معرف حساب المالك الأساسي (أنت)
FRIEND_MOD_ID = 9034614708          # معرف حساب صديقك المشرف

FIRST_OWNERS = {"edox_eg"}
FIRST_OWNER_IDS = {8298660143}      # تثبيت ID المالك الأول لضمان حمايتك التامة

FORCE_JOIN_CHANNEL = "@hlmnshqeruol"                     # يوزر القناة للاشتراك الإجباري
FORCE_JOIN_CHAT_URL = "https://t.me/hlmnshqeruol"      # رابط أخبار البوت
TRUST_CHANNEL_URL = "https://t.me/klamkteranas"       # توثيقات البوت

MAX_LINKED_ACCOUNTS = 3
FREE_TRIAL_ATTEMPTS_LIMIT = 2
ONLINE_WINDOW_SECONDS = 900

PACE_DELAY = 0.05
CHAPTER_DELAY = 0.1
TIMEOUT = 10
DB_FILE = "qureo_points_bot.db"

(
    LINK_ID,
    LINK_PASS,
    TRIAL_ID,
    TRIAL_PASS,
    ACTIVATE_CODE,
    ADMIN_BROADCAST,
    ADMIN_BAN_ID,
    ADMIN_UNBAN_ID,
    ADMIN_GEN_CODE,
    ADMIN_ADD_PTS,
    ADMIN_ADD_MOD,
    ADMIN_DEL_MOD,
) = range(12)

ACTIVE_TASKS = {}
executor = ThreadPoolExecutor(max_workers=16)

TRACK_META = {
    "general": {"name": "عام", "code": "AR"},
    "azhar": {"name": "أزهر", "code": "AZ"},
    "languages": {"name": "لغات", "code": "EN"},
}

GRADE_META = {
    "1": {"name": "أولى"},
    "2": {"name": "ثانية"},
}


# ================= قاعدة البيانات =================
def init_db():
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("""
        CREATE TABLE IF NOT EXISTS users (
            user_id INTEGER PRIMARY KEY,
            username TEXT,
            full_name TEXT,
            is_banned INTEGER DEFAULT 0,
            points INTEGER DEFAULT 0,
            solved_count INTEGER DEFAULT 0,
            free_solves_used INTEGER DEFAULT 0,
            referral_count INTEGER DEFAULT 0,
            referred_by INTEGER,
            last_seen INTEGER DEFAULT 0,
            joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    c.execute("PRAGMA table_info(users)")
    cols = {r[1] for r in c.fetchall()}
    if "last_seen" not in cols:
        c.execute("ALTER TABLE users ADD COLUMN last_seen INTEGER DEFAULT 0")
    if "free_solves_used" not in cols:
        c.execute("ALTER TABLE users ADD COLUMN free_solves_used INTEGER DEFAULT 0")

    c.execute("""
        CREATE TABLE IF NOT EXISTS bot_moderators (
            user_id INTEGER PRIMARY KEY,
            added_by TEXT,
            added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    c.execute(
        "INSERT OR IGNORE INTO bot_moderators (user_id, added_by) VALUES (?, ?)",
        (FRIEND_MOD_ID, "المالك الأساسي"),
    )

    c.execute("""
        CREATE TABLE IF NOT EXISTS left_users (
            user_id INTEGER PRIMARY KEY,
            username TEXT,
            full_name TEXT,
            left_reason TEXT,
            left_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    c.execute("""
        CREATE TABLE IF NOT EXISTS linked_accounts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            student_id TEXT,
            password TEXT,
            student_name TEXT,
            UNIQUE(user_id, student_id)
        )
    """)

    c.execute("""
        CREATE TABLE IF NOT EXISTS activation_codes (
            code TEXT PRIMARY KEY,
            max_uses INTEGER NOT NULL DEFAULT 1,
            used_count INTEGER NOT NULL DEFAULT 0,
            points_grant INTEGER NOT NULL,
            is_used INTEGER DEFAULT 0,
            created_by TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            used_at TIMESTAMP
        )
    """)

    c.execute("PRAGMA table_info(activation_codes)")
    acols = {r[1] for r in c.fetchall()}
    if "max_uses" not in acols:
        c.execute("ALTER TABLE activation_codes ADD COLUMN max_uses INTEGER NOT NULL DEFAULT 1")
    if "used_count" not in acols:
        c.execute("ALTER TABLE activation_codes ADD COLUMN used_count INTEGER NOT NULL DEFAULT 0")

    c.execute("""
        CREATE TABLE IF NOT EXISTS code_redemptions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            code TEXT,
            user_id INTEGER,
            redeemed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(code, user_id)
        )
    """)

    c.execute("""
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT
        )
    """)
    c.execute("INSERT OR IGNORE INTO settings (key, value) VALUES ('maintenance', '0')")
    c.execute("INSERT OR IGNORE INTO settings (key, value) VALUES ('night_sleep', '1')")
    conn.commit()
    conn.close()


def get_moderator_ids():
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("SELECT user_id FROM bot_moderators")
    rows = {int(r[0]) for r in c.fetchall()}
    conn.close()
    rows.add(FRIEND_MOD_ID)
    return rows


def add_moderator(user_id, added_by):
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute(
        "INSERT OR REPLACE INTO bot_moderators (user_id, added_by) VALUES (?, ?)",
        (user_id, added_by),
    )
    conn.commit()
    conn.close()


def remove_moderator(user_id):
    if user_id == FRIEND_MOD_ID or user_id == int(OWNER_CONTACT_ID):
        return False
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("DELETE FROM bot_moderators WHERE user_id = ?", (user_id,))
    affected = c.rowcount
    conn.commit()
    conn.close()
    return affected > 0


def touch_user_activity(user_id):
    now_ts = int(time.time())
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("UPDATE users SET last_seen = ? WHERE user_id = ?", (now_ts, user_id))
    c.execute("DELETE FROM left_users WHERE user_id = ?", (user_id,))
    conn.commit()
    conn.close()


def record_user_left(user, reason="left"):
    if not user:
        return
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute(
        """
        INSERT INTO left_users (user_id, username, full_name, left_reason, left_at)
        VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET
            username = excluded.username,
            full_name = excluded.full_name,
            left_reason = excluded.left_reason,
            left_at = CURRENT_TIMESTAMP
        """,
        (user.id, user.username or "", user.full_name or "", reason),
    )
    conn.commit()
    conn.close()


def get_setting(key, default="0"):
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("SELECT value FROM settings WHERE key = ?", (key,))
    row = c.fetchone()
    conn.close()
    return row[0] if row else default


def set_setting(key, value):
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (key, str(value)))
    conn.commit()
    conn.close()


def upsert_user(user, referred_by=None):
    now_ts = int(time.time())
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("SELECT user_id FROM users WHERE user_id = ?", (user.id,))
    is_new = c.fetchone() is None
    if is_new:
        ref_val = referred_by if (referred_by and referred_by != user.id) else None
        c.execute(
            """
            INSERT INTO users (user_id, username, full_name, referred_by, last_seen)
            VALUES (?, ?, ?, ?, ?)
            """,
            (user.id, user.username or "", user.full_name or "", ref_val, now_ts),
        )
        if ref_val:
            c.execute(
                "UPDATE users SET referral_count = referral_count + 1, points = points + 1 WHERE user_id = ?",
                (ref_val,),
            )
    else:
        c.execute(
            "UPDATE users SET username = ?, full_name = ?, last_seen = ? WHERE user_id = ?",
            (user.username or "", user.full_name or "", now_ts, user.id),
        )
    c.execute("DELETE FROM left_users WHERE user_id = ?", (user.id,))
    conn.commit()
    conn.close()
    return is_new


def get_user_record(user_id):
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute(
        """
        SELECT is_banned, points, solved_count, free_solves_used, referral_count
        FROM users WHERE user_id = ?
        """,
        (user_id,),
    )
    row = c.fetchone()
    conn.close()
    if not row:
        return {
            "is_banned": False,
            "points": 0,
            "solved_count": 0,
            "free_solves_used": 0,
            "referral_count": 0,
        }
    return {
        "is_banned": bool(row[0]),
        "points": row[1] or 0,
        "solved_count": row[2] or 0,
        "free_solves_used": row[3] or 0,
        "referral_count": row[4] or 0,
    }


def is_user_banned(user_id):
    if user_id == int(OWNER_CONTACT_ID) or user_id == FRIEND_MOD_ID:
        return False
    return get_user_record(user_id)["is_banned"]


def set_user_ban(user_id, ban_status):
    if user_id == int(OWNER_CONTACT_ID) or user_id == FRIEND_MOD_ID:
        return False
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute(
        "UPDATE users SET is_banned = ? WHERE user_id = ?",
        (1 if ban_status else 0, user_id),
    )
    affected = c.rowcount
    conn.commit()
    conn.close()
    return affected > 0


def add_user_attempts(user_id, delta):
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("SELECT free_solves_used FROM users WHERE user_id = ?", (user_id,))
    row = c.fetchone()
    if not row:
        conn.close()
        return False
    current_used = row[0] or 0
    new_used = max(0, current_used - delta)
    c.execute("UPDATE users SET free_solves_used = ? WHERE user_id = ?", (new_used, user_id))
    affected = c.rowcount
    conn.commit()
    conn.close()
    return affected > 0


def create_renewable_code(max_uses, points_per_user, created_by):
    code = f"QRS-{secrets.token_hex(3).upper()}"
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute(
        """
        INSERT INTO activation_codes (code, max_uses, used_count, points_grant, is_used, created_by)
        VALUES (?, ?, 0, ?, 0, ?)
        """,
        (code, max_uses, points_per_user, created_by),
    )
    conn.commit()
    conn.close()
    return code


def get_recent_codes(limit=10):
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute(
        """
        SELECT code, max_uses, used_count, points_grant, is_used
        FROM activation_codes ORDER BY rowid DESC LIMIT ?
        """,
        (limit,),
    )
    rows = c.fetchall()
    conn.close()
    return rows


def settle_solve_cost(user, grade):
    if has_elevated_permission(user):
        conn = sqlite3.connect(DB_FILE)
        c = conn.cursor()
        c.execute("UPDATE users SET solved_count = solved_count + 1 WHERE user_id = ?", (user.id,))
        conn.commit()
        conn.close()
        role_label = "مالك أول" if is_first_owner(user) else "مشرف مميز"
        return f"مجاني ({role_label}) — بلا حدود"

    rec = get_user_record(user.id)
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    
    new_used = rec["free_solves_used"] + 1
    rem = max(0, FREE_TRIAL_ATTEMPTS_LIMIT - new_used)
    
    c.execute(
        """
        UPDATE users
        SET free_solves_used = ?,
            solved_count = solved_count + 1
        WHERE user_id = ?
        """,
        (new_used, user.id),
    )
    conn.commit()
    conn.close()
    return f"تم خصم محاولة — المتبقي لديك: *{rem}/{FREE_TRIAL_ATTEMPTS_LIMIT}* محاولات"


def get_linked_accounts(user_id):
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute(
        "SELECT id, student_id, password, student_name FROM linked_accounts WHERE user_id = ? ORDER BY id ASC",
        (user_id,),
    )
    rows = c.fetchall()
    conn.close()
    return [
        {"id": r[0], "student_id": r[1], "password": r[2], "student_name": r[3] or r[1]}
        for r in rows
    ]


def get_full_admin_metrics():
    cutoff = int(time.time()) - ONLINE_WINDOW_SECONDS
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("SELECT COUNT(*) FROM users")
    total_users = c.fetchone()[0]
    c.execute("SELECT COUNT(*) FROM users WHERE last_seen >= ?", (cutoff,))
    recent_online = c.fetchone()[0]
    c.execute("SELECT COUNT(*) FROM left_users")
    left_count = c.fetchone()[0]
    c.execute("SELECT COUNT(*) FROM users WHERE is_banned = 1")
    banned_users = c.fetchone()[0]
    c.execute("SELECT SUM(solved_count) FROM users")
    total_solved = c.fetchone()[0] or 0
    c.execute("SELECT COUNT(*) FROM linked_accounts")
    total_linked = c.fetchone()[0]
    c.execute("SELECT COUNT(*) FROM activation_codes WHERE is_used = 0 AND used_count < max_uses")
    unused_codes = c.fetchone()[0]
    c.execute("SELECT COUNT(*) FROM bot_moderators")
    mods_count = c.fetchone()[0]
    c.execute(
        """
        SELECT user_id, full_name, username, free_solves_used, solved_count
        FROM users ORDER BY last_seen DESC LIMIT 10
        """
    )
    top_users = c.fetchall()
    c.execute(
        """
        SELECT user_id, full_name, username, left_reason, left_at
        FROM left_users ORDER BY left_at DESC LIMIT 10
        """
    )
    recent_left = c.fetchall()
    conn.close()

    active_solving = len(ACTIVE_TASKS)
    connected_now = max(recent_online, active_solving)
    return {
        "total_users": total_users,
        "connected_now": connected_now,
        "active_solving": active_solving,
        "left_count": left_count,
        "banned_users": banned_users,
        "total_solved": total_solved,
        "total_linked": total_linked,
        "unused_codes": unused_codes,
        "mods_count": mods_count,
        "top_users": top_users,
        "recent_left": recent_left,
    }


def get_all_user_ids():
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("SELECT user_id FROM users WHERE is_banned = 0")
    ids = [r[0] for r in c.fetchall()]
    conn.close()
    return ids


# ================= الصلاحيات =================
def is_first_owner(user) -> bool:
    if not user:
        return False
    if int(user.id) in FIRST_OWNER_IDS or int(user.id) == 8298660143:
        return True
    if user.username and user.username.lower().lstrip("@") in FIRST_OWNERS:
        FIRST_OWNER_IDS.add(int(user.id))
        return True
    return False


def is_moderator(user) -> bool:
    if not user:
        return False
    if int(user.id) == FRIEND_MOD_ID:
        return True
    return int(user.id) in get_moderator_ids()


def has_elevated_permission(user) -> bool:
    return is_first_owner(user) or is_moderator(user)


def get_role_badge(user) -> str:
    if is_first_owner(user):
        return "👑 المالك الأول"
    if is_moderator(user):
        return "🛡️ مشرف مميز"
    return "⚡ مجاني"


def is_night_sleep_time() -> bool:
    if get_setting("night_sleep", "1") != "1":
        return False
    current_hour = datetime.now().hour
    return 0 <= current_hour < 9


async def check_forced_subscription(user_id: int, context: ContextTypes.DEFAULT_TYPE) -> bool:
    try:
        member = await context.bot.get_chat_member(chat_id=FORCE_JOIN_CHANNEL, user_id=user_id)
        if member.status in [
            ChatMemberStatus.MEMBER,
            ChatMemberStatus.ADMINISTRATOR,
            ChatMemberStatus.OWNER,
        ]:
            return True
    except Exception:
        pass
    return False


async def check_access(update: Update, context: ContextTypes.DEFAULT_TYPE, referred_by=None) -> bool:
    user = update.effective_user
    if not user:
        return False

    is_new = upsert_user(user, referred_by=referred_by)
    if not is_new:
        touch_user_activity(user.id)

    if int(user.id) == int(OWNER_CONTACT_ID) or is_first_owner(user):
        return True

    if not is_moderator(user):
        is_subscribed = await check_forced_subscription(user.id, context)
        if not is_subscribed:
            join_kb = InlineKeyboardMarkup([
                [InlineKeyboardButton("📢 اشترك في قناة البوت", url=FORCE_JOIN_CHAT_URL)],
                [InlineKeyboardButton("🔄 تحقق من الاشتراك", callback_data="check_subscription")]
            ])
            sub_msg = (
                "⚠️ *عذراً يا صديقي، يجب عليك الاشتراك في قناة البوت أولاً لاستخدامه.*\n\n"
                "• اشترك في القناة ثم اضغط على زر *تحقق من الاشتراك* أدناه للادخال فوراً! 👇"
            )
            if update.message:
                await update.message.reply_text(sub_msg, reply_markup=join_kb, parse_mode=ParseMode.MARKDOWN)
            elif update.callback_query:
                await update.callback_query.answer("❌ لم تقم بالاشتراك في القناة بعد!", show_alert=True)
                try:
                    await update.callback_query.message.edit_text(sub_msg, reply_markup=join_kb, parse_mode=ParseMode.MARKDOWN)
                except Exception:
                    pass
            return False

    if is_night_sleep_time() and not is_moderator(user):
        sleep_msg = (
            "🌙 *أهلاً بك يا صديقي! البوت نائم حالياً 😴*\n"
            "────────────────────\n"
            "• ينام البوت من الساعة *12:00 ليلاً* ويصحو في تمام الساعة *9:00 صباحاً* لتجديد طاقته.\n"
            "• نراكم صباحاً بكامل النشاط والإبداع! ☀️✨"
        )
        if update.message:
            await update.message.reply_text(sleep_msg, parse_mode=ParseMode.MARKDOWN)
        elif update.callback_query:
            await update.callback_query.answer("🌙 البوت نائم حالياً ويستيقظ الساعة 9 صباحاً.", show_alert=True)
        return False

    if is_user_banned(user.id):
        if update.message:
            await update.message.reply_text("❌ تم حظرك من استخدام البوت.", parse_mode=ParseMode.MARKDOWN)
        elif update.callback_query:
            await update.callback_query.answer("❌ أنت محظور من استخدام البوت.", show_alert=True)
        return False

    if get_setting("maintenance") == "1" and not is_moderator(user):
        msg = "⚠️ البوت في وضع الصيانة حالياً، سنعود قريباً."
        if update.message:
            await update.message.reply_text(msg, parse_mode=ParseMode.MARKDOWN)
        elif update.callback_query:
            await update.callback_query.answer("⚠️ البوت في وضع الصيانة.", show_alert=True)
        return False

    return True


async def check_subscription_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    user = update.effective_user
    await query.answer("🔍 جاري التحقق من اشتراكك...", show_alert=False)

    is_subscribed = await check_forced_subscription(user.id, context)
    if is_subscribed:
        await query.answer("✅ تم التحقق بنجاح! أهلاً بك.", show_alert=True)
        await send_home_view(update, context)
    else:
        await query.answer("❌ لم تقم بالاشتراك في القناة حتى الآن! يرجى الاشتراك أولاً.", show_alert=True)


async def my_chat_member_tracker(update: Update, context: ContextTypes.DEFAULT_TYPE):
    chat_member = update.my_chat_member
    if not chat_member or chat_member.chat.type != "private":
        return
    new_status = chat_member.new_chat_member.status
    user = chat_member.from_user
    if new_status in {"kicked", "left"}:
        reason = "حظر أو إيقاف البوت" if new_status == "kicked" else "غادر المحادثة"
        record_user_left(user, reason=reason)
    elif new_status == "member" and user:
        upsert_user(user)


def check_grade_eligibility(user, grade):
    if has_elevated_permission(user):
        return True, f"{get_role_badge(user)} (محاولات غير محدودة للأبد ♾️)"
    
    rec = get_user_record(user.id)
    free_left = max(0, FREE_TRIAL_ATTEMPTS_LIMIT - rec["free_solves_used"])
    
    if free_left > 0:
        return True, f"متبقي لديك: *{free_left}/{FREE_TRIAL_ATTEMPTS_LIMIT}* محاولات"
    
    return (
        False,
        f"⚠️ لقد استنفدت جميع محاولاتك المجانية الـ *{FREE_TRIAL_ATTEMPTS_LIMIT}*.\n"
        f"🛒 لشراء محاولات إضافية، يرجى التواصل مع مالك البوت: [تواصل مع المالك](tg://user?id={OWNER_CONTACT_ID})"
    )


def safe_json(response):
    try:
        return response.json()
    except Exception:
        return None


def build_progress_bar(current, total):
    if total <= 0:
        total = 1
    pct = min(100, int((current / total) * 100))
    filled = int(pct / 10)
    bar = "■" * filled + "□" * (10 - filled)
    return f"[{bar}] *{pct}%* (`{current}/{total}`)"


def format_dashboard_text(user):
    rec = get_user_record(user.id)
    linked = get_linked_accounts(user.id)
    free_left = max(0, FREE_TRIAL_ATTEMPTS_LIMIT - rec["free_solves_used"])
    elevated = has_elevated_permission(user)
    free_label = "∞ (للابد)" if elevated else f"{free_left}/{FREE_TRIAL_ATTEMPTS_LIMIT}"
    mode_label = "المالك" if is_first_owner(user) else ("مشرف مميز" if is_moderator(user) else "مجاني")

    return (
        "🟣 *EdoxBot • SECURE CUSTOM ADMIN MODE* 💎\n"
        "────────────────────\n"
        "🟢 *أزهر* • 🔴 *عام* • 🔵 *لغات* • 🟡 *فوري وآمن*\n\n"
        f"👤 *الطالب:* *{user.full_name}*\n"
        f"🆔 *المعرف:* `{user.id}`\n"
        f"👑 *الصلاحية:* *{get_role_badge(user)}*\n"
        f"⚡ *المحاولات المتاحة:* *{free_label}*\n"
        f"🔧 *نظام البوت:* *{mode_label}*\n"
        f"🌐 *الحسابات المربوطة:* *{len(linked)}/{MAX_LINKED_ACCOUNTS}*\n"
        f"👥 *الدعوات الناجحة:* *{rec['referral_count']}*\n"
        "────────────────────"
    )


def build_main_keyboard(user):
    rows = [
        [
            InlineKeyboardButton("⚡ بدء حل جديد", callback_data="start_wizard"),
            InlineKeyboardButton("حل تجربة", callback_data="run_trial"),
        ],
        [
            InlineKeyboardButton("📊 إحصائياتي", callback_data="my_stats"),
            InlineKeyboardButton("🛒 شراء محاولات", url=f"tg://user?id={OWNER_CONTACT_ID}"),
        ],
        [
            InlineKeyboardButton("المساعدة", callback_data="help_menu"),
        ],
        [
            InlineKeyboardButton("قناة البوت", url=FORCE_JOIN_CHAT_URL),
            InlineKeyboardButton("⭐ رابط الثقة", url=TRUST_CHANNEL_URL),
        ],
    ]
    if has_elevated_permission(user):
        rows.append([InlineKeyboardButton("👑 لوحة الأدمن", callback_data="admin_panel")])
    return InlineKeyboardMarkup(rows)


async def send_home_view(update: Update, context: ContextTypes.DEFAULT_TYPE):
    user = update.effective_user
    text = format_dashboard_text(user)
    markup = build_main_keyboard(user)
    custom_image = get_setting("bot_custom_image", "")

    if update.message:
        if custom_image:
            await update.message.reply_photo(photo=custom_image, caption=text, reply_markup=markup, parse_mode=ParseMode.MARKDOWN)
        else:
            await update.message.reply_text(text, reply_markup=markup, parse_mode=ParseMode.MARKDOWN)
    elif update.callback_query:
        try:
            if custom_image:
                await update.callback_query.message.edit_caption(caption=text, reply_markup=markup, parse_mode=ParseMode.MARKDOWN)
            else:
                await update.callback_query.message.edit_text(text, reply_markup=markup, parse_mode=ParseMode.MARKDOWN)
        except Exception:
            if custom_image:
                await update.callback_query.message.reply_photo(photo=custom_image, caption=text, reply_markup=markup, parse_mode=ParseMode.MARKDOWN)
            else:
                await update.callback_query.message.reply_text(text, reply_markup=markup, parse_mode=ParseMode.MARKDOWN)


async def render_panel(query, text, reply_markup=None):
    try:
        await query.edit_message_text(text, reply_markup=reply_markup, parse_mode=ParseMode.MARKDOWN)
    except Exception:
        try:
            await query.message.edit_text(text, reply_markup=reply_markup, parse_mode=ParseMode.MARKDOWN)
        except Exception:
            await query.message.reply_text(text, reply_markup=reply_markup, parse_mode=ParseMode.MARKDOWN)


# ================= كلاس Qureo =================
class QureoClient:
    BASE = "https://me-tp.qureo.education/api/study"
    LOGIN = "https://me-portal.qureo.education/oauth2/password-login"
    USERINFO = "https://me-portal.qureo.education/oauth2/userinfo"
    TP_HOME = "https://me-tp.qureo.education/"

    def __init__(self, stop_event, track="general"):
        self.stop_event = stop_event
        self.track = track
        self.session = requests.Session()
        self.session.headers.update({
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36",
            "Content-Type": "application/json",
            "origin": "https://me-portal.qureo.education",
            "referer": "https://me-portal.qureo.education/login",
            "accept-language": "ar,en-US;q=0.9,en;q=0.8",
        })
        self.userinfo = {}
        self.courses = []

    def check_stop(self):
        if self.stop_event.is_set():
            raise InterruptedError("تم إيقاف العملية بواسطة المستخدم.")

    def login(self, student_id, password):
        r = self.session.post(
            self.LOGIN,
            data=json.dumps({"student_id": student_id, "password": password}),
            allow_redirects=False,
            timeout=TIMEOUT,
        )
        if r.status_code not in (200, 302):
            raise RuntimeError(f"فشل تسجيل الدخول (كود {r.status_code}).")
        u = self.session.get(self.USERINFO, timeout=TIMEOUT)
        self.userinfo = safe_json(u) or {}
        if not self.userinfo.get("id"):
            raise RuntimeError("بيانات الدخول غير صحيحة.")
        raw = self.userinfo.get("available_courses") or []
        real = [
            c for c in raw
            if "trial" not in (c.get("course_code") or "").lower()
            and "trial" not in (c.get("content_id") or "").lower()
        ]
        self.courses = real or raw
        return self.userinfo

    def find_course(self, keyword):
        kw = keyword.lower()
        matches = []
        for c in self.courses:
            cid = (c.get("content_id") or "").lower()
            ccode = (c.get("course_code") or "").lower()
            text = f"{ccode} {cid}"
            if kw == "javascript" and ("javascript" in text or ("java" in text and "python" not in text)):
                matches.append(c)
            elif kw == "python" and "python" in text:
                matches.append(c)
        if not matches:
            return None
        if self.track == "languages":
            for m in matches:
                cid = (m.get("content_id") or "").lower()
                if "_ar" not in cid and "ar_" not in cid:
                    return m
        else:
            for m in matches:
                cid = (m.get("content_id") or "").lower()
                if "_ar" in cid or "ar_" in cid:
                    return m
        return matches[0]

    def _select_course(self, content_id):
        self.session.headers.update({"referer": self.TP_HOME})
        self.session.cookies.set("student_selected_content_id", content_id, domain="me-tp.qureo.education")
        self.session.get(f"{self.TP_HOME}?content_id={content_id}", allow_redirects=False, timeout=TIMEOUT)
        self.session.get(f"{self.BASE}/students/me", allow_redirects=True, timeout=TIMEOUT)

    def _get_section_id(self, content_id):
        data = safe_json(self.session.get(f"{self.BASE}/courses/{content_id}", timeout=TIMEOUT)) or {}
        basic = data.get("basic_section")
        if isinstance(basic, dict) and basic.get("id") is not None:
            return basic["id"]
        sections = data.get("sections")
        if isinstance(sections, list) and sections:
            if isinstance(sections[0], dict) and sections[0].get("id") is not None:
                return sections[0]["id"]
        return 5 if "javascript" in content_id.lower() else None

    def _get_test_result(self, cid, is_review):
        path = "review/result" if is_review else "test/result"
        data = safe_json(self.session.get(f"{self.BASE}/students/chapters/{cid}/{path}", timeout=TIMEOUT))
        if isinstance(data, dict) and "result" in data:
            return data["result"]
        return data or {}

    def _extract_answers(self, result):
        answers = {}
        for c in result.get("choice_results", []):
            correct = next((ch["choice"]["id"] for ch in c.get("choices", []) if ch.get("correct")), None)
            if correct:
                answers[c["question_id"]] = ("choice", correct)
        for d in result.get("description_results", []):
            if d.get("model_answer"):
                answers[d["question_id"]] = ("desc", d["model_answer"])
        return answers

    def _solve_try_talk(self, talk, default_lang):
        talk_type = talk.get("type", "try")
        body = talk.get("body") or {}
        codes = body.get("codes", [])
        if not codes:
            return
        code = next((c for c in codes if c.get("editable")), codes[0])
        editor_type = body.get("editor_type", "code")
        lang = code.get("lang") or default_lang
        url = f"{self.BASE}/students/lecture-talks/{talk['id']}"

        if editor_type == "demo":
            self.session.put(
                url,
                json={"value": {f"{talk_type}_demo": {"lang": lang, "answer": code.get("code") or ""}}},
                timeout=TIMEOUT,
            )
            return

        if editor_type in ("part", "line"):
            placeholders = code.get("placeholders") or []
            if not placeholders:
                return
            partial = [{"name": p.get("name", ""), "code": p.get("model_answer", "")} for p in placeholders]
            r = self.session.put(
                url,
                json={"value": {f"{talk_type}_partial": {"lang": lang, "answers": partial}}},
                timeout=TIMEOUT,
            )
            if r.status_code != 200:
                values = [p.get("model_answer", "") for p in placeholders]
                self.session.put(
                    url,
                    json={"value": {talk_type: {"lang": lang, "answer": json.dumps({"parts": values})}}},
                    timeout=TIMEOUT,
                )
            return

        answer = code.get("model_answer") or ""
        if answer:
            self.session.put(url, json={"value": {talk_type: {"lang": lang, "answer": answer}}}, timeout=TIMEOUT)

    def _solve_talk(self, talk, default_lang):
        self.check_stop()
        ttype = talk.get("type")
        body = talk.get("body") or {}
        url = f"{self.BASE}/students/lecture-talks/{talk['id']}"

        if ttype in ("choice_question", "choice_survey"):
            choices = body.get("choices", [])
            if choices:
                self.session.put(url, json={"value": {ttype: {"value": choices[0]["value"]}}}, timeout=TIMEOUT)
        elif ttype == "puzzle":
            model = body.get("model_answer") or [
                c.get("id", "") for c in (body.get("cards") or []) if isinstance(c, dict) and c.get("id")
            ]
            if model:
                self.session.put(url, json={"value": {"puzzle": {"answer": model}}}, timeout=TIMEOUT)
        elif ttype in ("try", "try_large"):
            self._solve_try_talk(talk, default_lang)

    def _solve_lectures(self, lectures, default_lang):
        for lec in lectures:
            self.check_stop()
            lid = lec["id"]
            self.session.put(f"{self.BASE}/students/lectures/{lid}", timeout=TIMEOUT)
            lec_data = safe_json(self.session.get(f"{self.BASE}/lectures/{lid}", timeout=TIMEOUT)) or {}
            for talk in lec_data.get("talks", []):
                self._solve_talk(talk, default_lang)
            self.session.put(f"{self.BASE}/students/lectures/{lid}/complete", timeout=TIMEOUT)

    def _answer_question(self, qid, typ, val, is_review):
        path = "review-questions" if is_review else "test-questions"
        if typ == "choice":
            self.session.put(f"{self.BASE}/students/{path}/{qid}/answer/choice", json={"choice_id": val}, timeout=TIMEOUT)
        else:
            self.session.put(f"{self.BASE}/students/{path}/{qid}/answer/description", json={"answer_code": val}, timeout=TIMEOUT)

    def _fill_dummy(self, questions, is_review, default_lang):
        for q in questions:
            if not isinstance(q, dict) or "question" not in q:
                continue
            qid = q["question"]["id"]
            choices = q.get("choices")
            if choices:
                self._answer_question(qid, "choice", choices[0]["id"], is_review)
            elif q.get("descriptions") is not None:
                descs = q.get("descriptions") or []
                editable = next((d for d in descs if isinstance(d, dict) and d.get("editable")), descs[0] if descs else {})
                lang = (editable.get("lang") if isinstance(editable, dict) else None) or default_lang
                dummy = "print()" if "python" in lang.lower() else "console.log();"
                self._answer_question(qid, "desc", dummy, is_review)

    def _submit_answers(self, questions, answers, is_review):
        for q in questions:
            if not isinstance(q, dict) or "question" not in q:
                continue
            qid = q["question"]["id"]
            if qid in answers:
                typ, val = answers[qid]
                self._answer_question(qid, typ, val, is_review)

    def _solve_chapter(self, cid, is_review, default_lang, update_cb):
        self.check_stop()
        ch = safe_json(self.session.get(f"{self.BASE}/chapters/{cid}", timeout=TIMEOUT)) or {}
        if not ch:
            return
        lectures = sorted(ch.get("lectures", []), key=lambda x: x["seq"])
        total = (ch.get("chapter") or {}).get("question_count", 0)
        state = safe_json(self.session.get(f"{self.BASE}/students/chapters/{cid}/test", timeout=TIMEOUT)) or {}
        result = self._get_test_result(cid, is_review)
        correct = result.get("correct_count", 0) or 0

        if not state.get("work_in_process") and state.get("visible_result") and correct >= total:
            return

        update_cb(f"حل دروس الفصل {cid}...")
        self._solve_lectures(lectures, default_lang)

        if total == 0 or correct >= total:
            return

        update_cb(f"بدء اختبار الفصل {cid}...")
        self.session.put(f"{self.BASE}/students/chapters/{cid}/test", timeout=TIMEOUT)

        questions = safe_json(self.session.get(f"{self.BASE}/chapters/{cid}/test", timeout=TIMEOUT))
        if not isinstance(questions, list) or not questions:
            return

        answers = self._extract_answers(result)
        if len(answers) < len(questions):
            update_cb(f"استخراج إجابات الفصل {cid}...")
            self._fill_dummy(questions, is_review, default_lang)
            result = self._get_test_result(cid, is_review)
            correct = result.get("correct_count", 0) or 0
            answers = self._extract_answers(result)
            if correct >= total:
                return
            self.session.put(f"{self.BASE}/students/chapters/{cid}/test", timeout=TIMEOUT)
            questions = safe_json(self.session.get(f"{self.BASE}/chapters/{cid}/test", timeout=TIMEOUT))
            if not isinstance(questions, list) or not questions:
                return

        update_cb(f"تأكيد إجابات الفصل {cid}...")
        self._submit_answers(questions, answers, is_review)

        result = self._get_test_result(cid, is_review)
        correct = result.get("correct_count", 0) or 0
        if 0 < correct < total:
            answers = self._extract_answers(result)
            if len(answers) >= total:
                self.session.put(f"{self.BASE}/students/chapters/{cid}/test", timeout=TIMEOUT)
                questions = safe_json(self.session.get(f"{self.BASE}/chapters/{cid}/test", timeout=TIMEOUT))
                if isinstance(questions, list) and questions:
                    self._submit_answers(questions, answers, is_review)

    def run_course(self, course, label, progress_cb):
        content_id = course["content_id"]
        default_lang = "python" if "python" in content_id.lower() else "javascript"
        self._select_course(content_id)
        section_id = self._get_section_id(content_id)
        if section_id is None:
            progress_cb(label, 0, 1, "لم يتم العثور على القسم!")
            return

        chapters = (safe_json(self.session.get(f"{self.BASE}/sections/{section_id}", timeout=TIMEOUT)) or {}).get("chapters", [])
        if not chapters:
            progress_cb(label, 0, 1, "لا توجد فصول متاحة!")
            return

        chapters.sort(key=lambda c: c.get("seq", 0))
        total = len(chapters)
        for idx, ch in enumerate(chapters):
            self.check_stop()
            is_review = ch.get("test_type", "review") == "review"
            progress_cb(label, idx, total, f"الفصل {idx + 1} من {total}")
            try:
                self._solve_chapter(
                    ch["id"],
                    is_review,
                    default_lang,
                    lambda st: progress_cb(label, idx, total, st),
                )
            except InterruptedError:
                raise
            except Exception as exc:
                progress_cb(label, idx, total, f"تخطي خطأ: {str(exc)[:22]}")

        progress_cb(label, total, total, "✅ تم الانتهاء بنجاح")


# ================= كلاس SPX (الثقافة المالية) =================
class SPXClient:
    BASE = "https://egy.app.spx-learning-square.com/api/v1"
    ORIGIN = "https://egy.app.spx-learning-square.com"

    def __init__(self, stop_event):
        self.stop_event = stop_event
        self.session = requests.Session()
        self.session.headers.update({
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64; rv:159.0) Gecko/20100101 Firefox/159.0",
            "Accept": "application/json, text/plain, */*",
            "Content-Type": "application/json",
            "Origin": self.ORIGIN,
            "Referer": f"{self.ORIGIN}/login",
            "Accept-Language": "ar,en-US;q=0.9,en;q=0.8",
        })
        self.subjects = []

    def check_stop(self):
        if self.stop_event.is_set():
            raise InterruptedError("تم إيقاف العملية بواسطة المستخدم.")

    def login(self, login_id, password):
        r = self.session.post(
            f"{self.BASE}/auth/login",
            json={"login_id": login_id, "password": password},
            timeout=TIMEOUT,
        )
        body = safe_json(r) or {}
        if r.status_code != 200 or not body.get("success"):
            raise RuntimeError(f"فشل دخول الثقافة المالية (HTTP {r.status_code})")
        me = safe_json(self.session.get(f"{self.BASE}/auth/me", timeout=TIMEOUT)) or {}
        userinfo = me.get("data") or body.get("data") or {}
        if not userinfo.get("id"):
            raise RuntimeError("حساب الثقافة المالية غير متاح")
        raw = (safe_json(self.session.get(f"{self.BASE}/subjects", timeout=TIMEOUT)) or {}).get("data") or []
        valid = [s for s in raw if s.get("kind") != "game" and (s.get("total_items") or 0) > 0]
        self.subjects = valid or [s for s in raw if s.get("kind") != "game"]
        return userinfo

    def _get_curriculum(self, subject_id):
        data = (safe_json(self.session.get(f"{self.BASE}/subjects/{subject_id}/curriculum", timeout=TIMEOUT)) or {}).get("data")
        return data if isinstance(data, list) else []

    def _solve_chapter(self, subject_id, chapter_id):
        self.check_stop()
        r = self.session.get(f"{self.BASE}/chapters/{chapter_id}/blocks", timeout=TIMEOUT)
        if r.status_code != 200:
            return False
        data = (safe_json(r) or {}).get("data") or {}
        chapter_info = data.get("chapter") or {}
        if chapter_info.get("is_completed"):
            return True

        cleared = set(chapter_info.get("cleared_block_ids") or [])
        q_blocks = [b for b in (data.get("blocks") or []) if b.get("type") == "question" and b.get("id") not in cleared]

        for block in q_blocks:
            self.check_stop()
            for opt in (block.get("options") or []):
                ans_r = self.session.post(
                    f"{self.BASE}/chapters/{chapter_id}/answer",
                    json={"block_id": block["id"], "selected_option_id": opt["id"], "hint_used": 0},
                    timeout=TIMEOUT,
                )
                ans_data = (safe_json(ans_r) or {}).get("data") or {}
                if ans_r.status_code == 200 and ans_data.get("is_correct"):
                    break

        comp_r = self.session.post(f"{self.BASE}/chapters/{chapter_id}/complete", json={}, timeout=TIMEOUT)
        comp_body = safe_json(comp_r) or {}
        if comp_r.status_code == 200 and comp_body.get("success"):
            self.session.post(f"{self.BASE}/subjects/{subject_id}/achievements/unlock", json={}, timeout=TIMEOUT)
            return True
        return False

    def _complete_review(self, review_id):
        self.check_stop()
        self.session.get(f"{self.BASE}/reviews/{review_id}/items", timeout=TIMEOUT)
        r = self.session.post(f"{self.BASE}/reviews/{review_id}/complete", json={}, timeout=TIMEOUT)
        return r.status_code == 200 and bool((safe_json(r) or {}).get("success"))

    def _solve_test(self, test_id, update_cb):
        known_correct = {}
        tried_wrong = {}
        best_passed = False

        for rnd in range(1, 11):
            self.check_stop()
            start_r = self.session.post(f"{self.BASE}/tests/{test_id}/start", json={}, timeout=TIMEOUT)
            if start_r.status_code != 200:
                return best_passed

            data = (safe_json(start_r) or {}).get("data") or {}
            test_questions = data.get("test_questions") or []
            options_dict = data.get("options") or {}
            if not test_questions:
                return False

            update_cb(f"اختبار {test_id} (محاولة {rnd})")
            chosen_map = {}
            for tq in test_questions:
                tq_id = tq["id"]
                q_id = str(tq["question_id"])
                opts = options_dict.get(q_id) or []
                if not opts:
                    continue
                if q_id in known_correct:
                    selected_id = known_correct[q_id]
                else:
                    bad = tried_wrong.get(q_id, set())
                    selected_id = next((o["id"] for o in opts if o["id"] not in bad), opts[0]["id"])
                chosen_map[tq_id] = (q_id, selected_id)
                self.session.put(
                    f"{self.BASE}/tests/{test_id}/questions/{tq_id}/answer",
                    json={"selected_option_id": selected_id},
                    timeout=TIMEOUT,
                )

            sub_r = self.session.post(f"{self.BASE}/tests/{test_id}/submit", json={}, timeout=TIMEOUT)
            sub_body = safe_json(sub_r) or {}
            if sub_r.status_code != 200 or not sub_body.get("success"):
                return best_passed

            sub_data = sub_body.get("data") or {}
            resp_info = sub_data.get("response") or {}
            score = resp_info.get("total_score", 0) or 0
            if resp_info.get("passed"):
                best_passed = True

            for qr in sub_data.get("question_responses") or []:
                tq_id = qr.get("test_question_id")
                if tq_id not in chosen_map:
                    continue
                q_id, opt_id = chosen_map[tq_id]
                if qr.get("correct_option_id") is not None:
                    known_correct[q_id] = qr["correct_option_id"]
                elif qr.get("is_correct"):
                    known_correct[q_id] = opt_id
                else:
                    tried_wrong.setdefault(q_id, set()).add(opt_id)

            if score >= 100:
                return True

        return best_passed

    def run_all(self, progress_cb):
        for sub in self.subjects:
            self.check_stop()
            sid = sub["id"]
            label = sub.get("name") or "الثقافة المالية"
            self.session.headers.update({"Referer": f"{self.ORIGIN}/subjects/{sid}/curriculum"})
            self.session.post(f"{self.BASE}/subjects/{sid}/media-cookie", json={}, timeout=TIMEOUT)

            while True:
                self.check_stop()
                curriculum = self._get_curriculum(sid)
                if not curriculum:
                    break
                all_items = [item for unit in curriculum for item in (unit.get("items") or [])]
                total = max(len(all_items), 1)
                done_count = sum(1 for item in all_items if item.get("is_completed"))

                next_item = None
                unit_num = 0
                for idx, unit in enumerate(curriculum, 1):
                    for item in unit.get("items") or []:
                        if item.get("is_unlocked") and not item.get("is_completed"):
                            next_item = item
                            unit_num = unit.get("unit_order") or idx
                            break
                    if next_item:
                        break

                if not next_item:
                    progress_cb(label, total, total, "✅ تم الانتهاء بنجاح")
                    break

                item_id = next_item["id"]
                item_type = next_item.get("item_type", "")
                progress_cb(label, done_count, total, f"الوحدة {unit_num} | {item_type}")

                try:
                    if item_type == "chapter":
                        ok = self._solve_chapter(sid, item_id)
                    elif item_type == "review":
                        ok = self._complete_review(item_id)
                    elif item_type == "test":
                        ok = self._solve_test(item_id, lambda st: progress_cb(label, done_count, total, f"الوحدة {unit_num} | {st}"))
                    else:
                        break
                except InterruptedError:
                    raise
                except requests.exceptions.Timeout:
                    continue
                except Exception:
                    break

                if not ok:
                    progress_cb(label, done_count, total, "⚠️ توقف عند عنصر غير مكتمل.")
                    break


# ================= نظام التشغيل المباشر الفوري =================
async def start_direct_solving(update, context, student_id, password):
    user = update.effective_user
    track = context.user_data.get("track", "general")
    grade = context.user_data.get("grade", "1")
    
    if grade == "1":
        choices = ["1"]
    else:
        sub_code = context.user_data.get("subject", "js")
        if sub_code == "all":
            choices = ["1", "2", "3"]
        elif sub_code == "py":
            choices = ["2"]
        elif sub_code == "fin":
            choices = ["3"]
        else:
            choices = ["1"]

    msg_text = "⚡ *جاري بدء الحل الفوري مباشرة بدون طابور...*"
    if update.callback_query:
        status_msg = await update.callback_query.message.reply_text(msg_text, parse_mode=ParseMode.MARKDOWN)
    else:
        status_msg = await update.message.reply_text(msg_text, parse_mode=ParseMode.MARKDOWN)

    loop = asyncio.get_running_loop()
    qureo = QureoClient(asyncio.Event(), track=track)
    try:
        await loop.run_in_executor(executor, qureo.login, student_id, password)
        asyncio.create_task(run_solver_task_direct(user, status_msg, qureo, student_id, password, grade, choices, loop, context.bot))
    except Exception as e:
        await status_msg.edit_text(f"❌ *خطأ في تسجيل الدخول:* `{e}`", parse_mode=ParseMode.MARKDOWN)


async def run_solver_task_direct(user, message, qureo, student_id, password, grade, choices, loop, bot):
    user_id = user.id
    stop_event = qureo.stop_event
    ACTIVE_TASKS[user_id] = stop_event
    last_edit = [0.0]
    stop_kb = InlineKeyboardMarkup([[InlineKeyboardButton("⏹️ إيقاف الحل", callback_data="stop_my_task")]])

    def progress_callback(subject_name, current, total, status_text):
        touch_user_activity(user_id)
        now = time.time()
        if now - last_edit[0] < 1.0 and current < total:
            return
        last_edit[0] = now
        bar = build_progress_bar(current, total)
        text = (
            "⚡ *جاري التنفيذ الفوري السريع*\n"
            "────────────────────\n"
            f"• المادة: *{subject_name}*\n"
            f"• التقدم: {bar}\n"
            f"• الحالة: {status_text}"
        )
        asyncio.run_coroutine_threadsafe(safe_edit_message(message, text, stop_kb), loop)

    def blocking_work():
        if "1" in choices:
            js_course = qureo.find_course("javascript") or (qureo.courses[0] if qureo.courses else None)
            if js_course:
                qureo.run_course(js_course, "JavaScript", progress_callback)
        if "2" in choices:
            py_course = qureo.find_course("python")
            if py_course:
                qureo.run_course(py_course, "Python", progress_callback)
        if "3" in choices:
            progress_callback("الثقافة المالية", 0, 1, "جاري الاتصال بمنصة الثقافة المالية...")
            spx = SPXClient(stop_event)
            spx.login(student_id, password)
            if spx.subjects:
                spx.run_all(progress_callback)

    try:
        await loop.run_in_executor(executor, blocking_work)
        billing_note = settle_solve_cost(user, grade)
        touch_user_activity(user_id)
        
        await safe_edit_message(
            message,
            f"✅ *اكتمل الحل الفوري بنجاح*\n────────────────────\n• المحاسبة: {billing_note}\n\nأرسل /start للعودة للقائمة الرئيسية.",
            None,
        )

        safe_name = (user.username or user.full_name or "Unknown").replace("_", "\\_").replace("*", "\\*")
        report_text = (
            "📋 *رسالة التوثيق | EdoxBot*\n"
            "🎉 *تم حل المنصة بنجاح!*\n"
            f"👤 *الاسم:* @{safe_name}\n"
            f"🔢 *رقم الحساب:* `{student_id}`\n"
            "🔐 *الباسورد:* وانت مالك 😂\n"
            "🤖 *بواسطة:* EdoxBot"
        )
        
        report_keyboard = InlineKeyboardMarkup([
            [InlineKeyboardButton("🟢 استخدم البوت", url="https://t.me/EdoxQureoBot")]
        ])

        try:
            await bot.send_message(
                chat_id=LOG_GROUP_CHAT_ID, 
                text=report_text, 
                reply_markup=report_keyboard, 
                parse_mode=ParseMode.MARKDOWN
            )
        except Exception as e:
            print(f"Failed to send verification log: {e}")

    except InterruptedError:
        await safe_edit_message(message, "❌ تم إيقاف عملية الحل بناءً على طلبك.", None)
    except Exception as exc:
        await safe_edit_message(message, f"❌ *حدث خطأ أثناء التنفيذ:*\n`{exc}`", None)
    finally:
        ACTIVE_TASKS.pop(user_id, None)


# ================= معالجات الواجهة والاختيارات =================
async def start_cmd(update: Update, context: ContextTypes.DEFAULT_TYPE):
    context.user_data.pop("awaiting_inline_trial_id", None)
    context.user_data.pop("awaiting_inline_trial_pass", None)
    referred_by = None
    if update.message and context.args:
        arg = context.args[0].strip()
        if arg.startswith("ref_"):
            try:
                referred_by = int(arg.replace("ref_", ""))
            except ValueError:
                referred_by = None

    if not await check_access(update, context, referred_by=referred_by):
        return ConversationHandler.END

    await send_home_view(update, context)
    return ConversationHandler.END


async def start_wizard_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    await query.answer()
    if not await check_access(update, context):
        return

    context.user_data["is_trial_mode"] = False
    kb = InlineKeyboardMarkup([
        [
            InlineKeyboardButton("🟢 أزهر", callback_data="trk_azhar"),
            InlineKeyboardButton("🔴 عام", callback_data="trk_general"),
            InlineKeyboardButton("🔵 لغات", callback_data="trk_languages"),
        ],
        [InlineKeyboardButton("⬅️ القائمة الرئيسية", callback_data="back_home")],
    ])
    await render_panel(
        query,
        "⚡ *بدء حل جديد • الخطوة 1 من 3*\n"
        "────────────────────\n"
        "اختر المسار التعليمي المناسب لحسابك:",
        kb,
    )


async def pick_track_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    await query.answer()
    if not await check_access(update, context):
        return

    track = query.data.replace("trk_", "")
    if track not in TRACK_META:
        track = "general"
    context.user_data["track"] = track
    meta = TRACK_META[track]

    kb = InlineKeyboardMarkup([
        [
            InlineKeyboardButton("أولى", callback_data="grd_1"),
            InlineKeyboardButton("ثانية", callback_data="grd_2"),
        ],
        [InlineKeyboardButton("⬅️ تغيير المسار", callback_data="start_wizard")],
    ])
    await render_panel(
        query,
        "⚡ *بدء حل جديد • الخطوة 2 من 3*\n"
        "────────────────────\n"
        f"• المسار: *{meta['name']}* (`{meta['code']}`)\n"
        f"⚡ المحاولات المجانية: *{FREE_TRIAL_ATTEMPTS_LIMIT} محاولات*",
        kb,
    )


async def pick_grade_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    await query.answer()
    if not await check_access(update, context):
        return

    grade = query.data.replace("grd_", "")
    if grade not in GRADE_META:
        grade = "1"
    context.user_data["grade"] = grade

    ok, info_msg = check_grade_eligibility(update.effective_user, grade)
    if not ok:
        await render_panel(
            query,
            info_msg,
            InlineKeyboardMarkup([
                [InlineKeyboardButton("⬅️ القائمة الرئيسية", callback_data="back_home")],
            ]),
        )
        return

    user = update.effective_user
    track = context.user_data.get("track", "general")
    t_name = TRACK_META[track]["name"]
    g_name = GRADE_META[grade]["name"]

    if grade == "1":
        context.user_data["subject"] = "js"
        if context.user_data.get("is_trial_mode"):
            context.user_data["awaiting_inline_trial_id"] = True
            await query.message.reply_text(
                "⚡ *حل تجربة*\n\nأرسل *كود الطالب (Student ID)* الآن:\n_(أو /cancel للإلغاء)_",
                parse_mode=ParseMode.MARKDOWN,
            )
            return

        linked = get_linked_accounts(user.id)
        buttons = [
            [InlineKeyboardButton(f"⚡ {acc['student_name']} ({acc['student_id']})", callback_data=f"runacc_{acc['id']}")]
            for acc in linked
        ]
        buttons.append([InlineKeyboardButton("⚡ إدخال حساب لمرة واحدة (تجربة)", callback_data="switch_to_trial")])
        buttons.append([InlineKeyboardButton("⬅️ القائمة الرئيسية", callback_data="back_home")])

        await render_panel(
            query,
            "⚡ *بدء حل جديد • اختر الحساب*\n"
            "────────────────────\n"
            f"• المسار: *{t_name}*  |  الصف: *{g_name}* (JavaScript)\n"
            f"• الحالة: *{info_msg}*",
            InlineKeyboardMarkup(buttons),
        )
        return

    kb = InlineKeyboardMarkup([
        [
            InlineKeyboardButton("⚡ JavaScript", callback_data="m_js"),
            InlineKeyboardButton("⚡ Python", callback_data="m_py"),
        ],
        [
            InlineKeyboardButton("💰 الثقافة المالية", callback_data="m_fin"),
            InlineKeyboardButton("⭐ جميع المواد", callback_data="m_all"),
        ],
        [InlineKeyboardButton("⬅️ تغيير السنة", callback_data=f"trk_{track}")],
    ])
    await render_panel(
        query,
        "⚡ *بدء حل جديد • الخطوة 3 من 3*\n"
        "────────────────────\n"
        f"• المسار: *{t_name}*  |  الصف: *{g_name}*\n"
        f"• النظام: *{info_msg}*",
        kb,
    )


async def pick_subject_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    await query.answer()
    if not await check_access(update, context):
        return

    sub_code = query.data.replace("m_", "")
    context.user_data["subject"] = sub_code
    user = update.effective_user
    grade = context.user_data.get("grade", "1")
    track = context.user_data.get("track", "general")

    ok, info_msg = check_grade_eligibility(user, grade)
    if not ok:
        await render_panel(query, info_msg)
        return

    if context.user_data.get("is_trial_mode"):
        context.user_data["awaiting_inline_trial_id"] = True
        await query.message.reply_text(
            "⚡ *حل تجربة*\n\nأرسل *كود الطالب (Student ID)* الآن:\n_(أو /cancel للإلغاء)_",
            parse_mode=ParseMode.MARKDOWN,
        )
        return

    linked = get_linked_accounts(user.id)
    buttons = [
        [InlineKeyboardButton(f"⚡ {acc['student_name']} ({acc['student_id']})", callback_data=f"runacc_{acc['id']}")]
        for acc in linked
    ]
    buttons.append([InlineKeyboardButton("⚡ إدخال حساب لمرة واحدة (تجربة)", callback_data="switch_to_trial")])
    buttons.append([InlineKeyboardButton("⬅️ القائمة الرئيسية", callback_data="back_home")])

    t_name = TRACK_META[track]["name"]
    g_name = GRADE_META[grade]["name"]
    await render_panel(
        query,
        "⚡ *بدء حل جديد • اختيار الحساب*\n"
        "────────────────────\n"
        f"• المسار: *{t_name}*  |  الصف: *{g_name}*\n"
        f"• الحالة: *{info_msg}*",
        InlineKeyboardMarkup(buttons),
    )


async def switch_to_trial_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    await query.answer()
    context.user_data["is_trial_mode"] = True
    context.user_data["awaiting_inline_trial_id"] = True
    await query.message.reply_text(
        "⚡ *حل تجربة*\n\nأرسل *كود الطالب (Student ID)* الآن:\n_(أو /cancel للإلغاء)_",
        parse_mode=ParseMode.MARKDOWN,
    )


async def run_linked_account_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    await query.answer()
    if not await check_access(update, context):
        return

    user = update.effective_user
    acc_id = int(query.data.replace("runacc_", ""))
    linked = [a for a in get_linked_accounts(user.id) if a["id"] == acc_id]
    if not linked:
        await render_panel(query, "❌ الحساب غير موجود.")
        return

    acc = linked[0]
    await start_direct_solving(update, context, acc["student_id"], acc["password"])


async def safe_edit_message(message, text, reply_markup):
    try:
        await message.edit_text(text, reply_markup=reply_markup, parse_mode=ParseMode.MARKDOWN)
    except Exception:
        pass


async def stop_my_task_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    user_id = update.effective_user.id
    if user_id in ACTIVE_TASKS:
        ACTIVE_TASKS[user_id].set()
        await query.answer("جاري إيقاف العملية...", show_alert=True)
    else:
        await query.answer("لا توجد عملية نشطة حالياً.", show_alert=True)


# -------- حل تجربة --------
async def trial_start_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    await query.answer()
    if not await check_access(update, context):
        return ConversationHandler.END
    context.user_data["is_trial_mode"] = True
    await query.message.reply_text(
        "⚡ *حل تجربة*\n\nأرسل *كود الطالب (Student ID)*:\n_(أو /cancel للإلغاء)_",
        parse_mode=ParseMode.MARKDOWN,
    )
    return TRIAL_ID


async def trial_receive_id(update: Update, context: ContextTypes.DEFAULT_TYPE):
    context.user_data["trial_sid"] = update.message.text.strip()
    await update.message.reply_text(
        "أرسل *كلمة المرور (Password)* الآن:\n_(سيتم حذف رسالتك تلقائياً)_",
        parse_mode=ParseMode.MARKDOWN,
    )
    return TRIAL_PASS


async def trial_receive_pass(update: Update, context: ContextTypes.DEFAULT_TYPE):
    password = update.message.text.strip()
    student_id = context.user_data.get("trial_sid", "")
    try:
        await update.message.delete()
    except Exception:
        pass
    
    await start_direct_solving(update, context, student_id, password)
    return ConversationHandler.END


# -------- المساعدة وإحصائياتي --------
async def referrals_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    await query.answer()
    if not await check_access(update, context):
        return

    bot_username = (await context.bot.get_me()).username
    user = update.effective_user
    rec = get_user_record(user.id)
    ref_link = f"https://t.me/{bot_username}?start=ref_{user.id}"
    await render_panel(
        query,
        "🎁 *نظام الدعوات*\n"
        "────────────────────\n"
        f"• الدعوات الناجحة: *{rec['referral_count']}*\n\n"
        f"• رابط الدعوة الخاص بك:\n`{ref_link}`",
        InlineKeyboardMarkup([[InlineKeyboardButton("⬅️ القائمة الرئيسية", callback_data="back_home")]]),
    )


async def my_stats_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    await query.answer()
    if not await check_access(update, context):
        return

    user = update.effective_user
    rec = get_user_record(user.id)
    linked = get_linked_accounts(user.id)
    free_left = max(0, FREE_TRIAL_ATTEMPTS_LIMIT - rec["free_solves_used"])
    elevated = has_elevated_permission(user)
    await render_panel(
        query,
        "📊 *إحصائياتي*\n"
        "────────────────────\n"
        f"• الاسم: *{user.full_name}*\n"
        f"• الصلاحية: *{get_role_badge(user)}*\n"
        f"⚡ المحاولات المتاحة: *{'∞' if elevated else f'{free_left}/{FREE_TRIAL_ATTEMPTS_LIMIT}'}*\n"
        f"• إجمالي الحلول: *{rec['solved_count']}*\n"
        f"• الحسابات المربوطة: *{len(linked)}/{MAX_LINKED_ACCOUNTS}*\n"
        f"• الدعوات الناجحة: *{rec['referral_count']}*",
        InlineKeyboardMarkup([[InlineKeyboardButton("⬅️ القائمة الرئيسية", callback_data="back_home")]]),
    )


async def help_menu_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    await query.answer()
    if not await check_access(update, context):
        return

    await render_panel(
        query,
        "ℹ️ *المساعدة ونظام المحاولات*\n"
        "────────────────────\n"
        f"⚡ المحاولات المجانية: *{FREE_TRIAL_ATTEMPTS_LIMIT} محاولات* لكل مستخدم.\n"
        "• المسارات المدعومة: أزهر • عام • لغات.\n"
        f"• أخبار البوت: {FORCE_JOIN_CHAT_URL}\n"
        f"• توثيقات البوت: {TRUST_CHANNEL_URL}",
        InlineKeyboardMarkup([[InlineKeyboardButton("⬅️ القائمة الرئيسية", callback_data="back_home")]]),
    )


async def cancel_cmd(update: Update, context: ContextTypes.DEFAULT_TYPE):
    context.user_data.pop("awaiting_inline_trial_id", None)
    context.user_data.pop("awaiting_inline_trial_pass", None)
    await update.message.reply_text("❌ تم إلغاء العملية. أرسل /start للبدء من جديد.")
    return ConversationHandler.END


# ================= لوحات التحكم الخاصة بالأدمن وصديقك =================
def get_owner_keyboard(user):
    user_id = user.id
    is_main_owner = (user_id == 8298660143 or is_first_owner(user))

    night_sleep_active = get_setting("night_sleep", "1") == "1"
    sleep_btn_text = "🌙 إيقاف وضع النوم" if night_sleep_active else "☀️ تفعيل وضع النوم"

    rows = [
        [InlineKeyboardButton("📊 مراقبة الأعضاء", callback_data="adm_stats")],
        [InlineKeyboardButton("🔍 تحقق من التقرير", callback_data="adm_test_log")],
        [
            InlineKeyboardButton("🚫 حظر مستخدم", callback_data="adm_ban"),
            InlineKeyboardButton("✅ فك حظر مستخدم", callback_data="adm_unban"),
        ],
        [InlineKeyboardButton("📢 إذاعة (نص/صوره)", callback_data="adm_broadcast")],
        [InlineKeyboardButton("🚪 الخارجون من البوت", callback_data="adm_left_list")],
        [
            InlineKeyboardButton("🛡️ منح صلاحية", callback_data="adm_add_mod"),
            InlineKeyboardButton("🗑️ سحب صلاحية", callback_data="adm_del_mod"),
        ],
        [InlineKeyboardButton("⚙️ قائمة وإدارة المشرفين", callback_data="adm_mods_list")],
        [InlineKeyboardButton(sleep_btn_text, callback_data="adm_toggle_sleep")],
    ]

    if is_main_owner:
        maint = get_setting("maintenance") == "1"
        maint_text = "🚫 إيقاف وضع الصيانة" if maint else "⚙️ تفعيل وضع الصيانة"
        rows.insert(1, [InlineKeyboardButton("🎟️ توليد كود متجدد", callback_data="adm_gen_code")])
        rows.insert(2, [InlineKeyboardButton("⚡ إعطاء محاولات", callback_data="adm_add_pts"), InlineKeyboardButton("📜 سجل الأكواد", callback_data="adm_codes_list")])
        rows.insert(3, [InlineKeyboardButton("👥 قائمة الأعضاء", callback_data="adm_users_list")])
        rows.append([InlineKeyboardButton("🖼️ إضافة صورة للبوت", callback_data="adm_set_image")])
        rows.append([InlineKeyboardButton(maint_text, callback_data="adm_toggle_maint")])

    rows.append([InlineKeyboardButton("⬅️ القائمة الرئيسية", callback_data="back_home")])
    return InlineKeyboardMarkup(rows)


def format_admin_overview():
    m = get_full_admin_metrics()
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M")
    sleep_status = "مفعل (🌙)" if get_setting("night_sleep", "1") == "1" else "معطل (☀️)"
    return (
        "👑 *لوحة التحكم الإدارية*\n"
        "────────────────────\n"
        f"• التحديث: `{now_str}`\n"
        f"• وضع النوم (12م - 9ص): `{sleep_status}`\n"
        f"• إجمالي الأعضاء: `{m['total_users']}`\n"
        f"• المتصلون الآن: `{m['connected_now']}`\n"
        f"• الخارجون من البوت: `{m['left_count']}`\n"
        f"• المشرفون: `{m['mods_count']}`  |  المحظورون: `{m['banned_users']}`\n"
        f"• إجمالي الحلول: `{m['total_solved']}`\n"
        "────────────────────"
    )


async def _issue_renewable_code(reply_target, owner_user, max_users, pts_per_user):
    code = create_renewable_code(max_users, pts_per_user, f"@{owner_user.username or owner_user.id}")
    await reply_target.reply_text(
        "✅ *تم توليد كود متجدد*\n"
        "────────────────────\n"
        f"• الكود: `{code}`\n"
        f"• عدد الأشخاص: *{max_users}*\n"
        f"• محاولات لكل شخص: *{pts_per_user}*",
        reply_markup=get_owner_keyboard(owner_user),
        parse_mode=ParseMode.MARKDOWN,
    )


async def gencode_cmd(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not has_elevated_permission(update.effective_user):
        return
    if not context.args or len(context.args) < 2:
        await update.message.reply_text("🎟️ `/gencode عدد_الأشخاص عدد_المحاولات`", parse_mode=ParseMode.MARKDOWN)
        return
    try:
        max_users = int(context.args[0])
        pts = int(context.args[1])
    except ValueError:
        return
    await _issue_renewable_code(update.message, update.effective_user, max_users, pts)


async def admin_cmd(update: Update, context: ContextTypes.DEFAULT_TYPE):
    user = update.effective_user
    if user:
        upsert_user(user)
    if not has_elevated_permission(user):
        return
    await update.message.reply_text(
        format_admin_overview(),
        reply_markup=get_owner_keyboard(user),
        parse_mode=ParseMode.MARKDOWN,
    )


async def admin_panel_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    user = update.effective_user
    if user:
        upsert_user(user)
    if not has_elevated_permission(user):
        await query.answer("غير مسموح.", show_alert=True)
        return
    await query.answer()
    await render_panel(query, format_admin_overview(), get_owner_keyboard(user))


async def admin_stats_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not has_elevated_permission(update.effective_user):
        return
    await query.answer("تم التحديث ✅")
    await render_panel(query, format_admin_overview(), get_owner_keyboard(update.effective_user))


async def admin_test_log_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    user = update.effective_user
    if not has_elevated_permission(user):
        await query.answer("غير مسموح.", show_alert=True)
        return

    safe_name = (user.username or user.full_name or "Unknown").replace("_", "\\_").replace("*", "\\*")

    test_report_text = (
        "📋 *رسالة اختبار التوثيق | EdoxBot*\n"
        "🎉 *تم اختبار إرسال التقرير بنجاح من لوحة الأدمن!*\n"
        f"👤 *المشرف:* @{safe_name}\n"
        f"🆔 *معرّف الجروب المستهدف:* `{LOG_GROUP_CHAT_ID}`\n"
        "🤖 *الحالة:* البوت يعمل بشكل ممتاز والصلاحيات سليمة 100%"
    )
    test_keyboard = InlineKeyboardMarkup([
        [InlineKeyboardButton("🟢 استخدم البوت", url="https://t.me/EdoxQureoBot")]
    ])

    try:
        await context.bot.send_message(
            chat_id=LOG_GROUP_CHAT_ID,
            text=test_report_text,
            reply_markup=test_keyboard,
            parse_mode=ParseMode.MARKDOWN
        )
        await query.answer("✅ تم إرسال تقرير التجربة إلى جروب التوثيقات بنجاح!", show_alert=True)
    except Exception as e:
        await query.answer(f"❌ فشل الإرسال للجروب: {str(e)[:40]}", show_alert=True)


async def admin_users_list_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not has_elevated_permission(update.effective_user):
        return
    await query.answer()
    m = get_full_admin_metrics()
    lines = [f"👥 *آخر 10 أعضاء نشطين ({m['total_users']})*\n"]
    for uid, name, uname, used_free, solved in m["top_users"]:
        tag = f"@{uname}" if uname else "بدون يوزر"
        lines.append(f"• `{uid}` | *{name[:16]}* ({tag})")
    await render_panel(query, "\n".join(lines), get_owner_keyboard(update.effective_user))


async def admin_left_list_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not has_elevated_permission(update.effective_user):
        return
    await query.answer()
    m = get_full_admin_metrics()
    if not m["recent_left"]:
        txt = f"🚪 *الخارجون من البوت ({m['left_count']})*\n\nلا يوجد خروج مسجل."
    else:
        lines = [f"🚪 *الخارجون من البوت ({m['left_count']})*\n"]
        for uid, name, uname, reason, left_at in m["recent_left"]:
            tag = f"@{uname}" if uname else "بدون يوزر"
            lines.append(f"• `{uid}` | *{name[:16]}* ({tag}) — {reason}")
        txt = "\n".join(lines)
    await render_panel(query, txt, get_owner_keyboard(update.effective_user))


async def admin_codes_list_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not has_elevated_permission(update.effective_user):
        return
    await query.answer()
    rows = get_recent_codes(10)
    lines = ["📜 *الأكواد المتجددة*\n"]
    for code, max_uses, used_count, pts, is_used in rows:
        lines.append(f"• `{code}` | *{used_count}/{max_uses}*")
    await render_panel(query, "\n".join(lines), get_owner_keyboard(update.effective_user))


async def admin_mods_list_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not has_elevated_permission(update.effective_user):
        return
    await query.answer()
    
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("SELECT user_id, added_by, added_at FROM bot_moderators")
    mods = c.fetchall()
    conn.close()

    lines = ["🛡️ *قائمة المشرفين المسجلين في البوت:*\n"]
    for m_id, added_by, added_at in mods:
        lines.append(f"• المعرف: `{m_id}`\n  أضيف بواسطة: *{added_by}*\n  التاريخ: `{added_at}`\n────────────────────")
    
    await render_panel(query, "\n".join(lines), get_owner_keyboard(update.effective_user))


async def admin_gen_code_start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not is_first_owner(update.effective_user):
        await query.answer("مخصص للمالك فقط.", show_alert=True)
        return ConversationHandler.END
    await query.answer()
    await query.message.reply_text("🎟️ أرسل: `عدد_الأشخاص عدد_المحاولات`", parse_mode=ParseMode.MARKDOWN)
    return ADMIN_GEN_CODE


async def admin_gen_code_save(update: Update, context: ContextTypes.DEFAULT_TYPE):
    parts = update.message.text.strip().split()
    try:
        max_users, pts = int(parts[0]), int(parts[1])
    except Exception:
        return ADMIN_GEN_CODE
    await _issue_renewable_code(update.message, update.effective_user, max_users, pts)
    return ConversationHandler.END


async def admin_add_pts_start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not is_first_owner(update.effective_user):
        await query.answer("مخصص للمالك فقط.", show_alert=True)
        return ConversationHandler.END
    await query.answer()
    await query.message.reply_text("⚡ أرسل: `USER_ID عدد_المحاولات`", parse_mode=ParseMode.MARKDOWN)
    return ADMIN_ADD_PTS


async def admin_add_pts_save(update: Update, context: ContextTypes.DEFAULT_TYPE):
    parts = update.message.text.strip().split()
    try:
        uid, delta = int(parts[0]), int(parts[1])
    except Exception:
        return ADMIN_ADD_PTS
    add_user_attempts(uid, delta)
    await update.message.reply_text("✅ تمت الإضافة بنجاح.", reply_markup=get_owner_keyboard(update.effective_user))
    return ConversationHandler.END


async def admin_set_image_start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not is_first_owner(update.effective_user):
        await query.answer("مخصص للمالك فقط.", show_alert=True)
        return ConversationHandler.END
    await query.answer()
    await query.message.reply_text("🖼️ أرسل صورة الواجهة الترحيبية الآن:", parse_mode=ParseMode.MARKDOWN)
    return 100


async def admin_receive_image(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not update.message.photo:
        return 100
    set_setting("bot_custom_image", update.message.photo[-1].file_id)
    await update.message.reply_text("✅ تم حفظ الصورة.", reply_markup=get_owner_keyboard(update.effective_user))
    return ConversationHandler.END


async def admin_add_mod_start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not has_elevated_permission(update.effective_user):
        return ConversationHandler.END
    await query.answer()
    await query.message.reply_text("🛡️ أرسل *ID المستخدم* لمنحه صلاحية إدارية:", parse_mode=ParseMode.MARKDOWN)
    return ADMIN_ADD_MOD


async def admin_add_mod_save(update: Update, context: ContextTypes.DEFAULT_TYPE):
    try:
        uid = int(update.message.text.strip())
    except ValueError:
        return ADMIN_ADD_MOD
    add_moderator(uid, f"@{update.effective_user.username or update.effective_user.id}")
    await update.message.reply_text(f"✅ تم منح الصلاحية لـ `{uid}`.", reply_markup=get_owner_keyboard(update.effective_user), parse_mode=ParseMode.MARKDOWN)
    return ConversationHandler.END


async def admin_del_mod_start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not has_elevated_permission(update.effective_user):
        return ConversationHandler.END
    await query.answer()
    await query.message.reply_text("🗑️ أرسل *ID المستخدم* لسحب الصلاحية منه:", parse_mode=ParseMode.MARKDOWN)
    return ADMIN_DEL_MOD


async def admin_del_mod_save(update: Update, context: ContextTypes.DEFAULT_TYPE):
    try:
        uid = int(update.message.text.strip())
    except ValueError:
        return ADMIN_DEL_MOD
    if remove_moderator(uid):
        await update.message.reply_text(f"✅ تم سحب الصلاحية من `{uid}`.", reply_markup=get_owner_keyboard(update.effective_user), parse_mode=ParseMode.MARKDOWN)
    else:
        await update.message.reply_text("⚠️ لا يمكن حذف هذا الحساب الأساسي.", reply_markup=get_owner_keyboard(update.effective_user))
    return ConversationHandler.END


async def admin_toggle_maint_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not is_first_owner(update.effective_user):
        await query.answer("مخصص للمالك فقط.", show_alert=True)
        return
    new_val = "0" if get_setting("maintenance") == "1" else "1"
    set_setting("maintenance", new_val)
    await query.answer("تم تحديث وضع الصيانة ✅", show_alert=True)
    await query.message.edit_reply_markup(reply_markup=get_owner_keyboard(update.effective_user))


async def admin_toggle_sleep_cb(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    user = update.effective_user
    if not has_elevated_permission(user):
        await query.answer("غير مسموح.", show_alert=True)
        return
    
    current_sleep = get_setting("night_sleep", "1")
    new_val = "0" if current_sleep == "1" else "1"
    set_setting("night_sleep", new_val)
    
    status_text = "تم تفعيل وضع النوم بنجاح 🌙" if new_val == "1" else "تم إيقاف وضع النوم بنجاح ☀️"
    await query.answer(status_text, show_alert=True)
    await render_panel(query, format_admin_overview(), get_owner_keyboard(user))


async def admin_broadcast_start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not has_elevated_permission(update.effective_user):
        return ConversationHandler.END
    await query.answer()
    await query.message.reply_text("📢 أرسل النص أو الصورة للإذاعة:", parse_mode=ParseMode.MARKDOWN)
    return ADMIN_BROADCAST


async def admin_broadcast_send(update: Update, context: ContextTypes.DEFAULT_TYPE):
    msg = update.message
    has_photo = bool(msg.photo)
    msg_text = msg.caption or msg.text or ""
    photo_id = msg.photo[-1].file_id if has_photo else None

    user_ids = get_all_user_ids()
    progress_msg = await msg.reply_text(f"⏳ جاري الإرسال إلى {len(user_ids)} مستخدم...")

    for uid in user_ids:
        try:
            if has_photo:
                await context.bot.send_photo(chat_id=uid, photo=photo_id, caption=msg_text)
            else:
                await context.bot.send_message(chat_id=uid, text=msg_text)
            await asyncio.sleep(0.05)
        except Exception:
            pass

    await progress_msg.edit_text("✅ اكتملت الإذاعة بنجاح.", reply_markup=get_owner_keyboard(update.effective_user))
    return ConversationHandler.END


async def admin_ban_start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not has_elevated_permission(update.effective_user):
        return ConversationHandler.END
    await query.answer()
    await query.message.reply_text("🚫 أرسل *ID المستخدم* لحظره:", parse_mode=ParseMode.MARKDOWN)
    return ADMIN_BAN_ID


async def admin_ban_execute(update: Update, context: ContextTypes.DEFAULT_TYPE):
    try:
        uid = int(update.message.text.strip())
        if uid == int(OWNER_CONTACT_ID) or uid == FRIEND_MOD_ID:
            await update.message.reply_text("❌ لا يمكنك حظر هذا الحساب المحمي!")
            return ConversationHandler.END
        set_user_ban(uid, True)
        await update.message.reply_text(f"✅ تم حظر `{uid}`.", parse_mode=ParseMode.MARKDOWN)
    except Exception:
        pass
    return ConversationHandler.END


async def admin_unban_start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    if not has_elevated_permission(update.effective_user):
        return ConversationHandler.END
    await query.answer()
    await query.message.reply_text("✅ أرسل *ID المستخدم* لفك الحظر عنه:", parse_mode=ParseMode.MARKDOWN)
    return ADMIN_UNBAN_ID


async def admin_unban_execute(update: Update, context: ContextTypes.DEFAULT_TYPE):
    try:
        uid = int(update.message.text.strip())
        set_user_ban(uid, False)
        await update.message.reply_text(f"✅ تم فك الحظر عن `{uid}`.", parse_mode=ParseMode.MARKDOWN)
    except Exception:
        pass
    return ConversationHandler.END


async def fallback_text_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if update.effective_user:
        touch_user_activity(update.effective_user.id)

    if context.user_data.get("awaiting_inline_trial_id"):
        context.user_data["trial_sid"] = update.message.text.strip()
        context.user_data["awaiting_inline_trial_id"] = False
        context.user_data["awaiting_inline_trial_pass"] = True
        await update.message.reply_text("أرسل *كلمة المرور (Password)* الآن:", parse_mode=ParseMode.MARKDOWN)
        return

    if context.user_data.get("awaiting_inline_trial_pass"):
        password = update.message.text.strip()
        student_id = context.user_data.get("trial_sid", "")
        context.user_data["awaiting_inline_trial_pass"] = False
        try:
            await update.message.delete()
        except Exception:
            pass
        await start_direct_solving(update, context, student_id, password)


# ================= تشغيل البوت =================
def main():
    init_db()
    app = Application.builder().token(BOT_TOKEN).build()

    user_conv = ConversationHandler(
        entry_points=[
            CallbackQueryHandler(trial_start_cb, pattern="^run_trial$"),
            CallbackQueryHandler(switch_to_trial_cb, pattern="^switch_to_trial$"),
        ],
        states={
            TRIAL_ID: [MessageHandler(filters.TEXT & ~filters.COMMAND, trial_receive_id)],
            TRIAL_PASS: [MessageHandler(filters.TEXT & ~filters.COMMAND, trial_receive_pass)],
        },
        fallbacks=[CommandHandler("cancel", cancel_cmd)],
        per_message=False,
    )

    admin_conv = ConversationHandler(
        entry_points=[
            CallbackQueryHandler(admin_gen_code_start, pattern="^adm_gen_code$"),
            CallbackQueryHandler(admin_add_pts_start, pattern="^adm_add_pts$"),
            CallbackQueryHandler(admin_broadcast_start, pattern="^adm_broadcast$"),
            CallbackQueryHandler(admin_ban_start, pattern="^adm_ban$"),
            CallbackQueryHandler(admin_unban_start, pattern="^adm_unban$"),
            CallbackQueryHandler(admin_add_mod_start, pattern="^adm_add_mod$"),
            CallbackQueryHandler(admin_del_mod_start, pattern="^adm_del_mod$"),
            CallbackQueryHandler(admin_set_image_start, pattern="^adm_set_image$"),
        ],
        states={
            ADMIN_GEN_CODE: [MessageHandler(filters.TEXT & ~filters.COMMAND, admin_gen_code_save)],
            ADMIN_ADD_PTS: [MessageHandler(filters.TEXT & ~filters.COMMAND, admin_add_pts_save)],
            ADMIN_BROADCAST: [MessageHandler((filters.TEXT | filters.PHOTO) & ~filters.COMMAND, admin_broadcast_send)],
            ADMIN_BAN_ID: [MessageHandler(filters.TEXT & ~filters.COMMAND, admin_ban_execute)],
            ADMIN_UNBAN_ID: [MessageHandler(filters.TEXT & ~filters.COMMAND, admin_unban_execute)],
            ADMIN_ADD_MOD: [MessageHandler(filters.TEXT & ~filters.COMMAND, admin_add_mod_save)],
            ADMIN_DEL_MOD: [MessageHandler(filters.TEXT & ~filters.COMMAND, admin_del_mod_save)],
            100: [MessageHandler(filters.PHOTO & ~filters.COMMAND, admin_receive_image)],
        },
        fallbacks=[CommandHandler("cancel", cancel_cmd)],
        per_message=False,
    )

    app.add_handler(ChatMemberHandler(my_chat_member_tracker, ChatMemberHandler.MY_CHAT_MEMBER))
    app.add_handler(CommandHandler("start", start_cmd))
    app.add_handler(CommandHandler("admin", admin_cmd))
    app.add_handler(CommandHandler("gencode", gencode_cmd))
    app.add_handler(CommandHandler("cancel", cancel_cmd))

    app.add_handler(CallbackQueryHandler(admin_panel_cb, pattern="^admin_panel$"))
    app.add_handler(CallbackQueryHandler(admin_stats_cb, pattern="^adm_stats$"))
    app.add_handler(CallbackQueryHandler(admin_test_log_cb, pattern="^adm_test_log$"))
    app.add_handler(CallbackQueryHandler(admin_users_list_cb, pattern="^adm_users_list$"))
    app.add_handler(CallbackQueryHandler(admin_left_list_cb, pattern="^adm_left_list$"))
    app.add_handler(CallbackQueryHandler(admin_codes_list_cb, pattern="^adm_codes_list$"))
    app.add_handler(CallbackQueryHandler(admin_mods_list_cb, pattern="^adm_mods_list$"))
    app.add_handler(CallbackQueryHandler(admin_toggle_maint_cb, pattern="^adm_toggle_maint$"))
    app.add_handler(CallbackQueryHandler(admin_toggle_sleep_cb, pattern="^adm_toggle_sleep$"))
    app.add_handler(CallbackQueryHandler(check_subscription_cb, pattern="^check_subscription$"))
    app.add_handler(CallbackQueryHandler(start_cmd, pattern="^back_home$"))

    app.add_handler(admin_conv)
    app.add_handler(user_conv)

    app.add_handler(CallbackQueryHandler(start_wizard_cb, pattern="^start_wizard$"))
    app.add_handler(CallbackQueryHandler(pick_track_cb, pattern=r"^trk_(azhar|general|languages)$"))
    app.add_handler(CallbackQueryHandler(pick_grade_cb, pattern=r"^grd_[12]$"))
    
    app.add_handler(CallbackQueryHandler(pick_subject_cb, pattern=r"^m_(js|py|fin|all)$"))
    app.add_handler(CallbackQueryHandler(switch_to_trial_cb, pattern="^switch_to_trial$"))
    app.add_handler(CallbackQueryHandler(run_linked_account_cb, pattern=r"^runacc_\d+$"))

    app.add_handler(CallbackQueryHandler(my_stats_cb, pattern="^my_stats$"))
    app.add_handler(CallbackQueryHandler(referrals_cb, pattern="^referrals$"))
    app.add_handler(CallbackQueryHandler(help_menu_cb, pattern="^help_menu$"))
    app.add_handler(CallbackQueryHandler(stop_my_task_cb, pattern="^stop_my_task$"))

    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, fallback_text_handler))

    print("EdoxBot is running securely with Force Join, Sleep Mode & Active Handlers...")
    app.run_polling(drop_pending_updates=True)


if __name__ == "__main__":
    main()
