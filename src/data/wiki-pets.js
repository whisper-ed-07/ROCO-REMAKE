const WIKI_PET_CONFIGS = [
  { petId: "pet_bmhs", slug: "clock" },
  { petId: "pet_jydm", slug: "dimo" },
  { petId: "pet_qingling", slug: "qingling" },
  { petId: "pet_qy", slug: "qingyu" }
];

function wikiPetBloodlineName(config) {
  return ORIGINAL_BLOODLINE_HEADERS[config.petId]
    .replace(/^.*?(?:【血脉】|血脉[:：])/, "")
    .trim();
}

function wikiPetProfile(config) {
  const pet = DEFAULT_PETS.find(entry => entry.id === config.petId);
  const skills = pet.skillIds.map(id => DEFAULT_SKILLS.find(skill => skill.id === id));
  const bloodlineName = wikiPetBloodlineName(config);
  const profileId = "pet-profile-" + config.slug;
  const bloodlineId = "pet-bloodline-" + config.slug;
  return {
    id: profileId,
    title: pet.name,
    summary: "宠物基本数据，以及血脉和技能原文的查阅入口。",
    sections: [
      {
        title: "宠物基本数据",
        paragraphs: [ORIGINAL_PET_PROFILES[config.petId]]
      },
      { title: "血脉", paragraphs: [bloodlineName] },
      { title: "技能", paragraphs: [pet.skillIds.map(id => ORIGINAL_SKILL_HEADERS[id]).join("\n")] }
    ],
    annotateTerms: true,
    sourceKind: "player-txt",
    termLinks: [
      { term: bloodlineName, articleId: bloodlineId },
      ...skills.map(skill => ({ term: skill.name, articleId: "pet-skill-" + skill.id }))
    ]
  };
}

function wikiPetBloodline(config) {
  const pet = DEFAULT_PETS.find(entry => entry.id === config.petId);
  const bloodlineName = wikiPetBloodlineName(config);
  return {
    id: "pet-bloodline-" + config.slug,
    title: "血脉：" + bloodlineName,
    summary: "以下内容来自《" + pet.name + ".txt》的血脉原文。",
    sections: [{ title: "原文说明", paragraphs: [BLOODLINE_ORIGINALS[config.petId]] }],
    annotateTerms: true,
    sourceKind: "player-txt"
  };
}

function wikiPetSkillArticles(config) {
  const pet = DEFAULT_PETS.find(entry => entry.id === config.petId);
  return pet.skillIds.map(id => {
    const skill = DEFAULT_SKILLS.find(entry => entry.id === id);
    return {
      id: "pet-skill-" + id,
      title: "技能：" + skill.name,
      summary: "以下内容来自《" + pet.name + ".txt》的技能原文。",
      sections: [{ title: "原文说明", paragraphs: [ORIGINAL_SKILL_TEXT[id]] }],
      annotateTerms: true,
      sourceKind: "player-txt"
    };
  });
}

const WIKI_PET_ARTICLES = WIKI_PET_CONFIGS.flatMap(config => [
  wikiPetProfile(config),
  wikiPetBloodline(config),
  ...wikiPetSkillArticles(config)
]);

const WIKI_PET_DIRECTORY = WIKI_PET_CONFIGS.map(config => {
  const pet = DEFAULT_PETS.find(entry => entry.id === config.petId);
  const skills = pet.skillIds.map(id => DEFAULT_SKILLS.find(skill => skill.id === id));
  const bloodlineName = wikiPetBloodlineName(config);
  return {
    label: pet.name,
    children: [
      {
        label: "宠物基本数据",
        children: [
          { label: "种族值与属性", articleId: "pet-profile-" + config.slug },
          { label: "血脉：" + bloodlineName, articleId: "pet-bloodline-" + config.slug },
          {
            label: "技能",
            children: skills.map(skill => ({ label: skill.name, articleId: "pet-skill-" + skill.id }))
          }
        ]
      }
    ]
  };
});

const WIKI_PET_TERM_LINKS = WIKI_PET_CONFIGS.flatMap(config => {
  const pet = DEFAULT_PETS.find(entry => entry.id === config.petId);
  const bloodlineName = wikiPetBloodlineName(config);
  const profileId = "pet-profile-" + config.slug;
  const aliases = pet.name === "创世神钟" ? ["神钟"] : pet.name === "极影迪莫" ? ["迪莫"] : [];
  return [
    { term: pet.name, articleId: profileId },
    ...aliases.map(term => ({ term, articleId: profileId })),
    { term: bloodlineName, articleId: "pet-bloodline-" + config.slug },
    ...pet.skillIds.map(id => {
      const skill = DEFAULT_SKILLS.find(entry => entry.id === id);
      return { term: skill.name, articleId: "pet-skill-" + id };
    })
  ];
});
