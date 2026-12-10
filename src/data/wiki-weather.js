const WIKI_SHUNHUA_ORIGINAL = ORIGINAL_SKILL_TEXT.sk_jydm_5
  .split("\n")
  .find(line => line.startsWith("瞬华环境："));

const WIKI_WEATHER_ARTICLES = [
  {
    id: "weather-and-field",
    title: "天气与环境",
    summary: "天气和环境都是作用于全场的战斗元素，同类可以互相覆盖，天气与环境通常不能互相覆盖。",
    sections: [
      {
        title: "天气与环境的覆盖规则",
        paragraphs: [
          "天气之间可以互相覆盖，环境之间也可以互相覆盖。场上已经存在天气时，通常不能再召唤环境；已经存在环境时，通常也不能再召唤天气。少数技能可以强制改变场地。",
          "锁定天气或环境为无，可以清除原有的天气或环境。锁定本身没有场地效果，并且不能被其他天气或环境覆盖。"
        ]
      },
      {
        title: "天气的回合",
        paragraphs: [
          "天气按全场的回合数计算，召唤天气的当回合也计入持续时间。例如第 1 回合召唤持续 6 回合的天气，第 1 至第 6 回合生效，第 7 回合开始前结束。"
        ]
      }
    ],
    sourceKind: "designated-reference"
  },
  {
    id: "weather-sun",
    title: "暴晒",
    summary: "本作中，暴晒使普通火系增伤 50%、普通水系减伤 50%，神火与神水的对应幅度为 35%。",
    sections: [
      { title: "本作规则", paragraphs: [
        "火系技能的威力伤害提高 50%，神火系提高 35%；水系技能的威力伤害降低 50%，神水系降低 35%；电系技能的命中率降低 5 个百分点。"
      ] },
      { title: "页游资料差异", paragraphs: [
        "玩家指定的页游《天气》总表记载：普通火系增伤、普通水系减伤各 40%，神火系增伤、神水系减伤各 20%。本作沿用玩家已经确认的 50%／35% 规则，实际对战也按本作数值结算。"
      ] }
    ],
    sourceKind: "player-ruling-with-reference"
  },
  {
    id: "weather-rain",
    title: "阴雨",
    summary: "本作中，阴雨使普通水系增伤 40%、神水系增伤 20%，并削弱火系技能。",
    sections: [
      { title: "本作规则", paragraphs: [
        "水系技能的威力伤害提高 40%，神水系提高 20%；火系技能的威力伤害降低 40%，神火系降低 20%；电系技能的命中率提高 5 个百分点。"
      ] },
      { title: "页游资料差异", paragraphs: [
        "玩家指定的页游《天气》总表把普通水系增伤记为 30%，阴雨分条则记为 40%。本作采用 40%，其余四项数值与总表一致。"
      ] }
    ],
    sourceKind: "player-ruling-with-reference"
  },
  {
    id: "weather-sand",
    title: "沙暴",
    summary: "沙暴是玩家确认保留的本作自创天气，会在双方行动前伤害部分在场宠物。",
    sections: [{ title: "本作规则", paragraphs: [
      "每回合双方行动前，非土系、机械系、石系的在场宠物受到自身基础最大精力 1/16 的固定伤害，结果向下取整。主属性或副属性属于上述任一属系，即可免受沙暴伤害。"
    ] }],
    sourceKind: "player-ruling"
  },
  {
    id: "weather-hail",
    title: "冰雹",
    summary: "冰雹增强冰系技能，并小幅提高冰冻的成功率。",
    sections: [{ title: "天气效果", paragraphs: [
      "冰系技能的威力伤害提高 50%，技能造成冰冻的概率小幅提高。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "weather-thunderstorm",
    title: "雷暴",
    summary: "雷暴增强电系技能，并使部分非电系宠物在行动时损失 PP。",
    sections: [{ title: "天气效果", paragraphs: [
      "电系技能的威力伤害提高 35%。非电系宠物行动时，如果不免疫麻醉，全部技能各损失 1 PP。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "weather-gale",
    title: "疾风",
    summary: "疾风使翼系宠物在技能速度相同时优先行动，并增强翼系宠物先手造成的伤害。",
    sections: [
      { title: "本作已实现的效果", paragraphs: [
        "双方技能的速度值相同时，只有一方带翼属性时由该方优先出招，主属性和副属性均可触发；双方都带翼属性时，仍按通常规则比较宠物速度。翼系宠物实际先手出招时，该次主动技能造成的威力伤害和固定伤害提高 15%。"
      ] },
      { title: "仍待确定的规格", paragraphs: [
        "疾风的行动顺序与先动增伤已经确定，无需再次裁定。目前尚无内置技能召唤疾风；哪些技能能够召唤、默认持续几回合仍待确定。技能原文另有疾风联动时，按该技能原文处理。"
      ] }
    ],
    sourceKind: "player-ruling-with-reference"
  },
  {
    id: "weather-holy-light",
    title: "圣光",
    summary: "圣光增强光系技能，保护光系宠物，并使双方获得异常免疫。",
    sections: [{ title: "天气效果", paragraphs: [
      "光系技能的威力伤害提高 100%；光系宠物受到的非神系威力伤害降低 50%；场上双方不会进入异常状态。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "weather-blood-moon",
    title: "血月",
    summary: "血月增强恶魔系技能，并使恶魔系宠物每回合回复精力。",
    sections: [{ title: "天气效果", paragraphs: [
      "恶魔系技能的威力伤害提高 35%；恶魔系宠物每回合回复 80 点精力。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "weather-mist",
    title: "迷雾",
    summary: "迷雾提高幽灵系技能的速度值，并可能使场上宠物陷入混乱。",
    sections: [{ title: "天气效果", paragraphs: [
      "幽灵系技能的速度值加 1；场上双方每回合各有 80% 的概率进入混乱状态。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "weather-meteor",
    title: "陨石",
    summary: "陨石增强石系技能，并减少石系宠物受到的物理伤害。",
    sections: [{ title: "天气效果", paragraphs: [
      "石系技能的威力伤害提高 50%；石系宠物受到的物理伤害降低 50%。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "weather-nebula",
    title: "星云",
    summary: "星云反转非神系之间的克制与抵抗关系。",
    sections: [{ title: "天气效果", paragraphs: [
      "伤害结算时，克制与抵抗关系互相反转。神系技能和神系宠物不受这项反转影响。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "weather-dawn",
    title: "曙光",
    summary: "曙光使非光系宠物在行动后清除自身的正负面强化。",
    sections: [{ title: "天气效果", paragraphs: [
      "非光系宠物每次行动后，自身的强化等级恢复为 0。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "field-dark-city",
    title: "暗黑城",
    summary: "暗黑城减少恶魔系宠物受到的威力伤害。",
    sections: [{ title: "环境效果", paragraphs: ["恶魔系宠物受到的威力伤害降低 25%。"] }],
    sourceKind: "designated-reference"
  },
  {
    id: "field-dream",
    title: "梦境",
    summary: "梦境反转通常的行动顺序，使原本较慢的一方先行动。",
    sections: [{ title: "环境效果", paragraphs: ["反转正常行动顺序。"] }],
    sourceKind: "designated-reference"
  },
  {
    id: "field-fertile-soil",
    title: "沃土",
    summary: "沃土提高土系宠物的双防，并降低水、草、冰系宠物的速度。",
    sections: [{ title: "环境效果", paragraphs: [
      "土系宠物的防御和魔抗能力值提高 30%；水系、草系、冰系宠物的速度能力值降低 30%。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "field-miasma",
    title: "瘴气",
    summary: "瘴气增强毒系宠物对中毒目标的技能，并削弱非毒系宠物的治疗。",
    sections: [{ title: "环境效果", paragraphs: [
      "毒系宠物攻击处于中毒或剧毒状态的目标时，技能威力提高 35%；非毒系宠物获得的精力治疗量降低 50%。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "field-transcendence",
    title: "化境",
    summary: "化境减少武系宠物受到的威力伤害，并使武系宠物攻击时不受目标闪避强化影响。",
    sections: [{ title: "环境效果", paragraphs: [
      "武系宠物受到的威力伤害降低 25%；武系宠物攻击时，不受目标闪避强化等级影响。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "field-dragon-array",
    title: "龙阵",
    summary: "龙阵使攻击龙系宠物的威力技能损失 PP。",
    sections: [{ title: "环境效果", paragraphs: [
      "龙系宠物每回合首次受到威力伤害时，对手本次使用的威力技能损失 1 PP；如果攻击者不是龙系，其余威力技能也各损失 1 PP。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "field-maze",
    title: "迷宫",
    summary: "迷宫减少虫系宠物受到的魔法伤害，并在每回合伤害非虫系宠物。",
    sections: [{ title: "环境效果", paragraphs: [
      "虫系宠物受到的魔法伤害降低 50%；非虫系宠物每回合受到 80 点伤害。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "field-iron-wall",
    title: "铁壁",
    summary: "铁壁减少机械系宠物受到的克制伤害，同时降低机械系宠物的速度。",
    sections: [{ title: "环境效果", paragraphs: [
      "机械系宠物受到的克制伤害降低 50%，速度能力值降低 50%。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "field-fragrance",
    title: "芬芳",
    summary: "芬芳保护草系与神草系宠物，并使它们每回合回复精力。",
    sections: [{ title: "环境效果", paragraphs: [
      "草系宠物受到的威力伤害降低 50%，每回合回复自身 15% 精力；神草系宠物受到的威力伤害降低 35%，每回合回复自身 10% 精力。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "field-mirage",
    title: "海市蜃楼",
    summary: "海市蜃楼使场上宠物每回合进入睡眠，并根据属系回复或扣除精力。",
    sections: [{ title: "环境效果", paragraphs: [
      "场上双方每回合进入睡眠，已有控制状态时不会被覆盖。神水系宠物每回合回复 50 点精力，其他宠物每回合受到 50 点伤害。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "field-warzone",
    title: "风林火山",
    summary: "风林火山会在攻击命中后追加固伤，并削弱低精力宠物的 PP 回复。",
    sections: [{ title: "环境效果", paragraphs: [
      "攻击非神火系宠物时，追加目标已损精力 20% 的固定伤害；攻击神火系宠物时，追加比例为 15%。",
      "非神火系宠物的精力低于 50% 时，PP 回复效果减半；神火系宠物的精力低于 40% 时减半。减半后的 PP 回复量向下取整。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "field-paradise",
    title: "乐园",
    summary: "乐园提高萌系宠物的精力回复，并使萌系威力技能不再被抵抗。",
    sections: [{ title: "环境效果", paragraphs: [
      "萌系宠物的精力回复效果固定为 125%；萌系技能造成的威力伤害不会被抵抗。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "field-shunhua",
    title: "瞬华",
    summary: "瞬华是极影迪莫原文中新增的环境。",
    sections: [{ title: "玩家原文", paragraphs: [WIKI_SHUNHUA_ORIGINAL] }],
    annotateTerms: true,
    sourceKind: "player-txt"
  }
];

const WIKI_WEATHER_DIRECTORY = [
  { label: "总览", articleId: "weather-and-field" },
  {
    label: "天气",
    children: [
      ["暴晒", "weather-sun"], ["阴雨", "weather-rain"], ["沙暴（本作自创）", "weather-sand"],
      ["冰雹", "weather-hail"],
      ["雷暴", "weather-thunderstorm"], ["疾风", "weather-gale"], ["圣光", "weather-holy-light"],
      ["血月", "weather-blood-moon"], ["迷雾", "weather-mist"], ["陨石", "weather-meteor"],
      ["星云", "weather-nebula"], ["曙光", "weather-dawn"]
    ].map(([label, articleId]) => ({ label, articleId }))
  },
  {
    label: "环境",
    children: [
      ["暗黑城", "field-dark-city"], ["梦境", "field-dream"], ["沃土", "field-fertile-soil"],
      ["瘴气", "field-miasma"], ["化境", "field-transcendence"], ["龙阵", "field-dragon-array"],
      ["迷宫", "field-maze"], ["铁壁", "field-iron-wall"], ["芬芳", "field-fragrance"],
      ["海市蜃楼", "field-mirage"], ["风林火山", "field-warzone"], ["乐园", "field-paradise"],
      ["瞬华（玩家新增）", "field-shunhua"]
    ].map(([label, articleId]) => ({ label, articleId }))
  }
];
