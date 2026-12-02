const WIKI_STAGE_ARTICLES = [
  {
    id: "stat-stages",
    title: "能力与强化等级",
    summary: "宠物有六项常规能力，战斗中的强化与弱化会按等级改变相关能力值。",
    sections: [
      {
        title: "六项常规能力",
        paragraphs: [
          "六项常规能力是精力、物攻、物防、魔攻、魔抗和速度。精力决定宠物能够承受多少伤害；物攻与魔攻影响对应技能造成的伤害；物防与魔抗影响承受的伤害；速度参与行动顺序。",
          "命中率、闪避率和暴击率是另外三项战斗参数，不属于六项常规能力。"
        ]
      },
      {
        title: "面板能力值的计算",
        paragraphs: [
          "精力能力值＝等级 ÷ 100 ×（种族值 × 2 ＋ 天赋值 ＋ 努力值 ÷ 4 ＋ 亲密度）＋ 10 ＋ 等级 ＋ 其他加成。其中，其他加成包括装备和守护兽。",
          "物攻、物防、魔攻、魔抗和速度能力值＝［等级 ÷ 100 ×（种族值 × 2 ＋ 天赋值 ＋ 努力值 ÷ 4 ＋ 亲密度）＋ 5］× 性格修正 ＋ 其他加成。其中，其他加成包括装备、守护兽和血脉。"
        ]
      },
      {
        title: "强化与弱化的倍率",
        paragraphs: [
          "能力提高 1 至 6 级时，能力值依次乘 1.5、2、2.5、3、3.5、4。能力降低 1 至 6 级时，能力值依次除以 1.5、2、2.5、3、3.5、4。",
          "同一项能力的强化与弱化会互相抵消。宠物离场或对战结束时，能力变化会被清除。"
        ]
      }
    ],
    sourceKind: "designated-reference"
  },
  {
    id: "stage-atk",
    title: "物攻",
    summary: "物攻决定宠物作为攻击方使用物理技能时的伤害。",
    sections: [{ title: "能力作用", paragraphs: [
      "物理技能计算威力伤害时，使用攻击方的物攻和防守方的物防。物攻强化或弱化后，先按对应等级修正能力值，再参与伤害计算。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "stage-def",
    title: "物防",
    summary: "物防决定宠物承受物理技能伤害的能力。",
    sections: [{ title: "能力作用", paragraphs: [
      "物理技能计算威力伤害时，使用攻击方的物攻和防守方的物防。物防越高，在其他条件相同时受到的物理威力伤害越低。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "stage-spatk",
    title: "魔攻",
    summary: "魔攻决定宠物作为攻击方使用魔法技能时的伤害。",
    sections: [{ title: "能力作用", paragraphs: [
      "魔法技能计算威力伤害时，使用攻击方的魔攻和防守方的魔抗。魔攻强化或弱化后，先按对应等级修正能力值，再参与伤害计算。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "stage-spdef",
    title: "魔抗",
    summary: "魔抗决定宠物承受魔法技能伤害的能力。",
    sections: [{ title: "能力作用", paragraphs: [
      "魔法技能计算威力伤害时，使用攻击方的魔攻和防守方的魔抗。魔抗越高，在其他条件相同时受到的魔法威力伤害越低。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "stage-spd",
    title: "速度",
    summary: "双方选择相同速度值的技能时，宠物速度较高的一方优先行动。",
    sections: [
      {
        title: "技能速度与宠物速度",
        paragraphs: [
          "行动顺序先比较技能速度，再比较宠物速度。双方技能速度不同时，技能速度较高的一方先行动；技能速度相同时，宠物速度能力值较高的一方先行动。",
          "技能速度以 8 为基准。8 速称为平速，高于 8 的部分称为先手，低于 8 的部分称为后手。更换宠物的速度值也是 8。"
        ]
      }
    ],
    sourceKind: "designated-reference"
  },
  {
    id: "stage-accuracy",
    title: "命中率",
    summary: "命中率参与判断攻击方的技能是否命中。",
    sections: [{ title: "能力作用", paragraphs: [
      "技能能否命中，会同时受到技能本身、攻击方命中率、目标闪避率以及其他战斗效果影响。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "stage-evasion",
    title: "闪避率",
    summary: "闪避率参与判断防守方能否避开技能。",
    sections: [{ title: "能力作用", paragraphs: [
      "技能能否命中，会同时受到技能本身、攻击方命中率、目标闪避率以及其他战斗效果影响。"
    ] }],
    sourceKind: "designated-reference"
  }
];
