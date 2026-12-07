const { Telegraf, Markup } = require('telegraf');

// Токен будет браться из настроек Koyeb
const bot = new Telegraf(process.env.BOT_TOKEN);

const ADMIN_CHAT_ID = '-1006042684406'; 
const CHANNEL_ID = '@test1000tgbota'; 
const OWNER_ID = 8750876457; 

let MODERATORS = [8750876457]; 
let MODERATOR_STATS = {};
const userStates = {};
const pendingPosts = {}; 
const editStates = {}; 
const rejectStates = {}; 
const usersDB = {}; 

// === ФУНКЦИИ БАЗЫ (В ПАМЯТИ) ===
function getUser(id) {
  if (!usersDB[id]) usersDB[id] = { warns: 0, blocked: false, username: 'Нет юзернейма' };
  return usersDB[id];
}
function findUserIdByUsername(username) {
  for (const id in usersDB) if (usersDB[id].username === username) return id;
  return null;
}
function getModStats(id, username) {
  if (!MODERATOR_STATS[id]) MODERATOR_STATS[id] = { approved: 0, rejected: 0, username: username };
  if (username && username !== 'Нет юзернейма') MODERATOR_STATS[id].username = username;
  return MODERATOR_STATS[id];
}

// === КОМАНДЫ ===
bot.command('mods', (ctx) => {
  if (!MODERATORS.includes(ctx.from.id)) return;
  let text = `<b>👑 Список модераторов:</b>\n\n`;
  MODERATORS.forEach(id => {
    const stats = getModStats(id, usersDB[id]?.username || 'Неизвестно');
    text += `• <code>${id}</code> (${stats.username})\n  ✅ Одобрено: ${stats.approved} | ❌ Отклонено: ${stats.rejected}\n\n`;
  });
  ctx.reply(text, { parse_mode: 'HTML' });
});

bot.command('+mod', (ctx) => {
  if (ctx.from.id !== OWNER_ID) return ctx.reply('❌ Только создатель.');
  const target = ctx.message.text.split(' ')[1];
  if (!target) return ctx.reply('Использование: /+mod <ID или @username>');
  let targetId = target.startsWith('@') ? findUserIdByUsername(target) : target;
  if (!targetId) return ctx.reply('Не найден.');
  if (MODERATORS.includes(Number(targetId))) return ctx.reply('Уже модератор.');
  MODERATORS.push(Number(targetId));
  getModStats(Number(targetId), usersDB[targetId]?.username || target);
  ctx.reply(`✅ Пользователь <code>${targetId}</code> назначен модератором.`, { parse_mode: 'HTML' });
});

bot.command('-mod', (ctx) => {
  if (ctx.from.id !== OWNER_ID) return ctx.reply('❌ Только создатель.');
  const target = ctx.message.text.split(' ')[1];
  if (!target) return ctx.reply('Использование: /-mod <ID или @username>');
  let targetId = target.startsWith('@') ? findUserIdByUsername(target) : target;
  if (!targetId) return ctx.reply('Не найден.');
  if (Number(targetId) === OWNER_ID) return ctx.reply('❌ Нельзя удалить создателя.');
  MODERATORS = MODERATORS.filter(id => id !== Number(targetId));
  ctx.reply(`🗑 Удален из модераторов.`, { parse_mode: 'HTML' });
});

bot.command('warn', async (ctx) => {
  if (!MODERATORS.includes(ctx.from.id)) return;
  const args = ctx.message.text.split(' ').slice(1);
  if (args.length < 1) return ctx.reply('Использование: /warn <ID или @username> [причина]');
  const target = args[0];
  const reason = args.slice(1).join(' ') || 'Без причины';
  let targetId = target.startsWith('@') ? findUserIdByUsername(target) : target;
  if (!targetId || !usersDB[targetId]) return ctx.reply('Не найден.');
  if (ctx.from.id !== OWNER_ID && (MODERATORS.includes(Number(targetId)) || Number(targetId) === OWNER_ID)) return ctx.reply('❌ Нельзя выдать варн модератору.');
  usersDB[targetId].warns += 1;
  ctx.reply(`Выдано предупреждение. Всего: ${usersDB[targetId].warns}`);
  try { await ctx.telegram.sendMessage(targetId, `⚠️ <b>Вам выдано предупреждение!</b>\n\n<b>Причина:</b> ${reason}\n<b>Всего:</b> ${usersDB[targetId].warns}`, { parse_mode: 'HTML' }); } catch (e) {}
});

bot.command('ban', async (ctx) => {
  if (!MODERATORS.includes(ctx.from.id)) return;
  const args = ctx.message.text.split(' ').slice(1);
  if (args.length < 1) return ctx.reply('Использование: /ban <ID или @username> [причина]');
  const target = args[0];
  const reason = args.slice(1).join(' ') || 'Без причины';
  let targetId = target.startsWith('@') ? findUserIdByUsername(target) : target;
  if (!targetId || !usersDB[targetId]) return ctx.reply('Не найден.');
  if (ctx.from.id !== OWNER_ID && (MODERATORS.includes(Number(targetId)) || Number(targetId) === OWNER_ID)) return ctx.reply('❌ Нельзя забанить модератора.');
  usersDB[targetId].blocked = true;
  ctx.reply(`Пользователь ${target} заблокирован.`);
  try { await ctx.telegram.sendMessage(targetId, `🚫 <b>Вы заблокированы!</b>\n\n<b>Причина:</b> ${reason}`, { parse_mode: 'HTML' }); } catch (e) {}
});

bot.command('-ban', async (ctx) => {
  if (!MODERATORS.includes(ctx.from.id)) return;
  const target = ctx.message.text.split(' ')[1];
  if (!target) return ctx.reply('Укажите ID или @username.');
  let targetId = target.startsWith('@') ? findUserIdByUsername(target) : target;
  if (!targetId || !usersDB[targetId]) return ctx.reply('Не найден.');
  usersDB[targetId].blocked = false;
  ctx.reply(`Пользователь ${target} разблокирован.`);
  try { await ctx.telegram.sendMessage(targetId, '✅ Блокировка снята.'); } catch (e) {}
});

// === АВТОР ===
bot.start((ctx) => {
  const user = getUser(ctx.from.id);
  if (ctx.from.username) user.username = `@${ctx.from.username}`;
  if (user.blocked) return ctx.reply('❌ Вы заблокированы.');
  userStates[ctx.from.id] = {};
  ctx.reply('Привет! Хочешь опубликовать пост?', Markup.keyboard([['📝 Написать пост']]));
});

bot.hears('📝 Написать пост', (ctx) => {
  if (getUser(ctx.from.id).blocked) return ctx.reply('❌ Вы заблокированы.');
  userStates[ctx.from.id] = { step: 'pseudonym', photos: [] };
  ctx.reply('Шаг 1. Напиши свой псевдоним.\nИли нажми "Пропустить".', Markup.keyboard([['Пропустить (Анонимно)'], ['🔄 Заново']]));
});

function prepareMedia(photos, caption) {
  return photos.map((p, index) => ({
    type: p.type, media: p.id, caption: index === 0 ? caption : undefined, parse_mode: index === 0 ? 'HTML' : undefined
  }));
}

bot.on('text', async (ctx, next) => {
  const userId = ctx.from.id;
  const user = getUser(userId);
  if (user.blocked) return ctx.reply('❌ Вы заблокированы.');
  if (ctx.from.username) user.username = `@${ctx.from.username}`;

  if (rejectStates[userId]) {
    const { postId } = rejectStates[userId];
    const post = pendingPosts[postId];
    if (post) {
      try { await ctx.telegram.sendMessage(post.authorId, `❌ <b>Твой пост отклонен.</b>\n\n<b>Причина:</b>\n${ctx.text}`, { parse_mode: 'HTML' }); } catch (err) { ctx.reply('Автор заблокировал бота.'); }
      await deletePostMessages(ctx.telegram, post);
      getModStats(ctx.from.id, ctx.from.username ? `@${ctx.from.username}` : `ID: ${ctx.from.id}`).rejected += 1;
      await ctx.telegram.sendMessage(ADMIN_CHAT_ID, `❌ <b>Пост (ID: ${postId}) отклонен</b>\n<b>Модератор:</b> ${ctx.from.username || 'ID: '+ctx.from.id}\n<b>Причина:</b> ${ctx.text}`, { parse_mode: 'HTML' });
      delete pendingPosts[postId];
    }
    delete rejectStates[userId];
    return;
  }

  if (editStates[userId]) {
    const postId = editStates[userId];
    const post = pendingPosts[postId];
    if (post) {
      post.text = ctx.text;
      let postText = post.text.startsWith('-') ? post.text : `-${post.text}`;
      let modText = `<b>📝 Пост (ИЗМЕНЕН)</b>\n\n<b>ID:</b> <code>${postId}</code>\n<b>Автор:</b> ${post.authorUsername} (ID: ${post.authorId})\n<b>Псевдоним:</b> ${post.pseudonym || 'Анонимно'}\n\n<b>Текст:</b>\n${postText}`;
      const media = prepareMedia(post.photos, modText);
      if (media.length === 1) {
        if (media[0].type === 'photo') await ctx.telegram.sendPhoto(ADMIN_CHAT_ID, media[0].media, { caption: media[0].caption, parse_mode: 'HTML' });
        else await ctx.telegram.sendDocument(ADMIN_CHAT_ID, media[0].media, { caption: media[0].caption, parse_mode: 'HTML' });
      } else {
        await ctx.telegram.sendMediaGroup(ADMIN_CHAT_ID, media);
      }
      const msg = await ctx.telegram.sendMessage(ADMIN_CHAT_ID, 'Выберите действие:', {
        ...Markup.inlineKeyboard([
          [Markup.button.callback('✅ Опубликовать', `approve_${postId}`)],
          [Markup.button.callback('❌ Отклонить', `reject_${postId}`)],
          [Markup.button.callback('✏️ Редактировать еще раз', `edit_${postId}`)]
        ])
      });
      post.messageIds.push(msg.message_id);
      delete editStates[userId]; 
    }
    return; 
  }

  const state = userStates[userId];
  if (!state || !state.step) return next();
  const text = ctx.text;

  if (text === '🔄 Заново') {
    userStates[userId] = { step: 'pseudonym', photos: [] };
    return ctx.reply('Начинаем заново.', Markup.keyboard([['Пропустить (Анонимно)'], ['🔄 Заново']]));
  }

  if (state.step === 'pseudonym') {
    if (text === 'Пропустить (Анонимно)') {
      state.pseudonym = null; state.hasLink = false; state.step = 'photos';
      return ctx.reply('Шаг 2. Отправь от 1 до 3 фото.', Markup.keyboard([['🔄 Заново']]));
    } else {
      state.pseudonym = text; state.step = 'pseudonym_choice'; 
      if (!ctx.from.username) {
        state.hasLink = false; state.step = 'photos';
        return ctx.reply('Нет юзернейма, ссылка не сработает.\n\nШаг 2. Отправь фото.', Markup.keyboard([['🔄 Заново']]));
      }
      return ctx.reply('Сделать ссылку на профиль?', Markup.keyboard([['🔗 Со ссылкой'], ['📝 Без ссылки'], ['🔄 Заново']]));
    }
  }

  if (state.step === 'pseudonym_choice') {
    if (text === '🔗 Со ссылкой') state.hasLink = true;
    else if (text === '📝 Без ссылки') state.hasLink = false;
    else return ctx.reply('Выбери кнопку.');
    state.step = 'photos';
    return ctx.reply('Шаг 2. Отправь от 1 до 3 фото.', Markup.keyboard([['🔄 Заново']]));
  }

  if (state.step === 'content') {
    state.text = text; state.step = 'preview';
    let header = 'Анонимно';
    if (state.pseudonym) {
        if (state.hasLink && ctx.from.username) header = `<a href="tg://user?id=${userId}">${state.pseudonym}</a>`;
        else header = state.pseudonym;
    }
    let postText = text.startsWith('-') ? text : `-${text}`;
    let fullCaption = `${header}\n${postText}`;
    const media = prepareMedia(state.photos, fullCaption);
    if (media.length === 1) {
      if (media[0].type === 'photo') ctx.replyWithPhoto(media[0].media, { caption: media[0].caption, parse_mode: 'HTML' });
      else ctx.replyWithDocument(media[0].media, { caption: media[0].caption, parse_mode: 'HTML' });
    } else {
      ctx.replyWithMediaGroup(media);
    }
    setTimeout(() => { ctx.reply('Всё верно?', Markup.keyboard([['✅ Отправить на модерацию'], ['🔄 Заново']])); }, 1000);
  }
});

bot.on('photo', (ctx) => {
  const userId = ctx.from.id;
  if (getUser(userId).blocked) return ctx.reply('❌ Вы заблокированы.');
  const state = userStates[userId];
  if (!state || state.step !== 'photos') return;
  if (state.photos.length >= 3) return ctx.reply('Максимум 3!', Markup.keyboard([['✅ Фото готовы, к тексту'], ['🔄 Заново']]));
  state.photos.push({ id: ctx.message.photo[ctx.message.photo.length - 1].file_id, type: 'photo' });
  let textMsg = `Добавлено (${state.photos.length}/3).`;
  if (state.photos.length === 3) textMsg = 'Загружено 3. Нажми кнопку.';
  ctx.reply(textMsg, Markup.keyboard([['✅ Фото готовы, к тексту'], ['🔄 Заново']]));
});

bot.on('document', (ctx) => {
  const userId = ctx.from.id;
  if (getUser(userId).blocked) return ctx.reply('❌ Вы заблокированы.');
  const state = userStates[userId];
  if (!state || state.step !== 'photos') return;
  const doc = ctx.message.document;
  if (!doc.mime_type.startsWith('image/')) return ctx.reply('❌ Отправьте картинку.');
  if (state.photos.length >= 3) return ctx.reply('Максимум 3!', Markup.keyboard([['✅ Фото готовы, к тексту'], ['🔄 Заново']]));
  state.photos.push({ id: doc.file_id, type: 'document' });
  let textMsg = `Файл добавлен (${state.photos.length}/3).`;
  if (state.photos.length === 3) textMsg = 'Загружено 3. Нажми кнопку.';
  ctx.reply(textMsg, Markup.keyboard([['✅ Фото готовы, к тексту'], ['🔄 Заново']]));
});

bot.hears('✅ Фото готовы, к тексту', (ctx) => {
  const userId = ctx.from.id;
  if (getUser(userId).blocked) return ctx.reply('❌ Вы заблокированы.');
  const state = userStates[userId];
  if (!state || state.step !== 'photos') return;
  if (state.photos.length === 0) return ctx.reply('Добавь хотя бы одно фото!');
  state.step = 'content';
  ctx.reply('Шаг 3. Отправь текст поста.', Markup.keyboard([['🔄 Заново']]));
});

bot.hears('✅ Отправить на модерацию', async (ctx) => {
  const userId = ctx.from.id;
  if (getUser(userId).blocked) return ctx.reply('❌ Вы заблокированы.');
  const state = userStates[userId];
  if (!state || state.step !== 'preview') return;
  const postId = Date.now().toString();
  pendingPosts[postId] = {
    authorId: userId, authorUsername: ctx.from.username ? `@${ctx.from.username}` : 'Нет',
    pseudonym: state.pseudonym, hasLink: state.hasLink, text: state.text, photos: state.photos, messageIds: [] 
  };
  let postText = state.text.startsWith('-') ? state.text : `-${state.text}`;
  let modText = `<b>📝 Новый пост</b>\n\n<b>ID:</b> <code>${postId}</code>\n<b>Автор:</b> ${pendingPosts[postId].authorUsername} (ID: ${userId})\n<b>Псевдоним:</b> ${state.pseudonym || 'Анонимно'}\n<b>Ссылка:</b> ${state.hasLink ? 'Да' : 'Нет'}\n\n<b>Текст:</b>\n${postText}`;
  try {
    const media = prepareMedia(state.photos, modText);
    let sentMsgs;
    if (media.length === 1) {
      if (media[0].type === 'photo') sentMsgs = [await ctx.telegram.sendPhoto(ADMIN_CHAT_ID, media[0].media, { caption: media[0].caption, parse_mode: 'HTML' })];
      else sentMsgs = [await ctx.telegram.sendDocument(ADMIN_CHAT_ID, media[0].media, { caption: media[0].caption, parse_mode: 'HTML' })];
    } else {
      sentMsgs = await ctx.telegram.sendMediaGroup(ADMIN_CHAT_ID, media);
    }
    const buttonsMsg = await ctx.telegram.sendMessage(ADMIN_CHAT_ID, 'Выберите действие:', {
      ...Markup.inlineKeyboard([
        [Markup.button.callback('✅ Опубликовать', `approve_${postId}`)],
        [Markup.button.callback('❌ Отклонить', `reject_${postId}`)],
        [Markup.button.callback('✏️ Редактировать', `edit_${postId}`)]
      ])
    });
    pendingPosts[postId].messageIds = sentMsgs.map(m => m.message_id);
    pendingPosts[postId].messageIds.push(buttonsMsg.message_id);
    ctx.reply('Отправлено на модерацию!', Markup.keyboard([['📝 Написать пост']]));
  } catch (err) { ctx.reply('Ошибка: ' + err.message); }
  userStates[userId] = {};
});

async function deletePostMessages(telegram, post) {
  if (!post.messageIds) return;
  for (const msgId of post.messageIds) {
    try { await telegram.deleteMessage(ADMIN_CHAT_ID, msgId); } catch (e) {}
  }
}

bot.action(/approve_(.+)/, async (ctx) => {
  if (!MODERATORS.includes(ctx.from.id)) return ctx.answerCbQuery('❌ Нет прав.', { show_alert: true });
  const postId = ctx.match[1];
  const post = pendingPosts[postId];
  if (!post) return ctx.answerCbQuery('Пост устарел.');
  let finalHeader = 'Анонимно';
  if (post.pseudonym) {
      if (post.hasLink && post.authorUsername !== 'Нет') finalHeader = `<a href="tg://user?id=${post.authorId}">${post.pseudonym}</a>`;
      else finalHeader = post.pseudonym;
  }
  let postText = post.text.startsWith('-') ? post.text : `-${post.text}`;
  const finalCaption = `${finalHeader}\n${postText}`;
  try {
    const media = prepareMedia(post.photos, finalCaption);
    if (media.length === 1) {
      if (media[0].type === 'photo') await ctx.telegram.sendPhoto(CHANNEL_ID, media[0].media, { caption: media[0].caption, parse_mode: 'HTML' });
      else await ctx.telegram.sendDocument(CHANNEL_ID, media[0].media, { caption: media[0].caption, parse_mode: 'HTML' });
    } else {
      await ctx.telegram.sendMediaGroup(CHANNEL_ID, media);
    }
    try { await ctx.telegram.sendMessage(post.authorId, '🎉 <b>Твой пост одобрен!</b>', { parse_mode: 'HTML' }); } catch (e) {}
    await ctx.answerCbQuery('Опубликовано!');
    await deletePostMessages(ctx.telegram, post);
    const modName = ctx.from.username ? `@${ctx.from.username}` : `ID: ${ctx.from.id}`;
    getModStats(ctx.from.id, modName).approved += 1;
    await ctx.telegram.sendMessage(ADMIN_CHAT_ID, `✅ <b>Пост (ID: ${postId}) опубликован</b>\n<b>Модератор:</b> ${modName}`, { parse_mode: 'HTML' });
    delete pendingPosts[postId]; 
  } catch (err) { ctx.answerCbQuery('Ошибка: ' + err.message); }
});

bot.action(/reject_(.+)/, async (ctx) => {
  if (!MODERATORS.includes(ctx.from.id)) return ctx.answerCbQuery('❌ Нет прав.', { show_alert: true });
  const postId = ctx.match[1];
  if (!pendingPosts[postId]) return ctx.answerCbQuery('Пост устарел.');
  rejectStates[ctx.from.id] = { postId: postId };
  await ctx.answerCbQuery();
  await ctx.reply(`Напишите причину отказа:`);
});

bot.action(/edit_(.+)/, async (ctx) => {
  if (!MODERATORS.includes(ctx.from.id)) return ctx.answerCbQuery('❌ Нет прав.', { show_alert: true });
  const postId = ctx.match[1];
  const post = pendingPosts[postId];
  if (!post) return ctx.answerCbQuery('Пост устарел.');
  editStates[ctx.from.id] = postId;
  await ctx.answerCbQuery();
  await ctx.reply(`Введите новый текст поста:`);
});

// Запуск бота
bot.launch();
console.log('Бот запущен на Koyeb!');