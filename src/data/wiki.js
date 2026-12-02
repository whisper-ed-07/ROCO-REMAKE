const WIKI_BASIC_ARTICLES = [
  {
    id: "pp-commit",
    title: "选招与技能的 PP",
    summary: "选定技能时即扣除 PP，之后即使被删到 0 PP，只要仍满足出招条件，本回合仍可使出该技能。",
    sections: [
      {
        title: "选招与预扣 PP",
        paragraphs: [
          "PP 是技能的使用资源。只有剩余 PP 大于 0 且未被封禁的技能可以选定，选定时通常扣除 1 PP，免删技能也会消耗 PP。若全部技能的 PP 已耗尽，须先回复 PP 才能再次选招。"
        ]
      },
      {
        title: "出招受阻与未命中",
        paragraphs: [
          "轮到技能生效时，会检查使用者和目标是否仍在场、使用者能否行动，以及技能是否已被封禁。选招后遭到控制或被驱逐等情况可能取消这次出招，已经扣除的 PP 不会退回。技能未命中时也不退回 PP。"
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
          "主动换宠占用本回合的一次行动，无需消耗技能 PP。当对手技能的先手值也是 8 时，比的是换宠前两只在场宠物的有效速度。梦境中优先结算先手值低的动作，先手值相同时速度较低的一方优先。"
        ]
      },
      {
        title: "换宠受阻与阵亡补位",
        paragraphs: [
          "束缚、换宠锁定、冰冻、睡眠、沉睡和恐惧都会阻止主动换宠。选定换宠后，若对方先手施加这些限制，原宠物继续留在场上。",
          "若原宠物在换出前阵亡，则由队伍中顺位最靠前的存活后备自动替补。"
        ]
      }
    ]
  },
  {
    id: "turn-order",
    title: "回合与行动顺序",
    summary: "双方提交行动后，先比较实际先手值，同值时再比较双方在场宠物的有效速度。",
    sections: [
      {
        title: "先手值的计算基准",
        paragraphs: [
          "技能先手以 8 为基准。面板写 +1 时对应先手值 9，写 −1 时对应 7，主动换宠固定为 8。",
          "天气、环境和技能效果可以改变实际先手值。例如迷雾令幽灵系技能先手值加 1，清念沉脉会永久削减受影响的变化技能的先手值。战斗日志的「先行动」提示会显示排序依据。"
        ]
      },
      {
        title: "通常顺序与梦境顺序",
        paragraphs: [
          "• 通常先手值较高的一方先动。同值时，计入强化、场地和其他速度效果后，速度较高的一方先动。\n• 梦境中先手值较低的一方先动。同值时，速度较低的一方先动。\n• 如果先手值和速度都相同，通常场地与梦境都由我方先行动。"
        ]
      }
    ]
  },
  {
    id: "battle-flow",
    title: "选招倒计时与空过",
    summary: "能够行动时有 20 秒选招，受到无法行动的异常时需手动结束回合。",
    sections: [
      {
        title: "超时自动选招",
        paragraphs: [
          "打开换宠面板时，选招倒计时仍在继续。时间用尽时，游戏会从还有 PP 且未被封禁的技能中等概率选一招，并按正常选招规则扣费。若没有可用技能，就直接空过。超时不会自动换宠。"
        ]
      },
      {
        title: "异常控制与手动结束回合",
        paragraphs: [
          "冰冻、睡眠、沉睡和恐惧会阻止出招及主动换宠，并暂停选招倒计时。玩家需要点击「结束回合」。恢复行动后，下一次选招重新获得 20 秒。"
        ]
      },
      {
        title: "没有可用技能时的选择",
        paragraphs: [
          "宠物能行动却没有可用技能时，可点击「跳过回合」，也可在允许换宠时换上队友。即使双方都空过，天气倒数和异常掉血等按回合发生的效果仍然推进。",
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
    summary: "连续招式的后续段由同一只宠物使用其他技能带出，错过该回合的段数不会补发。",
    sections: [
      {
        title: "后续段的触发时点与目标",
        paragraphs: [
          "封灵千噬、创世之能、化念作刃及轻风散魂的三回合连招，在发动时先处理首段，之后按技能说明在对应回合带出后续段。例如封灵千噬第 2 回合空过，第 3 回合用其他技能时只会带出第 3 段。",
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
  { id: "weather", title: "天气与环境", articles: WIKI_WEATHER_ARTICLES },
  { id: "statuses", title: "异常状态", articles: WIKI_STATUS_ARTICLES },
  { id: "stages", title: "强化项目", articles: WIKI_STAGE_ARTICLES }
];

const WIKI_GROUPS = [
  { id: "basics", title: "战斗基础", articles: WIKI_BASIC_ARTICLES },
  ...WIKI_ELEMENT_GROUPS,
  { id: "battle", title: "伤害与资源", articles: WIKI_BATTLE_ARTICLES },
  { id: "clock", title: "创世神钟", articles: WIKI_CLOCK_ARTICLES },
  { id: "dimo", title: "极影迪莫", articles: WIKI_DIMO_ARTICLES },
  { id: "qingling", title: "清灵", articles: WIKI_QINGLING_ARTICLES },
  { id: "qingyu", title: "清羽", articles: WIKI_QINGYU_ARTICLES }
];

const WIKI_ARTICLES = WIKI_GROUPS.flatMap(group => group.articles);
