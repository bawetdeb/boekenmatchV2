window.appState = {
  profile: {
    level: "kader",
    schoolYear: 3,
    readingMotivation: 2,
    readingAbility: 2,
    readingDifficulty: 2,
    interests: [],
    primaryInterest: "",
    themes: {
      spanning: null,
      humor: null,
      romantiek: null,
      horror: null,
      actie: null,
      emotioneel: null,
    },
    storyPreferences: [],
    realismFantasy: null,
    readingSpeed: null,
    maxPages: null,
    avoidTopics: [],
    ageMin: null,
    ageMax: null,
    language: null,
    requireAvailable: false,
    requireReadingSuitability: false,
    requireSchoolLevel: false,
    noClearInterests: false,
  },
  step: 0,
  seed: 0,
  round: 0,
  shown: new Set(),
  feedback: {},
};
try {
  appState.feedback = JSON.parse(
    sessionStorage.getItem("boekenmatch-feedback") || "{}",
  );
} catch {}
window.saveFeedback = () => {
  try {
    sessionStorage.setItem(
      "boekenmatch-feedback",
      JSON.stringify(appState.feedback),
    );
  } catch {}
};
