import type { AnswerEntry, PromptData } from '../types/game';

// Compact authoring format. Aliases are pipe-separated.
type RawAns = string | [text: string, aliases: string];
type RawKrillion = [text: string, lore: string, aliases?: string];
interface RawTierMap {
  plankton: RawAns[];
  too_clever: RawAns[];
  schooler: RawAns[];
  rare: RawAns[];
  deep_cut: RawAns[];
  krillion: RawKrillion[];
}

const splitAliases = (s?: string): string[] | undefined =>
  s ? s.split('|').map((a) => a.trim()).filter(Boolean) : undefined;

function ans(raw: RawAns, tier: Exclude<AnswerEntry['tier'], 'krillion'>): AnswerEntry {
  if (typeof raw === 'string') return { text: raw, tier };
  return { text: raw[0], tier, aliases: splitAliases(raw[1]) };
}

function P(n: number, category: string, prompt: string, t: RawTierMap): PromptData {
  const answers: AnswerEntry[] = [
    ...t.plankton.map((a) => ans(a, 'plankton')),
    ...t.too_clever.map((a) => ans(a, 'too_clever')),
    ...t.schooler.map((a) => ans(a, 'schooler')),
    ...t.rare.map((a) => ans(a, 'rare')),
    ...t.deep_cut.map((a) => ans(a, 'deep_cut')),
    ...t.krillion.map(([text, lore, aliases]) => {
      const e: AnswerEntry = { text, tier: 'krillion', lore };
      const al = splitAliases(aliases);
      if (al) e.aliases = al;
      return e;
    }),
  ];
  return { id: `ocean-${String(n).padStart(2, '0')}`, pack: 'ocean', category, prompt, answers };
}

export const OCEAN_PROMPTS_A: PromptData[] = [
  P(1, 'Food', 'Name a noodle dish', {
    plankton: ['Ramen', ['Spaghetti', 'spaghetti bolognese'], 'Pad Thai', ['Lo Mein', 'lomein'], 'Chow Mein'],
    too_clever: [['Pho', 'phở'], 'Udon', 'Soba', 'Lasagna'],
    schooler: ['Laksa', ['Japchae', 'chapchae'], 'Pad See Ew', 'Drunken Noodles', 'Yakisoba', 'Mac and Cheese', 'Chow Fun', 'Fettuccine Alfredo', 'Bun Cha', 'Mee Goreng', 'Pancit', 'Naengmyeon', 'Carbonara'],
    rare: ['Khao Soi', 'Dan Dan Noodles', 'Jajangmyeon', 'Cold Sesame Noodles', 'Mohinga', 'Char Kway Teow', ['Bun Bo Hue', 'bún bò huế'], 'Hokkien Mee', 'Kalguksu', 'Mee Siam', 'Cao Lau'],
    deep_cut: ['Biang Biang', ['Fideuà', 'fideua'], 'Lagman', 'Pici', 'Spätzle', 'Kuksu', 'Rasta Pasta', 'Lanzhou Beef Noodles', 'Reshteh'],
    krillion: [
      ['Testaroli', 'Arguably the oldest pasta in Italy — cooked like a crêpe on a griddle, then cut into diamonds.'],
      ['Hōtō', 'A thick, flat Yamanashi noodle stewed with pumpkin, allegedly beloved by samurai lord Takeda Shingen.', 'hoto|houtou'],
      ['Kuy Teav', 'Cambodia’s pork-broth breakfast noodle soup — slurped before sunrise across Phnom Penh.'],
    ],
  }),
  P(2, 'Drinks', 'Name a hot drink', {
    plankton: ['Coffee', 'Tea', ['Hot Chocolate', 'hot cocoa|cocoa'], 'Latte', 'Cappuccino'],
    too_clever: ['Matcha', ['Chai', 'masala chai|chai tea'], 'Espresso', 'Mulled Wine'],
    schooler: ['Hot Toddy', 'Irish Coffee', 'Cider', 'Mocha', 'Americano', 'Golden Milk', 'Glühwein', 'Eggnog', 'Green Tea', 'Earl Grey', 'Herbal Tea', 'Turkish Coffee', 'Bone Broth', 'London Fog'],
    rare: ['Genmaicha', 'Yerba Mate', 'Rooibos', 'Cortado', 'Champurrado', 'Wassail', 'Butter Tea', 'Teh Tarik', 'Hojicha', 'Café de Olla', 'Glögg'],
    deep_cut: ['Atole', 'Boza', ['Kahwa', 'kehwa'], 'Posset', 'Bovril', 'Ponche', 'Canelazo', 'Sujeonggwa'],
    krillion: [
      ['Sahlab', 'An Ottoman orchid-tuber milk drink — flour ground from wild orchid roots thickens it into a silky hug.', 'salep|sahlep|salepi'],
      ['Anijsmelk', 'Dutch hot milk sweetened and spiked with anise — the bedtime drink of ice-skating grandparents.'],
      ['Caudle', 'A medieval warm gruel of wine, eggs, and spices served to new mothers and the merely hungover.'],
    ],
  }),
  P(3, 'Drinks', 'Name a variety of wine', {
    plankton: ['Cabernet Sauvignon', 'Chardonnay', 'Merlot', 'Pinot Noir', 'Pinot Grigio'],
    too_clever: ['Sauvignon Blanc', 'Malbec', 'Riesling', ['Shiraz', 'syrah']],
    schooler: ['Zinfandel', 'Moscato', 'Prosecco', 'Rosé', 'Sangiovese', 'Tempranillo', 'Grenache', 'Chenin Blanc', 'Gewürztraminer', 'Champagne', 'Port', 'Sherry', 'Viognier', 'Pinot Blanc'],
    rare: [['Carménère', 'carmenere'], 'Nebbiolo', 'Barbera', 'Grüner Veltliner', 'Albariño', 'Mourvèdre', 'Petite Sirah', 'Gamay', 'Torrontés', 'Vermentino', 'Cabernet Franc', 'Primitivo'],
    deep_cut: ['Tannat', 'Xinomavro', 'Sagrantino', 'Plavac Mali', 'Assyrtiko', 'Aglianico', 'Furmint', 'Pinotage', 'Saperavi', 'Touriga Nacional'],
    krillion: [
      ['Rkatsiteli', 'One of the world’s oldest grapes, fermented in Georgian clay qvevri buried underground for millennia.'],
      ['Mavrud', 'A dark Bulgarian grape so revered that legend claims a lion-wrestling hero drew his strength from it.'],
      ['Zweigelt', 'Austria’s most-planted red grape, named after the scientist who crossed it in 1922 — not after anything poetic.'],
    ],
  }),
  P(4, 'Geography', 'Name a country with a coastline', {
    plankton: [['United States', 'usa|us|america|united states of america'], 'France', 'Japan', 'Brazil', 'Australia'],
    too_clever: ['Canada', 'Italy', 'Mexico', ['United Kingdom', 'uk|britain|great britain'], 'Spain'],
    schooler: ['India', 'China', 'Greece', 'Portugal', 'Norway', 'Chile', 'Indonesia', 'Philippines', 'Thailand', 'Egypt', 'South Africa', 'Turkey', 'Croatia', 'Peru', 'Argentina', 'Vietnam'],
    rare: ['Kiribati', 'Djibouti', 'Suriname', 'Eritrea', 'Palau', 'Belize', 'Mauritania', 'Montenegro', 'Brunei', 'Oman', 'Guyana', 'Gabon'],
    deep_cut: ['Comoros', ['São Tomé and Príncipe', 'sao tome|sao tome and principe'], 'Tuvalu', 'Nauru', 'Timor-Leste', 'Equatorial Guinea', 'Guinea-Bissau', 'Vanuatu'],
    krillion: [
      ['Slovenia', 'Holds just about 47 km of Adriatic coast — less shoreline than a decent jog.'],
      ['Bosnia and Herzegovina', 'Its whole coast is the tiny town of Neum, about 20 km that splits Croatia in two.', 'bosnia'],
      ['Monaco', 'Barely 4 km of Riviera — yet more yachts per metre than anywhere on Earth.'],
    ],
  }),
  P(5, 'Language', 'Name an interjection or exclamation', {
    plankton: ['Wow', 'Ouch', 'Oops', 'Hey', 'Oh'],
    too_clever: ['Yikes', 'Hooray', 'Whoa', 'Ugh', 'Yay'],
    schooler: ['Bingo', 'Eureka', 'Phew', 'Huh', 'Aha', 'Alas', 'Bravo', 'Shh', 'Yippee', 'Ahoy', 'Hmm', 'Darn', 'Gosh', 'Golly', 'Whoops', 'Boo'],
    rare: ['Gadzooks', 'Egad', 'Zounds', 'Fiddlesticks', 'Crikey', 'Blimey', 'Jeepers', 'Huzzah', 'Tally-ho', 'Cowabunga', 'Yowza', 'Criminy'],
    deep_cut: ['Odds bodkins', 'Forsooth', 'Gee Whiz', 'Jiminy Cricket', 'Great Scott', 'Lawks', 'Strewth', 'Zoinks'],
    krillion: [
      ['Gramercy', 'Originally “grant mercy” — a medieval way of shouting thank-you with real surprise.'],
      ['Sakes alive', 'A 19th-century American minced oath for when “goodness gracious” simply wasn’t enough.'],
      ['Ods fish', 'A favourite oath of King Charles II, a sanitized “God’s flesh” fit for the royal court.'],
    ],
  }),
  P(6, 'Music', 'Name a musical instrument', {
    plankton: ['Piano', 'Guitar', 'Drums', 'Violin', 'Flute'],
    too_clever: ['Saxophone', 'Trumpet', 'Ukulele', 'Harp'],
    schooler: ['Cello', 'Clarinet', 'Trombone', 'Banjo', 'Accordion', 'Harmonica', 'Tuba', 'Oboe', 'Viola', 'Xylophone', 'Bagpipes', 'Bass', 'Mandolin', 'Organ', 'French Horn', 'Bassoon'],
    rare: ['Sitar', 'Didgeridoo', 'Theremin', 'Bouzouki', 'Harpsichord', 'Glockenspiel', 'Kalimba', 'Hurdy-Gurdy', 'Dulcimer', 'Bodhrán', 'Koto', 'Shamisen'],
    deep_cut: ['Ondes Martenot', 'Nyckelharpa', 'Erhu', 'Duduk', 'Kora', 'Serpent', 'Crwth', 'Oud', 'Hang Drum'],
    krillion: [
      ['Glass Armonica', 'Benjamin Franklin invented it, and rumours once claimed its eerie tones drove players mad.'],
      ['Ophicleide', 'A keyed brass beast that ruled 19th-century orchestras until the tuba politely shoved it aside.'],
      ['Stalacpipe Organ', 'Rubber mallets tap cave stalactites in Virginia’s Luray Caverns — the world’s largest instrument.'],
    ],
  }),
  P(7, 'Food', 'Name a cheese', {
    plankton: ['Cheddar', 'Mozzarella', 'Parmesan', 'Swiss', 'Brie'],
    too_clever: ['Gouda', 'Feta', 'Camembert', 'Blue Cheese'],
    schooler: ['Gruyère', 'Provolone', 'Ricotta', 'Gorgonzola', 'Monterey Jack', 'Pepper Jack', 'Halloumi', 'Manchego', 'Emmental', 'Roquefort', 'Stilton', 'Colby', 'Cottage Cheese', 'Cream Cheese', 'Mascarpone', 'Burrata', 'Havarti'],
    rare: ['Taleggio', 'Comté', 'Pecorino', 'Raclette', 'Edam', 'Fontina', 'Paneer', 'Queso Fresco', 'Wensleydale', 'Limburger', 'Asiago', 'Jarlsberg'],
    deep_cut: ['Époisses', 'Reblochon', 'Stinking Bishop', 'Mimolette', 'Oaxaca', 'Caciocavallo', 'Brunost', 'Tête de Moine', 'Vacherin'],
    krillion: [
      ['Casu Marzu', 'A Sardinian pecorino deliberately ripened by live insect larvae — eaten wriggling, at your own risk.'],
      ['Pule', 'Made from Balkan donkey milk, it’s among the most expensive cheeses in the world.'],
      ['Milbenkäse', 'A German cheese aged by cheese mites, whose munching gives the rind its distinctive tang.', 'milbenkase'],
    ],
  }),
  P(8, 'Nature', 'Name a sea creature', {
    plankton: ['Shark', 'Dolphin', 'Whale', 'Octopus', 'Jellyfish'],
    too_clever: ['Starfish', 'Seahorse', 'Crab', 'Squid', 'Clownfish'],
    schooler: ['Sea Turtle', 'Stingray', 'Lobster', 'Eel', 'Sea Urchin', 'Manta Ray', 'Orca', 'Seal', 'Walrus', 'Coral', 'Shrimp', 'Barracuda', 'Pufferfish', 'Sea Lion', 'Narwhal', 'Swordfish'],
    rare: ['Anglerfish', 'Nudibranch', 'Cuttlefish', 'Sea Cucumber', 'Mantis Shrimp', 'Dugong', 'Manatee', 'Moray Eel', 'Lionfish', 'Hagfish', 'Sea Anemone', 'Krill', 'Sunfish'],
    deep_cut: ['Blobfish', 'Gulper Eel', 'Vampire Squid', 'Sea Pig', 'Barreleye', 'Leafy Sea Dragon', 'Siphonophore', 'Frilled Shark', 'Coelacanth'],
    krillion: [
      ['Yeti Crab', 'A furry crab that farms bacteria on its arm hairs beside deep-sea hydrothermal vents.'],
      ['Pyrosome', 'A glowing colonial tube of clones big enough for a diver to swim inside.'],
      ['Bone-Eating Snot Flower', 'Osedax worms dissolve whale skeletons on the seafloor — and yes, that’s the real nickname.', 'osedax'],
    ],
  }),
  P(9, 'Drinks', 'Name a cocktail', {
    plankton: ['Margarita', 'Mojito', 'Martini', 'Cosmopolitan', 'Piña Colada'],
    too_clever: ['Old Fashioned', 'Manhattan', 'Negroni', 'Daiquiri'],
    schooler: ['Bloody Mary', 'Mai Tai', 'Long Island Iced Tea', 'Moscow Mule', 'Whiskey Sour', 'Aperol Spritz', 'Tequila Sunrise', 'Sex on the Beach', 'Mimosa', 'White Russian', 'Espresso Martini', 'Paloma', 'Gin and Tonic', 'Caipirinha', 'Dark and Stormy'],
    rare: ['Sazerac', 'Sidecar', 'Gimlet', 'Mint Julep', 'Tom Collins', 'French 75', 'Pisco Sour', 'Boulevardier', 'Aviation', 'Last Word', 'Bellini', 'Zombie', 'Hurricane'],
    deep_cut: ['Corpse Reviver', 'Vieux Carré', 'Ramos Gin Fizz', 'Clover Club', 'Hanky Panky', 'Bee’s Knees', 'Penicillin', 'Jungle Bird', 'Brandy Alexander'],
    krillion: [
      ['Sourtoe Cocktail', 'A Yukon shot garnished with a real mummified human toe — you must let it touch your lips.'],
      ['Satan’s Whiskers', 'A 1930s Savoy classic of gin, vermouths, and orange — far more charming than it sounds.', 'satans whiskers'],
      ['Monkey Gland', 'Named after a 1920s surgeon who grafted monkey tissue onto men hoping to restore youth.'],
    ],
  }),
  P(10, 'Food', 'Name a spice or herb', {
    plankton: ['Salt', 'Pepper', 'Basil', 'Cinnamon', 'Oregano'],
    too_clever: ['Paprika', 'Cumin', 'Turmeric', 'Garlic'],
    schooler: ['Rosemary', 'Thyme', 'Parsley', 'Cilantro', 'Mint', 'Dill', 'Ginger', 'Nutmeg', 'Clove', 'Sage', 'Chili Powder', 'Bay Leaf', 'Cayenne', 'Coriander', 'Vanilla', 'Chives', 'Cardamom'],
    rare: ['Saffron', 'Sumac', 'Star Anise', 'Fenugreek', 'Tarragon', 'Allspice', 'Marjoram', 'Lemongrass', 'Fennel Seed', 'Mace', 'Za’atar', 'Caraway'],
    deep_cut: ['Asafoetida', 'Grains of Paradise', 'Nigella', 'Galangal', 'Long Pepper', 'Epazote', 'Ajwain', 'Lovage', 'Mahlab'],
    krillion: [
      ['Silphium', 'A Roman wonder-herb so overharvested it went extinct — Nero supposedly ate the last stalk.'],
      ['Cubeb', 'A tailed pepper once smoked in medicinal cigarettes and believed to repel demons.'],
      ['Grains of Selim', 'A smoky West African pod-spice, also called kani pepper, used in Senegalese café Touba.'],
    ],
  }),
  P(11, 'Games', 'Name a board game', {
    plankton: ['Monopoly', 'Chess', 'Scrabble', 'Checkers', 'Clue'],
    too_clever: ['Catan', 'Risk', 'Sorry', 'Trivial Pursuit'],
    schooler: ['Backgammon', 'Go', 'Battleship', 'Connect Four', 'Candy Land', 'Chutes and Ladders', 'Ticket to Ride', 'Pandemic', 'Operation', 'Guess Who', 'Mouse Trap', 'Life', 'Stratego', 'Othello', 'Pictionary', 'Carcassonne'],
    rare: ['Mahjong', 'Azul', 'Wingspan', 'Gloomhaven', 'Diplomacy', 'Codenames', 'Terraforming Mars', 'Dominion', 'Twilight Struggle', 'Agricola', 'Mancala', 'Parcheesi'],
    deep_cut: ['Senet', 'Royal Game of Ur', 'Hnefatafl', 'Twixt', 'Hex', 'Shogi', 'Xiangqi', 'Pachisi', 'Nine Men’s Morris'],
    krillion: [
      ['The Landlord’s Game', 'Lizzie Magie’s 1904 anti-monopolist game — later reworked into Monopoly, ironically.', 'landlords game'],
      ['Mehen', 'An ancient Egyptian game played on a coiled snake-shaped board, rules long lost to time.'],
      ['Campaign for North Africa', 'A wargame estimated at 1,500 hours to finish, which even tracks troops’ pasta water.', 'the campaign for north africa'],
    ],
  }),
  P(12, 'Culture', 'Name a dance style', {
    plankton: ['Ballet', 'Salsa', 'Hip Hop', 'Tango', 'Tap'],
    too_clever: ['Waltz', 'Breakdancing', 'Swing', 'Jazz'],
    schooler: ['Foxtrot', 'Cha-Cha', 'Rumba', 'Samba', 'Flamenco', 'Contemporary', 'Line Dancing', 'Square Dance', 'Belly Dance', 'Disco', 'Twerking', 'Moonwalk', 'Polka', 'Jive', 'Bachata', 'Merengue'],
    rare: ['Lindy Hop', 'Charleston', 'Paso Doble', 'Krumping', 'Voguing', 'Bharatanatyam', 'Capoeira', 'Hula', 'Irish Step Dance', 'Kathak', 'Quickstep', 'Zouk'],
    deep_cut: ['Butoh', 'Kecak', 'Haka', 'Cossack Dance', 'Sardana', 'Bolero', 'Mazurka', 'Tarantella', 'Kizomba'],
    krillion: [
      ['Schuhplattler', 'Bavarians in lederhosen slapping their own thighs, knees, and soles in tight rhythm.'],
      ['Tinikling', 'A Filipino dance hopping between clacking bamboo poles, imitating the tikling bird dodging traps.'],
      ['Morris Dance', 'English folk dancers wave hankies and clash sticks with bells strapped to their shins.', 'morris dancing'],
    ],
  }),
  P(13, 'Nature', 'Name a gemstone', {
    plankton: ['Diamond', 'Ruby', 'Emerald', 'Sapphire', 'Pearl'],
    too_clever: ['Amethyst', 'Opal', 'Topaz', 'Jade'],
    schooler: ['Garnet', 'Turquoise', 'Aquamarine', 'Onyx', 'Peridot', 'Citrine', 'Quartz', 'Amber', 'Jasper', 'Lapis Lazuli', 'Moonstone', 'Tourmaline', 'Obsidian', 'Agate', 'Coral', 'Rose Quartz'],
    rare: ['Tanzanite', 'Alexandrite', 'Spinel', 'Tiger’s Eye', 'Malachite', 'Zircon', 'Morganite', 'Labradorite', 'Bloodstone', 'Carnelian', 'Iolite', 'Kunzite'],
    deep_cut: ['Benitoite', 'Taaffeite', 'Grandidierite', 'Painite', 'Jeremejevite', 'Musgravite', 'Red Beryl', 'Poudretteite'],
    krillion: [
      ['Hackmanite', 'A tenebrescent gem that changes colour in sunlight and fades back in the dark.'],
      ['Ammolite', 'Iridescent fossilized ammonite shell, found commercially almost only in Alberta.'],
      ['Fordite', 'Not a mineral at all — layers of old Detroit car paint polished into “Motor City agate.”', 'detroit agate'],
    ],
  }),
  P(14, 'Animals', 'Name a dog breed', {
    plankton: ['Labrador', ['Golden Retriever', 'golden'], 'German Shepherd', 'Poodle', 'Bulldog'],
    too_clever: ['Chihuahua', 'Beagle', 'Pug', 'Husky'],
    schooler: ['Dachshund', 'Rottweiler', 'Boxer', 'Corgi', 'Dalmatian', 'Shih Tzu', 'Great Dane', 'Doberman', 'Border Collie', 'Yorkshire Terrier', 'Pomeranian', 'Pit Bull', 'Greyhound', 'Cocker Spaniel', 'Saint Bernard', 'Maltese'],
    rare: ['Basenji', 'Shiba Inu', 'Akita', 'Weimaraner', 'Vizsla', 'Whippet', 'Bichon Frise', 'Newfoundland', 'Bernese Mountain Dog', 'Samoyed', 'Afghan Hound', 'Borzoi', 'Shar Pei'],
    deep_cut: ['Xoloitzcuintli', 'Komondor', 'Puli', 'Lundehund', 'Azawakh', 'Bergamasco', 'Otterhound', 'Mudi', 'Lagotto Romagnolo'],
    krillion: [
      ['Catalburun', 'A rare Turkish pointer with a naturally split “double” nose.'],
      ['Peruvian Inca Orchid', 'A hairless sighthound once said to soothe aches when cuddled for warmth by Inca nobles.'],
      ['Thai Ridgeback', 'Sports a ridge of backward-growing fur along its spine — a mohawk the dog was born with.'],
    ],
  }),
  P(15, 'Food', 'Name a pasta shape', {
    plankton: ['Spaghetti', 'Penne', 'Macaroni', 'Fettuccine', 'Lasagna'],
    too_clever: ['Rigatoni', 'Linguine', ['Farfalle', 'bowtie|bow tie'], 'Ravioli'],
    schooler: ['Fusilli', 'Rotini', 'Tortellini', 'Orzo', 'Ziti', 'Angel Hair', 'Gnocchi', 'Shells', 'Tagliatelle', 'Pappardelle', 'Cannelloni', 'Manicotti', 'Orecchiette', 'Bucatini', 'Elbow', 'Vermicelli'],
    rare: ['Cavatappi', 'Gemelli', 'Conchiglie', 'Ditalini', 'Campanelle', 'Radiatori', 'Paccheri', 'Rotelle', 'Casarecce', 'Strozzapreti', 'Agnolotti', 'Mafaldine'],
    deep_cut: ['Trofie', 'Cappelletti', 'Lumache', 'Garganelli', 'Corzetti', 'Sorprese', 'Fregola', 'Malloreddus', 'Busiate'],
    krillion: [
      ['Su Filindeu', 'Sardinian “threads of God,” made by only a handful of women alive — the world’s rarest pasta.'],
      ['Cascatelli', 'A waterfall-shaped pasta engineered in 2021 by a podcaster for maximum forkability and sauce-hold.'],
      ['Lorighittas', 'Braided Sardinian rings twisted by hand, traditionally made for All Saints’ Day.'],
    ],
  }),
  P(16, 'Science', 'Name a chemical element', {
    plankton: ['Oxygen', 'Hydrogen', 'Carbon', 'Gold', 'Iron'],
    too_clever: ['Helium', 'Nitrogen', 'Silver', 'Uranium'],
    schooler: ['Copper', 'Sodium', 'Calcium', 'Neon', 'Lead', 'Zinc', 'Aluminum', 'Mercury', 'Platinum', 'Chlorine', 'Potassium', 'Sulfur', 'Lithium', 'Magnesium', 'Silicon', 'Tin', 'Titanium', 'Plutonium'],
    rare: ['Argon', 'Krypton', 'Xenon', 'Radon', 'Cobalt', 'Nickel', 'Tungsten', 'Phosphorus', 'Iodine', 'Fluorine', 'Bismuth', 'Chromium', 'Radium', 'Boron'],
    deep_cut: ['Samarium', 'Praseodymium', 'Promethium', 'Hafnium', 'Rhenium', 'Gadolinium', 'Lutetium', 'Thulium', 'Dysprosium', 'Oganesson', 'Tennessine'],
    krillion: [
      ['Astatine', 'The rarest natural element — likely under 30 grams exist in Earth’s crust at any moment.'],
      ['Ytterbium', 'One of four elements named after the single Swedish village of Ytterby.'],
      ['Moscovium', 'Element 115 — fleeting, superheavy, and lasting less than a second in the lab.'],
    ],
  }),
  P(17, 'Psychology', 'Name a phobia', {
    plankton: ['Arachnophobia', 'Claustrophobia', 'Acrophobia', 'Agoraphobia'],
    too_clever: ['Coulrophobia', 'Trypophobia', 'Hydrophobia', 'Xenophobia'],
    schooler: ['Ophidiophobia', 'Aerophobia', 'Nyctophobia', 'Thanatophobia', 'Glossophobia', 'Mysophobia', 'Hemophobia', 'Cynophobia', 'Astraphobia', 'Trypanophobia', 'Emetophobia', 'Entomophobia', 'Social Phobia', 'Homophobia'],
    rare: ['Triskaidekaphobia', 'Nomophobia', 'Thalassophobia', 'Ailurophobia', 'Pyrophobia', 'Necrophobia', 'Atychiphobia', 'Gephyrophobia', 'Philophobia', 'Somniphobia', 'Automatonophobia'],
    deep_cut: ['Hippopotomonstrosesquippedaliophobia', 'Arachibutyrophobia', 'Pogonophobia', 'Omphalophobia', 'Ergophobia', 'Chronophobia', 'Anatidaephobia', 'Xanthophobia'],
    krillion: [
      ['Paraskevidekatriaphobia', 'The fear of Friday the 13th — a phobia that only shows up a couple of times a year.'],
      ['Turophobia', 'The fear of cheese — Camembert, apparently, can be a horror movie.'],
      ['Phobophobia', 'The fear of fear itself, which FDR basically recommended.'],
    ],
  }),
  P(18, 'Food', 'Name a tropical fruit', {
    plankton: ['Banana', 'Mango', 'Pineapple', 'Coconut', 'Papaya'],
    too_clever: ['Passion Fruit', 'Kiwi', 'Guava', 'Dragon Fruit'],
    schooler: ['Lychee', 'Avocado', 'Star Fruit', 'Jackfruit', 'Durian', 'Rambutan', 'Mangosteen', 'Plantain', 'Lime', 'Tamarind', 'Persimmon', 'Pomegranate', 'Acai', 'Fig'],
    rare: ['Longan', 'Soursop', 'Cherimoya', 'Sapodilla', 'Breadfruit', 'Salak', 'Feijoa', 'Kumquat', 'Calamansi', 'Pitaya', 'Acerola', 'Noni'],
    deep_cut: ['Rambai', 'Jabuticaba', 'Mamey Sapote', 'Cupuaçu', 'Santol', 'Langsat', 'Ackee', 'Bilimbi', 'Marang'],
    krillion: [
      ['Miracle Fruit', 'A West African berry whose protein makes lemons taste like candy for an hour.', 'miracle berry'],
      ['Black Sapote', 'Nicknamed “chocolate pudding fruit” — its ripe flesh is dark, creamy, and spoonable.'],
      ['Monstera Deliciosa', 'The houseplant’s fruit tastes like pineapple-banana — but eat it unripe and it stings.', 'monstera'],
    ],
  }),
  P(19, 'Comics', 'Name a superhero', {
    plankton: ['Superman', 'Batman', 'Spider-Man', 'Wonder Woman', 'Iron Man'],
    too_clever: ['Captain America', 'Hulk', 'Thor', 'Black Panther'],
    schooler: ['The Flash', 'Aquaman', 'Wolverine', 'Green Lantern', 'Black Widow', 'Captain Marvel', 'Doctor Strange', 'Ant-Man', 'Hawkeye', 'Deadpool', 'Daredevil', 'Storm', 'Cyclops', 'Robin', 'Supergirl', 'Green Arrow'],
    rare: ['Moon Knight', 'Blue Beetle', 'Cyborg', 'Martian Manhunter', 'Shazam', 'Ms. Marvel', 'Nightcrawler', 'Silver Surfer', 'Booster Gold', 'Hawkgirl', 'Gambit', 'Luke Cage', 'Iron Fist'],
    deep_cut: ['Squirrel Girl', 'Animal Man', 'Doom Patrol', 'Plastic Man', 'Elongated Man', 'Ragman', 'Metamorpho', 'Rom', 'Sleepwalker'],
    krillion: [
      ['Arm-Fall-Off-Boy', 'A DC hero whose power is detaching his own arm to club villains with it.', 'arm fall off boy'],
      ['Matter-Eater Lad', 'A Legion of Super-Heroes member who can eat anything — and once ate a doomsday device.', 'matter eater lad'],
      ['Dogwelder', 'Section 8’s silent hero who welds dead dogs to villains’ faces. Comics are weird.'],
    ],
  }),
  P(20, 'Geography', 'Name a world capital', {
    plankton: ['London', 'Paris', 'Tokyo', 'Washington, D.C.', 'Rome'],
    too_clever: ['Canberra', 'Ottawa', 'Berlin', 'Madrid', 'Beijing'],
    schooler: ['Moscow', 'Cairo', 'Athens', 'Dublin', 'Lisbon', 'Vienna', 'Bangkok', 'Seoul', 'Mexico City', 'Buenos Aires', 'Nairobi', 'New Delhi', 'Amsterdam', 'Stockholm', 'Oslo', 'Brasília'],
    rare: ['Reykjavik', 'Ulaanbaatar', 'Kathmandu', 'Montevideo', 'Wellington', 'Helsinki', 'Hanoi', 'Bogotá', 'Addis Ababa', 'Tbilisi', 'Lima', 'Riga', 'Tallinn'],
    deep_cut: ['Ouagadougou', 'Thimphu', 'Ashgabat', 'Nuku’alofa', 'Bujumbura', 'Malabo', 'Paramaribo', 'Funafuti', 'Dushanbe', 'Bishkek'],
    krillion: [
      ['Ngerulmud', 'Palau’s capital has around 300 residents — basically just the government buildings.'],
      ['Naypyidaw', 'Myanmar’s purpose-built capital has 20-lane highways and almost no traffic.', 'nay pyi taw|naypyitaw'],
      ['Sri Jayawardenepura Kotte', 'Sri Lanka’s legislative capital — and a nightmare for geography spelling bees.', 'kotte'],
    ],
  }),
  P(21, 'Myth', 'Name a mythical creature', {
    plankton: ['Dragon', 'Unicorn', 'Mermaid', 'Phoenix', 'Vampire'],
    too_clever: ['Griffin', 'Centaur', 'Pegasus', 'Werewolf', 'Kraken'],
    schooler: ['Minotaur', 'Cyclops', 'Hydra', 'Medusa', 'Sphinx', 'Yeti', 'Bigfoot', 'Troll', 'Goblin', 'Fairy', 'Elf', 'Banshee', 'Leprechaun', 'Siren', 'Chimera', 'Loch Ness Monster'],
    rare: ['Basilisk', 'Manticore', 'Kitsune', 'Chupacabra', 'Wendigo', 'Golem', 'Kelpie', 'Selkie', 'Djinn', 'Harpy', 'Cerberus', 'Tengu', 'Kappa', 'Thunderbird'],
    deep_cut: ['Bunyip', 'Jackalope', 'Qilin', 'Nuckelavee', 'Aswang', 'Cockatrice', 'Ammit', 'Baku', 'Simurgh', 'Tarasque'],
    krillion: [
      ['Bonnacon', 'A medieval bull that defended itself by spraying acres of flaming dung at pursuers.'],
      ['Tsuchinoko', 'A Japanese snake as fat as a beer bottle, with a standing bounty for its capture.'],
      ['Hodag', 'A horned, grinning Wisconsin beast “discovered” by a 19th-century prankster — now the town mascot.'],
    ],
  }),
  P(22, 'Nature', 'Name a tree species', {
    plankton: ['Oak', 'Maple', 'Pine', 'Palm', 'Birch'],
    too_clever: ['Redwood', 'Willow', 'Sequoia', 'Christmas Tree'],
    schooler: ['Elm', 'Cedar', 'Spruce', 'Fir', 'Ash', 'Cherry', 'Apple', 'Cypress', 'Aspen', 'Magnolia', 'Beech', 'Poplar', 'Walnut', 'Hickory', 'Eucalyptus', 'Dogwood', 'Sycamore'],
    rare: ['Baobab', 'Banyan', 'Ginkgo', 'Yew', 'Larch', 'Hemlock', 'Juniper', 'Mahogany', 'Teak', 'Sweetgum', 'Linden', 'Hawthorn', 'Alder'],
    deep_cut: ['Dragon’s Blood Tree', 'Monkey Puzzle', 'Wollemi Pine', 'Bristlecone Pine', 'Quiver Tree', 'Rainbow Eucalyptus', 'Ombú', 'Kapok', 'Ironwood'],
    krillion: [
      ['Manchineel', 'The world’s most dangerous tree — even standing under it in rain can blister your skin.'],
      ['Socratea Exorrhiza', 'The so-called walking palm, rumoured (inaccurately) to stroll across the forest on stilt roots.', 'walking palm'],
      ['Pando', 'A single quaking-aspen clone in Utah — one organism, 47,000 trunks, maybe 10,000 years old.'],
    ],
  }),
  P(23, 'Sport', 'Name a martial art', {
    plankton: ['Karate', 'Kung Fu', 'Judo', 'Taekwondo', 'Boxing'],
    too_clever: ['Jiu-Jitsu', 'Muay Thai', 'Aikido', 'Krav Maga'],
    schooler: ['Wrestling', 'MMA', 'Kickboxing', 'Tai Chi', 'Capoeira', 'Kendo', 'Sumo', 'Wing Chun', 'Hapkido', 'Fencing', 'Jeet Kune Do', 'Sambo', 'Kenjutsu'],
    rare: ['Silat', 'Escrima', 'Savate', 'Systema', 'Bartitsu', 'Kalaripayattu', 'Lethwei', 'Pankration', 'Iaido', 'Kyudo', 'Hwa Rang Do', 'Ninjutsu'],
    deep_cut: ['Bokator', 'Kajukenbo', 'Glima', 'Vovinam', 'Shuai Jiao', 'Bajiquan', 'Gatka', 'Dambe', 'Kuk Sool Won'],
    krillion: [
      ['Okichitaw', 'A Plains Cree combat system built on tomahawk, knife, and shield techniques.'],
      ['Canne de Combat', 'French cane-fencing — a gentleman’s walking stick turned into a whip-fast weapon.', 'canne'],
      ['Lucha Canaria', 'Canary Islands wrestling where you win by making any part of the opponent besides their feet touch sand.', 'canarian wrestling'],
    ],
  }),
  P(24, 'Animals', 'Name a bird of prey', {
    plankton: ['Eagle', 'Hawk', 'Owl', 'Falcon', 'Bald Eagle'],
    too_clever: ['Vulture', 'Condor', 'Osprey', 'Peregrine Falcon'],
    schooler: ['Kestrel', 'Golden Eagle', 'Red-Tailed Hawk', 'Barn Owl', 'Kite', 'Harrier', 'Buzzard', 'Snowy Owl', 'Great Horned Owl', 'Merlin', 'Goshawk', 'Sparrowhawk', 'Harpy Eagle'],
    rare: ['Secretary Bird', 'Gyrfalcon', 'Caracara', 'White-Tailed Eagle', 'Hobby', 'Philippine Eagle', 'Shikra', 'Saker Falcon', 'Snail Kite', 'Burrowing Owl', 'Fish Eagle'],
    deep_cut: ['Bat Hawk', 'Crested Serpent Eagle', 'Laughing Falcon', 'Palm-Nut Vulture', 'Bateleur', 'Pygmy Falcon', 'Steller’s Sea Eagle', 'Aplomado Falcon'],
    krillion: [
      ['Haast’s Eagle', 'An extinct New Zealand giant that hunted moa birds fifteen times its weight.', 'haasts eagle'],
      ['Firehawk', 'Australian kites that spread bushfires on purpose with burning sticks to flush out prey.', 'black kite'],
      ['Bearded Vulture', 'Eats almost nothing but bone, dropping skeletons from height to crack them open.', 'lammergeier'],
    ],
  }),
  P(25, 'Food', 'Name a dessert', {
    plankton: ['Ice Cream', ['Chocolate Cake', 'cake'], 'Brownie', 'Cheesecake', 'Apple Pie'],
    too_clever: ['Tiramisu', 'Crème Brûlée', 'Cookie', 'Pudding'],
    schooler: ['Panna Cotta', 'Baklava', 'Churros', 'Cupcake', 'Donut', 'Macaron', 'Mochi', 'Flan', 'Gelato', 'Sundae', 'Trifle', 'Cannoli', 'Éclair', 'Banana Split', 'Key Lime Pie', 'Pavlova', 'Sticky Toffee Pudding'],
    rare: ['Gulab Jamun', 'Tres Leches', 'Baked Alaska', 'Clafoutis', 'Profiteroles', 'Kulfi', 'Halo-Halo', 'Bingsu', 'Mille-Feuille', 'Sachertorte', 'Eton Mess', 'Knafeh', 'Mango Sticky Rice'],
    deep_cut: ['Kouign-Amann', 'Spotted Dick', 'Malva Pudding', 'Bánh Bò', 'Brigadeiro', 'Semifreddo', 'Lamington', 'Pastel de Nata', 'Basbousa'],
    krillion: [
      ['Tavuk Göğsü', 'An Ottoman milk pudding made with shredded chicken breast — and it’s genuinely delicious.', 'tavuk gogsu'],
      ['Blancmange', 'Medieval “white food” once made with capon and almond milk before becoming wobbly jelly.'],
      ['Figgy Duff', 'A Newfoundland boiled-bag pudding — often made with raisins, which locals call “figs.”'],
    ],
  }),
  P(26, 'Geography', 'Name a river', {
    plankton: ['Nile', 'Amazon', 'Mississippi', 'Thames', 'Seine'],
    too_clever: ['Danube', 'Yangtze', 'Rhine', 'Ganges'],
    schooler: ['Colorado', 'Missouri', 'Hudson', 'Rio Grande', 'Volga', 'Mekong', 'Tigris', 'Euphrates', 'Jordan', 'Congo', 'Yellow River', 'Ohio', 'Zambezi', 'Indus', 'Tiber', 'St. Lawrence'],
    rare: ['Orinoco', 'Yukon', 'Murray', 'Brahmaputra', 'Niger', 'Loire', 'Elbe', 'Columbia', 'Mackenzie', 'Irrawaddy', 'Ob', 'Lena', 'Rhône', 'Chao Phraya'],
    deep_cut: ['Amu Darya', 'Syr Darya', 'Salween', 'Okavango', 'Yenisei', 'Limpopo', 'Paraná', 'Shatt al-Arab', 'Mur'],
    krillion: [
      ['Roe River', 'Montana’s Roe was once crowned the world’s shortest river at just 61 metres long.'],
      ['Caño Cristales', 'Colombia’s “liquid rainbow,” turned red, yellow, and green by blooming aquatic plants.', 'cano cristales'],
      ['Onyx River', 'Antarctica’s longest river flows only a few weeks each summer — and runs inland, away from the sea.'],
    ],
  }),
  P(27, 'Geography', 'Name a mountain or volcano', {
    plankton: ['Mount Everest', 'Mount Fuji', 'Kilimanjaro', 'Mount Vesuvius', 'K2'],
    too_clever: ['Mount Etna', 'Mont Blanc', 'Matterhorn', 'Denali', 'Mount Olympus'],
    schooler: ['Mount Rushmore', ['Kilauea', 'mount kilauea'], 'Mount St. Helens', 'Mauna Kea', 'Mauna Loa', 'Aconcagua', 'Mount Rainier', 'Pikes Peak', 'Krakatoa', 'Mount Kenya', 'Ben Nevis', 'Table Mountain', 'Mount Sinai', 'Annapurna'],
    rare: ['Kangchenjunga', 'Eyjafjallajökull', 'Popocatépetl', 'Mount Elbrus', 'Mount Ararat', 'Cotopaxi', 'Nanga Parbat', 'Mount Pinatubo', 'Stromboli', 'Mount Tambora', 'Lhotse', 'Mount Kosciuszko'],
    deep_cut: ['Chimborazo', 'Ojos del Salado', 'Puncak Jaya', 'Vinson Massif', 'Mount Erebus', 'Ol Doinyo Lengai', 'Gangkhar Puensum', 'Paricutín', 'Mount Logan'],
    krillion: [
      ['Olympus Mons', 'A Martian shield volcano nearly three times Everest’s height — technically not on Earth, still counts.'],
      ['Tamu Massif', 'A sunken Pacific volcano roughly the size of New Mexico, hiding under 2 km of seawater.'],
      ['Mount Thor', 'Home to Earth’s greatest purely vertical drop, a 1,250 m sheer cliff on Baffin Island.'],
    ],
  }),
  P(28, 'Food', 'Name a soup', {
    plankton: ['Chicken Noodle', 'Tomato Soup', 'Minestrone', 'Clam Chowder', 'French Onion'],
    too_clever: ['Gazpacho', 'Miso Soup', 'Borscht', 'Pho'],
    schooler: ['Lentil Soup', 'Split Pea', 'Butternut Squash', 'Gumbo', 'Tom Yum', 'Wonton Soup', 'Hot and Sour', 'Ramen', 'Bouillabaisse', 'Vichyssoise', 'Matzo Ball', 'Chili', 'Potato Leek', 'Egg Drop', 'Mulligatawny', 'Tortilla Soup'],
    rare: ['Tom Kha', 'Pozole', 'Avgolemono', 'Cullen Skink', 'Caldo Verde', 'Harira', 'Sinigang', 'Menudo', 'Ribollita', 'Solyanka', 'Shchi', 'Laksa', 'Callaloo'],
    deep_cut: ['Fanesca', 'Sopa de Lima', 'Okroshka', 'Ajiaco', 'Bird’s Nest Soup', 'Czernina', 'Cock-a-Leekie', 'Tarator', 'Kharcho'],
    krillion: [
      ['Mock Turtle Soup', 'Calf’s head standing in for turtle — Lewis Carroll turned the dish into a weeping character.'],
      ['Gamjatang', 'A Korean pork-backbone stew — some insist “gamja” names the spine bone, not the potatoes floating in it.'],
      ['Sopa de Gato', 'Spanish “cat soup” contains zero cat — just garlic, bread, and broth with a cheeky name.'],
    ],
  }),
  P(29, 'Food', 'Name a type of bread', {
    plankton: ['Sourdough', 'Baguette', 'White Bread', 'Rye', 'Bagel'],
    too_clever: ['Ciabatta', 'Focaccia', 'Brioche', 'Naan'],
    schooler: ['Pita', 'Croissant', 'Whole Wheat', 'Pumpernickel', 'Challah', 'Cornbread', 'Tortilla', 'Banana Bread', 'Garlic Bread', 'English Muffin', 'Soda Bread', 'Multigrain', 'Pretzel', 'Roti', 'Flatbread', 'Brown Bread'],
    rare: ['Lavash', 'Injera', 'Matzo', 'Chapati', 'Paratha', 'Arepa', 'Stollen', 'Panettone', 'Fougasse', 'Bao', 'Pan de Sal', 'Bammy', 'Barmbrack'],
    deep_cut: ['Pane Carasau', 'Rewena', 'Simit', 'Shotis Puri', 'Lefse', 'Pão de Queijo', 'Damper', 'Bazlama', 'Kalach'],
    krillion: [
      ['Hardtack', 'A brick-hard sailors’ biscuit so durable some Civil War pieces survive today, still inedible.'],
      ['Rúgbrauð', 'Icelandic rye bread slow-baked for a day in a pot buried near hot springs.', 'rugbraud|hverabrauð|hverabraud'],
      ['Salt-Rising Bread', 'An Appalachian bread raised by wild bacteria instead of yeast — and famously cheesy-smelling.', 'salt rising bread'],
    ],
  }),
  P(30, 'Art', 'Name an art movement', {
    plankton: ['Impressionism', 'Cubism', 'Surrealism', 'Pop Art', 'Renaissance'],
    too_clever: ['Baroque', 'Abstract Expressionism', 'Art Deco', 'Modernism'],
    schooler: ['Expressionism', 'Romanticism', 'Realism', 'Art Nouveau', 'Dada', 'Minimalism', 'Post-Impressionism', 'Futurism', 'Rococo', 'Neoclassicism', 'Gothic', 'Bauhaus', 'Pointillism', 'Fauvism', 'Street Art'],
    rare: ['Constructivism', 'Suprematism', 'De Stijl', 'Pre-Raphaelite', 'Mannerism', 'Op Art', 'Vorticism', 'Ukiyo-e', 'Fluxus', 'Hudson River School', 'Symbolism', 'Photorealism', 'Arte Povera'],
    deep_cut: ['Orphism', 'Rayonism', 'Tonalism', 'Synthetism', 'Les Nabis', 'Cloisonnism', 'Precisionism', 'Gutai', 'Stuckism'],
    krillion: [
      ['Incoherents', 'An 1880s Parisian movement that exhibited an all-black painting decades before modernists tried it.', 'les arts incoherents|incoherent arts'],
      ['Zebra Group', 'Hamburg painters who obsessively depicted shiny reflective surfaces in the 1960s.'],
      ['Massurrealism', 'A 1990s mashup of mass media and surrealism coined by artist James Seehafer.'],
    ],
  }),
  P(31, 'Science', 'Name a type of cloud', {
    plankton: ['Cumulus', 'Cirrus', 'Stratus', 'Nimbus', 'Rain Cloud'],
    too_clever: ['Cumulonimbus', 'Fog', 'Thunderhead', 'Storm Cloud'],
    schooler: ['Altocumulus', 'Altostratus', 'Cirrostratus', 'Cirrocumulus', 'Nimbostratus', 'Stratocumulus', 'Funnel Cloud', 'Wall Cloud', 'Contrail', 'Anvil Cloud', 'Mackerel Sky'],
    rare: ['Mammatus', 'Lenticular', 'Shelf Cloud', 'Roll Cloud', 'Noctilucent', 'Pileus', 'Pyrocumulus', 'Arcus', 'Kelvin-Helmholtz', 'Nacreous', 'Virga', 'Fallstreak Hole'],
    deep_cut: ['Asperitas', 'Fluctus', 'Incus', 'Pannus', 'Velum', 'Cauda', 'Murus', 'Homogenitus', 'Cataractagenitus'],
    krillion: [
      ['Morning Glory', 'A tube-shaped roll cloud up to 1,000 km long that Queensland glider pilots surf at dawn.'],
      ['Flammagenitus', 'A cloud literally born from wildfires or volcanoes, officially classified only in 2017.'],
      ['Silvagenitus', 'Clouds formed from forest-breathed humidity — trees making their own weather.'],
    ],
  }),
  P(32, 'Science', 'Name a dinosaur', {
    plankton: ['Tyrannosaurus Rex', 'Triceratops', 'Velociraptor', 'Stegosaurus', 'Brontosaurus'],
    too_clever: ['Brachiosaurus', 'Pterodactyl', 'Spinosaurus', 'Ankylosaurus'],
    schooler: ['Diplodocus', 'Allosaurus', 'Iguanodon', 'Parasaurolophus', 'Pachycephalosaurus', 'Dilophosaurus', 'Apatosaurus', 'Gallimimus', 'Compsognathus', 'Carnotaurus', 'Giganotosaurus', 'Archaeopteryx', 'Raptor'],
    rare: ['Therizinosaurus', 'Argentinosaurus', 'Deinonychus', 'Baryonyx', 'Oviraptor', 'Microraptor', 'Maiasaura', 'Protoceratops', 'Utahraptor', 'Styracosaurus', 'Edmontosaurus', 'Suchomimus', 'Coelophysis'],
    deep_cut: ['Amargasaurus', 'Nigersaurus', 'Mamenchisaurus', 'Deinocheirus', 'Kosmoceratops', 'Yutyrannus', 'Patagotitan', 'Sinosauropteryx', 'Irritator'],
    krillion: [
      ['Mononykus', 'A turkey-sized dinosaur with one giant claw on each stubby arm, probably for termite-raiding.'],
      ['Yi Qi', 'A tiny dinosaur with bat-like membrane wings — its name is the shortest of any dinosaur.', 'yiqi'],
      ['Dracorex Hogwartsia', 'A dome-headed dinosaur officially named after Hogwarts by its excited discoverers.', 'dracorex'],
    ],
  }),
  P(33, 'Space', 'Name a constellation', {
    plankton: ['Orion', 'Big Dipper', 'Ursa Major', 'Little Dipper', 'Ursa Minor'],
    too_clever: ['Cassiopeia', 'Scorpius', 'Leo', 'Gemini'],
    schooler: ['Taurus', 'Aries', 'Cancer', 'Virgo', 'Libra', 'Sagittarius', 'Capricornus', 'Aquarius', 'Pisces', 'Draco', 'Pegasus', 'Andromeda', 'Cygnus', 'Perseus', 'Lyra', 'Southern Cross'],
    rare: ['Hercules', 'Aquila', 'Canis Major', 'Centaurus', 'Boötes', 'Ophiuchus', 'Auriga', 'Corona Borealis', 'Hydra', 'Cepheus', 'Lepus', 'Crux', 'Monoceros'],
    deep_cut: ['Camelopardalis', 'Microscopium', 'Telescopium', 'Horologium', 'Pyxis', 'Sculptor', 'Mensa', 'Chamaeleon', 'Vulpecula', 'Coma Berenices'],
    krillion: [
      ['Antlia', 'The air pump — a faint southern constellation honouring a lab apparatus, of all things.'],
      ['Felis', 'An extinct 1799 constellation of a cat, invented because its astronomer simply loved cats.'],
      ['Quadrans Muralis', 'A defunct constellation that lives on only in the name of the Quadrantid meteor shower.'],
    ],
  }),
  P(34, 'Food', 'Name a chili pepper', {
    plankton: ['Jalapeño', 'Habanero', 'Cayenne', 'Bell Pepper', ['Ghost Pepper', 'bhut jolokia']],
    too_clever: ['Carolina Reaper', 'Serrano', 'Chipotle', 'Poblano'],
    schooler: ['Scotch Bonnet', 'Thai Chili', 'Anaheim', 'Banana Pepper', 'Ancho', 'Bird’s Eye', 'Tabasco', 'Pepperoncini', 'Cherry Pepper', 'Hungarian Wax', 'Padrón', 'Shishito', 'Guajillo'],
    rare: ['Fresno', 'Arbol', 'Pasilla', 'Trinidad Scorpion', 'Aji Amarillo', 'Piri Piri', 'Datil', 'Mulato', 'Kashmiri', 'Calabrian', 'Cascabel', 'Espelette', 'Hatch'],
    deep_cut: ['Pepper X', 'Fatalii', 'Aji Charapita', 'Rocoto', 'Naga Morich', '7 Pot', 'Chiltepin', 'Biquinho', 'Facing Heaven'],
    krillion: [
      ['Peter Pepper', 'A chili infamous for being shaped exactly like… a certain part of the male anatomy.', 'penis pepper'],
      ['Aji Dulce', 'A habanero lookalike with almost no heat — a classic bait-and-switch in Caribbean kitchens.'],
      ['Siling Labuyo', 'The Philippines’ tiny native wild chili, small enough to hide and fierce enough to ambush.'],
    ],
  }),
  P(35, 'Money', 'Name a currency', {
    plankton: ['Dollar', 'Euro', 'Pound', 'Yen', 'Peso'],
    too_clever: ['Bitcoin', 'Rupee', 'Franc', 'Yuan'],
    schooler: ['Ruble', 'Won', 'Real', 'Rand', 'Lira', 'Krona', 'Krone', 'Baht', 'Dinar', 'Shekel', 'Dirham', 'Rupiah', 'Renminbi', 'Zloty', 'Riyal'],
    rare: ['Forint', 'Koruna', 'Lev', 'Leu', 'Hryvnia', 'Dong', 'Ringgit', 'Kwacha', 'Naira', 'Shilling', 'Taka', 'Kip', 'Quetzal', 'Colón'],
    deep_cut: ['Ngultrum', 'Tögrög', 'Pula', 'Lilangeni', 'Ouguiya', 'Tenge', 'Somoni', 'Manat', 'Kyat', 'Lempira', 'Balboa'],
    krillion: [
      ['Rai Stones', 'Yap Island’s giant limestone discs — some too big to move, so ownership just changes on paper.', 'rai|rai stone'],
      ['Doubloon', 'The golden Spanish coin of pirate legend, worth two escudos — hence the name.'],
      ['Dogecoin', 'A cryptocurrency launched as a Shiba Inu joke in 2013 that somehow became worth billions.'],
    ],
  }),
];
