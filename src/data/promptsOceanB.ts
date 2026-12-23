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

export const OCEAN_PROMPTS_B: PromptData[] = [
  P(36, 'Craft', 'Name a fabric or textile', {
    plankton: ['Cotton', 'Silk', 'Wool', 'Denim', 'Polyester'],
    too_clever: ['Linen', 'Velvet', 'Leather', 'Satin'],
    schooler: ['Nylon', 'Spandex', 'Lycra', 'Cashmere', 'Fleece', 'Flannel', 'Corduroy', 'Suede', 'Tweed', 'Chiffon', 'Lace', 'Rayon', 'Jersey', 'Canvas', 'Felt', 'Muslin', 'Tulle'],
    rare: ['Chambray', 'Gabardine', 'Organza', 'Taffeta', 'Seersucker', 'Damask', 'Mohair', 'Alpaca', 'Jacquard', 'Poplin', 'Calico', 'Gingham', 'Chenille', 'Batik'],
    deep_cut: ['Bombazine', 'Grosgrain', 'Moleskin', 'Dimity', 'Sharkskin', 'Kente', 'Ikat', 'Loden', 'Cheesecloth', 'Bouclé'],
    krillion: [
      ['Byssus', 'Sea silk spun from the beard of the noble pen shell — today woven by maybe one woman in Sardinia.', 'sea silk'],
      ['Vicuña', 'The world’s priciest natural fibre, from a wild Andean camelid shorn only once every few years.', 'vicuna'],
      ['Piña', 'A sheer Philippine fabric woven from pineapple-leaf fibres, used for formal barong shirts.', 'pina|pina cloth'],
    ],
  }),
  P(37, 'Home', 'Name a kitchen tool', {
    plankton: ['Knife', 'Spoon', 'Spatula', 'Whisk', 'Fork'],
    too_clever: ['Ladle', 'Tongs', 'Peeler', 'Can Opener'],
    schooler: ['Colander', 'Grater', 'Rolling Pin', 'Cutting Board', 'Measuring Cup', 'Blender', 'Toaster', 'Mixing Bowl', 'Strainer', 'Frying Pan', 'Saucepan', 'Corkscrew', 'Pizza Cutter', 'Oven Mitt', 'Kettle', 'Microplane', 'Salad Spinner'],
    rare: ['Mandoline', 'Mortar and Pestle', 'Zester', 'Garlic Press', 'Potato Masher', 'Melon Baller', 'Bench Scraper', 'Pastry Brush', 'Sieve', 'Wok', 'Dutch Oven', 'Baster', 'Ricer', 'Thermometer'],
    deep_cut: ['Chinois', 'Spurtle', 'Mezzaluna', 'Tamis', 'Molcajete', 'Suribachi', 'Mouli', 'Cake Tester', 'Pastry Blender'],
    krillion: [
      ['Egg Topper', 'A spring-loaded guillotine whose sole purpose is neatly decapitating soft-boiled eggs.', 'egg cracker'],
      ['Tomato Shark', 'A tiny toothed scoop invented solely for coring tomatoes and hulling strawberries.'],
      ['Lemon Reamer', 'A ridged wooden dome that juices citrus with more drama than any press.', 'reamer'],
    ],
  }),
  P(38, 'Games', 'Name a card game', {
    plankton: ['Poker', 'Blackjack', 'Solitaire', 'Uno', 'Go Fish'],
    too_clever: ['Rummy', 'Bridge', 'War', 'Crazy Eights'],
    schooler: ['Hearts', 'Spades', 'Gin Rummy', 'Old Maid', 'Baccarat', 'Euchre', 'Canasta', 'Cribbage', 'Snap', 'Texas Hold’em', 'Slapjack', 'Speed', 'President', 'Magic: The Gathering', 'Pokémon', 'Exploding Kittens'],
    rare: ['Bezique', 'Pinochle', 'Whist', 'Spit', 'Durak', 'Mau Mau', 'Skat', 'Hanafuda', 'Cheat', 'Klondike', 'Sheepshead', 'Bourré', 'Briscola', 'Scopa'],
    deep_cut: ['Piquet', 'Écarté', 'Tarocchi', 'Belote', 'Jass', 'Tichu', 'Pishti', 'Klaverjas', 'Truco', 'Cuarenta'],
    krillion: [
      ['Mao', 'A game where the first rule is you cannot explain the rules — newcomers learn by being penalised.'],
      ['Faro', 'The Wild West’s favourite gambling game, banned so often it simply vanished.'],
      ['Mus', 'A Basque game played in pairs with a full vocabulary of secret facial signals.'],
    ],
  }),
  P(39, 'Animals', 'Name a cat breed', {
    plankton: ['Persian', 'Siamese', 'Maine Coon', 'Sphynx', 'Tabby'],
    too_clever: ['Bengal', 'Ragdoll', 'British Shorthair', 'Russian Blue'],
    schooler: ['Scottish Fold', 'Abyssinian', 'Burmese', 'Siberian', 'Norwegian Forest', 'Himalayan', 'Exotic Shorthair', 'American Shorthair', 'Birman', 'Savannah', 'Calico', 'Devon Rex', 'Cornish Rex', 'Manx'],
    rare: ['Turkish Van', 'Bombay', 'Ocicat', 'Tonkinese', 'Chartreux', 'Egyptian Mau', 'Somali', 'Balinese', 'Korat', 'Singapura', 'Havana Brown', 'Turkish Angora', 'Munchkin'],
    deep_cut: ['LaPerm', 'Selkirk Rex', 'Toyger', 'Pixie-Bob', 'Khao Manee', 'Sokoke', 'Peterbald', 'Nebelung', 'Lykoi', 'Kurilian Bobtail'],
    krillion: [
      ['Serengeti', 'Bred in California to look like a tiny wild serval, without a drop of wild blood.'],
      ['Minskin', 'A short-legged, nearly hairless kitten-for-life invented in Boston in 1998.'],
      ['Kanaani', 'A rare German-developed breed modelled on the wild desert cats of Palestine.'],
    ],
  }),
  P(40, 'Nature', 'Name a mushroom', {
    plankton: ['Portobello', 'Button Mushroom', 'Shiitake', 'Truffle', 'Cremini'],
    too_clever: ['Oyster Mushroom', 'Chanterelle', 'Morel', 'Enoki'],
    schooler: ['Porcini', 'Lion’s Mane', 'Maitake', 'King Oyster', 'Reishi', 'Death Cap', 'Fly Agaric', 'Psilocybin', 'Chaga', 'Puffball', 'Cordyceps', 'Toadstool', 'Wood Ear', 'Hen of the Woods'],
    rare: ['Chicken of the Woods', 'Black Trumpet', 'Hedgehog Mushroom', 'Matsutake', 'Shaggy Mane', 'Destroying Angel', 'Beech Mushroom', 'Turkey Tail', 'Nameko', 'Lobster Mushroom', 'Bolete', 'Stinkhorn'],
    deep_cut: ['Amanita Caesarea', 'Huitlacoche', 'Bleeding Tooth', 'Earthstar', 'Witch’s Butter', 'Devil’s Fingers', 'Blewit', 'Candlesnuff', 'Jelly Ear'],
    krillion: [
      ['Humongous Fungus', 'An Oregon honey fungus spanning nearly 10 km² — possibly the largest organism on Earth.', 'armillaria|honey fungus'],
      ['Ghost Fungus', 'An Australian mushroom that glows eerie green in the dark forest at night.', 'omphalotus'],
      ['Zombie-Ant Fungus', 'Hijacks ants’ brains, marches them up stems, then bursts out of their heads.', 'ophiocordyceps|zombie ant fungus'],
    ],
  }),
  P(41, 'Food', 'Name a fermented food', {
    plankton: ['Yogurt', 'Kimchi', 'Sauerkraut', 'Pickles', 'Cheese'],
    too_clever: ['Kombucha', 'Miso', 'Soy Sauce', 'Kefir'],
    schooler: ['Tempeh', 'Natto', 'Sourdough', 'Vinegar', 'Wine', 'Beer', 'Salami', 'Fish Sauce', 'Sour Cream', 'Buttermilk', 'Kvass', 'Crème Fraîche', 'Gochujang', 'Doenjang'],
    rare: ['Injera', 'Idli', 'Dosa', 'Skyr', 'Lassi', 'Garum', 'Labneh', 'Tepache', 'Amazake', 'Shrimp Paste', 'Doubanjiang', 'Stinky Tofu', 'Century Egg'],
    deep_cut: ['Surströmming', 'Hákarl', 'Kiviak', 'Igunaq', 'Gundruk', 'Ogiri', 'Dawadawa', 'Rakfisk', 'Fermented Bean Curd'],
    krillion: [
      ['Kusaya', 'Japanese fish soaked in a brine passed down for centuries — some batches reportedly over 300 years old.'],
      ['Hongeohoe', 'Korean fermented skate that reeks of ammonia so strongly it can make your eyes water.', 'hongeo'],
      ['Garri', 'Fermented cassava granules — a West African staple you can drink, soak, or swallow.', 'gari'],
    ],
  }),
  P(42, 'Nature', 'Name a flower', {
    plankton: ['Rose', 'Tulip', 'Daisy', 'Sunflower', 'Lily'],
    too_clever: ['Orchid', 'Lotus', 'Lavender', 'Daffodil'],
    schooler: ['Carnation', 'Peony', 'Hibiscus', 'Dandelion', 'Poppy', 'Iris', 'Violet', 'Marigold', 'Chrysanthemum', 'Hydrangea', 'Lilac', 'Magnolia', 'Jasmine', 'Gardenia', 'Azalea', 'Zinnia', 'Cherry Blossom'],
    rare: ['Bird of Paradise', 'Snapdragon', 'Foxglove', 'Anemone', 'Ranunculus', 'Camellia', 'Begonia', 'Freesia', 'Gladiolus', 'Wisteria', 'Edelweiss', 'Protea', 'Amaryllis'],
    deep_cut: ['Rafflesia', 'Corpse Flower', 'Ghost Orchid', 'Bleeding Heart', 'Hellebore', 'Gloriosa', 'Bird’s Foot Trefoil', 'Moonflower', 'Turtlehead'],
    krillion: [
      ['Middlemist Red', 'Possibly the rarest flower on Earth — only two known plants, in New Zealand and England.', 'middlemist camellia'],
      ['Kadupul', 'A Sri Lankan cactus flower that blooms only at night and wilts before dawn.', 'queen of the night'],
      ['Puya Raimondii', 'An Andean giant that can wait 80 years to bloom once — with 20,000 flowers — then die.', 'queen of the andes'],
    ],
  }),
  P(43, 'Animals', 'Name a shark species', {
    plankton: ['Great White', 'Hammerhead', 'Tiger Shark', 'Whale Shark', 'Bull Shark'],
    too_clever: ['Mako', 'Megalodon', 'Basking Shark', 'Nurse Shark'],
    schooler: ['Blue Shark', 'Lemon Shark', 'Blacktip', 'Reef Shark', 'Thresher', 'Greenland Shark', 'Goblin Shark', 'Leopard Shark', 'Oceanic Whitetip', 'Dogfish', 'Angel Shark', 'Sand Tiger', 'Whitetip Reef Shark'],
    rare: ['Cookiecutter Shark', 'Megamouth', 'Frilled Shark', 'Wobbegong', 'Porbeagle', 'Sixgill', 'Bonnethead', 'Zebra Shark', 'Silky Shark', 'Epaulette Shark', 'Sawshark', 'Horn Shark'],
    deep_cut: ['Lantern Shark', 'Pocket Shark', 'Sleeper Shark', 'Ghost Shark', 'Kitefin Shark', 'Crocodile Shark', 'Bramble Shark', 'Pyjama Shark', 'Swell Shark'],
    krillion: [
      ['Helicoprion', 'An extinct shark-cousin with a circular-saw spiral of teeth in its lower jaw.'],
      ['Ninja Lanternshark', 'A pitch-black glowing shark named in 2015 after a vote by the scientist’s young relatives.'],
      ['Dwarf Lanternshark', 'The world’s smallest shark — it fits in the palm of your hand and glows.'],
    ],
  }),
  P(44, 'Animals', 'Name a whale or cetacean', {
    plankton: ['Blue Whale', ['Orca', 'killer whale'], 'Dolphin', 'Humpback'],
    too_clever: ['Beluga', 'Narwhal', 'Sperm Whale', 'Bottlenose Dolphin'],
    schooler: ['Gray Whale', 'Minke', 'Fin Whale', 'Right Whale', 'Bowhead', 'Porpoise', 'Pilot Whale', 'Sei Whale', 'Spinner Dolphin', 'Bryde’s Whale', 'Risso’s Dolphin', 'Harbor Porpoise', ['Pink River Dolphin', 'amazon river dolphin|boto']],
    rare: ['Vaquita', 'False Killer Whale', 'Melon-Headed Whale', 'Dusky Dolphin', 'Commerson’s Dolphin', 'Irrawaddy Dolphin', 'Hector’s Dolphin', 'Pygmy Sperm Whale', 'Baiji', 'Dall’s Porpoise', 'Atlantic White-Sided Dolphin'],
    deep_cut: ['Cuvier’s Beaked Whale', 'Sowerby’s Beaked Whale', 'Baird’s Beaked Whale', 'Strap-Toothed Whale', 'Omura’s Whale', 'Fraser’s Dolphin', 'Tucuxi', 'Franciscana', 'Rough-Toothed Dolphin'],
    krillion: [
      ['Spade-Toothed Whale', 'The world’s rarest whale — never seen alive, known only from a few stranded bodies.'],
      ['Wolphin', 'A real false killer whale × bottlenose dolphin hybrid born at Hawaii’s Sea Life Park.'],
      ['Ambulocetus', 'The “walking whale,” an ancient amphibious ancestor of all cetaceans.'],
    ],
  }),
  P(45, 'Space', 'Name a planet or moon', {
    plankton: ['Earth', 'Mars', 'Jupiter', 'Saturn', 'Moon'],
    too_clever: ['Pluto', 'Venus', 'Mercury', 'Neptune'],
    schooler: ['Uranus', 'Titan', 'Europa', 'Io', 'Ganymede', 'Callisto', 'Phobos', 'Deimos', 'Enceladus', 'Triton', 'Charon', 'Ceres'],
    rare: ['Miranda', 'Oberon', 'Titania', 'Iapetus', 'Rhea', 'Mimas', 'Eris', 'Haumea', 'Makemake', 'Hyperion', 'Dione', 'Tethys', 'Proxima b'],
    deep_cut: ['Nereid', 'Puck', 'Ariel', 'Umbriel', 'Phoebe', 'Amalthea', 'Sedna', 'Quaoar', 'Pan', 'Kepler-452b', 'TRAPPIST-1e'],
    krillion: [
      ['Kamoʻoalewa', 'A quasi-moon that circles the Sun alongside Earth — possibly a chunk blasted off our Moon.', 'kamooalewa'],
      ['Arrokoth', 'A snowman-shaped Kuiper Belt object, the most distant thing ever visited by a spacecraft.'],
      ['Cruithne', 'Earth’s horseshoe-orbit companion, once mistakenly hailed as our “second moon.”'],
    ],
  }),
  P(46, 'Books', 'Name a literary genre', {
    plankton: ['Mystery', 'Romance', 'Fantasy', 'Science Fiction', 'Horror'],
    too_clever: ['Thriller', 'Poetry', 'Biography', 'Dystopian'],
    schooler: ['Historical Fiction', 'Young Adult', 'Memoir', 'Comedy', 'Tragedy', 'Satire', 'Fairy Tale', 'Fable', 'Mythology', 'Crime', 'Western', 'Graphic Novel', 'Self-Help', 'Adventure', 'Drama', 'Autobiography'],
    rare: ['Magical Realism', 'Gothic', 'Cyberpunk', 'Noir', 'Steampunk', 'Epistolary', 'Bildungsroman', 'Picaresque', 'Space Opera', 'Cozy Mystery', 'Allegory', 'Novella', 'Cli-Fi'],
    deep_cut: ['Solarpunk', 'Hopepunk', 'Afrofuturism', 'New Weird', 'Southern Gothic', 'Weird Fiction', 'Hysterical Realism', 'Mumblecore', 'Grimdark', 'LitRPG'],
    krillion: [
      ['Kunstlerroman', 'A coming-of-age novel specifically about an artist growing into their craft.', 'künstlerroman'],
      ['Robinsonade', 'Any desert-island survival story, named after Robinson Crusoe and its countless imitators.'],
      ['Ergodic Literature', 'Books you must work to read — think choose-your-path mazes and upside-down footnotes.'],
    ],
  }),
  P(47, 'Fashion', 'Name a style of hat', {
    plankton: ['Baseball Cap', 'Beanie', 'Cowboy Hat', 'Top Hat', 'Fedora'],
    too_clever: ['Beret', 'Bowler', 'Sombrero', 'Bucket Hat'],
    schooler: ['Trucker Hat', 'Panama Hat', 'Sun Hat', 'Visor', 'Snapback', 'Fez', 'Turban', 'Hard Hat', 'Trilby', 'Newsboy Cap', 'Flat Cap', 'Party Hat', 'Crown', 'Helmet', 'Chef’s Hat', 'Witch Hat'],
    rare: ['Pork Pie', 'Deerstalker', 'Boater', 'Cloche', 'Fascinator', 'Tam o’ Shanter', 'Balaclava', 'Stetson', 'Pillbox', 'Ushanka', 'Bearskin', 'Mortarboard', 'Kufi'],
    deep_cut: ['Tricorne', 'Bicorne', 'Phrygian Cap', 'Montera', 'Akubra', 'Homburg', 'Kepi', 'Shako', 'Coonskin Cap', 'Boonie'],
    krillion: [
      ['Kalpak', 'A tall felt hat of Central Asia — Kyrgyzstan even has a national holiday celebrating it.', 'ak kalpak'],
      ['Gat', 'A translucent black horsehair hat worn by Joseon-era Korean gentlemen.'],
      ['Capotain', 'The tall “Pilgrim hat” — and no, it probably never had a buckle on it.'],
    ],
  }),
  P(48, 'Fashion', 'Name a style of shoe', {
    plankton: ['Sneakers', 'Boots', 'Sandals', 'High Heels', 'Flip-Flops'],
    too_clever: ['Loafers', 'Crocs', 'Slippers', 'Converse'],
    schooler: ['Flats', 'Clogs', 'Oxfords', 'Stilettos', 'Wedges', 'Moccasins', 'Cowboy Boots', 'Platforms', 'Mules', 'Espadrilles', 'Uggs', 'Chelsea Boots', 'Combat Boots', 'Pumps', 'Slides', 'Rain Boots'],
    rare: ['Brogues', 'Derby', 'Monk Strap', 'Mary Janes', 'Kitten Heels', 'Desert Boots', 'Boat Shoes', 'Huaraches', 'Jelly Sandals', 'Wellingtons', 'Slingbacks', 'Gladiator Sandals', 'Creepers'],
    deep_cut: ['Geta', 'Zori', 'Jutti', 'Kolhapuri', 'Opanci', 'Mojari', 'Pattens', 'Chopines', 'Poulaines', 'Tabi'],
    krillion: [
      ['Lotus Shoes', 'Tiny embroidered slippers made for bound feet in imperial China, some barely 10 cm long.'],
      ['Valenki', 'Seamless Russian felt boots that have kept Siberian feet warm for centuries.'],
      ['Sabaton', 'A knight’s armoured foot covering — the pointiest shoe you can wear into battle.'],
    ],
  }),
  P(49, 'Food', 'Name a breakfast food', {
    plankton: ['Eggs', 'Pancakes', 'Bacon', 'Cereal', 'Toast'],
    too_clever: ['Waffles', 'Oatmeal', 'French Toast', 'Avocado Toast'],
    schooler: ['Omelette', 'Hash Browns', 'Bagel', 'Croissant', 'Granola', 'Muffin', 'Sausage', 'Smoothie Bowl', 'Breakfast Burrito', 'Eggs Benedict', 'Biscuits and Gravy', 'Grits', 'Yogurt Parfait', 'Donut', 'Crêpe', 'Porridge'],
    rare: ['Shakshuka', 'Congee', 'Chilaquiles', 'Huevos Rancheros', 'Full English', 'Kedgeree', 'Dosa', 'Poha', 'Menemen', 'Dutch Baby', 'Kaya Toast', 'Bubble and Squeak', 'Muesli'],
    deep_cut: ['Ful Medames', 'Gallo Pinto', 'Black Pudding', 'Natto', 'Tamagoyaki', 'Scrapple', 'Khachapuri', 'Kahvaltı', 'Laverbread'],
    krillion: [
      ['Ulster Fry', 'Northern Ireland’s breakfast, distinguished by fried soda farls and potato bread.'],
      ['Tsampa', 'Roasted barley flour kneaded into Tibetan butter tea — fuel for a day on the high plateau.'],
      ['Mandazi', 'East African cardamom-scented fried dough, best dunked in chai at sunrise.'],
    ],
  }),
  P(50, 'Food', 'Name a citrus fruit', {
    plankton: ['Orange', 'Lemon', 'Lime', 'Grapefruit', 'Tangerine'],
    too_clever: ['Clementine', 'Mandarin', 'Blood Orange', 'Kumquat'],
    schooler: ['Satsuma', 'Key Lime', 'Pomelo', 'Navel Orange', 'Meyer Lemon', 'Yuzu', 'Citron', 'Kaffir Lime', 'Tangelo', 'Bergamot', 'Valencia Orange', 'Seville Orange'],
    rare: ['Buddha’s Hand', 'Calamansi', 'Ugli Fruit', 'Finger Lime', 'Minneola', 'Sudachi', 'Dekopon', 'Ponkan', 'Limequat', 'Cara Cara', 'Sweet Lime', 'Rangpur'],
    deep_cut: ['Kabosu', 'Etrog', 'Chinotto', 'Oroblanco', 'Jabara', 'Dayap', 'Bitter Orange', 'Mangshanyegan', 'Australian Desert Lime', 'Citrumelo'],
    krillion: [
      ['Hallabong', 'A Jeju Island orange named after Mount Halla, whose bumpy top it supposedly resembles.'],
      ['Papeda', 'The wild, sour ancestor of many modern citrus — thorny, bitter, and largely inedible.'],
      ['Shikuwasa', 'A tiny Okinawan citrus credited, half-seriously, with the island’s long lifespans.', 'shikwasa|hirami lemon'],
    ],
  }),
  P(51, 'Food', 'Name a nut or seed', {
    plankton: ['Peanut', 'Almond', 'Cashew', 'Walnut', 'Pistachio'],
    too_clever: ['Pecan', 'Hazelnut', 'Macadamia', 'Sunflower Seed'],
    schooler: ['Brazil Nut', 'Pine Nut', 'Chestnut', 'Coconut', 'Pumpkin Seed', 'Chia Seed', 'Flaxseed', 'Sesame', 'Poppy Seed', 'Acorn', 'Hemp Seed', 'Quinoa'],
    rare: ['Candlenut', 'Tiger Nut', 'Pili Nut', 'Kola Nut', 'Betel Nut', 'Ginkgo Nut', 'Beechnut', 'Hickory Nut', 'Butternut', 'Lotus Seed', 'Watermelon Seed', 'Nigella Seed'],
    deep_cut: ['Marula', 'Baru Nut', 'Sacha Inchi', 'Bunya Nut', 'Kukui', 'Malabar Chestnut', 'Monkey Puzzle Seed', 'Shea Nut', 'Breadnut'],
    krillion: [
      ['Coco de Mer', 'The world’s largest seed, up to 25 kg, famously and suggestively shaped.', 'double coconut'],
      ['Ogbono', 'Wild-mango kernels ground into a Nigerian soup with a gloriously stretchy texture.', 'dika nut'],
      ['Mongongo Nut', 'A Kalahari staple so plentiful that !Kung foragers famously asked why they’d ever farm.'],
    ],
  }),
  P(52, 'Food', 'Name an edible fish', {
    plankton: ['Salmon', 'Tuna', 'Cod', 'Tilapia', 'Trout'],
    too_clever: ['Halibut', 'Catfish', 'Sardine', 'Mackerel'],
    schooler: ['Bass', 'Swordfish', 'Mahi-Mahi', 'Haddock', 'Snapper', 'Anchovy', 'Herring', 'Flounder', 'Sole', 'Perch', 'Carp', 'Pollock', 'Grouper', 'Sea Bream', 'Yellowtail', 'Branzino'],
    rare: ['Monkfish', 'Turbot', 'John Dory', 'Barramundi', 'Arctic Char', 'Hake', 'Skate', 'Walleye', 'Pike', 'Milkfish', 'Wahoo', 'Sablefish', 'Pompano', 'Dover Sole'],
    deep_cut: ['Toothfish', 'Lingcod', 'Opah', 'Hilsa', 'Barracouta', 'Orange Roughy', 'Shad', 'Bombay Duck', 'Snoek', 'Zander'],
    krillion: [
      ['Fugu', 'Japanese pufferfish whose liver holds enough toxin to kill — chefs train years for a licence.', 'pufferfish'],
      ['Lutefisk', 'Scandinavian dried cod soaked in lye until it turns to fish-flavoured jelly.'],
      ['Arapaima', 'A giant Amazon air-breathing fish up to 3 m long, called pirarucu at the market.', 'pirarucu'],
    ],
  }),
  P(53, 'Animals', 'Name a reptile', {
    plankton: ['Snake', 'Lizard', 'Turtle', 'Crocodile', 'Alligator'],
    too_clever: ['Iguana', 'Chameleon', 'Gecko', 'Komodo Dragon'],
    schooler: ['Tortoise', 'Python', 'Cobra', 'Rattlesnake', 'Boa', 'Anaconda', 'Gila Monster', 'Bearded Dragon', 'Monitor Lizard', 'Viper', 'Skink', 'Garter Snake', 'Sea Turtle', 'Black Mamba', 'Caiman'],
    rare: ['Gharial', 'Tuatara', 'Thorny Devil', 'Basilisk Lizard', 'Frilled Lizard', 'King Cobra', 'Taipan', 'Sidewinder', 'Copperhead', 'Leatherback', 'Anole', 'Horned Lizard', 'Galápagos Tortoise'],
    deep_cut: ['Blind Snake', 'Flying Snake', 'Worm Lizard', 'Matamata', 'Shingleback', 'Tokay', 'Uromastyx', 'Boomslang', 'Glass Lizard'],
    krillion: [
      ['Pig-Nosed Turtle', 'A freshwater turtle with flippers like a sea turtle and a snout like a tiny pig.'],
      ['Satanic Leaf-Tailed Gecko', 'A Madagascar gecko disguised as a dead leaf, complete with fake bite marks.', 'leaf tailed gecko'],
      ['Spider-Tailed Horned Viper', 'Its tail tip looks exactly like a spider — which it wiggles to lure hungry birds.'],
    ],
  }),
  P(54, 'Animals', 'Name an amphibian', {
    plankton: ['Frog', 'Toad', 'Salamander', 'Newt', 'Tadpole'],
    too_clever: ['Axolotl', 'Bullfrog', 'Tree Frog', 'Poison Dart Frog'],
    schooler: ['Red-Eyed Tree Frog', 'Cane Toad', 'Fire Salamander', 'Mudpuppy', 'Leopard Frog', 'Spring Peeper', 'Glass Frog', 'Horned Frog', 'Hellbender', 'Tiger Salamander', 'Pacman Frog', 'Spotted Salamander'],
    rare: ['Caecilian', 'Olm', 'Giant Salamander', 'Goliath Frog', 'Surinam Toad', 'Golden Frog', 'Natterjack Toad', 'Siren', 'Amphiuma', 'Midwife Toad', 'Flying Frog', 'Waxy Monkey Frog'],
    deep_cut: ['Purple Frog', 'Shovel-Nosed Frog', 'Lake Titicaca Frog', 'Paedophryne', 'Darwin’s Frog', 'Gastric-Brooding Frog', 'Tomato Frog', 'Budgett’s Frog', 'Rain Frog'],
    krillion: [
      ['Wolverine Frog', 'The hairy frog breaks its own toe bones to make claws when threatened.', 'hairy frog'],
      ['Mossy Frog', 'A Vietnamese frog so lumpy and green it vanishes into moss entirely.'],
      ['Desert Rain Frog', 'A grumpy little Namibian ball that squeaks like a dog’s chew toy.'],
    ],
  }),
  P(55, 'Animals', 'Name an insect', {
    plankton: ['Ant', 'Bee', 'Butterfly', 'Fly', 'Mosquito'],
    too_clever: ['Ladybug', 'Grasshopper', 'Dragonfly', 'Cockroach'],
    schooler: ['Beetle', 'Moth', 'Wasp', 'Cricket', 'Firefly', 'Termite', 'Flea', 'Praying Mantis', 'Hornet', 'Cicada', 'Locust', 'Stick Insect', 'Earwig', 'Gnat', 'Louse', 'Bumblebee'],
    rare: ['Weevil', 'Silverfish', 'Mayfly', 'Lacewing', 'Damselfly', 'Katydid', 'Dung Beetle', 'Stag Beetle', 'Water Strider', 'Aphid', 'Cicada Killer', 'Antlion', 'Leafhopper', 'Assassin Bug'],
    deep_cut: ['Treehopper', 'Caddisfly', 'Stonefly', 'Scorpionfly', 'Snakefly', 'Webspinner', 'Zorapteran', 'Bombardier Beetle', 'Goliath Beetle'],
    krillion: [
      ['Fairyfly', 'Among the world’s smallest insects — wasps tinier than a single-celled amoeba.', 'fairy fly'],
      ['Wētā', 'A giant New Zealand cricket heavier than a sparrow.', 'weta'],
      ['Brazilian Treehopper', 'Wears a bizarre headpiece of fuzzy balls, like an alien antenna array.'],
    ],
  }),
  P(56, 'Science', 'Name a metal', {
    plankton: ['Gold', 'Silver', 'Iron', 'Copper', 'Steel'],
    too_clever: ['Aluminum', 'Titanium', 'Platinum', 'Bronze'],
    schooler: ['Brass', 'Zinc', 'Tin', 'Lead', 'Nickel', 'Mercury', 'Chrome', 'Tungsten', 'Cobalt', 'Magnesium', 'Lithium', 'Uranium', 'Pewter', 'Stainless Steel', 'Sodium'],
    rare: ['Palladium', 'Rhodium', 'Osmium', 'Iridium', 'Vanadium', 'Molybdenum', 'Bismuth', 'Gallium', 'Indium', 'Beryllium', 'Cadmium', 'Manganese', 'Electrum'],
    deep_cut: ['Ruthenium', 'Tantalum', 'Niobium', 'Hafnium', 'Scandium', 'Thallium', 'Rhenium', 'Caesium', 'Francium', 'Nitinol'],
    krillion: [
      ['Orichalcum', 'A legendary metal from Atlantis — divers really did find ingots of it in a Sicilian shipwreck.'],
      ['Damascus Steel', 'Medieval blade steel with watery patterns whose original recipe was lost for centuries.'],
      ['Shakudō', 'A Japanese gold-copper alloy that patinates to a deep purple-black on sword fittings.', 'shakudo'],
    ],
  }),
  P(57, 'Art', 'Name a shade of a color', {
    plankton: ['Navy', 'Maroon', 'Teal', 'Turquoise', 'Lavender'],
    too_clever: ['Magenta', 'Cyan', 'Beige', 'Burgundy'],
    schooler: ['Crimson', 'Scarlet', 'Indigo', 'Violet', 'Olive', 'Mint', 'Coral', 'Peach', 'Salmon', 'Lilac', 'Ivory', 'Charcoal', 'Mauve', 'Fuchsia', 'Gold', 'Tan', 'Khaki', 'Aqua'],
    rare: ['Cerulean', 'Vermilion', 'Chartreuse', 'Periwinkle', 'Ochre', 'Sienna', 'Umber', 'Taupe', 'Puce', 'Cobalt', 'Ultramarine', 'Saffron', 'Sepia', 'Aubergine'],
    deep_cut: ['Gamboge', 'Falu Red', 'Eau de Nil', 'Smaragdine', 'Fulvous', 'Glaucous', 'Celadon', 'Wenge', 'Xanadu', 'Zaffre'],
    krillion: [
      ['Mummy Brown', 'A Victorian paint made from actual ground-up Egyptian mummies — discontinued when supplies ran out.'],
      ['Isabelline', 'A pale cream-grey supposedly named after a princess who vowed not to change her underwear.'],
      ['Vantablack', 'One of the darkest substances ever made, absorbing over 99.9% of visible light.'],
    ],
  }),
  P(58, 'Craft', 'Name a type of knot', {
    plankton: ['Square Knot', 'Bow', 'Slip Knot', 'Granny Knot', 'Overhand Knot'],
    too_clever: ['Bowline', 'Figure Eight', 'Windsor', 'Clove Hitch'],
    schooler: ['Half Hitch', 'Sheet Bend', 'Reef Knot', 'Noose', 'Hangman’s Knot', 'Double Windsor', 'Four-in-Hand', 'Taut-Line Hitch', 'Timber Hitch', 'Cleat Hitch', 'Fisherman’s Knot', 'Surgeon’s Knot'],
    rare: ['Prusik', 'Alpine Butterfly', 'Trucker’s Hitch', 'Monkey’s Fist', 'Palomar', 'Improved Clinch', 'Rolling Hitch', 'Constrictor Knot', 'Carrick Bend', 'Double Fisherman’s', 'Sheepshank', 'Water Knot'],
    deep_cut: ['Turk’s Head', 'Zeppelin Bend', 'Blood Knot', 'Marlinspike Hitch', 'Highwayman’s Hitch', 'Eldredge', 'Ashley Stopper', 'Bimini Twist', 'Klemheist'],
    krillion: [
      ['Gordian Knot', 'Legendarily unsolvable until Alexander the Great simply sliced through it with his sword.'],
      ['Hunter’s Bend', 'A knot “discovered” in 1978 by a retired doctor that made front-page news — then found in a 1950s book.', 'riggers bend'],
      ['Merovingian', 'The hyper-elaborate tie knot worn by the villain in The Matrix Reloaded.'],
    ],
  }),
  P(59, 'Engineering', 'Name a type of bridge', {
    plankton: ['Suspension Bridge', 'Arch Bridge', 'Drawbridge', 'Beam Bridge', 'Rope Bridge'],
    too_clever: ['Cable-Stayed', 'Truss Bridge', 'Covered Bridge', 'Footbridge'],
    schooler: ['Cantilever', 'Pontoon Bridge', 'Swing Bridge', 'Viaduct', 'Aqueduct', 'Bascule', 'Lift Bridge', 'Stone Bridge', 'Railway Bridge', 'Toll Bridge', 'Overpass', 'Pedestrian Bridge'],
    rare: ['Floating Bridge', 'Tied-Arch', 'Moon Bridge', 'Clapper Bridge', 'Transporter Bridge', 'Box Girder', 'Trestle', 'Log Bridge', 'Bailey Bridge', 'Tilt Bridge', 'Stressed Ribbon', 'Zip Line'],
    deep_cut: ['Living Root Bridge', 'Vierendeel', 'Tubular Bridge', 'Folding Bridge', 'Rolling Bridge', 'Submersible Bridge', 'Lenticular Truss', 'Self-Anchored', 'Burr Arch'],
    krillion: [
      ['Q’eswachaka', 'The last Inca grass rope bridge, rewoven by hand by local communities every single year.', 'qeswachaka'],
      ['Einstein-Rosen Bridge', 'A theoretical wormhole — a bridge through spacetime, not over a river.', 'wormhole'],
      ['Jet Bridge', 'The telescoping tunnel from gate to plane — the bridge everyone crosses but nobody names.', 'jetway|jet way|air bridge'],
    ],
  }),
  P(60, 'Math', 'Name a geometric shape', {
    plankton: ['Circle', 'Square', 'Triangle', 'Rectangle', 'Star'],
    too_clever: ['Hexagon', 'Pentagon', 'Octagon', 'Oval'],
    schooler: ['Rhombus', 'Trapezoid', 'Parallelogram', 'Sphere', 'Cube', 'Cylinder', 'Cone', 'Pyramid', 'Ellipse', 'Heart', 'Diamond', 'Crescent', 'Prism', 'Kite', 'Heptagon', 'Decagon'],
    rare: ['Dodecahedron', 'Icosahedron', 'Tetrahedron', 'Octahedron', 'Torus', 'Nonagon', 'Trapezium', 'Annulus', 'Hyperbola', 'Parabola', 'Spiral', 'Helix', 'Deltoid'],
    deep_cut: ['Reuleaux Triangle', 'Möbius Strip', 'Klein Bottle', 'Tesseract', 'Rhombicuboctahedron', 'Cardioid', 'Lemniscate', 'Gömböc', 'Hendecagon', 'Squircle'],
    krillion: [
      ['Einstein Tile', 'A single 13-sided “hat” shape, found in 2023, that tiles the plane but never repeats.', 'hat tile|aperiodic monotile'],
      ['Apeirogon', 'A polygon with infinitely many sides — good luck drawing one.'],
      ['Oloid', 'A rolling shape that touches the ground with its entire surface as it wobbles along.'],
    ],
  }),
  P(61, 'Myth', 'Name a Greek or Roman deity', {
    plankton: ['Zeus', 'Poseidon', 'Athena', 'Hades', 'Aphrodite'],
    too_clever: ['Apollo', 'Hermes', 'Ares', 'Jupiter', 'Venus'],
    schooler: ['Hera', 'Artemis', 'Demeter', 'Dionysus', 'Hephaestus', 'Persephone', 'Mars', 'Neptune', 'Mercury', 'Minerva', 'Juno', 'Pluto', 'Diana', 'Cupid', 'Eros', 'Bacchus', 'Vulcan', 'Hestia'],
    rare: ['Nike', 'Hecate', 'Pan', 'Janus', 'Saturn', 'Cronus', 'Gaia', 'Helios', 'Selene', 'Eos', 'Nemesis', 'Iris', 'Hypnos', 'Thanatos', 'Vesta'],
    deep_cut: ['Terminus', 'Priapus', 'Hygieia', 'Tyche', 'Pomona', 'Vertumnus', 'Harpocrates', 'Nyx', 'Erebus', 'Momus'],
    krillion: [
      ['Cloacina', 'Roman goddess of the Cloaca Maxima — the divine patroness of the sewers.'],
      ['Robigus', 'A Roman god whose only job was preventing mildew and rust on the wheat crop.'],
      ['Sterquilinus', 'The Roman god of manure and fertiliser. Someone had to do it.'],
    ],
  }),
  P(62, 'Books', 'Name a Shakespeare play', {
    plankton: ['Romeo and Juliet', 'Hamlet', 'Macbeth', 'Othello', 'King Lear'],
    too_clever: ['A Midsummer Night’s Dream', 'Julius Caesar', 'The Tempest', 'Much Ado About Nothing'],
    schooler: ['Twelfth Night', 'The Merchant of Venice', 'The Taming of the Shrew', 'As You Like It', 'Richard III', 'Henry V', 'Antony and Cleopatra', 'The Winter’s Tale', 'Measure for Measure', 'Coriolanus', 'Titus Andronicus', 'Henry IV'],
    rare: ['The Comedy of Errors', 'All’s Well That Ends Well', 'Love’s Labour’s Lost', 'The Two Gentlemen of Verona', 'The Merry Wives of Windsor', 'Richard II', 'King John', 'Troilus and Cressida', 'Cymbeline', 'Pericles', 'Henry VIII', 'Henry VI'],
    deep_cut: ['Timon of Athens', 'The Two Noble Kinsmen', 'Edward III', 'Sir Thomas More', 'Henry VI Part 3', 'Arden of Faversham', 'Double Falsehood', 'Locrine'],
    krillion: [
      ['Cardenio', 'A lost Shakespeare co-written play, based on Don Quixote, whose text has vanished entirely.'],
      ['Love’s Labour’s Won', 'A play listed in 1598 records that no one has ever found — or perhaps it’s just a retitled one.', 'loves labours won'],
      ['Vortigern and Rowena', 'A 1796 “lost Shakespeare” forgery so bad the audience laughed it off the stage.', 'vortigern'],
    ],
  }),
  P(63, 'Architecture', 'Name an architectural style', {
    plankton: ['Gothic', 'Modern', 'Victorian', 'Colonial', 'Art Deco'],
    too_clever: ['Baroque', 'Brutalism', 'Renaissance', 'Neoclassical'],
    schooler: ['Romanesque', 'Tudor', 'Georgian', 'Craftsman', 'Mid-Century Modern', 'Bauhaus', 'Art Nouveau', 'Ranch', 'Cape Cod', 'Mediterranean', 'Greek Revival', 'Byzantine', 'Postmodern', 'Minimalist', 'Ancient Egyptian'],
    rare: ['Rococo', 'Beaux-Arts', 'Prairie School', 'Queen Anne', 'Palladian', 'Deconstructivism', 'Federal', 'Italianate', 'Mission Revival', 'Pueblo Revival', 'Moorish', 'High-Tech', 'Second Empire'],
    deep_cut: ['Churrigueresque', 'Manueline', 'Metabolism', 'Googie', 'Plateresque', 'Mudéjar', 'Stalinist', 'Carpenter Gothic', 'Sino-Portuguese', 'Blobitecture'],
    krillion: [
      ['Mughal', 'The style that gave the world the Taj Mahal — domes, pietra dura, and perfect symmetry.'],
      ['Gingerbread', 'Haitian Victorian-era houses with lacy fretwork and steep roofs built for tropical breezes.'],
      ['Dragestil', 'Norway’s “dragon style,” where Viking-ship carvings were bolted onto wooden villas.', 'dragon style'],
    ],
  }),
  P(64, 'Tech', 'Name a programming language', {
    plankton: ['Python', 'JavaScript', 'Java', 'C++', 'HTML'],
    too_clever: ['C', 'C#', 'Ruby', 'PHP', 'SQL'],
    schooler: ['TypeScript', 'Swift', 'Kotlin', 'Go', 'Rust', 'R', 'Perl', 'MATLAB', 'Scala', 'Dart', 'Bash', 'Assembly', 'Visual Basic', 'Objective-C', 'Lua'],
    rare: ['Haskell', 'Elixir', 'Clojure', 'Fortran', 'COBOL', 'Lisp', 'Erlang', 'F#', 'Julia', 'Prolog', 'Pascal', 'Zig', 'OCaml', 'Delphi'],
    deep_cut: ['APL', 'Forth', 'Smalltalk', 'Ada', 'Racket', 'Nim', 'Elm', 'Crystal', 'Scheme', 'Simula', 'Tcl', 'ALGOL'],
    krillion: [
      ['Brainfuck', 'A language of just eight symbols — hilariously minimal and nearly impossible to read.', 'brainf*ck|bf'],
      ['Malbolge', 'Designed to be as hard as possible — the first working program took two years to appear.'],
      ['Shakespeare Programming Language', 'Programs read like Elizabethan plays, with characters insulting each other to do arithmetic.', 'spl|shakespeare'],
    ],
  }),
  P(65, 'Space', 'Name a space mission or telescope', {
    plankton: ['Apollo 11', 'Hubble', 'Voyager', 'James Webb', 'Apollo 13'],
    too_clever: ['Curiosity', 'Perseverance', 'Sputnik', 'International Space Station'],
    schooler: ['Kepler', 'Cassini', 'New Horizons', 'Juno', 'Opportunity', 'Spirit', 'Artemis', 'Mercury', 'Gemini', 'Skylab', 'Chandra', 'Galileo', 'Pioneer', 'Viking', 'Mir', 'Ingenuity'],
    rare: ['Rosetta', 'Spitzer', 'Dawn', 'Parker Solar Probe', 'OSIRIS-REx', 'TESS', 'Chandrayaan', 'Hayabusa', 'Messenger', 'Gaia', 'Planck', 'Magellan', 'Vostok', 'Tiangong'],
    deep_cut: ['Giotto', 'Huygens', 'Ulysses', 'Stardust', 'Deep Impact', 'Venera', 'Luna 9', 'Akatsuki', 'Mangalyaan', 'DART', 'Psyche'],
    krillion: [
      ['Mars Climate Orbiter', 'Lost in 1999 because one team used imperial units and the other used metric.'],
      ['Beagle 2', 'A British Mars lander missing for 11 years — then spotted intact, solar panels half-open.'],
      ['Arecibo', 'The giant Puerto Rican dish that beamed a message to the stars in 1974 before collapsing in 2020.'],
    ],
  }),
  P(66, 'Music', 'Name a percussion instrument', {
    plankton: ['Drums', 'Tambourine', 'Xylophone', 'Cymbals', 'Triangle'],
    too_clever: ['Bongo', 'Maracas', 'Cowbell', 'Snare Drum'],
    schooler: ['Bass Drum', 'Timpani', 'Conga', 'Castanets', 'Glockenspiel', 'Marimba', 'Vibraphone', 'Gong', 'Djembe', 'Steel Drum', 'Cajón', 'Tabla', 'Woodblock', 'Hi-Hat', 'Tom-Tom', 'Bells'],
    rare: ['Güiro', 'Cabasa', 'Claves', 'Vibraslap', 'Taiko', 'Bodhrán', 'Agogô', 'Washboard', 'Tubular Bells', 'Rainstick', 'Darbuka', 'Timbales', 'Celesta', 'Spoons'],
    deep_cut: ['Cuíca', 'Tabor', 'Kanjira', 'Mridangam', 'Slit Drum', 'Bendir', 'Daf', 'Thunder Sheet', 'Waterphone', 'Flexatone'],
    krillion: [
      ['Anvil', 'Verdi wrote real anvils into Il Trovatore — orchestras still haul them on stage.', 'anvil chorus'],
      ['Lithophone', 'Tuned stones struck like a xylophone — some sets are thousands of years old.'],
      ['Ocean Drum', 'A frame drum filled with steel beads that sounds exactly like waves breaking on the shore.'],
    ],
  }),
  P(67, 'Drinks', 'Name a tea variety', {
    plankton: ['Green Tea', 'Black Tea', 'Chamomile', 'Earl Grey', 'Peppermint'],
    too_clever: ['Oolong', 'Matcha', 'Chai', 'English Breakfast'],
    schooler: ['White Tea', 'Jasmine', 'Darjeeling', 'Assam', 'Rooibos', 'Hibiscus', 'Sencha', 'Ceylon', 'Lemon Ginger', 'Bubble Tea', 'Iced Tea', 'Sweet Tea', 'Masala Chai', 'Lady Grey'],
    rare: ['Pu-erh', 'Lapsang Souchong', 'Genmaicha', 'Hojicha', 'Gyokuro', 'Keemun', 'Tieguanyin', 'Longjing', 'Bancha', 'Yerba Mate', 'Silver Needle', 'Nilgiri', 'Kukicha'],
    deep_cut: ['Da Hong Pao', 'Gunpowder', 'Yellow Tea', 'Kombu Cha', 'Lu’an Guapian', 'Bai Mudan', 'Dong Ding', 'Gaba Tea', 'Labrador Tea'],
    krillion: [
      ['Panda Dung Tea', 'Grown in Sichuan soil fertilised with panda poop — and sold at eye-watering prices.'],
      ['Monkey-Picked Oolong', 'Legend says monks trained monkeys to pick leaves from wild cliffside bushes.', 'monkey picked tea'],
      ['Butter Tea', 'Tibetan po cha, churned with yak butter and salt — more soup than cuppa.', 'po cha'],
    ],
  }),
  P(68, 'Drinks', 'Name a coffee drink', {
    plankton: ['Latte', 'Cappuccino', 'Espresso', 'Americano', 'Mocha'],
    too_clever: ['Macchiato', 'Flat White', 'Cold Brew', 'Frappuccino'],
    schooler: ['Iced Coffee', 'Cortado', 'Affogato', 'Ristretto', 'Irish Coffee', 'Doppio', 'Lungo', 'Red Eye', 'Pumpkin Spice Latte', 'Turkish Coffee', 'Café au Lait', 'Nitro Cold Brew', 'Dalgona'],
    rare: ['Café Cubano', 'Vietnamese Iced Coffee', 'Piccolo', 'Gibraltar', 'Café Bombón', 'Breve', 'Frappé', 'Café de Olla', 'Mazagran', 'Espresso Romano', 'Black Eye', 'Carajillo'],
    deep_cut: ['Kopi Luwak', 'Egg Coffee', 'Bicerin', 'Yuenyeung', 'Kaffeost', 'Cafezinho', 'Marocchino', 'Einspänner', 'Pharisäer'],
    krillion: [
      ['Kopi Joss', 'Indonesian coffee served with a glowing chunk of charcoal dropped straight into the cup.'],
      ['Qishr', 'A Yemeni brew of spiced coffee-cherry husks — the part of the fruit everyone else throws away.', 'qahwa qishr|qeshr'],
      ['Café Touba', 'Senegalese coffee spiced with grains of Selim, tied to a Sufi brotherhood’s holy city.', 'touba coffee'],
    ],
  }),
  P(69, 'Food', 'Name a sandwich', {
    plankton: ['BLT', 'Grilled Cheese', 'Club Sandwich', 'Peanut Butter and Jelly', 'Ham and Cheese'],
    too_clever: ['Reuben', 'Cuban', 'Philly Cheesesteak', 'Sub'],
    schooler: ['Banh Mi', 'Po’ Boy', 'Monte Cristo', 'Croque Monsieur', 'Panini', 'Gyro', 'Patty Melt', 'Sloppy Joe', 'French Dip', 'Muffuletta', 'Tuna Melt', 'Egg Salad', 'Hoagie', 'Lobster Roll', 'Falafel Wrap', 'Meatball Sub'],
    rare: ['Cemita', 'Torta', 'Chivito', 'Francesinha', 'Pambazo', 'Smørrebrød', 'Bauru', 'Tramezzino', 'Katsu Sando', 'Vada Pav', 'Bocadillo', 'Primanti', 'Beef on Weck'],
    deep_cut: ['Horseshoe', 'Hot Brown', 'Gatsby', 'Bunny Chow', 'Chip Butty', 'Spiedie', 'Pan Bagnat', 'Fluffernutter', 'Bierock'],
    krillion: [
      ['Elvis Sandwich', 'Peanut butter, banana, and sometimes bacon, fried in butter — the King’s royal snack.', 'peanut butter banana sandwich'],
      ['Toast Sandwich', 'A slice of toast between two slices of bread — a Victorian “recipe” for invalids.'],
      ['Zapiekanka', 'A Polish street-food half-baguette with mushrooms and cheese, eaten open-faced at midnight.'],
    ],
  }),
  P(70, 'Food', 'Name a dumpling or flatbread', {
    plankton: ['Dumpling', 'Pizza', 'Tortilla', 'Naan', 'Pita'],
    too_clever: ['Gyoza', 'Pierogi', 'Dim Sum', 'Wonton'],
    schooler: ['Xiaolongbao', 'Mandu', 'Momo', 'Empanada', 'Ravioli', 'Samosa', 'Bao', 'Tamale', 'Roti', 'Chapati', 'Paratha', 'Lavash', 'Focaccia', 'Arepa', 'Pupusa', 'Shumai'],
    rare: ['Khinkali', 'Pelmeni', 'Manti', 'Har Gow', 'Gnocchi', 'Knish', 'Pastizz', 'Kreplach', 'Injera', 'Matzo', 'Bolani', 'Gözleme', 'Piadina'],
    deep_cut: ['Buuz', 'Vareniki', 'Maultaschen', 'Tangyuan', 'Khuushuur', 'Shaobing', 'Sangak', 'Taftan', 'Socca', 'Kesra'],
    krillion: [
      ['Pyanse', 'Korean-Russian steamed buns from Sakhalin, stuffed with cabbage and pork — a fusion born of exile.', 'pyanse buns'],
      ['Kalduny', 'Belarusian stuffed dumplings whose name is often traced to the word for sorcerers.'],
      ['Bryndzové Halušky', 'Slovak potato dumplings smothered in sheep cheese and bacon — the national dish.', 'bryndzove halusky|halusky'],
    ],
  }),
];
