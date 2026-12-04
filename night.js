"use strict";

const Night = (() => {
  const crew = {
    timmy: {name: "Timmy", hp: 48, talent: "寒冰控场"},
    silas: {name: "Silas", hp: 44, talent: "咒印封镇"},
    lauren: {name: "Lauren", hp: 46, talent: "护住队友"},
    lucy: {name: "Lucy", hp: 42, talent: "观察破绽"},
  };
  const recipes = {tart: "沙枣乳酪挞", sorbet: "月砂柑橘冰沙"};
  const desert = [
    ["风蚀入口", "fight", "砂螯蝎", 24, 7, "避开沙螯，先试试两人的配合。"],
    ["断碑坡", "fight", "石脊蜥", 30, 8, "石脊蜥会蓄力扑击。"],
    ["白盐河床", "fork"],
    ["沉沙门", "fight", "守门砂灵", 44, 10, "精英 · 留意蓄力回合。"],
    ["旧商路", "fork"],
    ["风井", "fight", "长尾石蝎", 47, 10, "风井深处有什么东西在活动。"],
    ["埋砂厨房", "fight", "陶土守卫", 53, 12, "精英 · 它身后压着半本食谱。"],
    ["背风营地", "camp"],
    ["裂砂桥", "fight", "裂砂虫", 64, 15, "过桥后要一路打到遗迹尽头。"],
    ["双廊", "fork"],
    ["月砂前庭", "fight", "月砂卫兵", 78, 18, "最后一道门前的精英。"],
    ["月砂遗迹", "fight", "月砂巨像", 105, 23, "守关 · 巨像的蓄力打击很重。"],
  ];
  const skills = {
    timmy: ["冰矛", "冰墙"], silas: ["刻印", "封镇"],
    lauren: ["突击", "掩护"], lucy: ["识破破绽", "预判"],
  };
  const enemyMoves = {
    scorpion: {name: "毒尾刺", style: "bolt", bonus: 5, target: "weak"},
    lizard: {name: "裂砂扑击", style: "lunge", bonus: 5},
    beetle: {name: "滚甲冲撞", style: "lunge", bonus: 4},
    spirit: {name: "砂旋弹", style: "bolt", bonus: 6},
    ceramic: {name: "陶拳重击", style: "smash", bonus: 6},
    worm: {name: "破土突袭", style: "lunge", bonus: 7, target: "weak"},
    ape: {name: "碎石飞掷", style: "bolt", bonus: 7},
    golem: {name: "月砂震地", style: "smash", bonus: 8},
  };
  const goods = {
    power: ["寒砂磨石", "本趟每次攻击 +3 伤害"],
    armor: ["遗迹护符", "本趟每次受击减免 4 点"],
    coin: ["旧商路金币", "获得 45 探索金币"],
    dates: ["一袋沙枣", "带回后可抵扣开店食材成本"],
    citrus: ["月砂柑橘", "深处的稀有食材，成功撤离方可带回"],
    tart: [recipes.tart, "菜谱 · 带回可加入招牌菜单"],
    sorbet: [recipes.sorbet, "菜谱 · 带回可加入招牌菜单"],
  };
  const forks = {
    2: [["抄近路 · 伏击", "fight", "沙地潜伏者", 37, 10], ["沿盐滩绕行 · 普通战", "fight", "盐壳甲虫", 33, 8]],
    4: [["循灯找商人", "shop"], ["直走 · 寻找战利品", "fight", "驿站砂兽", 43, 10]],
    9: [["穿过双廊 · 两只卫兵", "fight", "双廊卫兵", 43, 11, "", 2], ["绕石阶 · 一只重甲怪", "fight", "重甲砂猿", 71, 16]],
  };
  const packs = {
    tonic: [35, "药茶 · 全队恢复 16 生命"],
    whet: [45, "磨石 · 本趟攻击 +3"],
    amulet: [45, "护符 · 本趟每次受击减免 4"],
    calm: [25, "休息片刻 · Silas 负荷清零"],
  };
  const defaultRewards = ["power", "coin", "dates"];
  const route = {nodes: desert, forks, rewards: {
    3: ["armor", "coin", "dates"], 6: ["power", "coin", "tart"],
    8: ["armor", "coin", "citrus"], 10: ["power", "coin", "citrus"],
    11: ["sorbet", "coin", "citrus"],
  }};
  const restore = (run, amount) => {
    for (const unit of run.party) {
      if (unit.hp > 0) unit.hp = Math.min(crew[unit.id].hp, unit.hp + amount);
    }
  };
  function start(ids) {
    if (ids.length < 2 || ids.length > 3 || new Set(ids).size !== ids.length || ids.some(id => !Object.hasOwn(crew, id))) return null;
    return {index: -1, stage: "map", party: ids.map(id => ({id, hp: crew[id].hp})),
      power: 0, armor: 0, coins: 0, dates: 0, citrus: 0, recipes: [], strain: 0};
  }
  const node = run => route.nodes[run.index];
  function enter(run, map) {
    run.stage = map[1];
    if (run.stage === "shop") run.bought = [];
    if (run.stage !== "fight") return;
    run.enemies = Array.from({length: map[6] ?? 1}, (_, i) => ({name: map[6] ? map[2] + " " + (i + 1) : map[2], hp: map[3], max: map[3], damage: map[4]}));
    run.round = 1;
    run.acted = [];
    run.guard = 0;
    run.message = map[5] ?? "";
  }
  function intent(run, enemy) {
    const charged = run.round % 3 === 2;
    const move = charged ? enemyMoves[enemyArt[enemy.name.replace(/ \d+$/, "")]] : null;
    return {...(move ?? {name: "普攻", style: "lunge", bonus: 0}), damage: enemy.damage + (move?.bonus ?? 0)};
  }
  function canUse(run, id, skill, foe) {
    return skill === 0 || id !== "silas" || (!!foe.mark && run.strain < 4);
  }
  function autoAction(run, random = Math.random) {
    if (run.stage !== "fight") return null;
    const pick = items => items[Math.floor(random() * items.length)];
    const member = pick(run.party.filter(unit => unit.hp > 0 && !run.acted.includes(unit.id)));
    const target = pick(run.enemies.flatMap((enemy, i) => enemy.hp > 0 ? [i] : []));
    if (!member || target === undefined) return null;
    const skill = pick([0, 1].filter(index => canUse(run, member.id, index, run.enemies[target])));
    return `hit-${member.id}-${skill}-${target}`;
  }
  function attack(run, id, skill, target, motion) {
    const unit = run.party.find(p => p.id === id && p.hp > 0);
    const enemy = run.enemies[target];
    if (!unit || !enemy || enemy.hp <= 0 || run.acted.includes(id) || !canUse(run, id, skill, enemy)) return false;
    let damage;
    if (id === "timmy") {
      damage = skill ? 4 : 11;
      if (skill) run.guard += 8;
      else {
        enemy.frost = true;
        if (enemy.mark) {
          enemy.mark = false;
          enemy.stun = run.round % 3 === 2;
          damage += 5;
        }
      }
    } else if (id === "silas") {
      if (skill) {
        enemy.mark = false;
        run.strain++;
        enemy.stun ||= !!enemy.frost;
        damage = 16;
      } else {
        enemy.mark = true;
        damage = 10;
      }
    } else if (id === "lauren") {
      damage = skill ? 5 : 12;
      if (skill) run.guard += 10;
    } else {
      damage = skill ? 5 : 9;
      if (skill) enemy.frost = true;
    }
    damage += run.power + (enemy.exposed ? 6 : 0);
    enemy.exposed = id === "lucy" && !skill;
    enemy.hp = Math.max(0, enemy.hp - damage);
    if (motion) Object.assign(motion, {id, skill, target, damage, interrupted: !!enemy.stun, counters: []});
    run.message = crew[id].name + "使出「" + skills[id][skill] + "」，造成 " + damage + " 伤害" + (enemy.stun ? "，打断敌人的行动。" : "。");
    run.acted.push(id);
    if (run.enemies.every(item => !item.hp)) {
      run.stage = "loot";
      return true;
    }
    if (run.party.some(item => item.hp > 0 && !run.acted.includes(item.id))) return true;
    for (const foe of run.enemies.filter(item => item.hp > 0)) {
      if (foe.stun) {
        run.message += " " + foe.name + "被封住了。";
      } else {
        const living = run.party.filter(item => item.hp > 0);
        if (!living.length) break;
        const move = intent(run, foe);
        const victim = move.target === "weak" ? living.reduce((a, b) => a.hp <= b.hp ? a : b) :
          living[(run.round - 1) % living.length];
        const hit = Math.max(0, move.damage - (foe.frost ? 4 : 0) - run.armor);
        const blocked = Math.min(hit, run.guard);
        run.guard -= blocked;
        motion?.counters.push({enemy: run.enemies.indexOf(foe), victim: victim.id, style: move.style, damage: hit - blocked});
        victim.hp = Math.max(0, victim.hp - hit + blocked);
        run.message += " " + foe.name + "使出「" + move.name + "」，" + crew[victim.id].name + "受到 " + (hit - blocked) + " 伤害。";
      }
      foe.stun = false;
      foe.frost = false;
    }
    if (run.party.every(item => !item.hp)) return "败退";
    run.round++;
    run.guard = 0;
    run.acted = [];
    return true;
  }
  function act(run, action, motion) {
    if (run.stage === "map" && action === "advance" && run.index + 1 < route.nodes.length) {
      run.index++;
      enter(run, node(run));
    } else if (run.stage === "fork" && /^fork-[01]$/.test(action)) {
      enter(run, route.forks[run.index][Number(action.at(-1))]);
    } else if (run.stage === "fight" && /^hit-(timmy|silas|lauren|lucy)-[01]-[01]$/.test(action)) {
      const [, id, skill, target] = action.split("-");
      return attack(run, id, Number(skill), Number(target), motion);
    } else if (run.stage === "loot" && action.startsWith("loot-")) {
      const reward = action.slice(5);
      if (!(route.rewards[run.index] ?? defaultRewards).includes(reward)) return false;
      if (reward === "power") run.power += 3;
      else if (reward === "armor") run.armor += 4;
      else if (reward === "coin") run.coins += 45;
      else if (reward === "dates") run.dates += 3;
      else if (reward === "citrus") run.citrus += 2;
      else if (!run.recipes.includes(reward)) run.recipes.push(reward);
      if (run.index === route.nodes.length - 1) return "通关";
      run.stage = "map";
    } else if (run.stage === "shop" && action.startsWith("buy-")) {
      const item = action.slice(4);
      if (!Object.hasOwn(packs, item) || run.bought.includes(item) || run.coins < packs[item][0]) return false;
      run.coins -= packs[item][0];
      run.bought.push(item);
      if (item === "tonic") restore(run, 16);
      if (item === "whet") run.power += 3;
      if (item === "amulet") run.armor += 4;
      if (item === "calm") run.strain = 0;
    } else if (action === "continue" && ["shop", "camp"].includes(run.stage)) {
      if (run.stage === "camp") {
        restore(run, 12);
        run.strain = Math.max(0, run.strain - 2);
      }
      run.stage = "map";
    } else if (action === "retreat" && ["camp", "shop"].includes(run.stage)) {
      return "撤离";
    } else return false;
    return true;
  }
  function settle(run, outcome) {
    const failed = outcome === "败退";
    return {outcome, reached: run.index + 1, coins: failed ? Math.floor(run.coins / 3) : run.coins,
      dates: failed ? Math.floor(run.dates / 2) : run.dates, citrus: failed ? 0 : run.citrus,
      recipes: failed ? [] : run.recipes, lostRecipes: failed ? run.recipes : []};
  }
  const enemyArt = {
    "砂螯蝎": "scorpion", "石脊蜥": "lizard", "沙地潜伏者": "scorpion", "盐壳甲虫": "beetle",
    "守门砂灵": "spirit", "驿站砂兽": "lizard", "长尾石蝎": "scorpion", "陶土守卫": "ceramic",
    "裂砂虫": "worm", "双廊卫兵": "ceramic", "重甲砂猿": "ape", "月砂卫兵": "ceramic", "月砂巨像": "golem",
  };
  function battlefield(run, motion) {
    const formation = [...run.party].sort((a, b) => {
      const depth = {silas: 0, lucy: 1, lauren: 2, timmy: 3};
      return depth[a.id] - depth[b.id];
    });
    const fighterX = formation.length === 3 ? [8, 21, 34] : [14, 31];
    const enemyX = run.enemies.length === 1 ? [81] : [72, 88];
    const attacker = formation.findIndex(unit => unit.id === motion?.id);
    const from = fighterX[attacker] ?? 18;
    const to = enemyX[motion?.target] ?? 81;
    const kind = motion?.id === "timmy" ? (motion.skill ? "wall" : "ice") :
      motion?.id === "silas" ? "curse" : "strike";
    const charging = run.stage === "fight" && run.round % 3 === 2 &&
      run.enemies.some(enemy => enemy.hp && !enemy.stun);
    const characters = formation.map((unit, slot) => {
      const dressed = unit.id === "timmy" || unit.id === "silas";
      const attacking = motion?.id === unit.id;
      return `<div class="desert-fighter ${unit.id} ${unit.hp ? "" : "down"} ${attacking ? "attacking" : ""}"
        style="--position:${fighterX[slot]}%">
        <img class="desert-idle" src="${dressed ? "battle-" + unit.id + "-idle" : "actor-" + unit.id}.webp" alt="${crew[unit.id].name}">
        ${dressed ? `<img class="desert-cast" src="battle-${unit.id}-cast.webp" alt="">` : ""}
      </div>`;
    }).join("");
    const enemies = run.enemies.map((enemy, slot) => {
      const art = enemyArt[enemy.name.replace(/ \d+$/, "")] ?? "golem";
      return `<div class="desert-foe ${art} ${enemy.hp ? "" : "down"} ${slot === motion?.target ? "struck" : ""}"
          style="--position:${enemyX[slot]}%">
          <img src="battle-${art}.webp" alt=""><span>${enemy.name}</span>
      </div>`;
    }).join("");
    return `<figure class="desert-stage ${charging ? "charging" : ""}"
      style="--from:${from + 4}%;--to:${to}%" aria-label="沙漠战场">
      ${characters}${enemies}
      ${charging ? '<span class="desert-intent">蓄力重击</span>' : ''}
      ${motion ? `<i class="desert-projectile ${kind}" aria-hidden="true"></i>
        <i class="desert-impact ${kind}" aria-hidden="true"></i>
        <span class="desert-damage" aria-hidden="true">−${motion.damage}</span>` : ""}
      ${(motion?.counters ?? []).map(({enemy, victim, style, damage}, i) => {
        const victimX = fighterX[formation.findIndex(unit => unit.id === victim)];
        return `<i class="desert-return ${style}" style="--enemy-from:${enemyX[enemy]}%;--victim:${victimX}%;--beat:${420 + i * 140}ms" aria-hidden="true"></i>`;
      }).join("")}
      ${motion?.interrupted ? '<i class="desert-seal" aria-hidden="true"></i><span class="desert-interrupt">蓄力打断</span>' : ''}
      </figure>`;
  }
  function render(run, button, motion) {
    const action = (id, title, detail = "", disabled = false) => button("night-" + id,
      "<strong>" + title + "</strong>" + (detail ? "<small>" + detail + "</small>" : ""), "", disabled);
    const title = run.index < 0 ? "沙漠边缘" : node(run)[0];
    const header = `<div class="night-hero"><p>沙漠远征 · ${Math.max(0, run.index + 1)} / ${route.nodes.length}</p><h2>${title}</h2>
      <div class="night-counters"><span>◈ ${run.coins} 探索金币</span><span>沙枣 ${run.dates} · 柑橘 ${run.citrus}</span><span>攻击 +${run.power} · 减伤 ${run.armor}</span></div></div>
      <div class="night-trail" aria-label="远征地图">${route.nodes.map(([name], i) => `<span title="${name}" aria-label="${name}" class="${i === run.index ? "current" : i < run.index ? "visited" : ""}">${i + 1}</span>`).join("")}</div>
      <div class="night-party">${run.party.map(({id, hp}) => `<article><img src="${id}.webp" alt=""><div><strong>${crew[id].name}</strong><small>${hp} / ${crew[id].hp} 生命${id === "silas" ? " · 负荷 " + run.strain + "/4" : ""}</small></div><meter min="0" max="${crew[id].hp}" value="${hp}"></meter></article>`).join("")}</div>
      ${run.recipes.length ? '<p class="night-cargo">携带菜谱 · ' + run.recipes.map(id => recipes[id]).join("、") + "</p>" : ""}`;
    let body;
    if (run.stage === "map") {
      const next = route.nodes[run.index + 1];
      body = `<h3>前方 · ${next[0]}</h3><div class="night-actions">${action("advance", "进入" + next[0], next[5] ?? "")}</div>`;
    } else if (run.stage === "fork") {
      body = '<h3>选择去路</h3><div class="night-actions">' +
        route.forks[run.index].map((map, i) => action("fork-" + i, map[0], map[1] === "fight" ? map[2] + " · " + map[3] + " 生命" : "可购物，也可安全返程")).join("") + "</div>";
    } else if (run.stage === "fight") {
      body = `<h3>自动战斗 · 第 ${run.round} 回合</h3><p class="night-log" role="status">${run.message}</p>` +
        run.enemies.filter(enemy => enemy.hp).map(enemy => {
          const move = intent(run, enemy);
          return `<section class="night-enemy"><h4>${enemy.name} · ${enemy.hp} / ${enemy.max} 生命</h4>
          <p>${enemy.stun ? "行动已被打断" : "预告 · " + move.name + " · " + move.damage + " 伤害"}
          ${enemy.frost ? " · 结霜" : ""}${enemy.mark ? " · 已刻印" : ""}${run.guard ? " · 队伍护盾 " + run.guard : ""}</p></section>`;
        }).join("");
    } else if (run.stage === "loot") {
      body = '<h3>战利品 · 三选一</h3><div class="night-actions">' +
        (route.rewards[run.index] ?? defaultRewards).map(id => action("loot-" + id, ...goods[id])).join("") + "</div>";
    } else if (run.stage === "shop") {
      body = '<h3>驿站商人</h3><div class="night-actions">' +
        Object.entries(packs).map(([id, [cost, label]]) => action("buy-" + id, label,
          run.bought.includes(id) ? "已购买" : cost + " 探索金币", run.bought.includes(id) || run.coins < cost)).join("") +
        action("continue", "离开驿站，继续深入") + action("retreat", "带着战利品撤离") + "</div>";
    } else {
      body = '<h3>背风营地</h3><p>再往前是裂砂桥，直到守关前都没有安全撤离点。</p><div class="night-actions">' +
        action("continue", "休整后继续", "存活队员恢复 12 生命，Silas 负荷降低 2") +
        action("retreat", "带着战利品撤离") + "</div>";
    }
    return header + (["fight", "loot"].includes(run.stage) ? battlefield(run, motion) : "") +
      '<div class="night-body">' + body + "</div>";
  }
  return {crew, recipes, start, act, autoAction, render, settle};
})();
if (typeof module !== "undefined") module.exports = Night;
