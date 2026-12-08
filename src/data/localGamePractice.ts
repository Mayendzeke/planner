export type LocalPracticeChallenge = {
  answer_type: "choice" | "mapping" | "number" | "text" | "time" | "accepted_expression";
  prompt: string;
  instruction?: string;
  sentence?: string;
  hint?: string;
  options?: string[];
  sequence?: Array<number | null>;
  clues?: string[];
  items?: string[];
  categories?: string[];
  cards?: string[];
  numbers?: number[];
  target?: number;
  hour_hand?: number;
  minute_hand?: number;
  answer_key: unknown;
  explanation: string;
};

const rounds: Record<string, LocalPracticeChallenge[]> = {
  context_clues: [
    {answer_type:"choice",prompt:"What does the word “arid” mean in this sentence?",sentence:"The arid land received almost no rain for many months.",options:["Very dry","Very crowded","Extremely cold","Full of trees"],answer_key:"Very dry",explanation:"Arid describes a place with very little rainfall."},
    {answer_type:"choice",prompt:"What does “reluctant” mean?",sentence:"Lindiwe was reluctant to speak in front of the whole class.",options:["Unwilling or hesitant","Excited and eager","Loud and confident","Quick and careless"],answer_key:"Unwilling or hesitant",explanation:"Reluctant means not wanting to do something or feeling unsure about it."},
    {answer_type:"choice",prompt:"What does “fragile” mean?",sentence:"The fragile glass vase was wrapped carefully before it was moved.",options:["Easily broken","Very expensive","Extremely heavy","Made of metal"],answer_key:"Easily broken",explanation:"Fragile objects can break or be damaged easily."}
  ],
  grid_match: [
    {answer_type:"mapping",prompt:"Match each calculation to its correct answer.",items:["6 × 7","9 × 5","12 × 4","8 × 8"],categories:["42","45","48","64"],answer_key:{"6 × 7":"42","9 × 5":"45","12 × 4":"48","8 × 8":"64"},instruction:"Choose one result for every calculation.",explanation:"Use multiplication facts to match each expression."},
    {answer_type:"mapping",prompt:"Match each fraction to its equivalent percentage.",items:["1/2","1/4","3/4","1/5"],categories:["50%","25%","75%","20%"],answer_key:{"1/2":"50%","1/4":"25%","3/4":"75%","1/5":"20%"},instruction:"Match each fraction with the percentage it represents.",explanation:"Convert each fraction to a percentage by multiplying by 100."},
    {answer_type:"mapping",prompt:"Match each unit with the correct measurement.",items:["1 kilometre","1 kilogram","1 litre","1 hour"],categories:["1,000 metres","1,000 grams","1,000 millilitres","60 minutes"],answer_key:{"1 kilometre":"1,000 metres","1 kilogram":"1,000 grams","1 litre":"1,000 millilitres","1 hour":"60 minutes"},instruction:"Choose the equivalent measurement.",explanation:"These are standard metric and time conversions."}
  ],
  memory_match: [
    {answer_type:"mapping",prompt:"Remember the science terms, then match each one to its meaning.",items:["Evaporation","Condensation","Pollination","Photosynthesis"],categories:["Liquid water changes into vapour","Water vapour cools into liquid","Pollen is transferred between flowers","Plants use light to make food"],cards:["Evaporation","Condensation","Pollination","Photosynthesis"],answer_key:{"Evaporation":"Liquid water changes into vapour","Condensation":"Water vapour cools into liquid","Pollination":"Pollen is transferred between flowers","Photosynthesis":"Plants use light to make food"},instruction:"Match every process to its definition.",explanation:"Each term names a different process in the water cycle or plant reproduction."},
    {answer_type:"mapping",prompt:"Remember each country and capital, then match the pairs.",items:["Eswatini","Lesotho","Botswana","Mozambique"],categories:["Mbabane","Maseru","Gaborone","Maputo"],cards:["Mbabane","Maseru","Gaborone","Maputo"],answer_key:{"Eswatini":"Mbabane","Lesotho":"Maseru","Botswana":"Gaborone","Mozambique":"Maputo"},instruction:"Match each country to its capital city.",explanation:"Mbabane is Eswatini's administrative capital; Maseru, Gaborone and Maputo are the capitals of the other countries."},
    {answer_type:"mapping",prompt:"Remember each literary term and match it to the correct description.",items:["Metaphor","Simile","Personification","Alliteration"],categories:["Direct comparison","Comparison using like or as","Giving human qualities to non-human things","Repetition of initial consonant sounds"],cards:["Metaphor","Simile","Personification","Alliteration"],answer_key:{"Metaphor":"Direct comparison","Simile":"Comparison using like or as","Personification":"Giving human qualities to non-human things","Alliteration":"Repetition of initial consonant sounds"},instruction:"Match each literary device to its meaning.",explanation:"These devices help writers create vivid and memorable language."}
  ],
  mental_math_sprint: [
    {answer_type:"number",prompt:"Calculate 46 + 28.",answer_key:74,instruction:"Work it out mentally, then enter the number.",explanation:"46 + 20 = 66, and 66 + 8 = 74."},
    {answer_type:"number",prompt:"Calculate 144 ÷ 12.",answer_key:12,instruction:"Enter the quotient.",explanation:"12 × 12 = 144, so 144 ÷ 12 = 12."},
    {answer_type:"number",prompt:"What is 15% of 200?",answer_key:30,instruction:"Enter the amount.",explanation:"10% of 200 is 20 and 5% is 10, so 15% is 30."}
  ],
  number_sequence_runner: [
    {answer_type:"number",prompt:"Find the missing number.",sequence:[2,4,6,8,null],answer_key:10,instruction:"Enter the next number in the sequence.",explanation:"The pattern adds 2 each time."},
    {answer_type:"number",prompt:"Find the missing number.",sequence:[3,6,12,24,null],answer_key:48,instruction:"Enter the next number in the sequence.",explanation:"Each number is doubled."},
    {answer_type:"number",prompt:"Find the missing number.",sequence:[1,4,9,16,null],answer_key:25,instruction:"Enter the next number in the sequence.",explanation:"These are square numbers: 1², 2², 3², 4² and 5²."}
  ],
  science_sorter: [
    {answer_type:"mapping",prompt:"Sort each animal into its correct vertebrate group.",items:["Whale","Frog","Lizard","Salmon"],categories:["Mammal","Amphibian","Reptile","Fish"],answer_key:{"Whale":"Mammal","Frog":"Amphibian","Lizard":"Reptile","Salmon":"Fish"},instruction:"Choose the group that best describes each animal.",explanation:"Whales are mammals, frogs are amphibians, lizards are reptiles and salmon are fish."},
    {answer_type:"mapping",prompt:"Classify each material by its usual electrical behaviour.",items:["Copper","Rubber","Aluminium","Dry wood"],categories:["Conductor","Insulator"],answer_key:{"Copper":"Conductor","Rubber":"Insulator","Aluminium":"Conductor","Dry wood":"Insulator"},instruction:"Select conductor or insulator for each material.",explanation:"Metals such as copper and aluminium conduct electricity; rubber and dry wood are insulators."},
    {answer_type:"mapping",prompt:"Sort each example into a renewable or non-renewable energy source.",items:["Solar energy","Coal","Wind energy","Petroleum"],categories:["Renewable","Non-renewable"],answer_key:{"Solar energy":"Renewable","Coal":"Non-renewable","Wind energy":"Renewable","Petroleum":"Non-renewable"},instruction:"Classify each energy source.",explanation:"Solar and wind are naturally replenished; coal and petroleum are finite fossil fuels."}
  ],
  spelling_bee: [
    {answer_type:"text",prompt:"Spell the word meaning “the natural world around us”.",hint:"It begins with environ-.",answer_key:"environment",instruction:"Type the complete word.",explanation:"Environment is spelled e-n-v-i-r-o-n-m-e-n-t."},
    {answer_type:"text",prompt:"Spell the word meaning “needed or required”.",hint:"It begins with necess-.",answer_key:"necessary",instruction:"Type the complete word.",explanation:"Necessary is spelled n-e-c-e-s-s-a-r-y."},
    {answer_type:"text",prompt:"Spell the word meaning “a chance to do something”.",hint:"It begins with opportun-.",answer_key:"opportunity",instruction:"Type the complete word.",explanation:"Opportunity is spelled o-p-p-o-r-t-u-n-i-t-y."}
  ],
  target_24: [
    {answer_type:"accepted_expression",prompt:"Use all four numbers to make 24.",numbers:[9,3,2,1],target:24,answer_key:"9*3-2-1",instruction:"Use each number exactly once with +, −, × or ÷.",explanation:"9 × 3 − 2 − 1 = 24."},
    {answer_type:"accepted_expression",prompt:"Use all four numbers to make 24.",numbers:[6,4,2,2],target:24,answer_key:"6*4+2-2",instruction:"Use each number exactly once with +, −, × or ÷.",explanation:"6 × 4 + 2 − 2 = 24."},
    {answer_type:"accepted_expression",prompt:"Use all four numbers to make 24.",numbers:[8,3,2,2],target:24,answer_key:"8*3+2-2",instruction:"Use each number exactly once with +, −, × or ÷.",explanation:"8 × 3 + 2 − 2 = 24."}
  ],
  time_anchor: [
    {answer_type:"time",prompt:"Read the analogue clock. What time is shown?",hour_hand:3,minute_hand:30,answer_key:"03:30",instruction:"Enter the time in HH:MM format.",explanation:"The minute hand points to 6 (30 minutes) and the hour hand is between 3 and 4."},
    {answer_type:"time",prompt:"Read the analogue clock. What time is shown?",hour_hand:10,minute_hand:15,answer_key:"10:15",instruction:"Enter the time in HH:MM format.",explanation:"The minute hand points to 3 (15 minutes) and the hour is 10."},
    {answer_type:"time",prompt:"Read the analogue clock. What time is shown?",hour_hand:7,minute_hand:45,answer_key:"07:45",instruction:"Enter the time in HH:MM format.",explanation:"The minute hand points to 9 (45 minutes) and the hour is 7."}
  ],
  who_am_i: [
    {answer_type:"choice",prompt:"Which scientific process am I?",clues:["I occur in green plants.","I use energy from sunlight.","I produce glucose and oxygen."],options:["Photosynthesis","Respiration","Pollination","Evaporation"],answer_key:"Photosynthesis",instruction:"Choose the concept that fits all the clues.",explanation:"Photosynthesis uses light energy to make glucose from carbon dioxide and water."},
    {answer_type:"choice",prompt:"Which geographical feature am I?",clues:["I am an imaginary line.","I lie at 0° latitude.","I divide Earth into the Northern and Southern Hemispheres."],options:["Equator","Prime Meridian","Tropic of Capricorn","Arctic Circle"],answer_key:"Equator",instruction:"Choose the correct feature.",explanation:"The Equator is the imaginary line at 0° latitude."},
    {answer_type:"choice",prompt:"Which part of a plant am I?",clues:["I absorb water and mineral salts.","I usually grow below the soil.","I help anchor the plant."],options:["Root","Leaf","Flower","Fruit"],answer_key:"Root",instruction:"Choose the correct plant structure.",explanation:"Roots absorb water and minerals and anchor the plant."}
  ],
  word_snap: [
    {answer_type:"choice",prompt:"Choose the closest meaning of “abundant”.",options:["Plentiful","Rare","Empty","Fragile"],answer_key:"Plentiful",instruction:"Select the closest synonym.",explanation:"Abundant means existing in large quantities; plentiful is a close synonym."},
    {answer_type:"choice",prompt:"Choose the closest meaning of “cautious”.",options:["Careful","Reckless","Confused","Impatient"],answer_key:"Careful",instruction:"Select the closest synonym.",explanation:"Cautious means taking care to avoid danger or mistakes."},
    {answer_type:"choice",prompt:"Choose the closest meaning of “ancient”.",options:["Very old","Brand new","Temporary","Modern"],answer_key:"Very old",instruction:"Select the closest synonym.",explanation:"Ancient describes something belonging to the distant past."}
  ]
};

export function getLocalPracticeRound(gameKey: string): LocalPracticeChallenge | null {
  const available = rounds[gameKey] ?? [];
  if (!available.length) return null;
  return available[Math.floor(Math.random() * available.length)];
}
