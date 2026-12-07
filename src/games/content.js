// Study Space games content.
// Every item below is general-knowledge content written for learners aged 7 and up.
// STATUS: needs educator review before release (see NEEDS_EDUCATOR_REVIEW.md). No SiSwati content is included on purpose:
// SiSwati words and translations must be supplied and verified by a first-language educator.

export const HANGMAN_WORDS = {
  junior: [
    { w: "school", hint: "A place where children go to learn." },
    { w: "friend", hint: "Someone you like and trust." },
    { w: "family", hint: "Parents, children and relatives who belong together." },
    { w: "water", hint: "The clear liquid we drink." },
    { w: "animal", hint: "A living thing that moves and eats, like a lion or a goat." },
    { w: "market", hint: "A place where people buy and sell things." },
    { w: "farmer", hint: "A person who grows crops or keeps animals." },
    { w: "garden", hint: "A place where flowers or vegetables grow." },
    { w: "teacher", hint: "A person who helps you learn at school." },
    { w: "number", hint: "A word or symbol we use to count." },
    { w: "rabbit", hint: "A small furry animal with long ears." },
    { w: "orange", hint: "A round fruit, and also a colour." },
    { w: "river", hint: "A long stream of water that flows to the sea." },
    { w: "mountain", hint: "A very high hill." },
    { w: "maize", hint: "A tall crop whose yellow grains we grind into meal." },
  ],
  middle: [
    { w: "necessary", hint: "Something you must have or must do." },
    { w: "separate", hint: "To keep things apart from each other." },
    { w: "environment", hint: "The air, water, land and living things around us." },
    { w: "government", hint: "The group of people who lead and make laws for a country." },
    { w: "library", hint: "A place where books are kept for people to borrow." },
    { w: "business", hint: "An organisation that sells goods or services to earn money." },
    { w: "knowledge", hint: "What you know and understand from learning." },
    { w: "calendar", hint: "A chart that shows the days, weeks and months of the year." },
    { w: "different", hint: "Not the same as something else." },
    { w: "geography", hint: "The study of the Earth, its land, climate and people." },
    { w: "equator", hint: "The imaginary line around the middle of the Earth." },
    { w: "century", hint: "A period of one hundred years." },
    { w: "democracy", hint: "A system where citizens choose their leaders by voting." },
    { w: "agriculture", hint: "Farming: growing crops and raising animals." },
    { w: "temperature", hint: "How hot or cold something is." },
  ],
  senior: [
    { w: "photosynthesis", hint: "How plants make food using light, water and carbon dioxide." },
    { w: "entrepreneur", hint: "A person who starts and runs a business." },
    { w: "accommodate", hint: "To provide a place to stay, or to make room for someone's needs." },
    { w: "conscience", hint: "Your inner sense of right and wrong." },
    { w: "parallel", hint: "Lines that stay the same distance apart and never meet." },
    { w: "recommend", hint: "To suggest that something is good or suitable." },
    { w: "occurrence", hint: "Something that happens." },
    { w: "sufficient", hint: "Enough for what is needed." },
    { w: "hypothesis", hint: "A testable explanation proposed before an experiment." },
    { w: "equilibrium", hint: "A state of balance." },
    { w: "mitochondria", hint: "The parts of a cell that release energy (plural)." },
    { w: "bibliography", hint: "A list of the books and sources used in a piece of work." },
    { w: "philosophy", hint: "The study of ideas about knowledge, truth and existence." },
    { w: "perseverance", hint: "Continuing to try even when something is difficult." },
    { w: "miscellaneous", hint: "Made up of several different kinds." },
  ],
};

export const CONTEXT_CLUES = {
  junior: [
    { s: "The sun was so ____ that we sat in the shade.", a: "hot", o: ["hot", "cold", "tiny", "soft"] },
    { s: "Thandi felt ____ because she had lost her book.", a: "sad", o: ["sad", "loud", "round", "early"] },
    { s: "A baby cow is called a ____.", a: "calf", o: ["calf", "kid", "cub", "foal"] },
    { s: "We use a ____ to measure how long a table is.", a: "ruler", o: ["ruler", "spoon", "brush", "bucket"] },
    { s: "The farmer plants seeds in the ____.", a: "soil", o: ["soil", "cloud", "wind", "stone"] },
    { s: "When it rains, I carry an ____ to stay dry.", a: "umbrella", o: ["umbrella", "ladder", "basket", "pencil"] },
  ],
  middle: [
    { s: "Because rain was ____ this season, the dams were almost empty.", a: "scarce", o: ["scarce", "plentiful", "colourful", "noisy"] },
    { s: "The speaker was so ____ that the whole hall listened in silence.", a: "captivating", o: ["captivating", "boring", "confusing", "tiny"] },
    { s: "A long drought can be ____ to crops, destroying a whole harvest.", a: "devastating", o: ["devastating", "helpful", "pleasant", "ordinary"] },
    { s: "She was ____ about her results, so she checked them three times.", a: "anxious", o: ["anxious", "relaxed", "careless", "cheerful"] },
    { s: "The brothers had ____ personalities: one was shy and the other was outgoing.", a: "contrasting", o: ["contrasting", "identical", "similar", "matching"] },
    { s: "The museum's ____ includes tools used hundreds of years ago.", a: "collection", o: ["collection", "difficulty", "argument", "weather"] },
  ],
  senior: [
    { s: "The council's ____ decision, made without asking residents, angered many people.", a: "arbitrary", o: ["arbitrary", "unanimous", "gradual", "courteous"] },
    { s: "His argument was ____: every point followed logically from the one before.", a: "coherent", o: ["coherent", "ambiguous", "trivial", "reluctant"] },
    { s: "The new law aims to ____ poverty completely, not just reduce it.", a: "eradicate", o: ["eradicate", "preserve", "delay", "imitate"] },
    { s: "She remained ____ despite the criticism and refused to change her mind.", a: "resolute", o: ["resolute", "hesitant", "gullible", "frail"] },
    { s: "The report was full of ____ statements that could be read in more than one way.", a: "ambiguous", o: ["ambiguous", "accurate", "concise", "factual"] },
    { s: "Scientists must stay ____ and judge evidence without personal bias.", a: "objective", o: ["objective", "subjective", "impulsive", "defensive"] },
  ],
};

export const TIME_EVENTS = [
  { id: "eswatini-independence", title: "Eswatini (then Swaziland) becomes independent from Britain", year: 1968, band: "junior" },
  { id: "eswatini-renamed", title: "Swaziland is officially renamed the Kingdom of Eswatini", year: 2018, band: "junior" },
  { id: "moon-landing", title: "Apollo 11 astronauts land on the Moon", year: 1969, band: "junior" },
  { id: "titanic", title: "The Titanic sinks on her first voyage", year: 1912, band: "junior" },
  { id: "wright-flight", title: "The Wright brothers make the first powered aeroplane flight", year: 1903, band: "junior" },
  { id: "mandela-released", title: "Nelson Mandela is released from prison", year: 1990, band: "junior" },
  { id: "mswati-crowned", title: "King Mswati III is crowned", year: 1986, band: "junior" },
  { id: "kenya-independence", title: "Kenya becomes independent", year: 1963, band: "middle" },
  { id: "ghana-independence", title: "Ghana becomes independent, the first sub-Saharan colony to do so", year: 1957, band: "middle" },
  { id: "berlin-wall", title: "The Berlin Wall falls", year: 1989, band: "middle" },
  { id: "ww1-start", title: "World War I begins", year: 1914, band: "middle" },
  { id: "ww2-end", title: "World War II ends", year: 1945, band: "middle" },
  { id: "zimbabwe-independence", title: "Zimbabwe becomes independent", year: 1980, band: "middle" },
  { id: "sa-election", title: "South Africa holds its first democratic elections", year: 1994, band: "middle" },
  { id: "penicillin", title: "Alexander Fleming discovers penicillin", year: 1928, band: "middle" },
  { id: "isandlwana", title: "The Battle of Isandlwana is fought between British and Zulu forces", year: 1879, band: "middle" },
  { id: "us-declaration", title: "The United States Declaration of Independence is adopted", year: 1776, band: "middle" },
  { id: "slavery-abolition", title: "The Slavery Abolition Act is passed in the British Parliament", year: 1833, band: "middle" },
  { id: "french-revolution", title: "The French Revolution begins", year: 1789, band: "middle" },
  { id: "sobhuza-death", title: "King Sobhuza II dies", year: 1982, band: "middle" },
  { id: "columbus", title: "Columbus's first voyage reaches the Caribbean", year: 1492, band: "senior" },
];

export const WHO_AM_I = [
  { id: "mandela", band: "junior", accept: ["Nelson Mandela", "Mandela", "Madiba"], clues: [
    "I was born in 1918 in what is now South Africa.",
    "I spent 27 years in prison for opposing apartheid.",
    "I was released in 1990.",
    "I shared the 1993 Nobel Peace Prize with F. W. de Klerk.",
    "In 1994 I became South Africa's first democratically elected president.",
  ] },
  { id: "sobhuza", band: "junior", accept: ["King Sobhuza II", "Sobhuza II", "Sobhuza"], clues: [
    "I was a king of Swaziland, which is now called Eswatini.",
    "I was installed as king in 1921.",
    "I led my country to independence in 1968.",
    "I reigned for more than sixty years.",
    "I died in 1982 and my son Mswati III later became king.",
  ] },
  { id: "maathai", band: "junior", accept: ["Wangari Maathai", "Maathai"], clues: [
    "I was born in Kenya in 1940.",
    "I founded the Green Belt Movement.",
    "I encouraged people, especially women, to plant trees.",
    "I won the Nobel Peace Prize in 2004.",
    "I was the first African woman to win that prize.",
  ] },
  { id: "einstein", band: "junior", accept: ["Albert Einstein", "Einstein"], clues: [
    "I was born in Germany in 1879.",
    "I developed the theory of relativity.",
    "My most famous equation is E = mc².",
    "I won the Nobel Prize in Physics in 1921.",
    "My name has become a word for a very clever person.",
  ] },
  { id: "curie", band: "junior", accept: ["Marie Curie", "Madame Curie", "Curie"], clues: [
    "I was born in Warsaw in 1867.",
    "I studied radioactivity.",
    "With my husband I discovered the elements polonium and radium.",
    "I was the first woman to win a Nobel Prize.",
    "I won Nobel Prizes in both Physics and Chemistry.",
  ] },
  { id: "newton", band: "middle", accept: ["Isaac Newton", "Newton", "Sir Isaac Newton"], clues: [
    "I was an English scientist and mathematician.",
    "I studied motion and gravity.",
    "A falling apple is the famous story told about me.",
    "I published my book Principia in 1687.",
    "My three laws of motion are named after me.",
  ] },
  { id: "gandhi", band: "middle", accept: ["Mahatma Gandhi", "Gandhi", "Mohandas Gandhi"], clues: [
    "I was born in India in 1869.",
    "I worked as a lawyer in South Africa for about twenty years.",
    "I led peaceful, non-violent protests.",
    "In 1930 I led the Salt March.",
    "I helped India win independence from Britain.",
  ] },
  { id: "sirleaf", band: "senior", accept: ["Ellen Johnson Sirleaf", "Johnson Sirleaf", "Sirleaf"], clues: [
    "I am from Liberia.",
    "I took office as president in January 2006.",
    "I was the first elected female head of state in Africa.",
    "I won the Nobel Peace Prize in 2011.",
    "I shared that prize with Leymah Gbowee and Tawakkol Karman.",
  ] },
];

export const SORTER_ROUNDS = [
  { id: "states", title: "States of matter", band: "junior", categories: [
    { name: "Solid", items: ["ice", "wooden spoon", "iron nail", "brick"] },
    { name: "Liquid", items: ["water", "milk", "cooking oil", "juice"] },
    { name: "Gas", items: ["oxygen", "steam", "helium", "carbon dioxide"] },
  ] },
  { id: "living", title: "Living or non-living?", band: "junior", categories: [
    { name: "Living", items: ["tree", "frog", "mushroom", "bee"] },
    { name: "Non-living", items: ["rock", "car", "sand", "bottle"] },
  ] },
  { id: "vertebrates", title: "Animal groups", band: "junior", categories: [
    { name: "Mammals", items: ["bat", "whale", "cow", "monkey"] },
    { name: "Birds", items: ["ostrich", "penguin", "owl", "eagle"] },
    { name: "Reptiles", items: ["crocodile", "snake", "chameleon", "tortoise"] },
  ] },
  { id: "metals", title: "Metals and non-metals", band: "middle", categories: [
    { name: "Metals", items: ["iron", "copper", "gold", "aluminium"] },
    { name: "Non-metals", items: ["sulfur", "carbon", "oxygen", "chlorine"] },
  ] },
  { id: "energy", title: "Energy sources", band: "middle", categories: [
    { name: "Renewable", items: ["solar", "wind", "hydroelectric", "geothermal"] },
    { name: "Non-renewable", items: ["coal", "oil", "natural gas", "uranium"] },
  ] },
  { id: "acids", title: "Acids and bases", band: "senior", categories: [
    { name: "Acids", items: ["lemon juice", "vinegar", "hydrochloric acid", "citric acid"] },
    { name: "Bases", items: ["baking soda", "soap", "milk of magnesia", "ammonia solution"] },
  ] },
  { id: "elements", title: "Elements and compounds", band: "senior", categories: [
    { name: "Elements", items: ["oxygen", "iron", "helium", "gold"] },
    { name: "Compounds", items: ["water", "table salt", "carbon dioxide", "sugar"] },
  ] },
];

export const MEMORY_DECKS = [
  { id: "baby-animals", title: "Animals and their babies", band: "junior", pairs: [["cow", "calf"], ["hen", "chick"], ["sheep", "lamb"], ["dog", "puppy"], ["cat", "kitten"], ["goat", "kid"], ["horse", "foal"], ["duck", "duckling"]] },
  { id: "opposites", title: "Opposites", band: "junior", pairs: [["hot", "cold"], ["big", "small"], ["up", "down"], ["fast", "slow"], ["happy", "sad"], ["day", "night"], ["wet", "dry"], ["full", "empty"]] },
  { id: "fractions", title: "Fractions and decimals", band: "middle", pairs: [["1/2", "0.5"], ["1/4", "0.25"], ["3/4", "0.75"], ["1/5", "0.2"], ["1/8", "0.125"], ["2/5", "0.4"], ["1/10", "0.1"], ["3/5", "0.6"]] },
  { id: "synonyms", title: "Words with the same meaning", band: "middle", pairs: [["happy", "glad"], ["quick", "fast"], ["begin", "start"], ["huge", "enormous"], ["end", "finish"], ["tired", "weary"], ["brave", "courageous"], ["silent", "quiet"]] },
  { id: "symbols", title: "Chemical symbols", band: "senior", pairs: [["Na", "Sodium"], ["K", "Potassium"], ["Fe", "Iron"], ["Au", "Gold"], ["Ag", "Silver"], ["Cu", "Copper"], ["Pb", "Lead"], ["Hg", "Mercury"]] },
  { id: "si-units", title: "Quantities and their SI units", band: "senior", pairs: [["Force", "Newton"], ["Energy", "Joule"], ["Power", "Watt"], ["Pressure", "Pascal"], ["Frequency", "Hertz"], ["Resistance", "Ohm"], ["Charge", "Coulomb"], ["Current", "Ampere"]] },
];

export const TABOO_CARDS = [
  { target: "Photosynthesis", forbidden: ["plant", "sunlight", "leaf", "green", "food"] },
  { target: "Volcano", forbidden: ["lava", "mountain", "erupt", "hot", "ash"] },
  { target: "Democracy", forbidden: ["vote", "people", "election", "government", "rule"] },
  { target: "Fraction", forbidden: ["half", "number", "part", "whole", "divide"] },
  { target: "Gravity", forbidden: ["fall", "Earth", "Newton", "weight", "pull"] },
  { target: "Electricity", forbidden: ["power", "current", "shock", "wire", "light"] },
  { target: "Evaporation", forbidden: ["water", "heat", "vapour", "liquid", "gas"] },
  { target: "Magnet", forbidden: ["iron", "attract", "north", "pole", "metal"] },
  { target: "Recycle", forbidden: ["bin", "reuse", "waste", "plastic", "paper"] },
  { target: "Equator", forbidden: ["line", "middle", "Earth", "hot", "hemisphere"] },
  { target: "Pollution", forbidden: ["dirty", "air", "waste", "smoke", "environment"] },
  { target: "Budget", forbidden: ["money", "plan", "spend", "save", "income"] },
];

export const CHARADES_PROMPTS = [
  "lion", "elephant", "giraffe", "crocodile", "monkey", "snake", "frog", "bird flying",
  "brushing teeth", "riding a bicycle", "planting maize", "cooking", "playing football", "swimming",
  "reading a book", "writing", "dancing", "climbing a tree", "drinking water", "washing clothes",
  "sweeping", "carrying water", "milking a cow", "driving a car", "taking a photo", "using a phone",
  "teacher", "ruler", "schoolbag", "writing an exam", "library", "chalkboard",
];

export const SNAP_BASES = [
  "teacher", "reading", "student", "science", "numbers", "writing", "chapter",
  "morning", "history", "farming", "brother", "kitchen", "picture",
];

export const DICTIONARY = (
  "tea ate eat art rat car arc ear era are the her hat cat ace ache each etch rate race care cheat chart teach reach cheer heart earth hear heat chat char create tear " +
  "read dear dare gear rain drain grain grade grand range anger danger garden aired red rid den din dig nag age rage " +
  "sun set net ten tent dust stud tune tuned tend send dent used nest " +
  "ice nice scene since see sin ices nieces " +
  "run bun sum rub numb rubs buns runs sure user ruse burn burns number " +
  "win wit rig tin writ grin ring grit twin wring wiring tiring " +
  "cap pat pet chap peach patch trap tape preach cheap " +
  "rim nor norm minor groin gin inn ion " +
  "his hit sit sir rot toy try shy shot host sort story rosy " +
  "far arm ran rag fan fin fair farm firm main gain framing " +
  "rob orb hot hero bore robe tore rote other bother broth " +
  "kit kin hen hint thick think chin inch itch tick nick neck " +
  "pie pit cut cup cure pure price trip tire rice cite curt cute"
).split(" ");
