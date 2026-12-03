// Node.js 20+. No npm dependencies except optional sharp for .blur.
const fs = require('node:fs');
const path = require('node:path');
const token = process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN;
if (!token) throw Error('Set BOT_TOKEN');
const base = `https://api.telegram.org/bot${token}/`;
const dir = process.env.DATA_DIR || (fs.existsSync('/data') ? '/data' : '.');
fs.mkdirSync(dir,{recursive:true});
const file = path.join(dir,'bot-state.json');
const state = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file,'utf8')) : {warns:{},panic:{}};
function save(){fs.writeFileSync(file+'.tmp',JSON.stringify(state));fs.renameSync(file+'.tmp',file);}
const rows = ['mute unmute spam','panic del txt','info warn unwarn','clone stairs nomute','wsag wbl tl','save rates voice','geo wtm blur','speed reverse round','gif pinf join','ston sub ynd','mad ai ok','rps flip cross','word link','bold italic underline strike','spoiler code quote linkfmt'];
const descriptions = 'Мут ответом: .mute 10|Снять мут|Повторить текст: .spam привет 5 (1–20)|Закрыть чат; .panic off — открыть|Удалить сообщение|Текст в файл|Информация о пользователе|Предупреждение|Снять предупреждение|Копировать сообщение|Текст лесенкой|Снять мут|Неизвестная команда|Неизвестная команда|Неизвестная команда|Сохранить в личку|Курсы валют (не подключено)|Озвучка (не подключено)|Поиск места|Неизвестная команда|Размыть фото|Скорость (не подключено)|Перевернуть текст|Кружок (не подключено)|GIF (не подключено)|Информация о чате|Вступление недоступно боту|Неизвестная команда|Неизвестная команда|Неизвестная команда|Эмоция|ИИ (не подключено)|ОК|Камень ножницы бумага|Монетка|Крестики-нолики (не подключено)|Случайное слово|Ссылка на сообщение|Жирный|Курсив|Подчёркнутый|Зачёркнутый|Спойлер|Код|Цитата|.linkfmt https://example.com текст'.split('|');
const desc=Object.fromEntries(rows.join(' ').split(' ').map((c,i)=>[c,descriptions[i]]));
const menu={inline_keyboard:[...rows.map(r=>r.split(' ').map(c=>({text:'.'+c,callback_data:'help:'+c}))),[{text:'⬅ Назад',callback_data:'home'}]]};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function api(method,data={}){const form=data instanceof FormData;const res=await fetch(base+method,{method:'POST',headers:form?{}:{'Content-Type':'application/json'},body:form?data:JSON.stringify(data),signal:AbortSignal.timeout(60000)});const j=await res.json();if(!j.ok){const e=Error(j.description);e.retry=j.parameters?.retry_after;throw e;}return j.result;}
const active=new Set();
const escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const denied=Object.fromEntries('can_send_messages can_send_audios can_send_documents can_send_photos can_send_videos can_send_video_notes can_send_voice_notes can_send_polls can_send_other_messages can_add_web_page_previews'.split(' ').map(k=>[k,false]));
async function upload(method,chat,field,bytes,name){const f=new FormData();f.set('chat_id',String(chat));f.set(field,new Blob([bytes]),name);return api(method,f);}
async function handle(update){
 if(update.callback_query){const q=update.callback_query;const d=q.data||'';if(d.startsWith('help:'))return api('answerCallbackQuery',{callback_query_id:q.id,text:desc[d.slice(5)]||'Нет описания',show_alert:true});await api('answerCallbackQuery',{callback_query_id:q.id});if(q.message&&['home','menu'].includes(d))await api('editMessageText',{chat_id:q.message.chat.id,message_id:q.message.message_id,text:d==='home'?'Меню бота':'📖 Команды — нажми для описания:',reply_markup:d==='home'?{inline_keyboard:[[{text:'📖 Команды',callback_data:'menu'}]]}:menu});return;}
 const m=update.message;if(!m?.text)return;const chat=m.chat.id;const send=(text,extra={})=>api('sendMessage',{chat_id:chat,text,...extra});
 if(/^\/(start|help|menu)(@\w+)?(?:\s|$)/.test(m.text)||/^\.(help|menu)$/.test(m.text))return send('📖 Команды — нажми для описания:',{reply_markup:menu});
 const match=m.text.match(/^\.(\w+)(?:\s+([\s\S]*))?$/);if(!match)return;const c=match[1].toLowerCase(),a=match[2]||'',r=m.reply_to_message,t=a||r?.text||r?.caption||'',u=r?.from||m.from;if(!(c in desc))return;
 try{
 if(['mute','unmute','nomute','warn','unwarn','del','spam','panic'].includes(c)){
 if(!['group','supergroup'].includes(m.chat.type)||!m.from||m.sender_chat||!['administrator','creator'].includes((await api('getChatMember',{chat_id:chat,user_id:m.from.id})).status))return send('Только для администраторов.');
 if(c==='spam'){const p=a.match(/^([\s\S]+)\s+(\d+)$/);if(!p||+p[2]<1||+p[2]>20)return send('Формат: .spam привет 5. От 1 до 20.');if(active.has(chat))return send('Повторение уже выполняется.');active.add(chat);try{for(let i=0;i<+p[2];i++){if(i)await sleep(500);try{await send(p[1]);}catch(e){if(!e.retry)throw e;await sleep(e.retry*1000);await send(p[1]);}}}finally{active.delete(chat);}return;}
 if(c==='panic'){if(a==='off'){if(!state.panic[chat])return send('Нет сохранённых прав.');await api('setChatPermissions',{chat_id:chat,permissions:state.panic[chat]});delete state.panic[chat];save();}else{const p=(await api('getChat',{chat_id:chat})).permissions;if(!p)return send('Нет прав чата.');state.panic[chat]??=p;save();await api('setChatPermissions',{chat_id:chat,permissions:denied});}return send('Готово.');}
 if(!r)return send('Ответь на сообщение пользователя.');if(c==='del'){await api('deleteMessage',{chat_id:chat,message_id:r.message_id});return send('Удалено.');}if(!u||r.sender_chat)return send('Нужен обычный пользователь.');if(['administrator','creator'].includes((await api('getChatMember',{chat_id:chat,user_id:u.id})).status))return send('Нельзя применить к администратору.');
 if(['warn','unwarn'].includes(c)){const k=chat+':'+u.id;state.warns[k]=Math.max(0,(state.warns[k]||0)+(c==='warn'?1:-1));save();return send('Предупреждения: '+state.warns[k]);}
 const minutes=Number(a||10);if(c==='mute'&&(!Number.isInteger(minutes)||minutes<1||minutes>525600))return send('Укажи минуты от 1 до 525600.');await api('restrictChatMember',{chat_id:chat,user_id:u.id,permissions:c==='mute'?denied:(await api('getChat',{chat_id:chat})).permissions,...(c==='mute'?{until_date:Math.floor(Date.now()/1000)+minutes*60}:{})});return send('Готово.');}
 if(c==='info'&&u)return send(`Имя: ${u.first_name} ${u.last_name||''}\nID: ${u.id}${u.username?'\nUsername: @'+u.username:''}`);
 if(c==='pinf')return send(`Чат: ${m.chat.title||'Личный'}\nID: ${chat}\nУчастников: ${await api('getChatMemberCount',{chat_id:chat})}`);
 if(['clone','save'].includes(c)){if(!r)return send('Ответь на сообщение.');return api('copyMessage',{chat_id:c==='save'?m.from.id:chat,from_chat_id:chat,message_id:r.message_id});}
 if(c==='txt'&&t)return upload('sendDocument',chat,'document',Buffer.from(t),'text.txt');
 if(c==='link'){if(!r)return send('Ответь на сообщение.');return send(m.chat.username?`https://t.me/${m.chat.username}/${r.message_id}`:String(chat).startsWith('-100')?`https://t.me/c/${String(chat).slice(4)}/${r.message_id}`:'Ссылка недоступна.');}
 if(c==='blur'){if(!r?.photo)return send('Ответь на фото.');let sharp;try{sharp=require('sharp');}catch{return send('Для .blur установи npm install sharp.');}const f=await api('getFile',{file_id:r.photo.at(-1).file_id});const res=await fetch(`https://api.telegram.org/file/bot${token}/${f.file_path}`);if(!res.ok)throw Error('Download failed');return upload('sendPhoto',chat,'photo',await sharp(Buffer.from(await res.arrayBuffer())).resize(1280,1280,{fit:'inside',withoutEnlargement:true}).blur(12).jpeg().toBuffer(),'blur.jpg');}
 const tags={bold:'b',italic:'i',underline:'u',strike:'s',spoiler:'tg-spoiler',code:'code',quote:'blockquote'};if(tags[c]&&t)return send(`<${tags[c]}>${escape(t)}</${tags[c]}>`,{parse_mode:'HTML'});
 if(c==='linkfmt'){const p=a.match(/^(https?:\/\/\S+)\s+([\s\S]+)$/);if(!p)return send(desc[c]);return send(`<a href="${escape(p[1])}">${escape(p[2])}</a>`,{parse_mode:'HTML'});}
 if(c==='geo'&&t)return send('https://www.openstreetmap.org/search?query='+encodeURIComponent(t));if(c==='stairs'&&t)return send(Array.from({length:Math.min([...t].length,60)},(_,i)=>[...t].slice(0,i+1).join('')).join('\n'));if(c==='reverse'&&t)return send([...t].reverse().join(''));
 const choices={flip:['Орёл','Решка'],rps:['Камень','Ножницы','Бумага'],mad:['😡','😤','🤯'],word:['космос','океан','солнце','ветер'],ok:['👌 ОК']};if(choices[c])return send(choices[c][Math.floor(Math.random()*choices[c].length)]);return send(desc[c]);
 }catch(e){console.error('Command failed:',c);await send('Не удалось выполнить команду. Проверь аргументы и права бота.').catch(()=>{});}}
async function main(){await api('deleteWebhook',{drop_pending_updates:false});let offset=0;console.log('Bot started');while(true){try{const updates=await api('getUpdates',{offset,timeout:30,allowed_updates:['message','callback_query']});for(const u of updates){offset=u.update_id+1;handle(u).catch(()=>console.error('Update failed'));}}catch(e){console.error('Polling failed');await sleep((e.retry||3)*1000);}}}main().catch(()=>{console.error('Startup failed');process.exitCode=1;});
