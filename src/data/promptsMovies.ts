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

const P: PackId = 'movies';

export const MOVIES_PROMPTS: PromptData[] = [
  build('movies-01', P, 'Pixar / Animated Films', 'Name a Pixar feature film', {
    plankton: ['Toy Story', 'Finding Nemo', 'Up', 'Inside Out', 'Cars'],
    too_clever: ['Ratatouille', ['WALL-E', 'Wall E|WallE']],
    schooler: [['The Incredibles', 'Incredibles'], ['Monsters, Inc.', 'Monsters Inc|Monsters Incorporated'], 'Coco', 'Toy Story 2', 'Brave', 'Soul'],
    rare: ['Onward', ["A Bug's Life", 'Bugs Life'], 'Luca', 'Elemental', 'Turning Red', 'Monsters University'],
    deep_cut: ['The Good Dinosaur', 'Cars 2', 'Lightyear', 'Finding Dory', 'Incredibles 2'],
    krillion: [
      ['Elio', "Pixar's 2025 lonely-kid-meets-aliens tale, which logged the studio's smallest opening weekend ever."],
      ['Cars 3', 'The Lightning McQueen midlife crisis movie that even Cars fans forget was made.'],
    ],
  }),
  build('movies-02', P, 'Villains', 'Name a famous movie villain', {
    plankton: ['Darth Vader', 'The Joker', 'Voldemort', 'Thanos', 'Hannibal Lecter'],
    too_clever: ['Hans Gruber', 'Nurse Ratched'],
    schooler: ['Norman Bates', 'Freddy Krueger', 'Scar', 'Cruella de Vil', 'Agent Smith', 'Anton Chigurh'],
    rare: ['Annie Wilkes', 'Amon Goeth', 'Frank Booth', 'Bill the Butcher', 'Judge Doom', 'Hans Landa'],
    deep_cut: ['Max Cady', 'Harry Powell', 'Noah Cross', 'Alonzo Harris', 'Calvin Candie'],
    krillion: [
      ['Mr. Potter', "It's a Wonderful Life's miser, who keeps the $8,000 and is never once punished for it.", 'Henry Potter|Potter'],
      ['Waldo Lydecker', "Laura's acid-tongued columnist who murders with a shotgun hidden in a clock — very 1944 of him."],
    ],
  }),
  build('movies-03', P, 'Oscars', 'Name a Best Picture Oscar winner', {
    plankton: ['Titanic', 'The Godfather', 'Forrest Gump', 'Gladiator', 'Oppenheimer'],
    too_clever: ['Casablanca', 'Parasite'],
    schooler: ['Schindler\'s List', 'Braveheart', 'The Silence of the Lambs', 'Rocky', 'Slumdog Millionaire', 'Moonlight'],
    rare: ['The Departed', 'No Country for Old Men', 'CODA', 'Spotlight', 'Argo', 'Birdman'],
    deep_cut: ['Marty', 'Wings', 'Tom Jones', 'Cavalcade', 'Ordinary People'],
    krillion: [
      ['The Broadway Melody', 'The first talkie to win Best Picture, in 1929 — and the first musical to do it too.'],
      ['Cimarron', 'The 1931 land-rush epic that stayed the only Western Best Picture for six decades, until Dances with Wolves.'],
    ],
  }),
  build('movies-04', P, 'Star Wars', 'Name a Star Wars character', {
    plankton: ['Luke Skywalker', 'Darth Vader', 'Han Solo', 'Princess Leia', 'Yoda'],
    too_clever: ['Admiral Ackbar', 'Jar Jar Binks'],
    schooler: ['Chewbacca', 'Obi-Wan Kenobi', 'R2-D2', 'C-3PO', 'Boba Fett', 'Rey'],
    rare: ['Lando Calrissian', 'Grand Moff Tarkin', 'Count Dooku', 'Mace Windu', 'Wedge Antilles', 'Qui-Gon Jinn'],
    deep_cut: ['Bib Fortuna', 'Nien Nunb', 'Dengar', 'Salacious Crumb', 'Max Rebo'],
    krillion: [
      ['Porkins', "The X-wing pilot whose only memorable line is 'I've got a problem here' right before he explodes.", 'Jek Porkins'],
      ['Garindan', 'The insectoid Mos Eisley spy everyone calls "Long Snoot" without knowing his real name.', 'Long Snoot'],
    ],
  }),
  build('movies-05', P, 'Superheroes', 'Name a superhero who has appeared in a Marvel movie', {
    plankton: ['Iron Man', 'Spider-Man', 'Captain America', 'Thor', 'Hulk'],
    too_clever: ['Squirrel Girl', 'Howard the Duck'],
    schooler: ['Black Widow', 'Black Panther', 'Doctor Strange', 'Ant-Man', 'Captain Marvel', 'Wolverine'],
    rare: ['Shang-Chi', 'Moon Knight', 'Falcon', 'Hawkeye', 'Vision', 'Daredevil'],
    deep_cut: ['Ghost Rider', 'Blade', 'Elektra', 'Nova', 'Sersi'],
    krillion: [
      ['Gilgamesh', "The Eternals' gentle giant, played by Ma Dong-seok, who mostly bakes pies before punching Deviants."],
      ['Man-Thing', 'A gentle swamp monster named Ted who steals all of Werewolf by Night from a cast of monster hunters.'],
    ],
  }),
  build('movies-06', P, 'Horror', 'Name a horror movie', {
    plankton: ['The Exorcist', 'Halloween', 'Scream', 'It', 'The Shining'],
    too_clever: ['Hereditary', 'The Babadook'],
    schooler: ['Get Out', 'A Nightmare on Elm Street', 'The Conjuring', 'Saw', 'Psycho', 'Friday the 13th'],
    rare: ['The Thing', 'Midsommar', 'It Follows', 'The Witch', 'Rosemary\'s Baby', 'Poltergeist'],
    deep_cut: ['Suspiria', 'Audition', 'Session 9', 'Possession', 'Kwaidan'],
    krillion: [
      ['Carnival of Souls', 'A 1962 indie shot for $33,000 that quietly haunted Lynch and Romero for decades.'],
      ['House', 'The 1977 Japanese fever dream where a piano eats a schoolgirl — it is exactly as bonkers as that sounds.', 'Hausu'],
    ],
  }),
  build('movies-07', P, 'Directors', 'Name a Steven Spielberg film', {
    plankton: ['Jaws', 'Jurassic Park', 'E.T.', 'Raiders of the Lost Ark', 'Schindler\'s List'],
    too_clever: ['Duel', 'Close Encounters of the Third Kind'],
    schooler: ['Saving Private Ryan', 'Catch Me If You Can', 'Minority Report', 'War of the Worlds', 'Lincoln', 'Ready Player One'],
    rare: ['Hook', 'The Terminal', 'Munich', 'Bridge of Spies', 'The Fabelmans', 'War Horse'],
    deep_cut: ['1941', 'Always', 'Amistad', 'The Sugarland Express', 'The BFG'],
    krillion: [
      ['Firelight', 'A 1964 sci-fi feature a teenage Spielberg made for $500, which played exactly one night in a Phoenix theater.'],
      ['The Adventures of Tintin', 'His motion-capture caper that somehow won a Golden Globe yet nobody remembers seeing.', 'Tintin'],
    ],
  }),
  build('movies-08', P, 'At Sea', 'Name a movie set mostly at sea or underwater', {
    plankton: ['Titanic', 'Jaws', 'Finding Nemo', 'Moana', 'The Little Mermaid'],
    too_clever: ['The Abyss', 'Waterworld'],
    schooler: ['Life of Pi', 'Master and Commander', 'The Perfect Storm', 'Captain Phillips', 'Cast Away', 'Pirates of the Caribbean'],
    rare: ['Das Boot', 'The Hunt for Red October', 'All Is Lost', 'Crimson Tide', 'Kon-Tiki', 'In the Heart of the Sea'],
    deep_cut: ['Lifeboat', 'Open Water', 'The Life Aquatic', 'Dead Calm', 'Sphere'],
    krillion: [
      ['Leviathan (2012)', 'A wordless documentary shot on GoPros strapped to a fishing trawler — the sea-sickest film ever made.', 'Leviathan'],
      ['The Lighthouse', 'Two men, one rock, too much kerosene booze, and a seagull that should not have been killed.'],
    ],
  }),
  build('movies-09', P, 'Harry Potter', 'Name a Harry Potter character', {
    plankton: ['Harry Potter', 'Hermione Granger', 'Ron Weasley', 'Dumbledore', 'Voldemort'],
    too_clever: ['Dobby', 'Neville Longbottom'],
    schooler: ['Snape', 'Hagrid', 'Draco Malfoy', 'Sirius Black', 'Luna Lovegood', 'Bellatrix Lestrange'],
    rare: ['Cedric Diggory', 'Dolores Umbridge', 'Remus Lupin', 'Cho Chang', 'Kingsley Shacklebolt', 'Mad-Eye Moody'],
    deep_cut: ['Mundungus Fletcher', 'Gilderoy Lockhart', 'Seamus Finnigan', 'Aberforth Dumbledore', 'Ernie Macmillan'],
    krillion: [
      ['Cuthbert Binns', 'The History of Magic teacher who died in the staff room and simply kept teaching anyway.', 'Professor Binns|Binns'],
      ['Stan Shunpike', 'The Knight Bus conductor who later got wrongly locked in Azkaban for running his mouth.'],
    ],
  }),
  build('movies-10', P, 'Studio Ghibli', 'Name a Studio Ghibli film', {
    plankton: ['Spirited Away', 'My Neighbor Totoro', 'Princess Mononoke', "Howl's Moving Castle", "Kiki's Delivery Service"],
    too_clever: ['Grave of the Fireflies', 'Ponyo'],
    schooler: ['Castle in the Sky', 'The Wind Rises', 'Porco Rosso', 'Arrietty', 'The Boy and the Heron', 'Nausicaä of the Valley of the Wind'],
    rare: ['Whisper of the Heart', 'The Tale of the Princess Kaguya', 'When Marnie Was There', 'Pom Poko', 'The Cat Returns', 'Only Yesterday'],
    deep_cut: ['Tales from Earthsea', 'From Up on Poppy Hill', 'My Neighbors the Yamadas', 'Earwig and the Witch', 'The Red Turtle'],
    krillion: [
      ['Ocean Waves', 'A 1993 TV movie handed to Ghibli\'s young staff, about a high-school love triangle with zero spirits or flying machines.'],
      ['On Your Mark', 'A six-minute music video Miyazaki made for a J-pop duo, featuring an angel rescued from a cult.'],
    ],
  }),
  build('movies-11', P, 'Disney Animation', 'Name a Walt Disney Animation Studios film', {
    plankton: ['Frozen', 'The Lion King', 'Aladdin', 'Beauty and the Beast', 'Moana'],
    too_clever: ['The Black Cauldron', 'Atlantis: The Lost Empire'],
    schooler: ['Tangled', 'Zootopia', 'Encanto', 'Mulan', 'Bambi', 'Snow White and the Seven Dwarfs'],
    rare: ['Bolt', 'Treasure Planet', "The Emperor's New Groove", 'Big Hero 6', 'Lilo & Stitch', 'Wreck-It Ralph'],
    deep_cut: ['Home on the Range', 'Chicken Little', 'Oliver & Company', 'The Rescuers Down Under', 'Strange World'],
    krillion: [
      ['Saludos Amigos', 'A 42-minute Latin American goodwill tour that counts as a full Disney classic — Donald Duck learns the samba.'],
      ['Fun and Fancy Free', 'Mickey and the Beanstalk plus a bear named Bongo — the 1947 package film nobody packs anymore.'],
    ],
  }),
  build('movies-12', P, 'Animals', 'Name a famous animal from the movies', {
    plankton: ['Lassie', 'King Kong', 'Babe', 'Beethoven', 'Free Willy'],
    too_clever: ['Hooch', 'Air Bud'],
    schooler: ['Marley', 'Hachi', 'Toto', 'Benji', 'Jaws', 'Black Beauty'],
    rare: ['Jonesy', 'Mr. Jinks', 'Clyde', 'Mr. Bigglesworth', 'Seabiscuit', 'Old Yeller'],
    deep_cut: ['Asta', 'Rhubarb', 'Gentle Ben', 'Francis the Talking Mule', 'Skip'],
    krillion: [
      ['Pickles', "The collie who found the stolen 1966 World Cup trophy in a hedge, then cashed in with a film role in The Spy with a Cold Nose."],
      ['Orangey', 'The tabby who played Cat in Breakfast at Tiffany\'s and won two PATSY awards — the animal Oscars.'],
    ],
  }),
  build('movies-13', P, 'Actors', 'Name a Tom Hanks movie', {
    plankton: ['Forrest Gump', 'Cast Away', 'Toy Story', 'Saving Private Ryan', 'Big'],
    too_clever: ["The 'Burbs", 'Joe Versus the Volcano'],
    schooler: ['Apollo 13', 'The Green Mile', 'Philadelphia', 'Sully', 'Catch Me If You Can', 'The Da Vinci Code'],
    rare: ['Splash', 'Captain Phillips', 'Road to Perdition', 'Bridge of Spies', 'The Terminal', 'A League of Their Own'],
    deep_cut: ['Turner & Hooch', 'Bachelor Party', 'The Money Pit', 'Larry Crowne', 'Dragnet'],
    krillion: [
      ['He Knows You\'re Alone', 'His 1980 slasher-movie debut, where he plays a jogger who gets about five minutes of screen time.'],
      ['The Man with One Red Shoe', 'A 1985 spy-comedy remake in which Hanks plays a violinist mistaken for a CIA mole.'],
    ],
  }),
  build('movies-14', P, 'Titles', 'Name a movie with a number in its title', {
    plankton: ['101 Dalmatians', '300', 'Ocean\'s Eleven', '2001: A Space Odyssey', '13 Going on 30'],
    too_clever: ['8 1/2', '12 Angry Men'],
    schooler: ['Se7en', '21 Jump Street', '1917', '10 Things I Hate About You', 'The Sixth Sense', '50 First Dates'],
    rare: ['127 Hours', '28 Days Later', 'The 39 Steps', 'District 9', 'Apollo 13', 'The Fifth Element'],
    deep_cut: ['3:10 to Yuma', 'Nine Queens', 'Twelve Monkeys', 'Four Lions', 'The 400 Blows'],
    krillion: [
      ['99 River Street', 'A 1953 noir about a washed-up boxer turned cabbie, beloved by exactly nine film-noir bloggers.'],
      ['Four Weddings and a Funeral', 'The rom-com whose title promises five events and somehow delivers precisely that.'],
    ],
  }),
  build('movies-15', P, 'Middle-earth', 'Name a character from The Lord of the Rings films', {
    plankton: ['Frodo', 'Gandalf', 'Gollum', 'Aragorn', 'Legolas'],
    too_clever: ['Tom Bombadil', 'Glorfindel'],
    schooler: ['Samwise Gamgee', 'Gimli', 'Boromir', 'Saruman', 'Sauron', 'Bilbo Baggins'],
    rare: ['Éowyn', 'Faramir', 'Théoden', 'Galadriel', 'Elrond', 'Arwen'],
    deep_cut: ['Gríma Wormtongue', 'Haldir', 'Denethor', 'Treebeard', 'Shelob'],
    krillion: [
      ['Rosie Cotton', 'The Green Dragon barmaid Sam is too shy to dance with — the real reward at the end of the quest.'],
      ['Déagol', 'The hobbit-ish fisherman who found the Ring first and got strangled for it on his birthday.'],
    ],
  }),
  build('movies-16', P, 'Robots & AI', 'Name a robot or AI from the movies', {
    plankton: ['The Terminator', 'R2-D2', 'C-3PO', 'WALL-E', 'HAL 9000'],
    too_clever: ['Johnny 5', 'Marvin'],
    schooler: ['Baymax', 'Optimus Prime', 'Iron Giant', 'Ultron', 'Ava', 'Robby the Robot'],
    rare: ['Bishop', 'Sonny', 'David', 'GERTY', 'Samantha', 'Maria'],
    deep_cut: ['Gort', 'Ash', 'Chappie', 'TARS', 'Huey'],
    krillion: [
      ['Box', "Logan's Run's frozen-food robot, who stores humans like fish sticks and recites poetry about it."],
      ['Colossus', 'The 1970 defense supercomputer that teams up with its Soviet twin and politely enslaves humanity.'],
    ],
  }),
  build('movies-17', P, 'Musicals', 'Name a movie musical', {
    plankton: ['The Sound of Music', 'Grease', 'Mamma Mia!', 'The Greatest Showman', 'La La Land'],
    too_clever: ['Rocky Horror Picture Show', 'Cats'],
    schooler: ['Chicago', 'West Side Story', 'Les Misérables', 'Wicked', 'Mary Poppins', 'The Wizard of Oz'],
    rare: ['Singin\' in the Rain', 'Cabaret', 'Hairspray', 'Moulin Rouge!', 'Fiddler on the Roof', 'Dreamgirls'],
    deep_cut: ['Oklahoma!', 'Hello, Dolly!', 'Paint Your Wagon', 'Xanadu', 'Brigadoon'],
    krillion: [
      ['The Umbrellas of Cherbourg', 'A 1964 French film where every single line of dialogue, even "pass the bread," is sung.'],
      ['Dr. Dolittle', 'The 1967 Rex Harrison flop that nearly sank Fox — but still snagged a Best Picture nomination.', 'Doctor Dolittle'],
    ],
  }),
  build('movies-18', P, 'Directors', 'Name a famous film director', {
    plankton: ['Steven Spielberg', 'Quentin Tarantino', 'Christopher Nolan', 'Martin Scorsese', 'Alfred Hitchcock'],
    too_clever: ['Stanley Kubrick', 'Wes Anderson'],
    schooler: ['James Cameron', 'Tim Burton', 'Ridley Scott', 'Greta Gerwig', 'Hayao Miyazaki', 'Francis Ford Coppola'],
    rare: ['Akira Kurosawa', 'Bong Joon-ho', 'Denis Villeneuve', 'David Lynch', 'Sofia Coppola', 'Guillermo del Toro'],
    deep_cut: ['Andrei Tarkovsky', 'Agnès Varda', 'Yasujirō Ozu', 'Satyajit Ray', 'Chantal Akerman'],
    krillion: [
      ['Ed Wood', 'Crowned worst director of all time, yet so beloved he got a Tim Burton biopic.'],
      ['Alice Guy-Blaché', 'Arguably the first narrative filmmaker ever, back in 1896 — and history somehow misplaced her.'],
    ],
  }),
  build('movies-19', P, 'Holidays', 'Name a Christmas movie', {
    plankton: ['Home Alone', 'Elf', 'The Polar Express', 'The Grinch', 'Love Actually'],
    too_clever: ['Die Hard', 'Gremlins'],
    schooler: ["It's a Wonderful Life", 'A Christmas Story', 'Miracle on 34th Street', 'The Santa Clause', 'The Muppet Christmas Carol', 'Jingle All the Way'],
    rare: ['Scrooged', 'Klaus', 'The Holiday', 'Bad Santa', 'Christmas Vacation', 'Arthur Christmas'],
    deep_cut: ['Black Christmas', 'Tokyo Godfathers', 'The Shop Around the Corner', 'Rare Exports', 'Ernest Saves Christmas'],
    krillion: [
      ['Santa Claus Conquers the Martians', 'Martians kidnap Santa because their kids are sad — a 1964 classic of the so-bad-it-glows genre.'],
      ['Silent Night, Deadly Night', 'A killer-Santa slasher so hated in 1984 that parents picketed theaters until it was pulled.'],
    ],
  }),
  build('movies-20', P, 'Heists', 'Name a heist movie', {
    plankton: ["Ocean's Eleven", 'The Italian Job', 'Inception', "Ocean's Twelve", 'Fast Five'],
    too_clever: ['Reservoir Dogs', 'Heat'],
    schooler: ['The Thomas Crown Affair', 'Inside Man', 'Baby Driver', 'The Town', 'Now You See Me', 'Logan Lucky'],
    rare: ['Rififi', 'The Bank Job', 'Hell or High Water', 'Sexy Beast', 'Snatch', 'Dog Day Afternoon'],
    deep_cut: ['Topkapi', 'The Asphalt Jungle', 'Thief', 'The Killing', 'Le Cercle Rouge'],
    krillion: [
      ['The Lavender Hill Mob', 'A meek bank clerk melts stolen gold into Eiffel Tower souvenirs — Ealing comedy at its crookedest.'],
      ['Big Deal on Madonna Street', 'Italian crooks plan the perfect burglary and end up stealing only a pot of pasta e ceci.'],
    ],
  }),
  build('movies-21', P, 'Space', 'Name a movie set in outer space', {
    plankton: ['Interstellar', 'Gravity', 'Star Wars', 'The Martian', 'Alien'],
    too_clever: ['Event Horizon', 'Sunshine'],
    schooler: ['2001: A Space Odyssey', 'Apollo 13', 'Armageddon', 'Guardians of the Galaxy', 'Ad Astra', 'Passengers'],
    rare: ['Moon', 'Solaris', 'Silent Running', 'Dark Star', 'High Life', 'Pandorum'],
    deep_cut: ['Ikarie XB-1', 'Outland', 'Saturn 3', 'Planet of the Vampires', 'Forbidden Planet'],
    krillion: [
      ['A Trip to the Moon', "Méliès' 1902 short where a rocket lands in the Man in the Moon's eye — the founding space film.", 'Le Voyage dans la Lune'],
      ['Space Is the Place', 'Jazz legend Sun Ra travels by music-powered starship to save Black America, as one does.'],
    ],
  }),
];
