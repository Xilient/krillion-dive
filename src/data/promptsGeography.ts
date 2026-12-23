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

const P: PackId = 'geography';

export const GEOGRAPHY_PROMPTS: PromptData[] = [
  build('geography-01', P, 'Countries', 'Name a country in Africa', {
    plankton: ['Egypt', 'South Africa', 'Nigeria', 'Kenya', 'Morocco'],
    too_clever: [['Wakanda', 'wakanda forever'], ['Zamunda', 'coming to america']],
    schooler: ['Ethiopia', 'Ghana', 'Algeria', 'Tanzania', 'Uganda', 'Libya'],
    rare: ['Senegal', 'Madagascar', 'Rwanda', 'Namibia', 'Zimbabwe', 'Mali'],
    deep_cut: ['Burkina Faso', 'Eritrea', 'Djibouti', 'Lesotho', ['Eswatini', 'swaziland']],
    krillion: [
      ['Sao Tome and Principe', 'Africa\'s second-smallest country sits right near where the equator meets the prime meridian, the planet\'s coordinate bullseye.', 'sao tome'],
      ['Comoros', 'This island nation has survived around twenty coups or attempts since 1975, giving "regime change" a seasonal feel.'],
    ],
  }),
  build('geography-02', P, 'Capitals', 'Name a capital city in Europe', {
    plankton: ['London', 'Paris', 'Rome', 'Berlin', 'Madrid'],
    too_clever: [['Vatican City', 'vatican'], ['Monaco', 'monaco-ville']],
    schooler: ['Lisbon', 'Amsterdam', 'Vienna', 'Athens', 'Dublin', 'Brussels'],
    rare: ['Prague', 'Warsaw', 'Budapest', 'Copenhagen', 'Stockholm', 'Oslo'],
    deep_cut: ['Ljubljana', 'Vilnius', 'Chisinau', 'Podgorica', 'Tirana'],
    krillion: [
      ['Vaduz', 'Liechtenstein\'s capital is home to about 5,000 people and a prince who lives in the castle on the hill, as one does.'],
      ['San Marino', 'The capital of the world\'s oldest surviving republic, perched on a mountain since 301 AD and in no mood to come down.', 'city of san marino'],
    ],
  }),
  build('geography-03', P, 'USA', 'Name a US state', {
    plankton: ['California', 'Texas', 'Florida', 'New York', 'Hawaii'],
    too_clever: [['Washington', 'washington state'], ['State of confusion', 'confusion']],
    schooler: ['Alaska', 'Nevada', 'Arizona', 'Ohio', 'Georgia', 'Colorado'],
    rare: ['Montana', 'Oregon', 'Tennessee', 'Kentucky', 'Louisiana', 'Massachusetts'],
    deep_cut: ['Delaware', 'Rhode Island', 'Vermont', 'North Dakota', 'Wyoming'],
    krillion: [
      ['Franklin', 'A would-be 14th state carved from North Carolina in 1784 that ran itself for four years before everyone politely forgot it.', 'state of franklin'],
      ['Jefferson', 'A proposed state from rural Oregon and California whose secession movement is still mostly expressed via barn paint.', 'state of jefferson'],
    ],
  }),
  build('geography-04', P, 'Rivers', 'Name a river', {
    plankton: ['Nile', 'Amazon', 'Mississippi', 'Thames', 'Yangtze'],
    too_clever: [['River Phoenix', 'phoenix'], ['Styx', 'river styx']],
    schooler: ['Danube', 'Rhine', 'Ganges', 'Seine', 'Colorado', 'Mekong'],
    rare: ['Volga', 'Congo', 'Tigris', 'Euphrates', 'Zambezi', 'Hudson'],
    deep_cut: ['Ob', 'Yenisei', 'Irrawaddy', 'Orinoco', 'Murray'],
    krillion: [
      ['Roe River', 'Montana\'s Roe River is just 61 metres long and once held the title of world\'s shortest river, roughly one good stone\'s throw.', 'roe'],
      ['Onyx River', 'Antarctica\'s longest river flows for only a few weeks each summer and contains no fish, just very lonely water.', 'onyx'],
    ],
  }),
  build('geography-05', P, 'Mountains', 'Name a mountain or mountain range', {
    plankton: [['Mount Everest', 'everest'], 'Alps', 'Himalayas', 'Rocky Mountains', ['Mount Kilimanjaro', 'kilimanjaro']],
    too_clever: [['Mount Doom', 'orodruin'], ['Mount Rushmore', 'rushmore'], 'Brokeback Mountain'],
    schooler: ['Andes', ['Mount Fuji', 'fuji'], 'K2', 'Appalachians', ['Mont Blanc', 'monte bianco'], 'Pyrenees'],
    rare: ['Urals', ['Denali', 'mount mckinley'], ['Matterhorn', 'cervino'], 'Atlas Mountains', 'Carpathians', ['Mount Elbrus', 'elbrus']],
    deep_cut: [['Aconcagua', 'cerro aconcagua'], 'Hindu Kush', 'Tian Shan', ['Kangchenjunga', 'kanchenjunga'], ['Mount Vinson', 'vinson massif']],
    krillion: [
      ['Chimborazo', 'Thanks to Earth\'s equatorial bulge, its summit is the point farthest from Earth\'s centre, so technically Everest is the runner-up.'],
      ['Mauna Kea', 'Measured from its base on the ocean floor it is over 10,000 metres tall, making Everest look like a speed bump with good PR.'],
    ],
  }),
  build('geography-06', P, 'Deserts', 'Name a desert', {
    plankton: ['Sahara', 'Gobi', 'Mojave', 'Kalahari', 'Atacama'],
    too_clever: [['Antarctica', 'antarctic desert'], ['Arctic', 'arctic desert'], 'Tatooine'],
    schooler: [['Arabian Desert', 'arabian'], 'Sonoran', 'Namib', ['Great Victoria Desert', 'great victoria'], 'Death Valley', 'Thar'],
    rare: ['Chihuahuan', ['Taklamakan', 'taklimakan'], ['Great Basin', 'great basin desert'], ['Rub al Khali', 'empty quarter'], 'Simpson Desert', 'Negev'],
    deep_cut: ['Karakum', 'Kyzylkum', 'Dasht-e Kavir', 'Gibson Desert', 'Danakil'],
    krillion: [
      ['Lencois Maranhenses', 'A Brazilian "desert" of white dunes filled with turquoise lagoons, because it rains too much to legally count.', 'lencois'],
      ['Carcross Desert', 'Often called the world\'s smallest desert, this Yukon patch of dunes is about one square mile of confused sand.', 'carcross'],
    ],
  }),
  build('geography-07', P, 'Islands', 'Name an island', {
    plankton: [['Hawaii', 'big island'], 'Greenland', 'Madagascar', 'Iceland', 'Jamaica'],
    too_clever: [['Australia', 'mainland australia'], ['Treasure Island', 'treasure'], ['Love Island', 'love']],
    schooler: ['Bali', 'Sicily', 'Cuba', 'Tasmania', 'Borneo', 'Ireland'],
    rare: ['Sardinia', 'Crete', ['Sri Lanka', 'ceylon'], 'Java', 'Sumatra', 'Corsica'],
    deep_cut: ['Baffin Island', ['New Guinea', 'papua'], 'Honshu', 'Svalbard', 'Socotra'],
    krillion: [
      ['Tristan da Cunha', 'The most remote inhabited island on Earth, where around 250 residents share just eight surnames and very little gossip stays secret.'],
      ['Bouvet Island', 'The most remote island of all, so far from anything that its nearest land neighbour is Antarctica, 1,700 km away.', 'bouvet'],
    ],
  }),
  build('geography-08', P, 'Countries', 'Name a country in Asia', {
    plankton: ['China', 'Japan', 'India', ['South Korea', 'korea'], 'Thailand'],
    too_clever: [['Russia', 'russian federation'], ['Turkey', 'turkiye']],
    schooler: ['Vietnam', 'Indonesia', 'Philippines', 'Malaysia', 'Singapore', 'Pakistan'],
    rare: ['Nepal', 'Mongolia', 'Cambodia', ['Myanmar', 'burma'], 'Bangladesh', 'Laos'],
    deep_cut: ['Bhutan', 'Kyrgyzstan', ['Timor-Leste', 'east timor'], 'Brunei', 'Tajikistan'],
    krillion: [
      ['Maldives', 'The world\'s lowest-lying country averages about 1.5 metres above sea level, so its tallest hill is basically a sandcastle.'],
      ['Turkmenistan', 'Its desert hosts the "Door to Hell," a gas crater that has been burning since 1971 and shows no interest in stopping.'],
    ],
  }),
  build('geography-09', P, 'Lakes', 'Name a lake', {
    plankton: [['Lake Superior', 'superior'], ['Lake Michigan', 'michigan'], ['Loch Ness', 'ness'], ['Lake Victoria', 'victoria'], ['Lake Tahoe', 'tahoe']],
    too_clever: [['Caspian Sea', 'caspian'], ['Dead Sea', 'dead'], ['Swan Lake', 'swan']],
    schooler: [['Lake Erie', 'erie'], ['Lake Ontario', 'ontario'], ['Lake Huron', 'huron'], ['Lake Baikal', 'baikal'], ['Lake Geneva', 'lac leman|leman'], ['Lake Titicaca', 'titicaca']],
    rare: [['Lake Tanganyika', 'tanganyika'], ['Great Salt Lake', 'salt lake'], ['Lake Como', 'como'], ['Lake Malawi', 'lake nyasa'], ['Crater Lake', 'crater'], ['Lake Garda', 'garda']],
    deep_cut: [['Lake Ladoga', 'ladoga'], ['Great Bear Lake', 'great bear'], ['Lake Balkhash', 'balkhash'], ['Lake Vostok', 'vostok'], ['Lake Nicaragua', 'cocibolca']],
    krillion: [
      ['Lake Chargoggagogg', 'Its full Massachusetts name runs 45 letters, and locals have been mispronouncing it with total confidence for centuries.', 'chargoggagoggmanchauggagoggchaubunagungamaugg|webster lake'],
      ['Lake Hillier', 'An Australian lake that is naturally bubblegum pink thanks to algae, and yes, you can see it from a plane.', 'hillier'],
    ],
  }),
  build('geography-10', P, 'Oceans', 'Name a sea or ocean', {
    plankton: [['Pacific Ocean', 'pacific'], ['Atlantic Ocean', 'atlantic'], ['Indian Ocean', 'indian'], ['Mediterranean Sea', 'mediterranean'], ['Arctic Ocean', 'arctic']],
    too_clever: [['Sea of Tranquility', 'mare tranquillitatis'], ['Sea of Love', 'love']],
    schooler: [['Caribbean Sea', 'caribbean'], ['Red Sea', 'red'], ['North Sea', 'north'], ['Black Sea', 'black'], ['Southern Ocean', 'southern|antarctic ocean'], ['Baltic Sea', 'baltic']],
    rare: [['South China Sea', 'south china'], ['Arabian Sea', 'arabian'], ['Adriatic Sea', 'adriatic'], ['Aegean Sea', 'aegean'], ['Bering Sea', 'bering'], ['Coral Sea', 'coral']],
    deep_cut: [['Tasman Sea', 'tasman'], ['Sea of Okhotsk', 'okhotsk'], ['Ligurian Sea', 'ligurian'], ['Weddell Sea', 'weddell'], ['Barents Sea', 'barents']],
    krillion: [
      ['Sargasso Sea', 'The only sea with no coastline, defined entirely by ocean currents and an alarming amount of floating seaweed.', 'sargasso'],
      ['Sea of Azov', 'The shallowest sea on Earth, averaging about 7 metres deep, so you could almost wade across if you were very tall and very brave.', 'azov'],
    ],
  }),
  build('geography-11', P, 'Australia', 'Name a city in Australia', {
    plankton: ['Sydney', 'Melbourne', 'Brisbane', 'Perth', 'Adelaide'],
    too_clever: [['Canberra', 'act'], ['Wollongong', 'the gong']],
    schooler: ['Gold Coast', 'Darwin', 'Hobart', 'Cairns', 'Newcastle', 'Geelong'],
    rare: ['Townsville', 'Alice Springs', 'Ballarat', 'Toowoomba', 'Launceston', 'Bendigo'],
    deep_cut: ['Broome', 'Kalgoorlie', 'Mackay', 'Wagga Wagga', 'Rockhampton'],
    krillion: [
      ['Coober Pedy', 'An opal-mining town where most residents live underground to escape the heat, including in the underground churches.'],
      ['Woy Woy', 'A real New South Wales town whose name sounds like a sneeze but probably means "deep water" in a local Aboriginal language.'],
    ],
  }),
  build('geography-12', P, 'Countries', 'Name a landlocked country', {
    plankton: ['Switzerland', 'Austria', 'Mongolia', 'Nepal', 'Hungary'],
    too_clever: [['Vatican City', 'vatican'], 'San Marino'],
    schooler: ['Bolivia', 'Paraguay', ['Czech Republic', 'czechia'], 'Afghanistan', 'Ethiopia', 'Luxembourg'],
    rare: ['Kazakhstan', 'Uganda', 'Zambia', 'Botswana', 'Serbia', 'Belarus'],
    deep_cut: ['Lesotho', 'Andorra', 'Chad', 'Malawi', 'Laos'],
    krillion: [
      ['Liechtenstein', 'One of only two doubly landlocked countries, meaning even its neighbours have no coastline to lend it.'],
      ['Uzbekistan', 'The other doubly landlocked nation, where reaching the sea means crossing at least two borders and a lot of patience.'],
    ],
  }),
  build('geography-13', P, 'Waterfalls', 'Name a waterfall', {
    plankton: [['Niagara Falls', 'niagara'], ['Victoria Falls', 'victoria|mosi-oa-tunya'], ['Angel Falls', 'angel|kerepakupai meru'], ['Iguazu Falls', 'iguazu|iguacu'], ['Yosemite Falls', 'yosemite']],
    too_clever: [['Reichenbach Falls', 'reichenbach'], ['Paradise Falls', 'paradise']],
    schooler: [['Horseshoe Falls', 'horseshoe'], ['Gullfoss', 'golden falls'], ['Multnomah Falls', 'multnomah'], 'Skogafoss', ['Bridalveil Fall', 'bridalveil'], ['Plitvice Falls', 'plitvice']],
    rare: [['Kaieteur Falls', 'kaieteur'], ['Sutherland Falls', 'sutherland'], ['Dettifoss', 'dettifoss falls'], ['Rhine Falls', 'rheinfall'], ['Havasu Falls', 'havasu'], ['Seljalandsfoss', 'seljalandsfoss falls']],
    deep_cut: [['Tugela Falls', 'tugela'], ['Ban Gioc Falls', 'detian falls'], ['Jog Falls', 'jog'], ['Kjelsfossen', 'kjelsfossen falls'], ['Gocta Falls', 'gocta']],
    krillion: [
      ['Denmark Strait cataract', 'The world\'s largest waterfall is underwater, plunging 3.5 km between Greenland and Iceland where no tourist can photograph it.', 'denmark strait'],
      ['Blood Falls', 'An Antarctic glacier leaks iron-rich brine that turns blood red, giving the continent its own horror-movie water feature.'],
    ],
  }),
  build('geography-14', P, 'Volcanoes', 'Name a volcano', {
    plankton: [['Mount Vesuvius', 'vesuvius'], ['Mount Etna', 'etna'], ['Mount Fuji', 'fuji'], ['Mount St. Helens', 'st helens'], ['Krakatoa', 'krakatau']],
    too_clever: [['Mount Doom', 'orodruin'], ['Kilimanjaro', 'mount kilimanjaro']],
    schooler: [['Mauna Loa', 'mauna loa volcano'], 'Kilauea', 'Eyjafjallajokull', ['Mount Pinatubo', 'pinatubo'], ['Yellowstone', 'yellowstone caldera'], ['Popocatepetl', 'popo']],
    rare: ['Stromboli', ['Mount Tambora', 'tambora'], ['Mount Rainier', 'rainier'], 'Hekla', ['Mount Erebus', 'erebus'], 'Cotopaxi'],
    deep_cut: [['Nyiragongo', 'mount nyiragongo'], ['Ojos del Salado', 'ojos'], 'Paricutin', ['Mount Pelee', 'pelee'], ['Taal', 'taal volcano']],
    krillion: [
      ['Ol Doinyo Lengai', 'The only active volcano that erupts carbonatite lava, which flows black and cools white, like a reverse-negative photo.', 'oldoinyo lengai'],
      ['Olympus Mons', 'Technically on Mars and nearly three times the height of Everest, it is the solar system\'s unchallenged heavyweight.', 'olympus'],
    ],
  }),
  build('geography-15', P, 'Japan', 'Name a city in Japan', {
    plankton: ['Tokyo', 'Kyoto', 'Osaka', 'Hiroshima', 'Nagasaki'],
    too_clever: [['Edo', 'old tokyo'], ['Neo-Tokyo', 'neo tokyo']],
    schooler: ['Yokohama', 'Sapporo', 'Nagoya', 'Kobe', 'Nara', 'Fukuoka'],
    rare: ['Sendai', 'Kawasaki', 'Okinawa', 'Kanazawa', 'Hakone', 'Nikko'],
    deep_cut: ['Matsuyama', 'Kagoshima', 'Takayama', 'Hakodate', 'Kumamoto'],
    krillion: [
      ['Naha', 'Okinawa\'s capital was once the seat of the Ryukyu Kingdom, which took tea with China and Japan simultaneously for centuries.'],
      ['Wakkanai', 'Japan\'s northernmost city, close enough to Russia\'s Sakhalin that on clear days the neighbours can see each other\'s laundry.'],
    ],
  }),
  build('geography-16', P, 'Capitals', 'Name a capital city in Asia', {
    plankton: ['Tokyo', ['Beijing', 'peking'], ['New Delhi', 'delhi'], 'Bangkok', 'Seoul'],
    too_clever: [['Singapore', 'singapore city'], ['Kuwait City', 'kuwait']],
    schooler: ['Hanoi', 'Manila', 'Jakarta', 'Kuala Lumpur', 'Kabul', 'Islamabad'],
    rare: ['Kathmandu', 'Dhaka', 'Ulaanbaatar', 'Phnom Penh', 'Tehran', ['Naypyidaw', 'nay pyi taw']],
    deep_cut: ['Thimphu', ['Astana', 'nur-sultan'], 'Bishkek', 'Dushanbe', 'Vientiane'],
    krillion: [
      ['Sri Jayawardenepura Kotte', 'Sri Lanka\'s official capital, a name so long that everyone just goes to Colombo instead.', 'kotte'],
      ['Ashgabat', 'Turkmenistan\'s capital holds the Guinness record for most white marble buildings, giving it the vibe of a very expensive bathroom.'],
    ],
  }),
  build('geography-17', P, 'Straits', 'Name a strait or channel', {
    plankton: [['English Channel', 'la manche'], ['Strait of Gibraltar', 'gibraltar'], ['Panama Canal', 'panama'], ['Suez Canal', 'suez'], ['Bering Strait', 'bering']],
    too_clever: [['Dire Straits', 'dire'], ['Discovery Channel', 'discovery']],
    schooler: [['Bosphorus', 'bosporus'], ['Strait of Hormuz', 'hormuz'], ['Strait of Magellan', 'magellan'], ['Strait of Malacca', 'malacca'], ['Dardanelles', 'hellespont'], ['Taiwan Strait', 'formosa strait']],
    rare: [['Bass Strait', 'bass'], ['Cook Strait', 'cook'], ['Drake Passage', 'drake'], ['Strait of Messina', 'messina'], ['Korea Strait', 'tsushima strait'], ['Bab-el-Mandeb', 'bab el mandeb']],
    deep_cut: [['Torres Strait', 'torres'], ['Davis Strait', 'davis'], ['Mozambique Channel', 'mozambique'], ['Palk Strait', 'palk'], ['Kerch Strait', 'kerch']],
    krillion: [
      ['Strait of Juan de Fuca', 'Named after a Greek sailor who sailed under a Spanish alias and whose voyage may never have happened at all.', 'juan de fuca'],
      ['Corryvreckan', 'This Scottish strait hosts one of the world\'s largest whirlpools, and its name translates roughly to "cauldron of the speckled seas."', 'gulf of corryvreckan'],
    ],
  }),
  build('geography-18', P, 'USA', 'Name a city in the United States', {
    plankton: [['New York City', 'new york|nyc'], ['Los Angeles', 'la'], 'Chicago', 'Miami', ['Las Vegas', 'vegas']],
    too_clever: [['Gotham', 'gotham city'], ['Springfield', 'springfield usa']],
    schooler: ['San Francisco', 'Boston', 'Seattle', 'Houston', ['Washington, D.C.', 'washington dc|dc'], 'Atlanta'],
    rare: ['Denver', 'Nashville', 'New Orleans', 'Philadelphia', 'Phoenix', 'Detroit'],
    deep_cut: ['Boise', 'Albuquerque', 'Tulsa', 'Omaha', 'Anchorage'],
    krillion: [
      ['Truth or Consequences', 'A New Mexico town that renamed itself after a radio quiz show in 1950, which is the most American sentence ever written.'],
      ['Boring', 'Boring, Oregon is officially paired with Dull, Scotland, and Bland, Australia, in a league of extraordinarily honest places.'],
    ],
  }),
  build('geography-19', P, 'India', 'Name a city in India', {
    plankton: [['Mumbai', 'bombay'], ['Delhi', 'new delhi'], ['Bangalore', 'bengaluru'], ['Kolkata', 'calcutta'], ['Chennai', 'madras']],
    too_clever: [['Bollywood', 'mumbai film city'], ['Goa', 'panaji']],
    schooler: ['Hyderabad', 'Jaipur', 'Agra', 'Pune', 'Ahmedabad', ['Varanasi', 'benares|kashi']],
    rare: ['Lucknow', 'Amritsar', 'Udaipur', 'Kochi', 'Chandigarh', 'Mysore'],
    deep_cut: ['Shillong', 'Bhubaneswar', 'Madurai', 'Rishikesh', 'Jodhpur'],
    krillion: [
      ['Mawsynram', 'Often called the wettest place on Earth, where locals reportedly cushion their roofs with grass to muffle the endless rain.'],
      ['Shani Shingnapur', 'A village where houses traditionally have no doors because residents trust the god Shani to deter burglars.'],
    ],
  }),
  build('geography-20', P, 'Caribbean', 'Name a Caribbean island or country', {
    plankton: ['Jamaica', 'Cuba', ['Bahamas', 'the bahamas'], 'Barbados', 'Puerto Rico'],
    too_clever: [['Isla Nublar', 'nublar'], ['Bermuda', 'bermuda triangle']],
    schooler: ['Dominican Republic', 'Haiti', ['Trinidad and Tobago', 'trinidad'], 'Aruba', 'St. Lucia', 'Antigua'],
    rare: ['Grenada', 'Curacao', ['Cayman Islands', 'caymans'], ['St. Kitts and Nevis', 'st kitts'], 'Martinique', 'Guadeloupe'],
    deep_cut: ['Montserrat', 'Anguilla', 'Bonaire', ['St. Barts', 'saint barthelemy'], 'Dominica'],
    krillion: [
      ['Saba', 'A tiny Dutch island whose airport runway is under 400 metres long, making every landing a short, intense prayer.'],
      ['Navassa Island', 'An uninhabited US-claimed rock that Haiti also claims, mostly visited by scientists and extremely determined goats.', 'navassa'],
    ],
  }),
  build('geography-21', P, 'Peninsulas', 'Name a peninsula', {
    plankton: ['Florida', ['Iberian Peninsula', 'iberia'], ['Korean Peninsula', 'korea'], ['Arabian Peninsula', 'arabia'], 'Italy'],
    too_clever: [['Peninsula Hotel', 'the peninsula'], ['Cape Cod', 'cape']],
    schooler: [['Scandinavian Peninsula', 'scandinavia'], ['Balkan Peninsula', 'balkans'], ['Baja California', 'baja'], ['Crimea', 'crimean peninsula'], ['Yucatan', 'yucatan peninsula'], ['Sinai', 'sinai peninsula']],
    rare: [['Kamchatka', 'kamchatka peninsula'], ['Jutland', 'jylland'], ['Malay Peninsula', 'malaya'], ['Anatolia', 'asia minor'], ['Antarctic Peninsula', 'graham land'], ['Indochina', 'indochinese peninsula']],
    deep_cut: [['Cape York', 'cape york peninsula'], ['Kola Peninsula', 'kola'], ['Peloponnese', 'peloponnesus'], ['Delmarva', 'delmarva peninsula'], ['Taymyr', 'taymyr peninsula']],
    krillion: [
      ['Upper Peninsula', 'Michigan\'s "U.P." was handed over in 1837 as a consolation prize for losing Toledo, and its residents proudly call themselves Yoopers.', 'up|yooper'],
      ['Mount Athos', 'A Greek peninsula run by monks where women have been banned for about a thousand years, a policy that even extends to most female animals.', 'athos'],
    ],
  }),
];
