"use strict";

const staff = {
  lauren: { name: "Lauren", role: 0 },
  timmy: { name: "Timmy", role: 2 },
  silas: { name: "Silas", role: 1 },
  lucy: { name: "Lucy", role: 3 },
};
const roles = ["前台", "厨房", "送餐", "清洁"];
const dishes = [
  { image: "congee", category: "汤粥", name: "姜葱鱼片粥", time: 7, price: 12, cost: 3 },
  { image: "rice", category: "热菜", name: "腊肠煲仔饭", time: 13, price: 21, cost: 6 },
  { image: "flan", category: "甜品", name: "焦糖布丁", time: 0, price: 9, cost: 2 },
];
const expeditionDishes = [
  {recipe: "tart", ingredient: "dates", image: "tart", category: "甜品", name: "沙枣乳酪挞", time: 0, price: 17, cost: 5},
  {recipe: "sorbet", ingredient: "citrus", image: "sorbet", category: "饮品", name: "月砂柑橘冰沙", time: 0, price: 21, cost: 6},
];
dishes.push(...expeditionDishes);
function availableDish(save, index) {
  return !!dishes[index] && (!dishes[index].recipe || save.recipeBook?.includes(dishes[index].recipe));
}
const upgrades = {
  stove: { name: "升级双眼炉", benefit: "同时制作 2 份热菜", price: 48 },
  bench: { name: "等位长凳", benefit: "等位耐心 +6 秒，Silas 会让客人先坐着等", price: 110 },
  prepRack: { name: "备菜架", benefit: "鱼片粥备料缩短 2 秒", price: 105, kitchen: true },
  riceStove: { name: "煲仔饭专用炉", benefit: "增加一个只做煲仔饭的炉位，可与原灶并行", price: 125, kitchen: true },
  warmer: { name: "保温取餐台", benefit: "热菜出锅后，待上菜时间 +5 秒", price: 130, kitchen: true },
};
const shopLevels = [
  {price: 0, decor: "林间小店"},
  {price: 85, decor: "独立厨房"},
  {price: 125, decor: "苔绿桌垫"},
  {price: 175, decor: "暖金桌边"},
  {price: 235, decor: "绣花桌垫"},
  {price: 305, decor: "暖光吊灯"},
  {price: 385, decor: "金叶滚边"},
  {price: 475, decor: "星灯串"},
  {price: 575, decor: "深绿绣边"},
  {price: 690, decor: "屋脊星徽"},
];
function shopLevel(save) {
  const minimum = save.table || save.warmer ? 2 : 1;
  return Math.max(minimum, Math.min(shopLevels.length, Number.isInteger(save.level) ? save.level : 1));
}
function kitchenBurners(save) {
  const burners = save.stove ? ["general", "general"] : ["general"];
  if (shopLevel(save) >= 2 && save.riceStove) burners.push("rice");
  return burners;
}

function pickupPoint(table) {
  return dishes[table.dish]?.time ? "hot" : "cold";
}

function tableCount(save) {
  return shopLevel(save) + 1;
}
const benchSeconds = 6;
const warmerSeconds = 5;
const silasWarmerBonus = 3;
const lucyColdDelivery = 1;

function shiftPlan(save) {
  const [front, chef, server] = save.roster;
  const dish = dishes[save.special];
  const plan = [`招牌 · ${dish.name}`];
  if (dish.image === "rice" && chef === "silas" && save.warmer) {
    plan.push(`Silas 的煲仔饭上保温台后多等 ${silasWarmerBonus} 秒`);
  }
  if (dish.time && server === "timmy") plan.push("Timmy 取餐后 2 秒上桌");
  if (!dish.time && server === "lucy") plan.push(`Lucy 取甜品后 ${lucyColdDelivery} 秒上桌`);
  if (!dish.time && front === "lauren") plan.push("Lauren 快速领位");
  if (plan.length === 1) {
    plan.push(dish.time ? "热菜需占炉，留意出餐与送餐速度" : "免开炉，适合想尽快上菜的班次");
  }
  return plan.join(" · ");
}

const goals = {
  retention: {title: "留住等位客", target: 10, reward: 35, unit: "位", max: true,
    comment: "Lucy：我数过了。今天这些人，都坐下来了。"},
  regulars: {title: "招待回头客", target: 3, reward: 30, unit: "次", max: false,
    comment: "Lauren：下次他们进门，我们连菜单都可以晚一点递。"},
};
function goalScore(id, days) {
  return days.reduce((sum, day) => sum + (id === "retention" ? day.losses.seat + day.losses.referral :
    (day.regularServed ?? 0)), 0);
}
function markSeated(shift, guest) {
  if (shift.clock >= guest.originalDeadline) shift.benchHelp++;
}
function readyForPickup(table, clock) {
  return table.stage === "ready" && (table.placedAt ?? 0) <= clock;
}
function startServing(shift, table, server, seconds) {
  if (shift.clock >= table.warmFrom && table.stage === "ready") shift.warmerHelp++;
  if (shift.hasKitchen && shift.chef === "silas" && dishes[table.dish]?.time && !shift.pickupLine &&
      shift.clock >= table.placedAt + 2 && shift.clock >= shift.speechUntil) {
    shift.pickupLine = true;
    showSpeech(shift, "Silas：先端这份。那桌已经看了我三次。");
  }
  const pickupUntil = shift.clock + (shift.hasKitchen ? 1 : 0);
  Object.assign(table, {stage: "serving", stageFrom: shift.clock, server, pickupUntil, until: pickupUntil + seconds});
}
const arrivals = [0, 2, 7, 11, 17, 24, 30, 37, 43, 50, 55];
const menuOrder = [0, 1, 2, 0, 1, 0, 2, 1, 0, 1, 2];
const guests = [
  {title: "赶时间的客人", patience: 14, meal: 18, flexible: true},
  {title: "煲仔饭爱好者", patience: 25, meal: 25, flexible: false},
  {title: "甜品客人", patience: 19, meal: 18, flexible: true},
];
const lossLabels = {seat: "等不到座位", food: "等不及上菜", referral: "被指去隔壁"};
const guestFaces = ["quick", "rice", "sweet"];
const features = ["吸引赶时间的客人", "吸引煲仔饭爱好者", "吸引甜品客人"];
const forecasts = {
  ordinary: {title: "平常营业日", note: "照常开门，招牌菜会吸引偏爱它的客人。"},
  rain: {title: "下午有雨", note: "多几位客人会来喝热鱼片粥。推热菜能承接雨天客流。"},
  rush: {title: "午间忙场", note: "有一拨客人会集中在营业中段进门，炉灶和翻台都要跟上。"},
};
const stories = {
  referral: {title: "隔壁店的最佳员工", cast: ["silas", "loki"], lines: [
    ["Loki", "我看账本之前还以为你今天休息了。原来你忙了一整天啊？"],
    ["Silas", "我给他们指路了。"],
    ["Loki", "看出来了。要不明天让隔壁也给你发工资？"],
  ]},
  pudding: {title: "最后一份布丁", cast: ["timmy", "silas", "lucy", "loki"], lines: [
    ["旁白", "热菜忙了一整天，台面上还剩最后一份布丁。Timmy 和 Silas 谁都没伸手。"],
    ["Lucy", "我拿了三把勺子。趁还凉，过来吃。"],
    ["Loki", "怎么没有我的？"],
    ["Lucy", "因为你昨天也是这么问的。"],
    ["Timmy", "她的意思是，第四把在抽屉里。你自己拿。"],
  ]},
  rush: {title: "门口那一排", cast: ["lauren", "timmy", "lucy"], lines: [
    ["Timmy", "我给最后一桌上菜的时候，还以为门口那排人是我的幻觉。"],
    ["Lauren", "我还给你的幻觉发了等位牌。"],
    ["Lucy", "餐具已经洗好了。你们谁留下来擦干？"],
    ["Timmy", "……我就知道幻觉没这么难伺候。"],
  ]},
};
const weekSchedule = ["ordinary", "rain", "rush", "ordinary", "rain", "rush", "ordinary"];
function forecastFor(save) {
  return weekSchedule[(save.day - (save.logStart ?? save.day)) % weekSchedule.length] ?? "ordinary";
}
function weeklyReport(log) {
  const count = Math.floor(log.length / 7);
  if (!count) return null;
  const days = log.slice((count - 1) * 7, count * 7);
  const totals = {seat: 0, food: 0, referral: 0};
  for (const day of days) {
    for (const key of Object.keys(totals)) totals[key] += day.losses[key];
  }
  const most = Math.max(...Object.values(totals));
  return {number: count, days, best: days.reduce((a, b) => b.profit > a.profit ? b : a),
    profit: days.reduce((a, b) => a + b.profit, 0), returns: days.reduce((a, b) => a + b.returns, 0),
    causes: most ? Object.keys(totals).filter(key => totals[key] === most).map(key => lossLabels[key]).join("、") : "",
    lossCount: most, goal: days.at(-1).goalResult};
}

const stages = { waiting: "等炉位", prepping: "备菜中", cooking: "制作中", ready: "待上菜", serving: "送餐中", eating: "用餐中" };
const duration = 60;
const dailyCost = 44;
const saveKey = "mole-house-playtest-v1";
const initial = () => ({
  day: 1, cash: 30, roster: ["lauren", "silas", "timmy", "lucy"],
  level: 1, stove: false, unlocked: false, bill: null, special: 0, regular: null, regularEvent: false, miaVisits: [], logStart: null, log: [], scenes: [], expedition: null, lastNight: null, recipeBook: [], pantry: {dates: 0, citrus: 0},
});

function load() {
  try {
    const save = JSON.parse(localStorage.getItem(saveKey));
    if (save && Number.isInteger(save.day) && Number.isFinite(save.cash) &&
        Array.isArray(save.roster) && save.roster.length === 4 &&
        new Set(save.roster).size === 4 && save.roster.every(id => Object.hasOwn(staff, id))) {
      const special = Number.isInteger(save.special) && availableDish(save, save.special) ? save.special : 0;
      return {...initial(), ...save, special, level: shopLevel(save)};
    }
  } catch { /* A fresh game is available when saved data cannot be read. */ }
  return initial();
}

function openShift(save) {
  const forecast = forecastFor(save);
  const schedule = forecast === "rush" ? [0, 6, 15, 24, 25, 26, 27, 28, 30, 32, 44, 51, 59] :
    forecast === "rain" ? [0, 2, 7, 11, 17, 24, 30, 37, 43, 45, 50, 55, 57, 59] : [...arrivals, 57, 59];
  for (let extra = 0; extra < shopLevel(save) - 1; extra++) schedule.push(12 + extra * 5);
  schedule.sort((a,b) => a - b);
  return {
    clock: 0, hasKitchen: shopLevel(save) >= 2, chef: save.roster[1], platingUntil: 0, bottleneck: {cook: 0, pickup: 0}, warmerUsed: 0, arrived: 0, queue: [],
    tables: Array.from({length: tableCount(save)}, () => ({})),
    income: 0, ingredients: 0, served: 0, lost: 0, sentAway: 0,
    seatAt: 0, greetingUntil: 0, askedAt: 0, notice: "", speechUntil: 0, speech: "",
    sales: dishes.map(() => 0), pantry: {...save.pantry}, losses: {seat: 0, food: 0, referral: 0},
    foodLoss: dishes.map(() => 0), returns: 0, switches: 0,
    regular: save.regular ?? null, regularEvent: false, miaVisit: null,
    arrivals: schedule, forecast, peakQueue: 0,
    assists: forecast === "rush" ? 2 : 0, frontHelp: null,
    benchHelp: 0, warmerHelp: 0, regularServed: 0, silasWarmer: 0, lucyDesserts: 0,
  };
}

function showSpeech(shift, words) {
  shift.speech = words;
  shift.speechUntil = shift.clock + 5;
}

function miaGreeting(history, dish, legacyReferral) {
  const previous = history.at(-1);
  const name = dishes[dish].name;
  if (!previous) return legacyReferral ? "今天有座，还是我直接去隔壁？" : `你好，我叫米娅。今天可以试试${name}吗？`;
  const front = staff[previous.front]?.name;
  if (history.length === 1) {
    if (previous.outcome === "referral") return "今天有座，还是我直接去隔壁？";
    if (previous.outcome !== "served") return `上次没吃到，今天还能点${name}吗？`;
    return previous.queueWait >= 6 || previous.foodWait >= 20 ?
      `上次等了好一会儿，不过${name}挺好吃。今天再来一份吧。` :
      `上次的${name}还有吗？${front ? `也帮我跟${front}打个招呼。` : ""}`;
  }
  const goodVisits = history.filter(visit =>
    visit.outcome === "served" && visit.queueWait < 6 && visit.foodWait < 20).length;
  if (goodVisits === 2) return `我一看见你们的灯亮着就过来了。老样子，${name}！`;
  if (history.some(visit => visit.outcome === "served")) {
    return history.some(visit => visit.outcome === "referral") ?
      `我记得有一回你们把我指去隔壁。不过那份${name}，还是你们家做得好吃。` :
      `前两次有一回等得挺久。今天我带了本书，还是点${name}吧。`;
  }
  return history.some(visit => visit.outcome === "referral") ?
    "我连隔壁的菜单都快背下来了。今天能让我在这儿吃一顿吗？" :
    "我已经跑了两趟啦。今天要是还没吃到，我就只能记住你们家的门了。";
}

function finishMiaVisit(shift, guest, outcome, front, server) {
  const visit = shift.miaVisit;
  if (!guest.named || !visit || visit.outcome) return;
  const seated = guest.seatedAt !== undefined;
  Object.assign(visit, {outcome, dish: guest.dish, front: guest.greetedBy ?? front, server,
    queueWait: (guest.seatedAt ?? shift.clock) - guest.arrivedAt,
    foodWait: seated ? shift.clock - guest.seatedAt : null});
}

function miaVisitCard(visit) {
  if (!visit?.outcome) return "";
  const dish = dishes[visit.dish]?.name;
  if (!dish || !Number.isInteger(visit.number) || visit.number < 1 || visit.number > 3) return "";
  const front = staff[visit.front]?.name;
  const server = staff[visit.server]?.name;
  const result = {
    served: `吃到了${dish}${server ? `，由 ${server} 上菜` : ""}`,
    referral: "被 Silas 指去了隔壁",
    seat: "等位超时，先离开了",
    food: `入座后没等到${dish}`,
  }[visit.outcome];
  if (!result) return "";
  const wait = Number.isFinite(visit.queueWait) ? `等位 ${visit.queueWait} 秒` : "";
  const mealWait = Number.isFinite(visit.foodWait) ? `等餐 ${visit.foodWait} 秒` : "";
  return `<article class="ledger-event"><header><img src="guest-mia.webp" alt=""><div><small>熟客手记</small>
    <h3>米娅的第 ${visit.number} 次来访</h3></div></header>
    <p>${result}。${[wait, mealWait, front && `接待：${front}`].filter(Boolean).join(" · ")}</p></article>`;
}

function loseGuest(shift, guest, reason) {
  shift.lost++;
  shift.losses[reason]++;
  if (reason === "food") {
    shift.foodLoss[guest.dish]++;
    shift.bottleneck[guest.stage === "ready" ? "pickup" : "cook"]++;
  }
  finishMiaVisit(shift, guest, reason, reason === "referral" ? "silas" : undefined);
  if (reason === "referral" && guest.named) shift.regular = "referred";
  shift.notice = `有客人${lossLabels[reason]}，先离开了。`;
}

function tablesServingFor(shift, role) {
  return shift.tables.some(table => table.stage === "serving" && table.server === role);
}

function helpingFront(shift, role) {
  return shift.frontHelp?.role === role && shift.frontHelp.until > shift.clock;
}

function availableHelper(shift, excluded) {
  const {tables, clock} = shift;
  const busy = [clock < shift.greetingUntil, tables.some(t => ["cooking", "waiting", "prepping"].includes(t.stage)),
    tables.some(t => t.stage === "serving" && t.server === 2), tables.some(t => t.stage === "cleaning")];
  return [3, 2, 0, 1].find(role => role !== excluded && !busy[role] && !helpingFront(shift, role) &&
    !tables.some(t => t.stage === "serving" && t.server === role));
}

function assistOptions(shift) {
  if (!shift?.assists) return {};
  const front = shift.queue.length && shift.clock < shift.seatAt && shift.tables.some(t => !t.stage)
    ? availableHelper(shift, 0) : undefined;
  const server = shift.tables.some(t => t.stage === "serving" && t.server === 2) ? availableHelper(shift, 2) : undefined;
  return {front, server};
}

function canOfferDessert(table, clock) {
  return table && ["waiting", "prepping", "cooking"].includes(table.stage) && dishes[table.dish]?.time &&
    !table.askedDessert && table.deadline - clock <= 8;
}

function assist(shift, save, kind, index) {
  if (!shift?.assists) return false;
  const {front, server} = assistOptions(shift);
  const table = shift.tables[index];
  let words;
  if (kind === "front" && front !== undefined) {
    const guest = shift.queue.shift();
    const seat = shift.tables.find(t => !t.stage);
    markSeated(shift, guest);
    Object.assign(seat, {...guest, greetedBy: save.roster[front], stage: "waiting", seatedAt: shift.clock, warmFrom: undefined, prepStarted: false, askedDessert: false, deadline: shift.clock + guests[guest.type].meal});
    shift.frontHelp = {role: front, until: shift.clock + 2};
    words = `${staff[save.roster[front]].name}：这桌我先带过去。`;
  } else if (kind === "send" && server !== undefined && table && readyForPickup(table, shift.clock)) {
    startServing(shift, table, server, 3);
    words = `${staff[save.roster[server]].name}：这份我来送。`;
  } else if (kind === "dessert" && canOfferDessert(table, shift.clock)) {
    table.askedDessert = true;
    if (!table.named && guests[table.type].flexible) {
      shift.switches++;
      shift.ingredients += dishes[2].cost;
      Object.assign(table, {dish: 2, stage: "ready", placedAt: shift.clock, warmFrom: undefined, deadline: Math.max(table.deadline, shift.clock + 4)});
      words = `${index + 1} 号桌：那就先来一份焦糖布丁吧！`;
    } else {
      words = `${index + 1} 号桌：谢谢，我还是想等原来那道菜。`;
    }
  } else return false;
  shift.assists--;
  shift.notice = words;
  showSpeech(shift, words);
  return true;
}

function advance(shift, save) {
  shift.clock++;
  const now = shift.clock;
  const specialist = index => staff[save.roster[index]].role === index;
  while (shift.arrivals[shift.arrived] < now && now <= duration) {
    const n = shift.arrived++;
    const history = save.miaVisits ?? [];
    const returning = n === 0 && (!!save.regular || history.length > 0);
    const named = returning || (n === 2 && !save.regular && !history.length);
    const feature = save.special ?? 0;
    const featured = [1, 3, 5, 8, 11, 12].includes(n);
    const warming = shift.forecast === "rain" && ([4, 9, 13].includes(n) || (featured && feature === 0));
    const rememberedDish = history.at(-1)?.dish;
    const miaDish = history.length < 3 && availableDish(save, rememberedDish) ? rememberedDish :
      !returning && !dishes[feature]?.recipe ? feature : 0;
    const dish = named ? miaDish : warming ? 0 : featured ? feature :
      menuOrder[(n + (save.day - 1) * 2) % menuOrder.length];
    const type = dish > 2 ? 2 : dish;
    const originalDeadline = now + guests[type].patience;
    shift.queue.push({dish, preferred: dish, type, named, returning, arrivedAt: now,
      originalDeadline, deadline: originalDeadline + (save.bench ? benchSeconds : 0)});
    if (returning) shift.returns++;
    if (named && history.length < 3) {
      shift.miaVisit = {number: history.length + 1, day: save.day};
      showSpeech(shift, "米娅：" + miaGreeting(history, dish, save.regular === "referred"));
    } else if (returning) {
      showSpeech(shift, "米娅：今天也想喝姜葱鱼片粥。");
    }
    if (returning && save.regular === "referred" && !save.regularEvent) {
      shift.regularEvent = true;
    }
  }

  for (const table of shift.tables) {
    if (table.until > now) continue;
    if (table.stage === "prepping") table.stage = "waiting";
    if (table.stage === "cooking" && now < table.deadline) {
      table.stage = "ready";
      table.placedAt = now + (shift.hasKitchen ? 1 : 0);
      if (shift.hasKitchen) shift.platingUntil = now + 1;
      if (save.warmer) {
        shift.warmerUsed++;
        table.warmFrom = table.deadline;
        table.deadline += warmerSeconds;
        if (shift.chef === "silas" && table.dish === 1) {
          table.deadline += silasWarmerBonus;
          shift.silasWarmer++;
        }
      }
    }
    if (table.stage === "serving") {
      shift.income += dishes[table.dish].price;
      shift.served++;
      if (table.returning) shift.regularServed++;
      shift.sales[table.dish]++;
      finishMiaVisit(shift, table, "served", undefined, save.roster[table.server]);
      if (table.named && table.dish === table.preferred) shift.regular = "served";
      Object.assign(table, {stage: "eating", until: now + 4});
    } else if (table.stage === "eating") {
      Object.assign(table, {stage: "cleaning", until: now + (specialist(3) ? 2 : 6)});
    } else if (table.stage === "cleaning") {
      table.stage = undefined;
    }
  }

  for (const table of shift.tables) {
    if (!["waiting", "prepping", "cooking", "ready"].includes(table.stage) || now < table.deadline) continue;
    loseGuest(shift, table, "food");
    Object.assign(table, {stage: "cleaning", until: now + (specialist(3) ? 2 : 6)});

  }
  shift.queue = shift.queue.filter(guest => {
    if (guest.deadline > now) return true;
    loseGuest(shift, guest, "seat");
    return false;
  });

  const free = shift.tables.find(table => !table.stage);
  if (shift.queue.length && free && now >= shift.seatAt && !tablesServingFor(shift, 0)) {
    const guest = shift.queue.shift();
    const congested = shift.tables.some(table => table.stage === "cooking" && table.until - now >= 5);
    const switchDish = !guest.named && guests[guest.type].flexible && dishes[guest.dish].time &&
      !save.stove && congested && guest.deadline - now <= 6;
    if (switchDish) {
      guest.dish = 2;
      shift.switches++;
      shift.notice = "等位太久，一位客人改点了现成的焦糖布丁。";
    }
    markSeated(shift, guest);
    Object.assign(free, {...guest, greetedBy: save.roster[0], stage: "waiting", seatedAt: shift.clock, warmFrom: undefined, prepStarted: false, askedDessert: false, deadline: now + guests[guest.type].meal});
    shift.greetingUntil = now + 2;
    shift.seatAt = now + (specialist(0) ? 1 : 6);
  } else if (shift.queue.length && !free && !save.bench && save.roster[0] === "silas" && now >= shift.askedAt) {
    loseGuest(shift, shift.queue.shift(), "referral");
    shift.sentAway++;
    shift.askedAt = now + 4;
    shift.notice = "Silas：隔壁这会儿有空位。";
    showSpeech(shift, shift.notice);
  }

  shift.peakQueue = Math.max(shift.peakQueue, shift.queue.length);

  const burners = kitchenBurners(save)
    .map((kind, index) => ({kind, index}))
    .filter(({index}) => !shift.tables.some(table => table.stage === "cooking" && table.burner === index));
  const chefBusy = tablesServingFor(shift, 1) || helpingFront(shift, 1);
  for (const table of shift.tables.filter(table => table.stage === "waiting").sort((a, b) => a.deadline - b.deadline)) {
    const dish = dishes[table.dish];
    if (!dish.time) {
      const ingredient = dish.ingredient ?? (table.dish === 2 ? "dates" : null);
      const fromPantry = ingredient && shift.pantry[ingredient] > 0;
      if (fromPantry) shift.pantry[ingredient]--;
      shift.ingredients += dish.cost - (fromPantry ? 2 : 0);
      table.stage = "ready";
      table.placedAt = now;
      continue;
    }
    if (chefBusy) continue;
    if (shift.hasKitchen && table.dish === 0 && !table.prepStarted) {
      Object.assign(table, {stage: "prepping", stageFrom: now, prepStarted: true, until: now + (save.prepRack ? 1 : 3)});
      continue;
    }
    const riceBurner = table.dish === 1 ? burners.findIndex(burner => burner.kind === "rice") : -1;
    const burner = riceBurner >= 0 ? riceBurner : burners.findIndex(burner => burner.kind === "general");
    if (burner < 0) continue;
    shift.ingredients += dish.cost;
    const [{index}] = burners.splice(burner, 1);
    Object.assign(table, {stage: "cooking", stageFrom: now, burner: index, until: now + dish.time + (specialist(1) ? 0 : 5)});
  }
  const ready = shift.tables.filter(table => readyForPickup(table, now)).sort((a, b) => a.deadline - b.deadline)[0];
  if (ready && !tablesServingFor(shift, 2) && !helpingFront(shift, 2)) {
    const lucyDessert = save.roster[2] === "lucy" && pickupPoint(ready) === "cold";
    startServing(shift, ready, 2, lucyDessert ? lucyColdDelivery : specialist(2) ? 2 : 5);
    if (lucyDessert) shift.lucyDesserts++;
  }
  return now >= duration && !shift.queue.length && shift.tables.every(table => !table.stage);
}

function closeShift(shift, save) {
  const profit = shift.income - shift.ingredients - dailyCost;
  const event = profit < 0 && shift.sentAway > 0 && !save.unlocked;
  const todayScenes = [];
  const seen = new Set(save.scenes ?? []);
  if (event) todayScenes.push("referral");
  if (!seen.has("pudding") && shift.sales[0] + shift.sales[1] >= 5 && shift.sales.slice(2).every(count => count === 0)) todayScenes.push("pudding");
  if (!seen.has("rush") && shift.forecast === "rush" && shift.peakQueue >= 2) todayScenes.push("rush");
  const log = [...(save.log ?? []), {day: save.day, profit, returns: shift.returns,
    regularServed: shift.regularServed, losses: shift.losses}];
  let reward = 0;
  if (log.length % 7 === 0 && Object.hasOwn(goals, save.goal)) {
    const goal = goals[save.goal];
    const score = goalScore(save.goal, log.slice(-7));
    const met = goal.max ? score <= goal.target : score >= goal.target;
    reward = met ? goal.reward : 0;
    log.at(-1).goalResult = {id: save.goal, score, reward};
  }
  return {...save, pantry: shift.pantry, cash: save.cash + profit + reward, goal: log.length % 7 === 0 ? null : save.goal, unlocked: save.unlocked || event,
    logStart: save.logStart ?? save.day, log, scenes: [...new Set([...seen, ...todayScenes])],
    miaVisits: shift.miaVisit?.outcome ? [...(save.miaVisits ?? []), shift.miaVisit] : (save.miaVisits ?? []),
    regular: shift.regular, regularEvent: save.regularEvent || shift.regularEvent,
    bill: {income: shift.income, ingredients: shift.ingredients, served: shift.served,
      lost: shift.lost, sentAway: shift.sentAway, profit, event, sales: shift.sales,
      losses: shift.losses, foodLoss: shift.foodLoss, returns: shift.returns, switches: shift.switches,
      silasWarmer: shift.silasWarmer, lucyDesserts: shift.lucyDesserts,
      miaVisit: shift.miaVisit, regularEvent: shift.regularEvent, scenes: todayScenes, reward,
      bottleneck: shift.bottleneck, warmerUsed: save.warmer ? shift.warmerUsed : null,
      benchHelp: save.bench ? shift.benchHelp : null, warmerHelp: save.warmer ? shift.warmerHelp : null}};
}

if (typeof module === "object") module.exports = {initial, openShift, advance, closeShift, upgrades, weeklyReport, forecastFor, assist, assistOptions, canOfferDessert, shopLevel, tableCount, shopLevels, kitchenBurners, pickupPoint};

if (typeof document !== "undefined") {
  let save = load();
  let shift = null;
  let paused = false;
  let view = "interior";
  let slot = null;
  let selected = null;
  let storageIssue = false;
  let nightParty = ["timmy", "silas"];
  const get = id => document.getElementById(id);
  const sunriseSeats = [[74,79],[43,58],[68,58],[40,79]];
  const sunriseStations = [[26,71],[90,52],[55,73],[87,82]];
  const usesSunriseHall = () => view === "interior" && tableCount(save) <= sunriseSeats.length;
  const firstSeats = [[19, 75], [53, 75]];
  const expandedSeats = [[17,62],[39,62],[61,62],[83,62],[12,81],[31,81],[50,81],[69,81],[88,81],[39,92],[61,92]];
  const scenes = {interior: "view-interior", exterior: "view-exterior", kitchen: "view-kitchen"};
  let drawnTables = 0;
  const stations = [[28, 38], [65, 48], [47, 59], [91, 58]];
  const motion = {
    lauren: {speed: 1.25, pace: 320, lift: 5, tilt: 4},
    timmy: {speed: 1.05, pace: 190, lift: 8, tilt: 7},
    silas: {speed: 1.6, pace: 390, lift: 2, tilt: 2},
    lucy: {speed: 1.4, pace: 275, lift: 4, tilt: 2},
  };
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const actors = Object.fromEntries(Object.keys(staff).map(id => {
    const actor = document.createElement("div");
    actor.className = "actor";
    actor.dataset.character = id;
    actor.innerHTML = `<div class="actor-body"><img class="sprite" src="actor-${id}.webp" alt=""><span class="held-dish" hidden></span></div><span class="actor-job"></span>`;
    for (const pose of ["action", "reaction"]) {
      const image = new Image();
      image.src = `actor-${id}-${pose}.webp`;
    }
    get("actors").append(actor);
    return [id, actor];
  }));
  function position(element, point) {
    element.style.setProperty("--x", point[0] + "%");
    element.style.setProperty("--y", point[1] + "%");
  }
  function moveActor(actor, id, point) {
    const old = actor.target;
    if (!old) {
      actor.target = point;
      position(actor, point);
      return;
    }
    if (old[0] === point[0] && old[1] === point[1]) return;
    const stage = get("stage");
    const style = getComputedStyle(actor);
    const start = [parseFloat(style.left) / stage.clientWidth * 100, parseFloat(style.top) / stage.clientHeight * 100];
    actor.travel?.cancel();
    actor.travel = null;
    actor.classList.remove("walking");
    actor.target = point;
    position(actor, point);
    const dx = point[0] - start[0];
    const dy = point[1] - start[1];
    const distance = Math.hypot(dx, dy);
    if (reduceMotion.matches || !Number.isFinite(distance) || distance < 1) return;
    const gait = motion[id];
    const ms = Math.min(850, Math.max(230, (180 + 12 * distance) * gait.speed));
    actor.style.setProperty("--facing", dx < -2 ? "-1" : "1");
    actor.style.setProperty("--pace", gait.pace + "ms");
    actor.style.setProperty("--lift", gait.lift + "%");
    actor.style.setProperty("--tilt", gait.tilt + "deg");
    actor.classList.add("walking");
    const travel = actor.animate([
      {left: start[0] + "%", top: start[1] + "%"},
      {left: point[0] + "%", top: point[1] + "%"},
    ], {duration: ms, easing: "cubic-bezier(.21,.52,.43,1)"});
    actor.travel = travel;
    travel.onfinish = () => {
      if (actor.travel !== travel) return;
      actor.travel = null;
      actor.classList.remove("walking");
    };
  }
  function actorPose(id, role, action, busy, pointing, finished) {
    if (id === "lauren") return busy && role === 0 ? "reaction" : action && role === 0 ? "action" : "idle";
    if (id === "timmy") return action && role === 2 ? "action" : busy ? "reaction" : "idle";
    if (id === "silas") return pointing ? "reaction" : role === 1 && action ? "action" : "idle";
    return role === 3 && action ? "action" : finished ? "reaction" : "idle";
  }
  function customerName(guest) {
    return guest.named ? "米娅" : guests[guest.type].title;
  }

  function customerSprite(guest, pose) {
    return `customer-${guest.named ? "mia" : guestFaces[guest.type]}-${pose}.webp`;
  }

  function updateHallQueue() {
    const target = get("hall-queue");
    const queue = shift?.queue ?? [];
    target.hidden = view !== "interior" || !queue.length;
    if (target.hidden) return;
    const html = `<div class="queue-line">${queue.slice(0, 5).map((guest, index) =>
      `<img src="${customerSprite(guest, "stand")}" alt="${customerName(guest)}" style="--queue-index:${index}">`).join("")}</div>
      <span class="queue-plaque">门口等位 · ${queue.length} 位</span>`;
    if (target.innerHTML !== html) target.innerHTML = html;
  }

  function tableScene(table, x, y, index, expanded, sunrise) {
    const occupied = table.stage && table.stage !== "cleaning";
    const eating = table.stage === "eating";
    const dish = dishes[table.dish];
    const label = table.stage === "cleaning" ? "清台" : stages[table.stage] || "空桌";
    const tagY = Math.min(y + (expanded ? 5 : 7), 96);
    return (occupied ? `<img class="table-customer ${eating ? "eating" : ""}" src="${customerSprite(table, eating ? "sit" : "wait")}"
      alt="${customerName(table)}${eating ? "正在用餐" : "已入座"}" style="--x:${x + (sunrise ? -5 : expanded ? 2 : 4)}%;--y:${y - (sunrise ? 0 : 5)}%">
      <span class="table-meal ${eating ? "meal-served" : ""}" style="--x:${x}%;--y:${y - (eating ? 1 : 21)}%">
      <img src="${dish.image}.webp" alt=""><span>${dish.name}</span></span>` : "") +
      `<span class="scene-tag" style="--x:${sunrise ? x + 5 : x}%;--y:${sunrise ? y + 2 : tagY}%">${index + 1} 桌 · ${label}</span>`;
  }

  function updateStage(tables) {
    get("stage").classList.toggle("paused", paused);
    const level = shopLevel(save);
    const expanded = level >= 2;
    const kitchen = view === "kitchen";
    const sunrise = usesSunriseHall();
    const seats = sunrise ? sunriseSeats : expanded ? expandedSeats : firstSeats;
    get("stage").dataset.level = String(level);
    get("stage").classList.toggle("expanded-hall", expanded && !kitchen && !sunrise);
    get("stage").classList.toggle("kitchen-stage", kitchen);
    get("warmer").hidden = !kitchen;
    get("warmer").classList.toggle("heated", !!save.warmer);
    get("hot-title").textContent = save.warmer ? "保温取餐台" : "热菜取餐点";
    get("cold-counter").hidden = !kitchen;
    get("prep-rack").hidden = !kitchen || !save.prepRack;
    const clock = shift?.clock ?? 0;
    const plating = !!shift && clock < shift.platingUntil;
    const awaitingPickup = table => table.stage === "ready" ||
      (table.stage === "serving" && table.pickupUntil > clock);
    if (kitchen) {
      for (const point of ["hot", "cold"]) {
        const waiting = tables.filter(table => awaitingPickup(table) && pickupPoint(table) === point);
        get(point + "-dishes").innerHTML = waiting.slice(0, 4).map(table => {
          const dish = dishes[table.dish];
          return `<img src="${dish.image}.webp" alt="${dish.name}" title="${dish.name}">`;
        }).join("") + (waiting.length > 4 ? `<small>+${waiting.length - 4}</small>` : "");
      }
    }
    get("table-furniture").hidden = !expanded || kitchen || sunrise;
    get("table-tags").hidden = kitchen;
    get("burners").hidden = (expanded || sunrise) && !kitchen;
    if (expanded && !sunrise && drawnTables !== tables.length) {
      drawnTables = tables.length;
      get("table-furniture").innerHTML = seats.slice(0, drawnTables).map(([x,y]) =>
        `<div class="hall-table" style="--x:${x}%;--y:${y}%"><img src="table.webp" alt=""></div>`).join("");
    }
    const cleaning = tables.findIndex(table => table.stage === "cleaning");
    const cooking = tables.some(table => ["cooking", "prepping"].includes(table.stage));
    const busy = (shift?.queue.length ?? 0) >= 2;
    const pointing = !!shift && shift.clock < shift.speechUntil && shift.speech.startsWith("Silas：隔壁");
    save.roster.forEach((id, index) => {
      const actor = actors[id];
      const serving = tables.findIndex(table => table.stage === "serving" && table.server === index);
      const lendingFront = !!shift && helpingFront(shift, index);
      const lendingService = serving >= 0 && index !== 2;
      const destination = serving >= 0 ? serving : index === 3 ? cleaning : -1;
      const order = tables[serving];
      const pickingUp = !!order && order.pickupUntil > clock;
      const pickupX = order && pickupPoint(order) === "cold" ? 34 : 58;
      actor.hidden = kitchen ? index !== 1 && !pickingUp :
        expanded && !sunrise && (pickingUp || (index === 1 && !lendingService && !lendingFront));
      const point = kitchen ? pickingUp ? [pickupX, 55] : plating && index === 1 ? [53, 51] : [72, 56] : lendingFront ? (sunrise ? sunriseStations[0] : [34, 45]) : destination < 0 ? (sunrise ? sunriseStations : stations)[index] :
        [seats[destination][0] + (serving >= 0 ? -7 : 7), seats[destination][1] - 1];
      moveActor(actor, id, point);
      if (paused && actor.travel?.playState === "running") actor.travel.pause();
      if (!paused && actor.travel?.playState === "paused") actor.travel.play();
      actor.style.zIndex = Math.round(point[1]);
      actor.classList.toggle("front-actor", index === 0 && !lendingService);
      const action = lendingFront || destination >= 0 || (index === 1 && (cooking || plating)) ||
        (index === 0 && !!shift && shift.clock < shift.greetingUntil);
      if (actor.wasWorking && !action) actor.recoverUntil = (shift?.clock ?? 0) + 2;
      actor.wasWorking = action;
      const finished = !!shift && shift.clock < (actor.recoverUntil ?? 0);
      const pose = actorPose(id, serving >= 0 ? 2 : lendingFront ? 0 : index, action, busy, pointing && index === 0, finished);
      actor.classList.toggle("working", action || pose === "reaction");
      actor.classList.toggle("hurrying", busy);
      if (actor.dataset.pose !== pose) {
        actor.querySelector(".sprite").src = `actor-${id}${pose === "idle" ? "" : "-" + pose}.webp`;
        actor.dataset.pose = pose;
      }
      const job = actor.querySelector(".actor-job");
      const label = (pickingUp ? (pickupX === 34 ? "取布丁" : "取热菜") : kitchen && index === 1 && plating ? "摆放热菜" : lendingFront ? "帮忙领位" : lendingService ? "帮忙送餐" : roles[index]) + " · " + staff[id].name;
      if (job.textContent !== label) job.textContent = label;
      const held = actor.querySelector(".held-dish");
      held.hidden = serving < 0 || pickingUp || id === "timmy";
      if (!held.hidden) {
        const icon = dishes[tables[serving].dish].image;
        held.style.backgroundImage = `url("${icon}.webp")`;
      }
    });
    const tableTags = get("table-tags");
    if (!kitchen) {
      const html = tables.map((table, index) => tableScene(table, ...seats[index], index, expanded, sunrise)).join("") +
        (sunrise ? sunriseSeats.slice(tables.length).map(([x,y], index) =>
          `<span class="scene-tag locked-table" style="--x:${x + 5}%;--y:${y + 2}%">${tables.length + index + 1} 桌 · 待开放</span>`).join("") : "");
      if (tableTags.innerHTML !== html) tableTags.innerHTML = html;
    }
    updateHallQueue();
    get("burners").innerHTML = kitchenBurners(save).map((kind, index) => {
      const table = tables.find(item => item.stage === "cooking" && item.burner === index);
      const x = kind === "rice" ? 91 : 75 + index * 8;
      const label = kind === "rice" ? "煲仔专炉" : `炉 ${index + 1}`;
      return `${index ? `<img class="extra-pot" style="left:${x}%" src="pot.webp" alt="">` : ""}
        <span class="burner ${table ? "hot" : ""}" style="--x:${x}%;--y:23%">${label} · ${table ? dishes[table.dish].name : "空闲"}</span>`;
    }).join("");
    get("speech").hidden = !shift || shift.clock >= shift.speechUntil;
    get("speech").textContent = shift?.speech ?? "";
  }
  const panel = get("panel");
  const dialog = get("dialog");
  const menuDialog = get("today-menu");
  const button = (action, label, klass = "", disabled = false) =>
    `<button type="button" data-action="${action}" class="${klass}" ${disabled ? "disabled" : ""}>${label}</button>`;
  const portrait = id => `<img class="portrait" src="${id}.webp" alt="">`;
  const signed = value => value < 0 ? "−" + Math.abs(value) : "+" + value;
  function persist() {
    try { localStorage.setItem(saveKey, JSON.stringify(save)); }
    catch { storageIssue = true; }
  }
  const nightDialog = get("night-dialog");
  let nightTimer;
  function scheduleNight(delay) {
    clearTimeout(nightTimer);
    const expedition = save.expedition;
    if (!nightDialog.open || expedition?.stage !== "fight") return;
    nightTimer = setTimeout(() => {
      if (!nightDialog.open || save.expedition !== expedition || expedition.stage !== "fight") return;
      const action = Night.autoAction(expedition);
      if (action) handleNight(action);
    }, delay);
  }
  nightDialog.addEventListener("close", () => {
    if (!nightDialog.open) clearTimeout(nightTimer);
  });
  function showNight(motion) {
    const result = save.lastNight?.day === save.day ? save.lastNight : null;
    if (save.expedition) {
      nightDialog.innerHTML = Night.render(save.expedition, button, motion) + button("night-close", "保存并返回餐厅", "wide night-back");
    } else if (result) {
      nightDialog.innerHTML = '<div class="night-hero"><p>沙漠远征 · 第 ' + result.reached + ' 张地图</p><h2>' +
        result.outcome + '</h2></div><div class="night-body"><h3>带回鼹鼠屋</h3><p>' +
        result.coins + ' 金币 · 沙枣 ' + result.dates + ' 份 · 月砂柑橘 ' + result.citrus + ' 份</p>' +
        (result.recipes.length ? '<p>菜单已解锁 · ' + result.recipes.map(id => Night.recipes[id]).join("、") + '</p>' : '') +
        (result.lostRecipes.length ? '<p>遗失菜谱 · ' + result.lostRecipes.map(id => Night.recipes[id]).join("、") + '</p>' : '') +
        button("night-close", "回到餐厅", "wide primary") + '</div>';
    } else {
      nightDialog.innerHTML = '<div class="night-hero"><p>鼹鼠屋 · 打烊后</p><h2>沙漠远征</h2></div>' +
        '<div class="night-body"><h3>派出 2–3 名队员</h3><p>12 张地图 · 营地与驿站可撤离</p><div class="night-roster">' +
        Object.entries(Night.crew).map(([id, member]) => button("night-party-" + id, portrait(id) +
          '<strong>' + member.name + '</strong><small>' + member.talent + '</small>', nightParty.includes(id) ? "night-selected" : "",
          nightParty.length >= 3 && !nightParty.includes(id)).replace("<button ", '<button aria-pressed="' + nightParty.includes(id) + '" ')).join("") +
        '</div><div class="night-actions">' + button("night-start", "前往沙漠", "primary", nightParty.length < 2) +
        button("night-close", "今晚留在店里") + '</div></div>';
    }
    if (!nightDialog.open) nightDialog.showModal();
    scheduleNight(motion?.counters.length ? 1050 : 690);
  }
  function handleNight(action) {
    if (!save.bill || shift) return;
    if (action === "close") {
      clearTimeout(nightTimer);
      nightDialog.close();
      return;
    }
    if (action === "open") {
      showNight();
      return;
    }
    if (!nightDialog.open || save.lastNight?.day === save.day) return;
    const motion = {};
    if (!save.expedition) {
      if (action.startsWith("party-")) {
        const id = action.slice(6);
        if (!Object.hasOwn(Night.crew, id)) return;
        if (nightParty.includes(id)) nightParty = nightParty.filter(member => member !== id);
        else if (nightParty.length < 3) nightParty.push(id);
      } else if (action === "start") {
        const expedition = Night.start(nightParty);
        if (!expedition) return;
        save.expedition = expedition;
        persist();
        redraw();
      } else return;
    } else {
      const status = Night.act(save.expedition, action, motion);
      if (!status) return;
      if (typeof status === "string") {
        const result = Night.settle(save.expedition, status);
        save = {...save, expedition: null, lastNight: {...result, day: save.day},
          cash: save.cash + result.coins,
          pantry: {dates: save.pantry.dates + result.dates, citrus: save.pantry.citrus + result.citrus},
          recipeBook: [...new Set([...save.recipeBook, ...result.recipes])]};
        redraw();
      }
      persist();
    }
    showNight(motion.id ? motion : undefined);
    nightDialog.querySelector(`[data-action="night-${action}"]:enabled`)?.focus();
  }
  function heading(title, text) {
    return `<div class="section-head"><h2>${title}</h2></div><p class="muted">${text}</p>`;
  }
  function billDetails(bill) {
    if (!bill.sales) return "";
    const best = Math.max(...bill.sales);
    const top = best ? dishes.filter((_, i) => bill.sales[i] === best).map(dish => dish.name).join("、") + ` · 各 ${best} 份` : "今日未售出菜品";
    const breakdown = Object.entries(bill.losses).filter(([, count]) => count);
    const reasons = breakdown.sort((a,b) => b[1] - a[1]).map(([reason,count]) => `${lossLabels[reason]} ${count} 位`).join(" · ");
    const lateDishes = bill.foodLoss.flatMap((count, i) => count ? [`${dishes[i].name} ${count} 位`] : []).join(" · ");
    const flow = bill.bottleneck ? `<p>流失环节 · 等位 ${bill.losses.seat + bill.losses.referral} · 等制作 ${bill.bottleneck.cook} · 等取餐 ${bill.bottleneck.pickup}</p>` : "";
    return `<div class="service-report"><strong>今日生意</strong><p>热卖 · ${top}</p>
      <p>流失 · ${reasons || "客人都留下了"}${lateDishes ? "（" + lateDishes + "）" : ""}</p>
      ${flow}<p>回头客 ${bill.returns} 位 · 改点 ${bill.switches} 位</p>
      ${bill.benchHelp != null ? `<p>长凳 · ${bill.benchHelp} 位客人多等到座位</p>` : ""}
      ${bill.silasWarmer ? `<p>Silas · 为 ${bill.silasWarmer} 份煲仔饭多留了 ${silasWarmerBonus} 秒取餐时间</p>` : ""}
      ${bill.lucyDesserts ? `<p>Lucy · 快速送出 ${bill.lucyDesserts} 份冷餐</p>` : ""}
      ${bill.warmerHelp != null ? `<p>保温台 · 放了 ${bill.warmerUsed ?? 0} 份热菜，其中 ${bill.warmerHelp} 份靠延时赶上送餐</p>` : ""}
      ${bill.reward ? `<p><strong>每周目标奖励 · +${bill.reward} 金币</strong></p>` : ""}</div>`;
  }
  function sceneButtons(ids) {
    return `<div class="stack">${ids.map(id => button("story-" + id, stories[id].title)).join("")}</div>`;
  }
  function showStory(id) {
    const story = stories[id];
    dialog.innerHTML = heading(story.title, "16:30 · 打烊后") +
      `<div class="story-cast">${story.cast.map(name => `<img src="actor-${name}.webp" alt="">`).join("")}</div>
      <div class="story-lines">${story.lines.map(([who, line]) => `<p><strong>${who}</strong>　${line}</p>`).join("")}</div>` +
      button("close", "合上小剧场", "primary wide");
    if (!dialog.open) dialog.showModal();
  }
  function goalPanel() {
    if (Object.hasOwn(goals, save.goal)) {
      const goal = goals[save.goal];
      const count = save.log.length % 7;
      const score = goalScore(save.goal, count ? save.log.slice(-count) : []);
      return `<div class="forecast"><strong>本周目标 · ${goal.title}</strong><p class="muted">
        ${score} ${goal.unit} · ${goal.max ? "至多" : "至少"} ${goal.target} ${goal.unit} · 奖励 ${goal.reward} 金币</p></div>`;
    }
    return '<fieldset class="specials"><legend>选一个本周目标</legend><div class="stack">' +
      Object.entries(goals).map(([id, goal]) => button("goal-" + id,
        `${goal.title}<small class="upgrade-detail">${goal.max ? "等位流失不超过" : "成功招待至少"} ${goal.target} ${goal.unit} · +${goal.reward} 金币</small>`)).join("") +
      '</div></fieldset>';
  }

  function shopControls() {
    const level = shopLevel(save);
    const target = shopLevels[level];
    const canBuy = !!save.bill && target && save.cash >= target.price;
    return '<div class="stack">' + (target ? button("level-up",
      `升级店铺至 ${level + 1} 级 · ${target.price} 金币<small class="upgrade-detail">增加 1 张餐桌 · ${level === 1 ? "解锁厨房" : target.decor}</small>`,
      "", !canBuy) : '<p class="muted">店铺已升至 10 级</p>') + button("level-guide", "查看店铺等级") +
      (save.bill ? Object.entries(upgrades).map(([id, item]) => {
        const locked = !!item.kitchen && level < 2;
        const label = save[id] ? item.name + " · 已完成" :
          `${item.name} · ${item.price} 金币<small class="upgrade-detail">${locked ? "2 级解锁厨房后可购买" : item.benefit}</small>`;
        return button(id, label, "", locked || save[id] || save.cash < item.price);
      }).join("") : "") + "</div>";
  }
  function forecastCard() {
    const forecast = forecasts[forecastFor(save)];
    const days = save.log.length % 7 + 1;
    return `<div class="forecast"><small>营业日历 · 第 ${Math.floor(save.log.length / 7) + 1} 周 · 第 ${days} 天</small>
      <strong>${forecast.title}</strong><p class="muted">${forecast.note}</p></div>`;
  }
  let menuPage = 1;
  let menuCategory = 0;
  let menuCategories = [];
  let menuTier;
  function renderMenuDishes() {
    const query = (get("menu-search")?.value ?? "").trim().toLowerCase();
    const category = menuCategories[menuCategory];
    const pageSize = {plain: 5, book: 6, counter: 8}[menuTier];
    const matches = dishes.map((dish, index) => ({dish, index})).filter(({dish, index}) =>
      availableDish(save, index) && (!category || dish.category === category) && dish.name.toLowerCase().includes(query));
    const pages = Math.max(1, Math.ceil(matches.length / pageSize));
    menuPage = Math.min(pages, Math.max(1, menuPage));
    get("menu-categories")?.querySelectorAll("button").forEach((tab, index) =>
      tab.setAttribute("aria-pressed", String(index === menuCategory)));
    get("menu-results").innerHTML = matches.slice((menuPage - 1) * pageSize, menuPage * pageSize).map(({dish, index}) =>
      button("special-" + index, `<img src="${dish.image}.webp" alt=""><span class="menu-dish-copy"><strong>${dish.name}</strong>
        <small><i class="menu-coin" aria-hidden="true">✦</i>${dish.price} 金币</small></span>${save.special === index ? '<span class="menu-check" title="今日招牌" aria-label="今日招牌">✓</span>' : ""}`)
        .replace("<button ", `<button aria-pressed="${save.special === index}" `)).join("") ||
      '<p class="menu-empty">没有符合条件的菜品。</p>';
    const navigation = get("menu-pages");
    navigation.hidden = pages === 1;
    const pageNumbers = Array.from({length: pages}, (_, index) => index + 1)
      .filter(page => page === 1 || page === pages || Math.abs(page - menuPage) <= 1);
    const jumps = pageNumbers.map((page, index) =>
      (index && page - pageNumbers[index - 1] > 1 ? '<span aria-hidden="true">…</span>' : "") +
      button("menu-page-" + page, String(page)).replace("<button ",
        `<button aria-label="第 ${page} 页"${page === menuPage ? ' aria-current="page"' : ""} `)).join("");
    navigation.innerHTML = pages === 1 ? "" :
      button("menu-page-" + (menuPage - 1), "上一页", "", menuPage === 1) +
      (menuTier === "counter" ? jumps : `<span>${menuPage} / ${pages}</span>`) +
      button("menu-page-" + (menuPage + 1), "下一页", "", menuPage === pages);
    get("menu-count").textContent = `${matches.length} 道菜 · 第 ${menuPage} / ${pages} 页`;
    const special = dishes[save.special];
    get("menu-special").textContent = `今日招牌 · ${special.name}`;
    get("menu-detail").textContent = `${features[save.special] ?? "探险菜谱"}。探险食材 · 沙枣 ${save.pantry.dates} 份 · 月砂柑橘 ${save.pantry.citrus} 份`;
  }
  function openMenu() {
    const level = shopLevel(save);
    menuTier = level === 1 ? "plain" : level >= 7 ? "counter" : "book";
    menuPage = 1;
    menuCategory = 0;
    menuCategories = ["", ...new Set(dishes.filter((dish, index) => availableDish(save, index))
      .map(dish => dish.category).filter(Boolean))];
    const categoryOrder = ["热菜", "汤粥", "甜品", "饮品"];
    menuCategories = ["", ...new Set([...categoryOrder.filter(category => menuCategories.includes(category)), ...menuCategories.slice(1)])];
    menuDialog.dataset.tier = menuTier;
    menuDialog.innerHTML = `<h2 id="menu-title">今日菜单</h2>
      <p class="menu-instruction">选一道今日招牌，再开始营业。</p>
      ${menuTier === "counter" ? '<input id="menu-search" type="search" aria-label="搜索菜名" placeholder="搜索菜名" autocomplete="off">' : ""}
      <div class="menu-catalog">
        ${menuTier !== "plain" ? `<nav id="menu-categories" aria-label="菜品分类">${menuCategories.map((category, index) =>
          button("menu-category-" + index, category || "全部")).join("")}</nav>` : ""}
        <div id="menu-results" class="menu-select"></div>
      </div>
      <p id="menu-count" role="status"></p>
      <nav id="menu-pages" aria-label="菜单翻页"></nav>
      <details class="menu-details"><summary id="menu-special"></summary><p id="menu-detail"></p></details>
      ${button("menu-close", "返回餐厅", "menu-return")}`;
    renderMenuDishes();
    get("menu-search")?.addEventListener("input", () => {
      menuPage = 1;
      renderMenuDishes();
    });
    if (!menuDialog.open) menuDialog.showModal();
  }
  function openPanel(title, body, close = "返回餐厅") {
    dialog.innerHTML = `<div class="section-head"><h2>${title}</h2></div>` + body +
      button("close", close, "wide");
    if (!dialog.open) dialog.showModal();
  }
  const settlement = get("settlement");
  function nightLabel() {
    return save.expedition ? "继续沙漠远征" :
      save.lastNight?.day === save.day ? "查看远征结算" : "夜间探索";
  }
  function showSettlement() {
    const bill = save.bill;
    if (!bill) return;
    const ids = bill.scenes?.length ? bill.scenes : bill.event ? ["referral"] : [];
    const eventCards = ids.filter(id => Object.hasOwn(stories, id)).map(id => {
      const story = stories[id];
      return `<article class="ledger-event"><header><img src="actor-${story.cast.at(-1)}.webp" alt="">
        <div><small>打烊事件</small><h3>${story.title}</h3></div></header>
        <div class="story-lines">${story.lines.map(([who,line]) => `<p><strong>${who}</strong>　${line}</p>`).join("")}</div></article>`;
    }).join("") + miaVisitCard(bill.miaVisit) + (bill.regularEvent && !bill.miaVisit ?
      '<article class="ledger-event"><header><img src="guest-mia.webp" alt=""><div><small>熟客事件</small><h3>今天有座吗？</h3></div></header><p>米娅又来了。她进门之前，先往隔壁看了一眼。</p></article>' : "");
    const stats = [["营业收入", bill.income, `完成 ${bill.served} 单`],
      ["经营成本", -(bill.ingredients + dailyCost), `食材 ${bill.ingredients} · 开店 ${dailyCost}`]];
    if (bill.reward) stats.push(["每周目标奖励", bill.reward, ""]);
    settlement.innerHTML = `<header class="ledger-title"><span>第 ${save.day} 天 · 16:30</span>
      <h2 id="settlement-title">打烊结算</h2>${button("settlement-close", "返回大厅", "ledger-close")}</header>
      <div class="ledger-content">${stats.map(([label, value, note]) =>
      `<div class="ledger-line"><span><b>${label}</b> <small>${note}</small></span><strong class="${value < 0 ? "loss" : ""}">${signed(value)}</strong></div>`).join("")}
      <div class="ledger-total ${bill.profit < 0 ? "loss" : ""}"><strong>当日净收益</strong><b>${signed(bill.profit)} <small>金币</small></b></div>
      ${eventCards}<details class="ledger-more"><summary>营业明细 · 流失 ${bill.lost} 位</summary>${billDetails(bill)}</details></div>
      <footer class="ledger-actions">${button("shop-panel", "店铺升级")}
      ${button("night-open", nightLabel(), "night-entry")}
      ${button("next", "下一天", "primary", !!save.expedition)}</footer>`;
    if (!settlement.open) settlement.showModal();
  }
  function renderTools() {
    const tools = get("desk-tools");
    tools.hidden = !!shift;
    if (shift) return;
    const tool = (action, icon, label, title) =>
      button(action, `<span class="desk-icon ${icon}" aria-hidden="true"></span>${label}`)
        .replace("<button ", `<button aria-label="${label}（${title}）" title="${title}" `);
    const shop = tool("shop-panel", "upgrade-icon", "升级", "店铺升级");
    const records = tool("records-panel", "records-icon", "记录", "经营记录");
    tools.innerHTML = (save.bill ? "" : tool("menu-panel", "menu-icon", "菜单", "今日菜单") +
      tool("calendar-panel", "calendar-icon", "日历", "营业日历")) + shop + records;
  }
  function renderControls() {
    panel.dataset.phase = shift ? "open" : save.bill ? "closed" : "prep";
    renderTools();
    if (shift) {
      panel.innerHTML = '<div class="summary muted"><span id="served"></span><span id="queue"></span><span id="lost"></span></div>' +
        '<div id="assist-controls" class="assist-controls"></div>' + button("pause", '<span class="pause-icon" aria-hidden="true"></span>暂停', "pause-shift");
      return;
    }
    if (save.bill) {
      panel.innerHTML = button("bill-details", "打烊结算", "primary") +
        button("night-open", nightLabel(), "night-entry") +
        button("next", "下一天", "", !!save.expedition);
      return;
    }
    const forecast = forecasts[forecastFor(save)];
    panel.innerHTML = '<p class="shift-label">☀ 营业准备</p>' +
      `<h2 class="shift-title">班次配置</h2><p class="shift-forecast">${forecast.title}</p><div class="shift-roster">` +
      save.roster.map((id, i) => `<div class="staff shift-card"><span class="role-label">${roles[i]}</span>${portrait(id)}
        <strong>${staff[id].name}</strong>${button("slot-" + i, "换人").replace("<button ", `<button aria-label="更换${roles[i]}员工" `)}</div>`).join("") +
      `</div><p id="shift-plan" class="shift-plan">${shiftPlan(save)}</p>` + button("open", "开始营业", "primary wide opening-button");
  }
  function updateView() {
    const level = shopLevel(save);
    const courtyardOpen = view === "exterior";
    get("room").hidden = view !== "interior";
    const preparing = !shift && !save.bill;
    get("room").closest(".floor").classList.toggle("opening-scene", preparing && view === "interior");
    const hall = level >= 2 ? "hall-expanded" : "cafe";
    const sunrise = usesSunriseHall();
    get("room").closest("main").classList.toggle("sunrise-hall", sunrise);
    const roomSrc = sunrise ? "hall-sunrise.webp" : hall + (preparing ? "-morning" : "") + ".webp";
    if (get("room").getAttribute("src") !== roomSrc) get("room").src = roomSrc;
    get("kitchen").hidden = view !== "kitchen";
    get("stage").hidden = courtyardOpen;
    const courtyard = get("courtyard");
    courtyard.hidden = !courtyardOpen;
    get("outside-stage").hidden = !courtyardOpen;
    get("view-kitchen").hidden = level < 2;
    for (const [name, id] of Object.entries(scenes)) get(id).setAttribute("aria-pressed", String(view === name));
    if (!courtyardOpen) return;
    const scenery = save.bench ? "courtyard-bench.webp" : "courtyard.webp";
    if (courtyard.getAttribute("src") !== scenery) courtyard.src = scenery;
    courtyard.alt = save.bench ? "餐厅外的星灯庭院，树下摆着已安装的长凳" : "餐厅外的星灯庭院，树下留着空地";
    const queue = shift?.queue ?? [];
    get("outside-queue").classList.toggle("by-bench", !!save.bench);
    get("outside-queue").innerHTML = queue.length ? `<div class="outside-guests">${queue.slice(0, 3).map(guest =>
      `<img src="guest-${guest.named ? "mia" : guestFaces[guest.type]}.webp" alt="${guest.named ? "米娅" : guests[guest.type].title}">`).join("")}</div>
      <p>店外等位 · ${queue.length} 位</p>` : (shift ? '<p>目前无人等位</p>' : "");
  }
  function update() {
    const active = shift && shift.clock < duration;
    get("stats").innerHTML = `<span class="gold-badge"><i class="gold-coin" aria-hidden="true">✦</i>${save.cash.toLocaleString("zh-CN")} 金币</span>
      <span class="day-badge"><i aria-hidden="true"></i>第 ${save.day} 天</span><span class="level-badge">店铺 ${shopLevel(save)} 级</span>` +
      (shift ? `<span class="time">${active ? Math.max(0, duration - shift.clock) + " 秒" : "处理最后几单"}</span>` : "");
    get("phase").textContent = shift ? paused ? "营业暂停" : active ? "营业中" : "停止进客" : save.bill ? "16:30 · 已打烊" : "准备营业";
    get("capacity").textContent = (tableCount(save)) + " 张桌 · " + (save.stove ? "双眼炉" : "单眼炉");
    const tables = shift?.tables ?? Array.from({length: tableCount(save)}, () => ({}));
    updateView();
    updateStage(tables);
    get("notice").textContent = storageIssue ? "浏览器未能保存，刷新可能丢失进度。" : shift?.notice ||
      (save.bill ? "添置的桌椅和炉灶会在下一天投入使用。" : shift ? "" : "今日菜单已备好。");
    get("hall-orders").hidden = !shift;
    if (!shift) return;
    const options = assistOptions(shift);
    const canAct = !paused && shift.assists > 0;
    const controls = get("assist-controls");
    const frontButton = controls.querySelector("button");
    if (shift.forecast === "rush") {
      if (!frontButton) controls.innerHTML = '<p><strong>营业帮忙</strong> <span id="assists-left"></span></p>' +
        button("assist-front", "去前台帮忙") + '<small id="assist-hint"></small>';
      get("assists-left").textContent = `剩 ${shift.assists} / 2 次`;
      controls.querySelector("button").disabled = !canAct || options.front === undefined;
      get("assist-hint").textContent = paused ? "继续营业后可帮忙。" : "有空桌但前台来不及时可领位。送餐、改点指令会出现在对应订单上。";
    }
    get("queue").textContent = `排队 ${shift.queue.length} 位`;
    get("served").textContent = `已完成 ${shift.served} 单`;
    get("lost").textContent = `流失 ${shift.lost} 位`;
    const orders = shift.tables.map((table, index) => ({table, index})).filter(({table}) =>
      stages[table.stage] && table.stage !== "eating");
    const orderList = get("hall-order-list");
    get("hall-order-title").textContent = `订单 · ${orders.length}`;
    const scrollTop = orderList.scrollTop;
    orderList.innerHTML = orders.map(({table, index}) => {
      const dish = dishes[table.dish];
      const status = table.stage === "serving" && table.pickupUntil > shift.clock ? "取餐中" :
        table.stage === "ready" && view === "kitchen" ? (pickupPoint(table) === "cold" ? "冷餐点待取" :
          save.warmer ? "保温台待取" : "热菜待取") : stages[table.stage];
      const timedWork = ["prepping", "cooking", "serving"].includes(table.stage);
      const end = timedWork ? table.until : table.deadline;
      const start = timedWork ? table.stageFrom : table.seatedAt;
      const seconds = Math.max(0, end - shift.clock);
      const fraction = Math.min(1, seconds / Math.max(1, end - start));
      const remaining = seconds >= 60 ? `${Math.floor(seconds / 60)} 分 ${String(seconds % 60).padStart(2, "0")} 秒` : `${seconds} 秒`;
      return `<div class="ticket hall-ticket"><span class="ticket-table">${index + 1} 号桌</span><img src="${dish.image}.webp" alt="">
        <div class="ticket-info"><strong>${dish.name}</strong><small>${status} · ${remaining}</small>
        <progress class="${seconds <= 4 && !timedWork ? "urgent" : fraction < .65 ? "low" : ""}" max="1" value="${fraction}"
          aria-label="${index + 1} 桌${status}剩余时间"></progress></div>
        ${canAct && readyForPickup(table, shift.clock) && options.server !== undefined ? button("assist-send-" + index, "帮送这单") : ""}
        ${canAct && canOfferDessert(table, shift.clock) ? button("assist-dessert-" + index, "问问能不能换布丁") : ""}</div>`;
    }).join("") || '<p class="muted empty">暂无待处理订单</p>';
    orderList.scrollTop = scrollTop;
  }

  function redraw() {
    renderControls();
    update();
    if (settlement.open) showSettlement();
  }
  function tick() {
    if (!shift || paused) return;
    if (advance(shift, save)) {
      save = closeShift(shift, save);
      shift = null;
      view = "interior";
      persist();
      redraw();
      showSettlement();
      return;
    }
    update();
  }
  function showChoices() {
    dialog.innerHTML = `<h2>${roles[slot]}换人</h2><p class="muted">点击头像行，选择要交换的员工。</p><div class="choices">${Object.keys(staff).map(id =>
      button("pick-" + id, portrait(id) + `<span>${staff[id].name}<br><small>擅长${roles[staff[id].role]} · 当前${roles[save.roster.indexOf(id)]}</small></span>`,
        selected === id ? "primary" : "", save.roster[slot] === id)).join("")}</div>
      <div class="actions">${button("close", "取消")}${button("swap", "确认交换", "primary", !selected)}</div>`;
    if (!dialog.open) dialog.showModal();
  }
  document.addEventListener("click", event => {
    const control = event.target.closest("button[data-action]");
    if (!control || control.disabled) return;
    const action = control.dataset.action;
    if (action.startsWith("night-")) {
      handleNight(action.slice(6));
      return;
    }
    if (action === "menu-panel" && !shift && !save.bill) {
      openMenu();
    } else if (action === "calendar-panel" && !shift && !save.bill) {
      openPanel("营业日历", forecastCard() + goalPanel());
    } else if (action === "shop-panel" && !shift) {
      openPanel("店铺升级", shopControls());
    } else if (action === "records-panel" && !shift) {
      const report = weeklyReport(save.log);
      const unlocked = save.unlocked || save.regularEvent || save.scenes.length || save.miaVisits.length;
      openPanel("经营记录", '<div class="stack">' +
        button("weekly", report ? "翻阅经营周报" : "周报 · 营业满一周解锁", "", !report) +
        button("collection", unlocked ? "查看事件图鉴" : "图鉴 · 遇到事件后解锁", "", !unlocked) + "</div>");
    } else if (action === "bill-details" && save.bill) {
      showSettlement();
    } else if (action === "settlement-close") {
      settlement.close();
    } else if (Object.values(scenes).includes(action)) {
      if (action === "view-kitchen" && shopLevel(save) < 2) return;
      view = action.slice(5);
      update();
    } else if (action.startsWith("slot-")) {
      slot = Number(action.slice(5));
      selected = null;
      showChoices();
    } else if (action.startsWith("pick-")) {
      selected = action.slice(5);
      showChoices();
      dialog.querySelector('[data-action="swap"]').focus();
    } else if (action === "swap" && selected) {
      const oldSlot = save.roster.indexOf(selected);
      [save.roster[slot], save.roster[oldSlot]] = [save.roster[oldSlot], save.roster[slot]];
      dialog.close();
      persist();
      redraw();
    } else if (action === "close") {
      dialog.close();
    } else if (action === "menu-close") {
      menuDialog.close();
    } else if (action.startsWith("menu-category-") && menuDialog.open) {
      menuCategory = Number(action.slice(14));
      menuPage = 1;
      renderMenuDishes();
    } else if (action.startsWith("menu-page-") && menuDialog.open) {
      menuPage = Number(action.slice(10));
      renderMenuDishes();
      (menuDialog.querySelector('[aria-current="page"]') ?? get("menu-results").querySelector("button"))?.focus();
    } else if (action.startsWith("special-") && menuDialog.open && !shift && !save.bill) {
      const special = Number(action.slice(8));
      if (!availableDish(save, special)) return;
      save.special = special;
      get("shift-plan").textContent = shiftPlan(save);
      persist();
      renderMenuDishes();
      menuDialog.querySelector(`[data-action="${action}"]`).focus();
    } else if (action.startsWith("goal-") && !shift && !save.bill && !save.goal && Object.hasOwn(goals, action.slice(5))) {
      save = {...save, goal: action.slice(5)};
      persist();
      redraw();
      openPanel("营业日历", forecastCard() + goalPanel());
    } else if (action === "open" && !shift && !save.bill) {
      shift = openShift(save);
      paused = false;
      Object.values(actors).forEach(actor => { actor.recoverUntil = 0; actor.wasWorking = false; });
      advance(shift, save);
      redraw();
    } else if (action.startsWith("assist-") && shift && !paused) {
      const [, kind, slot] = action.split("-");
      if (assist(shift, save, kind, Number(slot))) update();
    } else if (action === "pause" && shift) {
      paused = !paused;
      control.innerHTML = paused ? '<span class="resume-icon" aria-hidden="true"></span>继续' :
        '<span class="pause-icon" aria-hidden="true"></span>暂停';
      update();
    } else if (action === "next" && save.bill && !save.expedition) {
      settlement.close();
      view = "interior";
      save = {...save, day: save.day + 1, bill: null};
      persist();
      redraw();
    } else if (action === "level-guide") {
      dialog.innerHTML = heading("店铺等级", "每升一级自动增加一张餐桌。升级在打烊结算时购买。") +
        `<ol class="week-days">${shopLevels.map((item, index) =>
          `<li><span>${index + 1} 级 · ${index + 2} 张桌 · ${item.decor}</span><strong>${index + 1 === shopLevel(save) ? "当前" :
            index + 1 < shopLevel(save) ? "已解锁" : item.price + " 金币"}</strong></li>`).join("")}</ol>` +
        button("close", "合上升级表", "primary wide");
      dialog.showModal();
    } else if (action === "level-up" && save.bill) {
      const level = shopLevel(save);
      const target = shopLevels[level];
      if (!target || save.cash < target.price) return;
      dialog.close();
      save = {...save, level: level + 1, cash: save.cash - target.price};
      view = level === 1 ? "kitchen" : "interior";
      persist();
      redraw();
      get("notice").textContent = `店铺升至 ${save.level} 级 · 新增 1 张餐桌${level === 1 ? " · 厨房已开放" : ""}`;
    } else if (Object.hasOwn(upgrades, action) && save.bill && !save[action] && save.cash >= upgrades[action].price &&
      (!upgrades[action].kitchen || shopLevel(save) >= 2)) {
      dialog.close();
      save = {...save, cash: save.cash - upgrades[action].price, [action]: true};
      persist();
      redraw();
      if (action === "bench") {
        view = "exterior";
        updateView();
        get("notice").textContent = "Silas：行，那我今天不用介绍隔壁了。";
        get("view-exterior").focus();
      } else if (upgrades[action].kitchen) {
        view = "kitchen";
        update();
      }
    } else if (action === "after-hours" && save.bill) {
      const ids = save.bill.scenes ?? (save.bill.event ? ["referral"] : []);
      if (ids.length === 1) showStory(ids[0]);
      else {
        dialog.innerHTML = heading("留下来聊聊", "16:30 · 打烊后") + sceneButtons(ids) + button("close", "返回", "wide");
        dialog.showModal();
      }
    } else if (action.startsWith("story-")) {
      const id = action.slice(6);
      if (save.scenes.includes(id) || (id === "referral" && save.unlocked)) showStory(id);
    } else if (action === "weekly") {
      const report = weeklyReport(save.log);
      if (!report) return;
      dialog.innerHTML = heading(`第 ${report.number} 周经营回顾`, `第 ${report.days[0].day} 天至第 ${report.days.at(-1).day} 天`) +
        `<div class="service-report"><p>一周净收益 · ${signed(report.profit)} 金币</p>
        <p>利润最高 · 第 ${report.best.day} 天（${signed(report.best.profit)} 金币）</p>
        <p>最常见的流失原因 · ${report.causes ? report.causes + "（各 " + report.lossCount + " 位）" : "没有客人流失"}</p>
        <p>回头客 · ${report.returns} 人次</p></div>
        ${report.goal ? `<div class="event"><strong>${goals[report.goal.id].title} · ${report.goal.reward ? "已达成" : "未达成"}</strong>
          <p>本周记录 ${report.goal.score} ${goals[report.goal.id].unit}${report.goal.reward ? ` · 奖励 +${report.goal.reward} 金币` : ""}</p>
          <p>${report.goal.reward ? goals[report.goal.id].comment : "Lucy：下一周，我们再试一次。"}</p></div>` : ""}
        <ol class="week-days">${report.days.map(day => `<li>第 ${day.day} 天 <strong>${signed(day.profit)} 金币</strong></li>`).join("")}</ol>` +
        button("close", "合上周报", "primary wide");
      dialog.showModal();
    } else if (action === "collection") {
      const ids = [...new Set([...(save.unlocked ? ["referral"] : []), ...save.scenes])];
      dialog.innerHTML = heading("事件图鉴", "已经看过或解锁的打烊故事") + sceneButtons(ids) + save.miaVisits.map(miaVisitCard).join("") +
        (save.regularEvent ? '<div class="event"><img src="guest-mia.webp" alt=""><strong>《今天有座吗？》</strong><br>米娅：今天有座，还是我直接去隔壁？</div>' : "") +
        button("close", "合上图鉴", "wide");
      dialog.showModal();
    }
  });
  redraw();
  if (save.bill && !save.expedition) showSettlement();
  setInterval(tick, 1000);
}
