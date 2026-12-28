const {
  Client, GatewayIntentBits, Partials, EmbedBuilder, ActionRowBuilder,
  ButtonBuilder, ButtonStyle, SlashCommandBuilder, PermissionFlagsBits,
  ChannelType, REST, Routes, ActivityType
} = require("discord.js");
const fs = require("node:fs");
const path = require("node:path");

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID || null;
const DATA_FILE = path.join(__dirname, "data.json");
const COLOR = 0x8B5CF6;
const OWNER_IDS = ["849990500664082442"];

if (!TOKEN || !CLIENT_ID) throw new Error("أضف DISCORD_TOKEN و CLIENT_ID إلى متغيرات البيئة.");

function loadData() {
  try {
    if (!fs.existsSync(DATA_FILE)) return { guilds: {} };
    const value = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    if (!value.guilds) value.guilds = {};
    return value;
  } catch (error) {
    console.error("تعذرت قراءة قاعدة البيانات:", error);
    return { guilds: {} };
  }
}
const database = loadData();
let saveTimer;
function saveData() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      const temp = DATA_FILE + ".tmp";
      fs.writeFileSync(temp, JSON.stringify(database, null, 2));
      fs.renameSync(temp, DATA_FILE);
    } catch (error) { console.error("تعذر حفظ البيانات:", error); }
  }, 400);
}
function guildData(id) {
  if (!database.guilds[id]) database.guilds[id] = {
    settings: { welcome: null, logs: null, suggestions: null, ticketCategory: null },
    warnings: {}, xp: {}, tickets: {}, suggestionsData: {}
  };
  return database.guilds[id];
}
function embed(title, description, color = COLOR) {
  return new EmbedBuilder().setColor(color).setTitle(title)
    .setDescription(description || "لا توجد تفاصيل.")
    .setFooter({ text: "Nuer Community • بوت المجتمع" }).setTimestamp();
}
function admin(member) {
  const userId = member.user?.id || member.id;
  return OWNER_IDS.includes(userId) ||
    member.permissions.has(PermissionFlagsBits.Administrator) ||
    member.permissions.has(PermissionFlagsBits.ManageGuild);
}
async function log(guild, text) {
  const id = guildData(guild.id).settings.logs;
  const channel = id && guild.channels.cache.get(id);
  if (channel && channel.isTextBased()) await channel.send({ embeds: [embed("سجل الإدارة", text)] }).catch(() => null);
}

const commands = [
  new SlashCommandBuilder().setName("help").setDescription("عرض قائمة أوامر البوت"),
  new SlashCommandBuilder().setName("setup").setDescription("إعداد قنوات البوت")
    .addChannelOption(o => o.setName("welcome").setDescription("قناة الترحيب").addChannelTypes(ChannelType.GuildText))
    .addChannelOption(o => o.setName("logs").setDescription("قناة السجلات").addChannelTypes(ChannelType.GuildText))
    .addChannelOption(o => o.setName("suggestions").setDescription("قناة الاقتراحات").addChannelTypes(ChannelType.GuildText))
    .addChannelOption(o => o.setName("tickets").setDescription("تصنيف التذاكر").addChannelTypes(ChannelType.GuildCategory)),
  new SlashCommandBuilder().setName("ban").setDescription("حظر عضو")
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption(o => o.setName("member").setDescription("العضو").setRequired(true))
    .addStringOption(o => o.setName("reason").setDescription("السبب")),
  new SlashCommandBuilder().setName("kick").setDescription("طرد عضو")
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption(o => o.setName("member").setDescription("العضو").setRequired(true))
    .addStringOption(o => o.setName("reason").setDescription("السبب")),
  new SlashCommandBuilder().setName("timeout").setDescription("إسكات عضو بالدقائق")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(o => o.setName("member").setDescription("العضو").setRequired(true))
    .addIntegerOption(o => o.setName("minutes").setDescription("المدة بالدقائق").setMinValue(1).setMaxValue(40320).setRequired(true))
    .addStringOption(o => o.setName("reason").setDescription("السبب")),
  new SlashCommandBuilder().setName("warn").setDescription("إضافة تحذير لعضو")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(o => o.setName("member").setDescription("العضو").setRequired(true))
    .addStringOption(o => o.setName("reason").setDescription("سبب التحذير").setRequired(true)),
  new SlashCommandBuilder().setName("warnings").setDescription("عرض تحذيرات عضو")
    .addUserOption(o => o.setName("member").setDescription("العضو").setRequired(true)),
  new SlashCommandBuilder().setName("clear").setDescription("حذف رسائل من القناة")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption(o => o.setName("amount").setDescription("عدد الرسائل من 1 إلى 100").setMinValue(1).setMaxValue(100).setRequired(true)),
  new SlashCommandBuilder().setName("lock").setDescription("قفل القناة")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),
  new SlashCommandBuilder().setName("unlock").setDescription("فتح القناة")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),
  new SlashCommandBuilder().setName("slowmode").setDescription("تحديد التمهل بالثواني")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addIntegerOption(o => o.setName("seconds").setDescription("من 0 إلى 21600").setMinValue(0).setMaxValue(21600).setRequired(true)),
  new SlashCommandBuilder().setName("say").setDescription("إرسال رسالة باسم البوت")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addStringOption(o => o.setName("text").setDescription("نص الرسالة").setRequired(true)),
  new SlashCommandBuilder().setName("userinfo").setDescription("معلومات عضو")
    .addUserOption(o => o.setName("member").setDescription("العضو")),
  new SlashCommandBuilder().setName("serverinfo").setDescription("معلومات السيرفر"),
  new SlashCommandBuilder().setName("avatar").setDescription("عرض صورة عضو")
    .addUserOption(o => o.setName("member").setDescription("العضو")),
  new SlashCommandBuilder().setName("ticket-panel").setDescription("إنشاء لوحة التذاكر")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder().setName("ticket-close").setDescription("إغلاق التذكرة الحالية"),
  new SlashCommandBuilder().setName("suggest").setDescription("إرسال اقتراح")
    .addStringOption(o => o.setName("text").setDescription("اكتب اقتراحك").setRequired(true)),
  new SlashCommandBuilder().setName("poll").setDescription("إنشاء تصويت")
    .addStringOption(o => o.setName("question").setDescription("السؤال").setRequired(true))
    .addStringOption(o => o.setName("option1").setDescription("الخيار الأول").setRequired(true))
    .addStringOption(o => o.setName("option2").setDescription("الخيار الثاني").setRequired(true)),
  new SlashCommandBuilder().setName("rank").setDescription("عرض مستواك أو مستوى عضو")
    .addUserOption(o => o.setName("member").setDescription("العضو")),
  new SlashCommandBuilder().setName("leaderboard").setDescription("قائمة أعلى الأعضاء بالنقاط")
].map(x => x.toJSON());

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
  partials: [Partials.Channel, Partials.Message, Partials.GuildMember]
});

async function registerCommands() {
  const rest = new REST({ version: "10" }).setToken(TOKEN);
  const route = GUILD_ID ? Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID) : Routes.applicationCommands(CLIENT_ID);
  await rest.put(route, { body: commands });
  console.log("تم تسجيل أوامر Nuer Bot.");
}

client.once("ready", async () => {
  client.user.setPresence({
    status: "online",
    activities: [{ name: "🐱 قطط • Dev by : X7", type: ActivityType.Watching }]
  });
  console.log("Nuer Bot يعمل الآن: " + client.user.tag);
  try { await registerCommands(); }
  catch (error) { console.error("فشل تسجيل الأوامر:", error); }
});

client.on("guildMemberAdd", async member => {
  const id = guildData(member.guild.id).settings.welcome;
  const channel = id && member.guild.channels.cache.get(id);
  if (!channel || !channel.isTextBased()) return;
  const card = embed("أهلاً وسهلاً بك! 🎉", "نرحب بك " + member + " في **" + member.guild.name + "**\nأنت العضو رقم **" + member.guild.memberCount + "**.\nنتمنى لك وقتاً ممتعاً معنا.");
  card.setThumbnail(member.user.displayAvatarURL({ size: 256 }));
  await channel.send({ embeds: [card] }).catch(() => null);
});

client.on("messageCreate", async message => {
  if (!message.guild || message.author.bot || !message.content) return;
  const data = guildData(message.guild.id);
  const id = message.author.id;
  if (!data.xp[id]) data.xp[id] = { xp: 0, level: 0, last: 0 };
  const profile = data.xp[id];
  if (Date.now() - profile.last < 60000) return;
  profile.last = Date.now();
  profile.xp += 10 + Math.floor(Math.random() * 11);
  const required = (profile.level + 1) * 100;
  if (profile.xp >= required) {
    profile.xp -= required;
    profile.level++;
    message.channel.send("مبروك " + message.author + " وصلت إلى المستوى **" + profile.level + "**! 🎉").catch(() => null);
  }
  saveData();
});

client.on("interactionCreate", async interaction => {
  try {
    if (interaction.isChatInputCommand()) {
      const guild = interaction.guild;
      if (!guild) return interaction.reply({ content: "هذا الأمر يعمل داخل السيرفر فقط.", ephemeral: true });
      const data = guildData(guild.id);
      const member = interaction.member;
      const name = interaction.commandName;

      if (name === "help") {
        return interaction.reply({ ephemeral: true, embeds: [embed("قائمة أوامر Nuer Bot", [
          "**الإدارة:** /ban • /kick • /timeout • /warn • /warnings • /clear",
          "**القنوات:** /lock • /unlock • /slowmode • /say • /setup",
          "**المجتمع:** /ticket-panel • /ticket-close • /suggest • /poll",
          "**المعلومات:** /userinfo • /serverinfo • /avatar",
          "**المستويات:** /rank • /leaderboard",
          "",
          "أسماء الأوامر بالإنجليزية لتوافق Discord، والشرح والردود بالعربية."
        ].join("\n"))] });
      }

      if (name === "setup") {
        if (!admin(member)) return interaction.reply({ content: "هذا الأمر للإدارة فقط.", ephemeral: true });
        const welcome = interaction.options.getChannel("welcome");
        const logs = interaction.options.getChannel("logs");
        const suggestions = interaction.options.getChannel("suggestions");
        const tickets = interaction.options.getChannel("tickets");
        if (!welcome && !logs && !suggestions && !tickets) return interaction.reply({ content: "حدد قناة واحدة على الأقل.", ephemeral: true });
        if (welcome) data.settings.welcome = welcome.id;
        if (logs) data.settings.logs = logs.id;
        if (suggestions) data.settings.suggestions = suggestions.id;
        if (tickets) data.settings.ticketCategory = tickets.id;
        saveData();
        return interaction.reply({ ephemeral: true, embeds: [embed("تم حفظ الإعدادات", [
          welcome ? "الترحيب: " + welcome : "",
          logs ? "السجلات: " + logs : "",
          suggestions ? "الاقتراحات: " + suggestions : "",
          tickets ? "تصنيف التذاكر: " + tickets.name : ""
        ].filter(Boolean).join("\n"))] });
      }

      if (name === "ban" || name === "kick") {
        const required = name === "ban" ? PermissionFlagsBits.BanMembers : PermissionFlagsBits.KickMembers;
        if (!member.permissions.has(required) && !admin(member)) return interaction.reply({ content: "ليس لديك الصلاحية المطلوبة.", ephemeral: true });
        const user = interaction.options.getUser("member");
        const reason = interaction.options.getString("reason") || "لم يتم تحديد سبب";
        const target = await guild.members.fetch(user.id).catch(() => null);
        if (!target || !target.manageable) return interaction.reply({ content: "لا أستطيع تنفيذ الإجراء على هذا العضو. تحقق من ترتيب الرتب.", ephemeral: true });
        if (name === "ban") await target.ban({ reason });
        else await target.kick(reason);
        await log(guild, "تم " + (name === "ban" ? "حظر" : "طرد") + " " + user.tag + "\nالمنفذ: " + interaction.user.tag + "\nالسبب: " + reason);
        return interaction.reply({ content: "تم " + (name === "ban" ? "حظر" : "طرد") + " **" + user.tag + "** بنجاح." });
      }

      if (name === "timeout") {
        if (!member.permissions.has(PermissionFlagsBits.ModerateMembers) && !admin(member)) return interaction.reply({ content: "ليس لديك صلاحية إسكات الأعضاء.", ephemeral: true });
        const user = interaction.options.getUser("member");
        const minutes = interaction.options.getInteger("minutes");
        const reason = interaction.options.getString("reason") || "لم يتم تحديد سبب";
        const target = await guild.members.fetch(user.id).catch(() => null);
        if (!target || !target.moderatable) return interaction.reply({ content: "لا أستطيع إسكات هذا العضو.", ephemeral: true });
        await target.timeout(minutes * 60000, reason);
        await log(guild, "تم إسكات " + user.tag + " لمدة " + minutes + " دقيقة. السبب: " + reason);
        return interaction.reply({ content: "تم إسكات **" + user.tag + "** لمدة **" + minutes + " دقيقة**." });
      }

      if (name === "warn") {
        if (!member.permissions.has(PermissionFlagsBits.ModerateMembers) && !admin(member)) return interaction.reply({ content: "ليس لديك صلاحية التحذير.", ephemeral: true });
        const user = interaction.options.getUser("member");
        const reason = interaction.options.getString("reason");
        if (!data.warnings[user.id]) data.warnings[user.id] = [];
        data.warnings[user.id].push({ reason, moderator: interaction.user.id, date: new Date().toISOString() });
        saveData();
        await log(guild, "تحذير لـ " + user.tag + "\nالسبب: " + reason);
        return interaction.reply({ content: "تم تسجيل التحذير. مجموع تحذيرات العضو: **" + data.warnings[user.id].length + "**." });
      }

      if (name === "warnings") {
        const user = interaction.options.getUser("member");
        const list = data.warnings[user.id] || [];
        const text = list.length ? list.map((w, i) => (i + 1) + ". " + w.reason + " — <@" + w.moderator + ">").join("\n") : "لا توجد تحذيرات مسجلة.";
        return interaction.reply({ ephemeral: true, embeds: [embed("تحذيرات " + user.tag, text)] });
      }

      if (name === "clear") {
        if (!member.permissions.has(PermissionFlagsBits.ManageMessages) && !admin(member)) return interaction.reply({ content: "ليس لديك صلاحية إدارة الرسائل.", ephemeral: true });
        const amount = interaction.options.getInteger("amount");
        const deleted = await interaction.channel.bulkDelete(amount, true);
        return interaction.reply({ content: "تم حذف **" + deleted.size + "** رسالة. لا يمكن حذف الرسائل الأقدم من 14 يوماً.", ephemeral: true });
      }

      if (name === "lock" || name === "unlock") {
        if (!member.permissions.has(PermissionFlagsBits.ManageChannels) && !admin(member)) return interaction.reply({ content: "ليس لديك صلاحية إدارة القنوات.", ephemeral: true });
        await interaction.channel.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: name === "unlock" ? null : false });
        return interaction.reply({ content: name === "lock" ? "تم قفل القناة." : "تم فتح القناة." });
      }

      if (name === "slowmode") {
        if (!member.permissions.has(PermissionFlagsBits.ManageChannels) && !admin(member)) return interaction.reply({ content: "ليس لديك صلاحية إدارة القنوات.", ephemeral: true });
        const seconds = interaction.options.getInteger("seconds");
        await interaction.channel.setRateLimitPerUser(seconds);
        return interaction.reply({ content: seconds === 0 ? "تم إيقاف وضع التمهل." : "تم ضبط التمهل على " + seconds + " ثانية." });
      }

      if (name === "say") {
        if (!member.permissions.has(PermissionFlagsBits.ManageMessages) && !admin(member)) return interaction.reply({ content: "ليس لديك صلاحية.", ephemeral: true });
        await interaction.channel.send({ content: interaction.options.getString("text") });
        return interaction.reply({ content: "تم إرسال الرسالة.", ephemeral: true });
      }

      if (name === "userinfo") {
        const user = interaction.options.getUser("member") || interaction.user;
        const target = await guild.members.fetch(user.id).catch(() => null);
        const details = [
          "العضو: " + user,
          "المعرف: " + user.id,
          "إنشاء الحساب: <t:" + Math.floor(user.createdTimestamp / 1000) + ":F>",
          target ? "الانضمام: <t:" + Math.floor(target.joinedTimestamp / 1000) + ":F>" : "",
          target ? "أعلى رتبة: " + target.roles.highest : ""
        ].filter(Boolean).join("\n");
        return interaction.reply({ embeds: [embed("معلومات " + user.username, details).setThumbnail(user.displayAvatarURL({ size: 256 }))] });
      }

      if (name === "serverinfo") {
        const owner = await guild.fetchOwner().catch(() => null);
        const details = [
          "المالك: " + (owner ? owner.user.tag : "غير معروف"),
          "الأعضاء: **" + guild.memberCount + "**",
          "القنوات: **" + guild.channels.cache.size + "**",
          "تاريخ الإنشاء: <t:" + Math.floor(guild.createdTimestamp / 1000) + ":D>"
        ].join("\n");
        const card = embed("معلومات السيرفر: " + guild.name, details);
        if (guild.iconURL()) card.setThumbnail(guild.iconURL({ size: 256 }));
        return interaction.reply({ embeds: [card] });
      }

      if (name === "avatar") {
        const user = interaction.options.getUser("member") || interaction.user;
        const url = user.displayAvatarURL({ size: 1024 });
        return interaction.reply({ embeds: [embed("صورة " + user.username, "[فتح الصورة](" + url + ")").setImage(url)] });
      }

      if (name === "ticket-panel") {
        if (!admin(member)) return interaction.reply({ content: "هذا الأمر للإدارة فقط.", ephemeral: true });
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId("nuer_ticket_open").setLabel("فتح تذكرة").setStyle(ButtonStyle.Primary).setEmoji("🎫")
        );
        await interaction.channel.send({ embeds: [embed("الدعم الفني", "اضغط الزر لفتح تذكرة خاصة مع فريق الإدارة. يرجى عدم فتح تذاكر غير ضرورية.")], components: [row] });
        return interaction.reply({ content: "تم إنشاء لوحة التذاكر.", ephemeral: true });
      }

      if (name === "ticket-close") {
        const ticket = data.tickets[interaction.channel.id];
        if (!ticket) return interaction.reply({ content: "هذه القناة ليست تذكرة مسجلة.", ephemeral: true });
        if (ticket.owner !== interaction.user.id && !admin(member)) return interaction.reply({ content: "فقط صاحب التذكرة أو الإدارة يمكنهم إغلاقها.", ephemeral: true });
        await interaction.reply({ content: "سيتم إغلاق التذكرة بعد 3 ثوانٍ." });
        delete data.tickets[interaction.channel.id];
        saveData();
        setTimeout(() => interaction.channel.delete("إغلاق التذكرة").catch(() => null), 3000);
        return;
      }

      if (name === "suggest") {
        const text = interaction.options.getString("text");
        const targetId = data.settings.suggestions;
        const channel = targetId ? guild.channels.cache.get(targetId) : interaction.channel;
        if (!channel || !channel.isTextBased()) return interaction.reply({ content: "قناة الاقتراحات غير مضبوطة. استخدم الإدارة الأمر /setup.", ephemeral: true });
        const card = embed("اقتراح جديد", text).addFields(
          { name: "صاحب الاقتراح", value: interaction.user.toString(), inline: true },
          { name: "الحالة", value: "قيد المراجعة ⏳", inline: true }
        );
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId("nuer_suggest_yes").setLabel("قبول").setStyle(ButtonStyle.Success),
          new ButtonBuilder().setCustomId("nuer_suggest_no").setLabel("رفض").setStyle(ButtonStyle.Danger)
        );
        const sent = await channel.send({ embeds: [card], components: [row] });
        data.suggestionsData[sent.id] = { author: interaction.user.id, text };
        saveData();
        return interaction.reply({ content: "تم إرسال اقتراحك بنجاح.", ephemeral: true });
      }

      if (name === "poll") {
        const question = interaction.options.getString("question");
        const first = interaction.options.getString("option1");
        const second = interaction.options.getString("option2");
        const message = await interaction.channel.send({ embeds: [embed("📊 " + question, "🟢 **" + first + "**\n🔴 **" + second + "**")] });
        await message.react("🟢");
        await message.react("🔴");
        return interaction.reply({ content: "تم إنشاء التصويت.", ephemeral: true });
      }

      if (name === "rank") {
        const user = interaction.options.getUser("member") || interaction.user;
        const profile = data.xp[user.id] || { xp: 0, level: 0 };
        const required = (profile.level + 1) * 100;
        return interaction.reply({ embeds: [embed("مستوى " + user.username, "المستوى: **" + profile.level + "**\nالنقاط: **" + profile.xp + " / " + required + "**").setThumbnail(user.displayAvatarURL())] });
      }

      if (name === "leaderboard") {
        const top = Object.entries(data.xp).sort((a, b) => (b[1].level * 100 + b[1].xp) - (a[1].level * 100 + a[1].xp)).slice(0, 10);
        const lines = top.length ? top.map((entry, i) => (i + 1) + ". <@" + entry[0] + "> — المستوى **" + entry[1].level + "** (" + entry[1].xp + " نقطة)").join("\n") : "لا توجد بيانات مستويات بعد.";
        return interaction.reply({ embeds: [embed("🏆 لوحة المتصدرين", lines)] });
      }
    }

    if (interaction.isButton()) {
      const data = guildData(interaction.guild.id);

      if (interaction.customId === "nuer_ticket_open") {
        const existing = Object.entries(data.tickets).find(item => item[1].owner === interaction.user.id);
        if (existing) return interaction.reply({ content: "لديك تذكرة مفتوحة بالفعل: <#" + existing[0] + ">", ephemeral: true });
        const safeName = interaction.user.username.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 15) || "member";
        const channel = await interaction.guild.channels.create({
          name: "ticket-" + safeName,
          type: ChannelType.GuildText,
          parent: data.settings.ticketCategory || undefined,
          permissionOverwrites: [
            { id: interaction.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
            { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles] },
            { id: client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ReadMessageHistory] }
          ]
        });
        data.tickets[channel.id] = { owner: interaction.user.id, createdAt: Date.now() };
        saveData();
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId("nuer_ticket_close").setLabel("إغلاق التذكرة").setStyle(ButtonStyle.Danger).setEmoji("🔒")
        );
        await channel.send({ content: interaction.user.toString(), embeds: [embed("تم فتح تذكرتك", "اكتب تفاصيل طلبك هنا وسيقوم فريق الإدارة بمساعدتك.")], components: [row] });
        return interaction.reply({ content: "تم فتح تذكرتك: " + channel, ephemeral: true });
      }

      if (interaction.customId === "nuer_ticket_close") {
        const ticket = data.tickets[interaction.channel.id];
        if (!ticket) return interaction.reply({ content: "هذه التذكرة غير مسجلة.", ephemeral: true });
        if (ticket.owner !== interaction.user.id && !admin(interaction.member)) return interaction.reply({ content: "ليس لديك صلاحية إغلاق هذه التذكرة.", ephemeral: true });
        await interaction.reply({ content: "سيتم إغلاق التذكرة بعد 3 ثوانٍ." });
        delete data.tickets[interaction.channel.id];
        saveData();
        setTimeout(() => interaction.channel.delete("إغلاق التذكرة").catch(() => null), 3000);
        return;
      }

      if (interaction.customId === "nuer_suggest_yes" || interaction.customId === "nuer_suggest_no") {
        if (!admin(interaction.member)) return interaction.reply({ content: "مراجعة الاقتراحات للإدارة فقط.", ephemeral: true });
        const accepted = interaction.customId === "nuer_suggest_yes";
        const card = EmbedBuilder.from(interaction.message.embeds[0]);
        card.spliceFields(1, 1, { name: "الحالة", value: accepted ? "مقبول ✅ بواسطة " + interaction.user : "مرفوض ❌ بواسطة " + interaction.user, inline: true });
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId("nuer_suggest_yes_done").setLabel("قبول").setStyle(ButtonStyle.Success).setDisabled(true),
          new ButtonBuilder().setCustomId("nuer_suggest_no_done").setLabel("رفض").setStyle(ButtonStyle.Danger).setDisabled(true)
        );
        return interaction.update({ embeds: [card], components: [row] });
      }
    }
  } catch (error) {
    console.error("خطأ في التفاعل:", error);
    const reply = { content: "حدث خطأ أثناء تنفيذ الأمر. تحقق من صلاحيات البوت ثم حاول مجدداً.", ephemeral: true };
    if (interaction.deferred || interaction.replied) await interaction.followUp(reply).catch(() => null);
    else await interaction.reply(reply).catch(() => null);
  }
});

function shutdown() {
  try { fs.writeFileSync(DATA_FILE, JSON.stringify(database, null, 2)); } catch {}
  client.destroy();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
process.on("unhandledRejection", error => console.error("Unhandled rejection:", error));
client.login(TOKEN).catch(error => {
  console.error("فشل تسجيل الدخول إلى Discord:", error);
  process.exit(1);
});
