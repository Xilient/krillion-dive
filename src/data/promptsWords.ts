import type { AnswerEntry, PackId, PromptData } from '../types/game';

type RawAns = string | [string, string]; // optional pipe-separated aliases
type RawKrillion = [string, string, string?]; // [text, 1-sentence lore, optional pipe-separated aliases]
interface RawTiers {
  plankton: RawAns[];
  too_clever: RawAns[];
  schooler: RawAns[];
  rare: RawAns[];
  deep_cut: RawAns[];
  krillion: RawKrillion[];
}

function build(id: string, pack: PackId, category: string, prompt: string, t: RawTiers): PromptData {
  const map = (tier: Exclude<AnswerEntry['tier'], 'krillion'>, list: RawAns[]): AnswerEntry[] =>
    list.map((item) =>
      typeof item === 'string'
        ? { text: item, tier }
        : { text: item[0], tier, aliases: item[1].split('|').map((s) => s.trim()).filter(Boolean) },
    );
  const krillion: AnswerEntry[] = t.krillion.map(([text, lore, al]) =>
    al
      ? { text, tier: 'krillion', lore, aliases: al.split('|').map((s) => s.trim()).filter(Boolean) }
      : { text, tier: 'krillion', lore },
  );
  return {
    id, pack, category, prompt,
    answers: [
      ...map('plankton', t.plankton),
      ...map('too_clever', t.too_clever),
      ...map('schooler', t.schooler),
      ...map('rare', t.rare),
      ...map('deep_cut', t.deep_cut),
      ...krillion,
    ],
  };
}

const P: PackId = 'words';

export const WORDS_PROMPTS: PromptData[] = [
  build('words-01', P, 'Rhymes', 'Name a word that rhymes with "cat"', {
    plankton: ['Hat', 'Bat', 'Mat', 'Rat', 'Sat'],
    too_clever: ['Cravat', 'Aristocrat'],
    schooler: ['Fat', 'Flat', 'Chat', 'That', 'Pat', 'Splat'],
    rare: ['Combat', 'Thermostat', 'Doormat', 'Acrobat', 'Diplomat', 'Habitat'],
    deep_cut: ['Ziggurat', 'Laundromat', 'Autocrat', 'Concordat', 'Photostat'],
    krillion: [
      ['Plutocrat', 'A ruler-by-wealth, and the only rhyme for cat that comes with a yacht.'],
      ['Ararat', 'The mountain where Noah parked the ark — the cats on board approved.'],
    ],
  }),
  build('words-02', P, 'Synonyms', 'Name a synonym for "happy"', {
    plankton: ['Joyful', 'Glad', 'Cheerful', 'Content', 'Pleased'],
    too_clever: ['Elated', 'Ecstatic'],
    schooler: ['Delighted', 'Merry', 'Jolly', 'Thrilled', 'Upbeat', 'Overjoyed'],
    rare: ['Jubilant', 'Buoyant', 'Blissful', 'Chipper', 'Gleeful', 'Euphoric'],
    deep_cut: ['Blithe', 'Sunny', 'Exultant', 'Jocund', 'Joyous'],
    krillion: [
      ['Gruntled', 'A back-formation from "disgruntled" that P.G. Wodehouse made famous — happiness, but grudgingly.'],
      ['Felicitous', 'Technically means "well-suited," but anyone who uses it at a party is clearly very pleased with themselves.'],
    ],
  }),
  build('words-03', P, 'Suffixes', 'Name a word ending in "-ology"', {
    plankton: ['Biology', 'Psychology', 'Technology', 'Geology', 'Zoology'],
    too_clever: ['Apology', 'Anthology'],
    schooler: ['Sociology', 'Astrology', 'Archaeology', 'Mythology', 'Ecology', 'Theology'],
    rare: ['Cardiology', 'Meteorology', 'Etymology', 'Entomology', 'Criminology', 'Seismology'],
    deep_cut: ['Ichthyology', 'Herpetology', 'Oology', 'Speleology', 'Dendrology'],
    krillion: [
      ['Carcinology', 'The study of crustaceans — so yes, there are people whose whole job is krill.'],
      ['Eschatology', 'The study of the end of the world, which is one way to skip ahead.'],
    ],
  }),
  build('words-04', P, 'Wordplay', 'Name a palindrome word', {
    plankton: ['Racecar', 'Level', 'Mom', 'Dad', 'Kayak'],
    too_clever: ['Tattarrattat', 'Rotavator'],
    schooler: ['Noon', 'Radar', 'Civic', 'Madam', 'Refer', 'Wow'],
    rare: ['Rotor', 'Stats', 'Deified', 'Reviver', 'Tenet', 'Repaper'],
    deep_cut: ['Redivider', 'Rotator', 'Minim', 'Sagas', 'Solos'],
    krillion: [
      ['Malayalam', 'A language of southern India whose own name reads the same both ways — very on-brand.'],
      ['Detartrated', 'A chemistry word so contrived it exists mostly to win palindrome contests.'],
    ],
  }),
  build('words-05', P, 'Letters', 'Name a word that starts with "Q"', {
    plankton: ['Queen', 'Quick', 'Question', 'Quiet', 'Quilt'],
    too_clever: ['Qi', 'Qat'],
    schooler: ['Quack', 'Quarter', 'Quiz', 'Quote', 'Quest', 'Quail'],
    rare: ['Quagmire', 'Quarantine', 'Quibble', 'Quixotic', 'Quintessential', 'Quandary'],
    deep_cut: ['Quidnunc', 'Quotidian', 'Quokka', 'Quahog', 'Quisling'],
    krillion: [
      ['Qintar', 'An Albanian coin worth 1/100 of a lek — a Scrabble lifesaver without a U.'],
      ['Quomodocunquize', 'A 17th-century word meaning to make money by any means possible — the original hustle.'],
    ],
  }),
  build('words-06', P, 'Collective Nouns', 'Name a collective noun for a group of animals (a ___ of ...)', {
    plankton: ['Pack', 'Herd', 'Flock', 'School', 'Swarm'],
    too_clever: ['Murder', 'Parliament'],
    schooler: ['Pride', 'Pod', 'Gaggle', 'Colony', 'Litter', 'Hive'],
    rare: ['Murmuration', 'Crash', 'Tower', 'Bloat', 'Business', 'Shrewdness'],
    deep_cut: ['Exaltation', 'Unkindness', 'Clowder', 'Smack', 'Ambush'],
    krillion: [
      ['Charm', 'A charm of goldfinches — the only collective noun that sounds like a spell.'],
      ['Shiver', 'A shiver of sharks, which is also the correct physical response.'],
    ],
  }),
  build('words-07', P, 'Loanwords', 'Name an English word borrowed from French', {
    plankton: ['Café', 'Ballet', 'Restaurant', 'Croissant', 'Menu'],
    too_clever: ['Déjà vu', 'Rendezvous'],
    schooler: ['Bouquet', 'Genre', 'Cliché', 'Entrepreneur', 'Chauffeur', 'Souvenir'],
    rare: ['Faux pas', 'Laissez-faire', 'Sabotage', 'Chic', 'Fiancé', 'Bourgeois'],
    deep_cut: ['Ennui', 'Raison d\'être', 'Cul-de-sac', 'Esprit de corps', 'Je ne sais quoi'],
    krillion: [
      ['Esprit de l\'escalier', 'The perfect comeback you think of on the stairs on the way out — far too late.', 'Staircase wit'],
      ['Flâneur', 'A professional aimless stroller, the only career path that is purely vibes.', 'Flaneur'],
    ],
  }),
  build('words-08', P, 'Onomatopoeia', 'Name an onomatopoeia', {
    plankton: ['Boom', 'Buzz', 'Bang', 'Pop', 'Splash'],
    too_clever: ['Onomatopoeia', 'Kerplunk'],
    schooler: ['Sizzle', 'Hiss', 'Crash', 'Woof', 'Meow', 'Tick-tock'],
    rare: ['Thud', 'Whoosh', 'Clatter', 'Gurgle', 'Zap', 'Murmur'],
    deep_cut: ['Susurrus', 'Plink', 'Thwack', 'Kerfuffle', 'Brouhaha'],
    krillion: [
      ['Glug', 'The sound of a diver who forgot to check the air gauge.'],
      ['Borborygmus', 'The rumbling of your stomach, given a name as noisy as the sound itself.'],
    ],
  }),
  build('words-09', P, 'Synonyms', 'Name a synonym for "big"', {
    plankton: ['Large', 'Huge', 'Giant', 'Enormous', 'Massive'],
    too_clever: ['Ginormous', 'Humongous'],
    schooler: ['Gigantic', 'Vast', 'Immense', 'Colossal', 'Jumbo', 'Mammoth'],
    rare: ['Tremendous', 'Monumental', 'Titanic', 'Hefty', 'Bulky', 'Mega'],
    deep_cut: ['Gargantuan', 'Brobdingnagian', 'Leviathan', 'Elephantine', 'Cyclopean'],
    krillion: [
      ['Pythonic', 'Python-sized, not code-sized — though the programmers will argue.'],
      ['Thumping', 'British for "very big," as in a thumping majority, as in nobody guessed this.'],
    ],
  }),
  build('words-10', P, 'Phobias', 'Name a phobia', {
    plankton: ['Arachnophobia', 'Claustrophobia', 'Acrophobia', 'Agoraphobia', 'Germophobia'],
    too_clever: ['Hippopotomonstrosesquippedaliophobia', 'Triskaidekaphobia'],
    schooler: ['Xenophobia', 'Hydrophobia', 'Nyctophobia', 'Trypophobia', 'Aerophobia', 'Coulrophobia'],
    rare: ['Thalassophobia', 'Ophidiophobia', 'Glossophobia', 'Mysophobia', 'Cynophobia', 'Emetophobia'],
    deep_cut: ['Nomophobia', 'Philophobia', 'Somniphobia', 'Ergophobia', 'Pogonophobia'],
    krillion: [
      ['Arachibutyrophobia', 'The fear of peanut butter sticking to the roof of your mouth — oddly specific, deeply relatable.'],
      ['Ichthyophobia', 'Fear of fish, which makes this an awkward game to be playing.'],
    ],
  }),
  build('words-11', P, 'Compound Words', 'Name a compound word that starts with "sun"', {
    plankton: ['Sunflower', 'Sunshine', 'Sunglasses', 'Sunset', 'Sunrise'],
    too_clever: ['Sundae', 'Sunday'],
    schooler: ['Sunburn', 'Sunscreen', 'Sunlight', 'Sunbeam', 'Sundial', 'Sunroof'],
    rare: ['Sunspot', 'Sunbathe', 'Sundown', 'Suntan', 'Sunstroke', 'Sunlit'],
    deep_cut: ['Sundog', 'Sunfish', 'Sundress', 'Sunbird', 'Sunup'],
    krillion: [
      ['Sundowner', 'Either an evening cocktail or an Aussie drifter who shows up at dinnertime — both welcome.'],
      ['Sunstone', 'A glittering feldspar Vikings may have used to find the sun through fog.'],
    ],
  }),
  build('words-12', P, 'Portmanteaus', 'Name a portmanteau word', {
    plankton: ['Brunch', 'Smog', 'Motel', 'Spork', 'Emoticon'],
    too_clever: ['Chortle', 'Frenemy'],
    schooler: ['Podcast', 'Blog', 'Sitcom', 'Hangry', 'Labradoodle', 'Staycation'],
    rare: ['Infomercial', 'Bromance', 'Cosplay', 'Mockumentary', 'Webinar', 'Chillax'],
    deep_cut: ['Galumph', 'Slithy', 'Gerrymander', 'Smaze', 'Liger'],
    krillion: [
      ['Mimsy', 'Lewis Carroll\'s "miserable + flimsy," explained in-book by Humpty Dumpty himself.'],
      ['Snirtle', 'Snort + chortle: a snicker so sneaky most dictionaries missed it.'],
    ],
  }),
  build('words-13', P, 'Spelling', 'Name a word with a silent "K"', {
    plankton: ['Knife', 'Knee', 'Know', 'Knock', 'Knight'],
    too_clever: ['Knish', 'Knave'],
    schooler: ['Knot', 'Knit', 'Knob', 'Knuckle', 'Knowledge', 'Kneel'],
    rare: ['Knack', 'Knapsack', 'Knelt', 'Knickers', 'Knoll', 'Knead'],
    deep_cut: ['Knell', 'Knurl', 'Knout', 'Knavery', 'Knickknack'],
    krillion: [
      ['Knur', 'A hard knot in wood, so obscure even the K looks surprised to be silent.'],
      ['Knop', 'A decorative knob on a goblet stem — the K came for the party, not to speak.'],
    ],
  }),
  build('words-14', P, 'Loanwords', 'Name an English word borrowed from Japanese', {
    plankton: ['Sushi', 'Karate', 'Emoji', 'Anime', 'Tsunami'],
    too_clever: ['Tycoon', 'Honcho'],
    schooler: ['Karaoke', 'Origami', 'Ninja', 'Samurai', 'Ramen', 'Bonsai'],
    rare: ['Haiku', 'Futon', 'Umami', 'Manga', 'Kimono', 'Sake'],
    deep_cut: ['Kaizen', 'Ikebana', 'Shiitake', 'Rickshaw', 'Satsuma'],
    krillion: [
      ['Kudzu', 'A Japanese vine imported to stop erosion that now eats the American South.'],
      ['Skosh', 'GI slang for "a little bit," from sukoshi — borrowed during the Korean War and never returned.'],
    ],
  }),
  build('words-15', P, 'Synonyms', 'Name a synonym for "said"', {
    plankton: ['Told', 'Asked', 'Yelled', 'Whispered', 'Shouted'],
    too_clever: ['Chortled', 'Expostulated'],
    schooler: ['Replied', 'Stated', 'Exclaimed', 'Muttered', 'Answered', 'Remarked'],
    rare: ['Mumbled', 'Declared', 'Announced', 'Snapped', 'Murmured', 'Retorted'],
    deep_cut: ['Quipped', 'Opined', 'Averred', 'Interjected', 'Intoned'],
    krillion: [
      ['Quoth', 'Fossil verb that survives almost entirely thanks to a raven saying "Nevermore."'],
      ['Ululated', 'Said, but with a long, wavering howl — great for drama, terrible for dialogue tags.'],
    ],
  }),
  build('words-16', P, 'Rhymes', 'Name a word that rhymes with "light"', {
    plankton: ['Night', 'Bright', 'Fight', 'Kite', 'White'],
    too_clever: ['Kryptonite', 'Dynamite'],
    schooler: ['Right', 'Might', 'Sight', 'Tight', 'Bite', 'Height'],
    rare: ['Delight', 'Frostbite', 'Termite', 'Satellite', 'Appetite', 'Invite'],
    deep_cut: ['Troglodyte', 'Neophyte', 'Stalactite', 'Erudite', 'Anthracite'],
    krillion: [
      ['Mesquite', 'A desert tree that smokes brisket beautifully and rhymes better than you expected.'],
      ['Luddite', 'An anti-machine rebel — fitting, since this light rhymes without electricity.'],
    ],
  }),
  build('words-17', P, 'Greetings', 'Name a way to say "hello" in another language', {
    plankton: ['Hola', 'Bonjour', 'Ciao', 'Konnichiwa', 'Aloha'],
    too_clever: ['Sawubona', 'Kia ora'],
    schooler: ['Hallo', 'Namaste', 'Ni hao', 'Salut', 'Olá', 'Shalom'],
    rare: ['Annyeong', 'Sawasdee', 'Jambo', 'Merhaba', 'Privet', 'Salaam'],
    deep_cut: ['Szia', 'Hej', 'Ahoj', 'Kumusta', 'Dia dhuit'],
    krillion: [
      ['Mingalaba', 'The Burmese hello, which literally wishes you an auspicious encounter.'],
      ['Tere', 'Estonian hello — four letters, zero effort, maximum efficiency.'],
    ],
  }),
  build('words-18', P, 'Compound Words', 'Name a word ending in "fish"', {
    plankton: ['Goldfish', 'Starfish', 'Jellyfish', 'Catfish', 'Swordfish'],
    too_clever: ['Selfish', 'Crawfish'],
    schooler: ['Shellfish', 'Blowfish', 'Clownfish', 'Pufferfish', 'Monkfish', 'Sunfish'],
    rare: ['Lionfish', 'Dogfish', 'Cuttlefish', 'Anglerfish', 'Flatfish', 'Codfish'],
    deep_cut: ['Oarfish', 'Wolffish', 'Ratfish', 'Lumpfish', 'Hagfish'],
    krillion: [
      ['Elfish', 'Not a sea creature at all, just an adjective that sneaks in like a mischievous sprite.'],
      ['Garfish', 'A needle-nosed fish with green bones, which is exactly as alarming as it sounds.'],
    ],
  }),
  build('words-19', P, 'Shakespeare', 'Name a word first recorded in Shakespeare', {
    plankton: ['Bedroom', 'Lonely', 'Swagger', 'Eyeball', 'Fashionable'],
    too_clever: ['Bedazzled', 'Puking'],
    schooler: ['Assassination', 'Gossip', 'Addiction', 'Uncomfortable', 'Laughable', 'Majestic'],
    rare: ['Dauntless', 'Lackluster', 'Moonbeam', 'Zany', 'Scuffle', 'Gloomy'],
    deep_cut: ['Obscene', 'Barefaced', 'Bloodstained', 'Lustrous', 'Unreal'],
    krillion: [
      ['Cold-blooded', 'King John gave us this one — four centuries before anyone used it for reptiles at the dinner table.'],
      ['Elbow', 'As a verb, "to elbow" first shows up in King Lear — shoving your way into the dictionary.'],
    ],
  }),
  build('words-20', P, 'Synonyms', 'Name a synonym for "small"', {
    plankton: ['Tiny', 'Little', 'Mini', 'Petite', 'Short'],
    too_clever: ['Teeny-weeny', 'Itsy-bitsy'],
    schooler: ['Minute', 'Miniature', 'Compact', 'Wee', 'Microscopic', 'Pocket-sized'],
    rare: ['Minuscule', 'Diminutive', 'Puny', 'Slight', 'Pint-sized', 'Bite-sized'],
    deep_cut: ['Lilliputian', 'Infinitesimal', 'Bantam', 'Pygmy', 'Elfin'],
    krillion: [
      ['Krill-sized', 'The official unit of smallness around here — and we take it personally.'],
      ['Picayune', 'Named for a tiny Spanish coin, so small it now mostly means "petty."'],
    ],
  }),
  build('words-21', P, 'Spelling', 'Name a word containing "ough"', {
    plankton: ['Though', 'Through', 'Tough', 'Cough', 'Enough'],
    too_clever: ['Hiccough', 'Slough'],
    schooler: ['Rough', 'Dough', 'Thought', 'Bought', 'Thorough', 'Bough'],
    rare: ['Plough', 'Drought', 'Borough', 'Fought', 'Sought', 'Trough'],
    deep_cut: ['Lough', 'Furlough', 'Doughty', 'Sough', 'Chough'],
    krillion: [
      ['Brougham', 'A carriage (and a lord) pronounced "broom," proving "ough" has no rules at all.'],
      ['Clough', 'A Northern English ravine, said "cluff," just to keep everyone on their toes.'],
    ],
  }),
];
