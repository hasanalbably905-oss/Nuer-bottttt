import os
import asyncio
import discord
from discord.ext import commands

TOKEN = os.getenv("DISCORD_TOKEN")
TOTAL_LINKS = 200_000
STEP = 10_000
UPDATE_DELAY = 0.5

intents = discord.Intents.default()
intents.message_content = True
bot = commands.Bot(command_prefix="!", intents=intents)

active_channels = set()
webhook_cache = {}

async def get_webhook(channel: discord.TextChannel):
    cached = webhook_cache.get(channel.id)
    if cached:
        return cached
    for hook in await channel.webhooks():
        if hook.user and bot.user and hook.user.id == bot.user.id:
            webhook_cache[channel.id] = hook
            return hook
    hook = await channel.create_webhook(name="Nitro & Visa Demo")
    webhook_cache[channel.id] = hook
    return hook

@bot.event
async def on_ready():
    print(f"Logged in as {bot.user} — demo bot is ready.")

@bot.event
async def on_message(message: discord.Message):
    if message.author.bot:
        return
    if message.content.strip() == "ابدا":
        if not isinstance(message.channel, discord.TextChannel):
            return
        channel_id = message.channel.id
        if channel_id in active_channels:
            await message.reply("يوجد عرض تجريبي قيد التشغيل في هذه القناة بالفعل.")
            return
        active_channels.add(channel_id)
        try:
            webhook = await get_webhook(message.channel)
            sent = await webhook.send(embed=make_embed(0), wait=True)
            for current in range(STEP, TOTAL_LINKS + STEP, STEP):
                await sent.edit(embed=make_embed(current))
                await asyncio.sleep(UPDATE_DELAY)
            done = discord.Embed(
                title="اكتملت المحاكاة",
                description="وصل عدّاد العرض إلى 200,000. هذه ليست نتيجة فحص حقيقي.",
                color=discord.Color.green()
            )
            done.add_field(name="الروابط المفحوصة فعلياً", value="0", inline=True)
            done.add_field(name="الحالة", value="Demo completed", inline=True)
            done.set_footer(text="SIMULATION ONLY")
            await sent.edit(embed=done)
        except discord.Forbidden:
            await message.reply("يحتاج البوت إلى صلاحية Manage Webhooks.")
        except discord.HTTPException as exc:
            await message.reply(f"تعذر إرسال رسالة الويبهوك: {exc}")
        finally:
            active_channels.discard(channel_id)
    await bot.process_commands(message)

def make_embed(current: int):
    percent = int(current / TOTAL_LINKS * 100)
    embed = discord.Embed(
        title="Nitro & Visa Link Scanner",
        description=(
            "عرض محاكاة لعداد التقدم فقط. لم يتم فتح أو فحص أي روابط حقيقية، "
            "ولا يتم جمع بيانات بطاقات الدفع."
        ),
        color=discord.Color.blurple()
    )
    embed.add_field(name="التصنيفات", value="Discord Nitro • Visa (Demo)", inline=False)
    embed.add_field(name="التقدم", value=f"{current:,} / {TOTAL_LINKS:,}", inline=False)
    embed.add_field(name="النسبة", value=f"{percent}%", inline=True)
    embed.set_footer(text="SIMULATION ONLY • No real links are checked")
    return embed

if not TOKEN:
    raise RuntimeError("Set the DISCORD_TOKEN environment variable before starting the bot.")

bot.run(TOKEN)
