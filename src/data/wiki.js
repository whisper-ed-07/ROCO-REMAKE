const WIKI_BASIC_ARTICLES = [
  {
    id: "pp-commit",
    title: "选招与技能的 PP",
    summary: "选定技能时就会消耗 PP。即使对手先出招，把这招剩下的 PP 删到 0，你仍能按原计划使出这招。",
    sections: [
      {
        title: "选定技能时消耗 PP",
        paragraphs: [
          "只要技能还有 PP 且未被封禁，就可以选用。选定一招通常消耗 1 PP，即使这招的 PP 不受常规删除影响也一样。所有技能的 PP 都耗尽后，必须先回复 PP 才能再次出招。"
        ]
      },
      {
        title: "出招受阻与未命中",
        paragraphs: [
          "轮到宠物行动时，使用者和目标都要在场，使用者能行动，技能也没有被封禁，才能出招。如果宠物在出招前被冰冻或驱逐，或者技能没有命中，已经消耗的 PP 都不会返还。"
        ]
      }
    ]
  },
  {
    id: "switch-turn",
    title: "主动换宠",
    summary: "主动换宠的先手值固定为 8，换宠先手时，对手随后使用的技能会以新上场的宠物为目标。",
    sections: [
      {
        title: "换宠的先后顺序",
        paragraphs: [
          "主动换宠占用本回合的一次行动，无需消耗技能 PP。换宠的速度值为 8。对手技能也是 8 速时，再比较换宠前双方宠物的速度能力值。疾风和梦境会按各自的场地规则改变行动顺序。"
        ]
      },
      {
        title: "换宠受阻与阵亡补位",
        paragraphs: [
          "技能原文明确写明无法换宠或限制换宠时，宠物不能主动离场。已经选定换宠后，如果离场前受到这类限制，本次换宠失败，原宠物继续留在场上。",
          "宠物成功换下时，七项正负强化等级全部恢复为 0。若原宠物在换出前阵亡，则由队伍中顺位最靠前的存活后备自动替补。"
        ]
      }
    ],
    sourceKind: "player-ruling"
  },
  {
    id: "turn-order",
    title: "回合与行动顺序",
    summary: "行动顺序先比较技能速度，技能速度相同时再比较宠物速度。",
    sections: [
      {
        title: "技能效果与天气的回合",
        paragraphs: [
          "一般把同一只宠物两次出招之间的过程视为该宠物的一回合。天气是全场效果，按战斗中的全场回合数计算，召唤天气的当回合也计入持续时间。"
        ]
      },
      {
        title: "先比技能速度，再比宠物速度",
        paragraphs: [
          "双方选定行动后，先比较技能速度，速度值较高的技能先出手。技能速度相同时，再比较双方宠物的速度能力值，速度较高的宠物先出手。",
          "技能速度以 8 为基准。8 速称为平速，主动换宠也是 8 速。9 速称为先手 +1，6 速称为后手 −2。"
        ]
      },
      {
        title: "会改变行动顺序的场地",
        paragraphs: [
          "迷雾使幽灵系技能的速度值加 1。疾风中，技能速度相同时翼系宠物优先出手。梦境会反转正常行动顺序。具体效果以对应天气或环境条目为准。"
        ]
      }
    ],
    sourceKind: "designated-reference"
  },
  {
    id: "battle-flow",
    title: "选招倒计时与跳过回合",
    summary: "宠物能行动时有 20 秒选招。宠物受控时，游戏会留出时间显示双方的状态和对手的行动。",
    sections: [
      {
        title: "超时自动选招",
        paragraphs: [
          "打开换宠面板时，选招倒计时仍在继续。时间用尽时，游戏会从还有 PP 且未被封禁的技能中等概率选一招，并按正常选招规则消耗 PP。若没有可用技能，本回合就不出招。超时不会自动换宠。"
        ]
      },
      {
        title: "宠物无法行动时",
        paragraphs: [
          "冰冻、睡眠、沉睡和恐惧期间无法出招或主动换宠。游戏先显示受控原因，对手行动结束后，战报会停留片刻，再自动进入下一回合。如果双方都无法行动，也会显示这一回合的结果。宠物恢复行动后，下一次选招重新获得 20 秒。"
        ]
      },
      {
        title: "没有可用技能时的选择",
        paragraphs: [
          "宠物能行动却没有可用技能时，可点击「跳过本回合」，也可在允许换宠时换上队友。即使双方都没有出招，天气持续回合照常减少，烧伤等异常状态也会照常造成伤害。",
          "回合结算后，如果双方各只剩最后一只宠物、所有技能 PP 都耗尽，而且没有能继续改变局面的效果，本局判为平局。正式对战没有固定回合上限。"
        ]
      }
    ]
  },
  {
    id: "switch-forced",
    title: "驱逐、阵亡与替补",
    summary: "驱逐会随机换上存活后备，阵亡则按队伍顺序自动补位，两种换入都会触发入场效果。",
    sections: [
      {
        title: "驱逐（强制换宠）",
        paragraphs: [
          "部分技能或血脉会迫使在场宠物离场，再从该队存活的后备中随机换上一只。若原宠物在行动前被驱逐，它本回合已选定的行动会取消。换上的宠物按自身规则触发入场效果。",
          "目标免疫驱逐或没有存活后备时，驱逐失败，目标留在场上。"
        ]
      },
      {
        title: "阵亡与替补",
        paragraphs: [
          "在场宠物受到致死伤害时，先按该宠物技能或血脉的条件处理保命效果。确认阵亡后，队伍中顺位最靠前的存活后备自动补位并触发入场效果。没有存活后备的一方战败。"
        ]
      }
    ]
  },
  {
    id: "skill-continuations",
    title: "连续招式与打断",
    summary: "连续招式发动后，同一只宠物在指定回合使用其他技能，才能触发那一回合的效果。错过的效果不会顺延。",
    sections: [
      {
        title: "后续段的触发时点与目标",
        paragraphs: [
          "封灵千噬、创世之能、化念作刃和轻风散魂的三回合连招都会在发动时触发第一段。后续回合需要同一只宠物使用其他技能，才能触发当回合的效果，这就叫「带出」。例如封灵千噬第 2 回合没有出招，第 3 回合用其他技能时只会带出第 3 段。",
          "需要选择对手的后续段会寻找当时在场的对手。已加在原目标身上的持续效果依照该技能的规定计算。"
        ]
      },
      {
        title: "清翎覆尘的打断范围",
        paragraphs: [
          "清羽处于清念形态且至少有 3 层清风之念时，清翎覆尘可以打断对手尚未带出的连续招式。清念沉脉与极影光幕等独立计时的效果仍按原定回合数推进。"
        ]
      }
    ]
  }
];

const WIKI_ELEMENT_GROUPS = [
  { id: "weather", title: "天气与环境", articles: WIKI_WEATHER_ARTICLES, directory: WIKI_WEATHER_DIRECTORY },
  { id: "statuses", title: "异常状态", articles: WIKI_STATUS_ARTICLES },
  { id: "stages", title: "强化项目", articles: WIKI_STAGE_ARTICLES }
];

const WIKI_GROUPS = [
  { id: "pets", title: "宠物资料", articles: WIKI_PET_ARTICLES, directory: WIKI_PET_DIRECTORY },
  { id: "basics", title: "战斗基础", articles: WIKI_BASIC_ARTICLES },
  ...WIKI_ELEMENT_GROUPS,
  { id: "battle", title: "伤害与资源", articles: WIKI_BATTLE_ARTICLES }
];

const WIKI_VISIBLE_ARTICLES = WIKI_GROUPS.flatMap(group => group.articles);
const WIKI_LEGACY_PET_ARTICLES = [
  ...WIKI_CLOCK_ARTICLES,
  ...WIKI_DIMO_ARTICLES,
  ...WIKI_QINGLING_ARTICLES,
  ...WIKI_QINGYU_ARTICLES
];
const WIKI_ARTICLES = [...WIKI_VISIBLE_ARTICLES, ...WIKI_LEGACY_PET_ARTICLES];

const WIKI_TERM_LINKS = [
  ...WIKI_PET_TERM_LINKS,
  { term: "天气/环境", articleId: "weather-and-field" },
  { term: "天气与环境", articleId: "weather-and-field" },
  { term: "暴晒", articleId: "weather-sun" },
  { term: "圣光", articleId: "weather-holy-light" },
  { term: "阴雨", articleId: "weather-rain" },
  { term: "沙暴", articleId: "weather-sand" },
  { term: "冰雹", articleId: "weather-hail" },
  { term: "迷雾", articleId: "weather-mist" },
  { term: "疾风", articleId: "weather-gale" },
  { term: "雷暴", articleId: "weather-thunderstorm" },
  { term: "血月", articleId: "weather-blood-moon" },
  { term: "陨石", articleId: "weather-meteor" },
  { term: "星云", articleId: "weather-nebula" },
  { term: "曙光", articleId: "weather-dawn" },
  { term: "梦境", articleId: "field-dream" },
  { term: "瞬华", articleId: "field-shunhua" },
  { term: "暗黑城", articleId: "field-dark-city" },
  { term: "沃土", articleId: "field-fertile-soil" },
  { term: "瘴气", articleId: "field-miasma" },
  { term: "化境", articleId: "field-transcendence" },
  { term: "龙阵", articleId: "field-dragon-array" },
  { term: "迷宫", articleId: "field-maze" },
  { term: "铁壁", articleId: "field-iron-wall" },
  { term: "芬芳", articleId: "field-fragrance" },
  { term: "海市蜃楼", articleId: "field-mirage" },
  { term: "风林火山", articleId: "field-warzone" },
  { term: "乐园", articleId: "field-paradise" },
  { term: "天气", articleId: "weather-and-field" },
  { term: "环境", articleId: "weather-and-field" },
  { term: "异常状态", articleId: "abnormal-effects" },
  { term: "负面状态", articleId: "abnormal-effects" },
  { term: "控制状态", articleId: "abnormal-effects" },
  { term: "烧伤", articleId: "status-burn" },
  { term: "冰冻", articleId: "status-freeze" },
  { term: "麻痹", articleId: "status-paralyze" },
  { term: "麻醉", articleId: "status-paralyze" },
  { term: "沉睡", articleId: "status-deep-sleep" },
  { term: "睡眠", articleId: "status-sleep" },
  { term: "恐惧", articleId: "status-fear" },
  { term: "混乱", articleId: "status-confuse" },
  { term: "迷惑", articleId: "status-bewilderment" },
  { term: "中毒", articleId: "status-poison" },
  { term: "剧毒", articleId: "status-severe-poison" },
  { term: "寄生", articleId: "status-leech-seed" },
  { term: "诅咒", articleId: "status-curse" },
  { term: "束缚", articleId: "status-bind" },
  { term: "防控", articleId: "status-immunity" },
  { term: "净化", articleId: "status-immunity" },
  { term: "异常免疫", articleId: "status-immunity" },
  { term: "免疫异常", articleId: "status-immunity" },
  { term: "异常", articleId: "abnormal-effects" },
  { term: "正负面强化", articleId: "stat-stages" },
  { term: "负面强化", articleId: "stat-stages" },
  { term: "正面强化", articleId: "stat-stages" },
  { term: "强化等级", articleId: "stat-stages" },
  { term: "重置双方强化", articleId: "stat-stages" },
  { term: "重置自身强化", articleId: "stat-stages" },
  { term: "清空双方强化", articleId: "stat-stages" },
  { term: "强化", articleId: "stat-stages" },
  { term: "物攻", articleId: "stage-atk" },
  { term: "物抗", articleId: "stage-def" },
  { term: "物防", articleId: "stage-def" },
  { term: "魔攻", articleId: "stage-spatk" },
  { term: "魔抗", articleId: "stage-spdef" },
  { term: "魔防", articleId: "stage-spdef" },
  { term: "速度能力值", articleId: "stage-spd" },
  { term: "技能速度", articleId: "turn-order" },
  { term: "速度", articleId: "stage-spd" },
  { term: "命中率", articleId: "stage-accuracy" },
  { term: "闪避", articleId: "stage-evasion" },
  { term: "先手值", articleId: "turn-order" },
  { term: "先手", articleId: "turn-order" },
  { term: "后手", articleId: "turn-order" },
  { term: "必中", articleId: "hit-and-dodge" },
  { term: "命中", articleId: "hit-and-dodge" },
  { term: "固定伤害", articleId: "damage-and-critical" },
  { term: "威力伤害", articleId: "damage-and-critical" },
  { term: "威力技能", articleId: "damage-and-critical" },
  { term: "固伤", articleId: "damage-and-critical" },
  { term: "暴击", articleId: "damage-and-critical" },
  { term: "限制所受伤害", articleId: "damage-protection" },
  { term: "减少所受伤害", articleId: "damage-protection" },
  { term: "伤害减免", articleId: "damage-protection" },
  { term: "减伤", articleId: "damage-protection" },
  { term: "限伤", articleId: "damage-protection" },
  { term: "护盾", articleId: "damage-protection" },
  { term: "反弹", articleId: "damage-protection" },
  { term: "倒置治疗", articleId: "healing-and-inversion" },
  { term: "精力回复", articleId: "healing-and-inversion" },
  { term: "治疗", articleId: "healing-and-inversion" },
  { term: "驱逐", articleId: "switch-forced" },
  { term: "无法换宠", articleId: "switch-turn" },
  { term: "换宠", articleId: "switch-turn" },
  { term: "本系加成", articleId: "element-matchups" },
  { term: "克制", articleId: "element-matchups" },
  { term: "抵抗", articleId: "element-matchups" },
  { term: "属系", articleId: "element-matchups" },
  { term: "连续3回合发动", articleId: "skill-continuations" },
  { term: "PP消耗", articleId: "pp-effects" },
  { term: "删除PP", articleId: "pp-effects" },
  { term: "免疫删除", articleId: "pp-effects" },
  { term: "回复PP", articleId: "pp-effects" },
  { term: "损失PP", articleId: "pp-effects" },
  { term: "PP", articleId: "pp-effects" }
];
