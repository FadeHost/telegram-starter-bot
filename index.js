
const https = require("https");
const fs = require("fs");

const TOKEN = process.env.BOT_TOKEN;
const ADMIN = "aradar1234";
const SHOP = "Telegram Plus";
const CARD = process.env.CARD_NUMBER || "شماره کارت هنوز ثبت نشده";

if (!TOKEN) {
  console.error("BOT_TOKEN تنظیم نشده است!");
  process.exit(1);
}

const products = [
  {id:"stars",name:"⭐ استارز تلگرام",items:["۵۰ استارز","۱۰۰ استارز","۲۵۰ استارز","۵۰۰ استارز"]},
  {id:"premium",name:"💎 تلگرام پرمیوم",items:["۳ ماهه","۶ ماهه","۱۲ ماهه"]},
  {id:"members",name:"👥 عضو کانال و گروه",items:["۱۰۰ عضو واقعی","۵۰۰ عضو واقعی","۱۰۰۰ عضو واقعی"]},
  {id:"gifts",name:"🎁 گیفت تلگرام",items:["گیفت تلگرام"]},
  {id:"vpn",name:"🔐 کانفیگ VPN",items:["یک ماهه","سه ماهه"]}
];

let orders = [];
let carts = {};

function request(method, data) {
  return new Promise((resolve,reject)=>{
    const body = JSON.stringify(data);
    const req = https.request({
      hostname:"api.telegram.org",
      path:`/bot${TOKEN}/${method}`,
      method:"POST",
      headers:{"Content-Type":"application/json","Content-Length":Buffer.byteLength(body)}
    },res=>{
      let result="";
      res.on("data",d=>result+=d);
      res.on("end",()=>{
        try {
          const parsed=JSON.parse(result);
          if(parsed.ok) resolve(parsed.result);
          else reject(new Error(parsed.description));
        } catch(e){reject(e);}
      });
    });
    req.on("error",reject);
    req.write(body);
    req.end();
  });
}

function send(id,text,keyboard) {
  return request("sendMessage",{
    chat_id:id,
    text,
    ...(keyboard?{reply_markup:{inline_keyboard:keyboard}}:{})
  });
}

function home() {
  return [
    [{text:"🛍 مشاهده محصولات",callback_data:"products"}],
    [{text:"🧺 سبد خرید",callback_data:"cart"}],
    [{text:"📦 سفارش‌های من",callback_data:"orders"}],
    [{text:"☎️ پشتیبانی",url:"https://t.me/aradar1234"}]
  ];
}

function findProduct(id) {
  for(const p of products) {
    for(const item of p.items) {
      if(id===p.id+"_"+p.items.indexOf(item)) return {name:p.name+" - "+item};
    }
  }
  return null;
}

async function message(msg) {
  const id=msg.chat.id;
  const user=msg.from;
  const text=msg.text||"";

  if(user.username?.toLowerCase()===ADMIN.toLowerCase()) {
    process.env.ADMIN_CHAT_ID=String(id);
  }

  if(text==="/start") {
    return send(id,`به ${SHOP} خوش آمدید! 🚀`,home());
  }

  if(text==="/admin" && user.username?.toLowerCase()===ADMIN.toLowerCase()) {
    return send(id,"پنل مدیریت فروشگاه",[
      [{text:"📊 تعداد سفارش‌ها",callback_data:"stats"}],
      [{text:"📦 سفارش‌ها",callback_data:"orders"}]
    ]);
  }

  if(msg.photo && carts[id]?.waitingReceipt) {
    const order=carts[id].waitingReceipt;
    orders.push(order);
    delete carts[id].waitingReceipt;
    await send(id,"رسید شما دریافت شد. پس از بررسی مدیر اطلاع می‌دهیم.");
    const adminId=process.env.ADMIN_CHAT_ID;
    if(adminId) {
      await request("sendPhoto",{
        chat_id:adminId,
        photo:msg.photo[msg.photo.length-1].file_id,
        caption:`رسید سفارش ${order.id}\nمشتری: ${user.username||user.id}`,
        reply_markup:{inline_keyboard:[
          [{text:"تأیید پرداخت",callback_data:"approve_"+order.id},
           {text:"رد رسید",callback_data:"reject_"+order.id}]
        ]}
      });
    }
  }
}

async function callback(q) {
  const id=q.message.chat.id;
  const data=q.data;
  const user=q.from;
  await request("answerCallbackQuery",{callback_query_id:q.id});

  if(data==="products") {
    return send(id,"یک دسته‌بندی انتخاب کن:",products.map(p=>[
      {text:p.name,callback_data:"cat_"+p.id}
    ]));
  }

  if(data.startsWith("cat_")) {
    const p=products.find(x=>x.id===data.slice(4));
    if(!p) return;
    return send(id,p.name,p.items.map((item,i)=>[
      {text:item,callback_data:`add_${p.id}_${i}`}
    ]));
  }

  if(data.startsWith("add_")) {
    const parts=data.split("_");
    const p=products.find(x=>x.id===parts[1]);
    const item=p.items[Number(parts[2])];
    carts[id]??=[];
    carts[id].push(p.name+" - "+item);
    return send(id,"به سبد خرید اضافه شد ✅",[
      [{text:"مشاهده سبد خرید",callback_data:"cart"}],
      [{text:"ادامه خرید",callback_data:"products"}]
    ]);
  }

  if(data==="cart") {
    const cart=carts[id]||[];
    return send(id,cart.length?cart.map((x,i)=>(i+1)+". "+x).join("\n"):"سبد خرید خالی است.",[
      [{text:"ثبت سفارش",callback_data:"checkout"}]
    ]);
  }

  if(data==="checkout") {
    const cart=carts[id]||[];
    if(!cart.length) return send(id,"سبد خرید خالی است.");
    const order={id:Date.now(),user:id,items:cart};
    carts[id].waitingReceipt=order;
    return send(id,`سفارش ثبت شد.\n\nشماره کارت:\n${CARD}\n\nپس از پرداخت عکس رسید را ارسال کن.`);
  }

  if(data==="orders") {
    const mine=orders.filter(o=>o.user===id);
    return send(id,mine.length?`تعداد سفارش‌ها: ${mine.length}`:"سفارشی ثبت نشده است.");
  }

  if(data==="stats" && user.username?.toLowerCase()===ADMIN.toLowerCase()) {
    return send(id,"تعداد سفارش‌های ثبت‌شده: "+orders.length);
  }

  if(data.startsWith("approve_") && user.username?.toLowerCase()===ADMIN.toLowerCase()) {
    const oid=Number(data.split("_")[1]);
    const order=orders.find(o=>o.id===oid);
    if(order) await send(order.user,"پرداخت شما تأیید شد ✅");
    return send(id,"پرداخت تأیید شد.");
  }

  if(data.startsWith("reject_") && user.username?.toLowerCase()===ADMIN.toLowerCase()) {
    const oid=Number(data.split("_")[1]);
    const order=orders.find(o=>o.id===oid);
    if(order) await send(order.user,"رسید پرداخت تأیید نشد.");
    return send(id,"رسید رد شد.");
  }
}

async function run() {
  let offset=0;
  console.log("Telegram Plus started");
  while(true) {
    try {
      const updates=await request("getUpdates",{
        offset,timeout:50,
        allowed_updates:["message","callback_query"]
      });
      for(const u of updates) {
        offset=u.update_id+1;
        if(u.message) await message(u.message);
        if(u.callback_query) await callback(u.callback_query);
      }
    } catch(e) {
      console.error(e.message);
      await new Promise(r=>setTimeout(r,4000));
    }
  }
}

run();
