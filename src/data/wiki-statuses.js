const WIKI_STATUS_ARTICLES = [
  {
    id: "abnormal-effects",
    title: "异常状态",
    summary: "异常状态会限制行动、持续扣除精力，或对技能和能力产生其他影响。",
    sections: [
      {
        title: "状态分类",
        paragraphs: [
          "睡眠、麻醉、冰冻、恐惧和迷惑会影响宠物行动，属于控制状态；沉睡按特殊睡眠单独说明。烧伤、中毒、剧毒、寄生和诅咒会持续损失精力，属于损血状态。束缚属于其他状态。"
        ]
      },
      {
        title: "共存与覆盖",
        paragraphs: [
          "睡眠、麻醉、烧伤、冰冻、混乱、恐惧和迷惑互不共存。中毒、剧毒、寄生和诅咒互不共存。后来成功施加的同组状态会解除并替换原状态。束缚可以与其他异常状态共存。"
        ]
      }
    ],
    sourceKind: "designated-reference"
  },
  {
    id: "status-sleep",
    title: "睡眠",
    summary: "睡眠使宠物无法行动，通常在 1 至 6 回合后解除，受到威力技能命中时会醒来。",
    sections: [{ title: "状态效果", paragraphs: [
      "睡眠中的宠物无法行动，1 至 6 回合后自动解除。受到威力技能攻击命中时，通常会从睡眠中醒来。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "status-deep-sleep",
    title: "沉睡",
    summary: "沉睡是一种特殊睡眠，持续期间无法行动，受到威力技能命中也不会醒来。",
    sections: [{ title: "状态效果", paragraphs: [
      "沉睡属于特殊的睡眠状态。沉睡中的宠物无法行动，1 至 6 回合后自动解除；受到威力技能攻击命中时不会提前醒来。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "status-paralyze",
    title: "麻醉",
    summary: "麻醉可能阻止宠物行动，施加的首回合会降低速度，但不会在该回合限制行动。",
    sections: [{ title: "状态效果", paragraphs: [
      "麻醉中的宠物可能无法行动。麻醉施加的首回合，速度降低 1 级，但该回合不会因麻醉而无法行动。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "status-burn",
    title: "烧伤",
    summary: "烧伤每回合扣除最大精力的 1/8，施加首回合还会降低物攻。",
    sections: [{ title: "状态效果", paragraphs: [
      "烧伤中的宠物每回合损失最大精力的 1/8。烧伤施加的首回合，物攻等级降低 2 级。受到水系或神水系宠物攻击时会解除烧伤；火系和神火系宠物免疫烧伤。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "status-freeze",
    title: "冰冻",
    summary: "冰冻使宠物无法行动，每回合都有机会解除，受到火系宠物攻击时也会解冻。",
    sections: [{ title: "状态效果", paragraphs: [
      "冰冻中的宠物无法行动，每回合都会进行解除判定，因此可能立即解除。受到火系宠物攻击时会解除冰冻；冰系宠物免疫冰冻。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "status-confuse",
    title: "混乱",
    summary: "混乱会使宠物随机攻击敌我，每回合都有机会解除。",
    sections: [{ title: "状态效果", paragraphs: [
      "混乱中的宠物会随机攻击敌方或自身。混乱没有固定持续回合，每回合都会进行解除判定，因此可能立即解除。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "status-bewilderment",
    title: "迷惑",
    summary: "迷惑可能使宠物无法出招。",
    sections: [{ title: "状态效果", paragraphs: [
      "迷惑中的宠物每回合可能无法出招。迷惑与睡眠、麻醉、烧伤、冰冻、混乱和恐惧互不共存。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "status-fear",
    title: "恐惧",
    summary: "恐惧使宠物无法行动，通常在 1 至 4 回合后解除。",
    sections: [{ title: "状态效果", paragraphs: [
      "恐惧中的宠物无法行动，1 至 4 回合后自动解除。从受到恐惧后的下一回合起，每回合都有机会提前解除。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "status-poison",
    title: "中毒",
    summary: "中毒使宠物每回合损失最大精力的 1/8。",
    sections: [{ title: "状态效果", paragraphs: [
      "中毒中的宠物每回合损失最大精力的 1/8。毒系和机械系宠物免疫中毒。中毒与剧毒、寄生、诅咒互不共存。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "status-severe-poison",
    title: "剧毒",
    summary: "剧毒造成的回合伤害会逐回合增加。",
    sections: [{ title: "状态效果", paragraphs: [
      "剧毒施加后的首回合损失最大精力的 1/16，此后每回合在上一回合的基础上再增加最大精力的 1/16。毒系和机械系宠物免疫剧毒。剧毒与中毒、寄生、诅咒互不共存。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "status-leech-seed",
    title: "寄生",
    summary: "寄生每回合吸取目标最大精力的 1/8。",
    sections: [{ title: "状态效果", paragraphs: [
      "寄生每回合吸取目标最大精力的 1/8。草系和神草系宠物免疫寄生。寄生与中毒、剧毒、诅咒互不共存。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "status-curse",
    title: "诅咒",
    summary: "诅咒会持续扣除精力，宠物换下时自动解除。",
    sections: [{ title: "状态效果", paragraphs: [
      "诅咒中的宠物每回合损失 1/4 精力；施加诅咒的首回合，还会损失当时剩余精力的 1/8。宠物换下时，诅咒自动解除。诅咒与中毒、剧毒、寄生互不共存。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "status-bind",
    title: "束缚",
    summary: "束缚使目标所有技能的速度值减半，并且可以与其他异常状态共存。",
    sections: [{ title: "状态效果", paragraphs: [
      "束缚使目标所有技能的速度值减半，结果向上取整。束缚可以与其他异常状态共存，达到持续回合上限后自动解除，也不会限制更换宠物。"
    ] }],
    sourceKind: "designated-reference"
  },
  {
    id: "status-immunity",
    title: "异常免疫与解除",
    summary: "异常免疫阻止状态生效，净化或状态覆盖可以解除已经存在的异常。",
    sections: [
      {
        title: "属性免疫",
        paragraphs: [
          "火系和神火系宠物免疫烧伤；草系和神草系宠物免疫寄生；冰系宠物免疫冰冻；毒系和机械系宠物免疫中毒与剧毒。其他免疫范围以具体血脉或技能原文为准。"
        ]
      },
      {
        title: "状态解除",
        paragraphs: [
          "部分异常会在达到回合上限或通过每回合判定后自动解除。成功施加新的同组异常，也会解除并替换原来的异常。技能写明净化或解除异常时，按该技能原文处理。"
        ]
      }
    ],
    sourceKind: "designated-reference"
  }
];
