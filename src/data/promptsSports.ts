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

const P: PackId = 'sports';

export const SPORTS_PROMPTS: PromptData[] = [
  build('sports-01', P, 'Olympics', 'Name an Olympic sport', {
    plankton: ['Swimming', ['Athletics', 'track and field'], 'Gymnastics', 'Basketball', ['Football', 'soccer']],
    too_clever: [['Breaking', 'breakdancing'], 'Tug of war', 'Skateboarding'],
    schooler: ['Boxing', 'Cycling', 'Volleyball', 'Tennis', 'Rowing', 'Diving'],
    rare: ['Fencing', 'Archery', 'Judo', 'Taekwondo', 'Handball', 'Canoeing'],
    deep_cut: ['Modern pentathlon', ['Artistic swimming', 'synchronized swimming'], 'Sport climbing', 'Water polo', 'Equestrian'],
    krillion: [
      ['Art competitions', 'From 1912 to 1948 you could win Olympic gold for painting, which is the only way most of us will ever medal.', 'art|painting'],
      ['Live pigeon shooting', 'Paris 1900 featured it exactly once, and the pigeons lobbied hard against a sequel.', 'pigeon shooting'],
    ],
  }),
  build('sports-02', P, 'Football', 'Name a famous football (soccer) club', {
    plankton: ['Manchester United', 'Real Madrid', 'Barcelona', 'Liverpool', ['Bayern Munich', 'bayern']],
    too_clever: [['Inter Miami', 'inter miami cf'], ['AFC Richmond', 'richmond']],
    schooler: ['Chelsea', 'Arsenal', 'Juventus', ['AC Milan', 'milan'], ['Paris Saint-Germain', 'psg'], 'Manchester City'],
    rare: ['Ajax', ['Borussia Dortmund', 'dortmund'], ['Inter Milan', 'inter|internazionale'], 'Celtic', ['Atletico Madrid', 'atletico'], 'Boca Juniors'],
    deep_cut: ['Benfica', 'Porto', 'Flamengo', 'Galatasaray', 'Red Star Belgrade'],
    krillion: [
      ['Sheffield FC', 'Founded in 1857, it is the oldest football club on Earth and still waiting for its first Champions League invite.'],
      ['Notts County', 'The oldest professional club in the world, which explains its strong opinions about kids these days.'],
    ],
  }),
  build('sports-03', P, 'Basketball', 'Name an NBA team', {
    plankton: [['Los Angeles Lakers', 'lakers'], ['Chicago Bulls', 'bulls'], ['Boston Celtics', 'celtics'], ['Golden State Warriors', 'warriors'], ['Miami Heat', 'heat']],
    too_clever: [['Harlem Globetrotters', 'globetrotters'], ['Monstars', 'the monstars']],
    schooler: [['New York Knicks', 'knicks'], ['San Antonio Spurs', 'spurs'], ['Brooklyn Nets', 'nets'], ['Dallas Mavericks', 'mavericks|mavs'], ['Houston Rockets', 'rockets'], ['Philadelphia 76ers', 'sixers|76ers']],
    rare: [['Detroit Pistons', 'pistons'], ['Phoenix Suns', 'suns'], ['Denver Nuggets', 'nuggets'], ['Milwaukee Bucks', 'bucks'], ['Toronto Raptors', 'raptors'], ['Utah Jazz', 'jazz']],
    deep_cut: [['Memphis Grizzlies', 'grizzlies'], ['Sacramento Kings', 'kings'], ['Charlotte Hornets', 'hornets'], ['Minnesota Timberwolves', 'timberwolves|wolves'], ['New Orleans Pelicans', 'pelicans']],
    krillion: [
      ['Seattle SuperSonics', 'Gone since 2008 but still listed as "temporarily away" in the hearts of all Seattleites.', 'sonics|supersonics'],
      ['Vancouver Grizzlies', 'They left for Memphis in 2001, taking with them Canada\'s second NBA team and the jazziest teal jerseys ever made.'],
    ],
  }),
  build('sports-04', P, 'Tennis', 'Name a tennis Grand Slam singles champion', {
    plankton: ['Roger Federer', 'Serena Williams', 'Rafael Nadal', 'Novak Djokovic', 'Andy Murray'],
    too_clever: [['Venus Williams', 'venus'], ['Carlos Alcaraz', 'alcaraz']],
    schooler: ['Steffi Graf', 'Pete Sampras', 'Andre Agassi', 'Maria Sharapova', 'Bjorn Borg', 'John McEnroe'],
    rare: ['Martina Navratilova', 'Chris Evert', 'Billie Jean King', 'Boris Becker', 'Jannik Sinner', 'Naomi Osaka'],
    deep_cut: ['Rod Laver', 'Margaret Court', 'Ivan Lendl', 'Monica Seles', 'Stan Wawrinka'],
    krillion: [
      ['Spencer Gore', 'He won the first Wimbledon in 1877 and then declared lawn tennis would never catch on.'],
      ['Goran Ivanisevic', 'He won Wimbledon in 2001 as a wildcard ranked 125th, the ultimate party-crasher.', 'ivanisevic'],
    ],
  }),
  build('sports-05', P, 'Equipment', 'Name a type of ball used in sport', {
    plankton: ['Football', 'Basketball', 'Tennis ball', 'Golf ball', 'Baseball'],
    too_clever: [['Shuttlecock', 'birdie'], ['Puck', 'hockey puck'], 'Medicine ball'],
    schooler: ['Volleyball', 'Rugby ball', 'Cricket ball', 'Softball', 'Ping pong ball', 'Bowling ball'],
    rare: ['Squash ball', 'Netball', 'Dodgeball', 'Water polo ball', 'Snooker ball', 'Handball'],
    deep_cut: ['Lacrosse ball', 'Sliotar', 'Petanque boule', 'Jai alai pelota', 'Croquet ball'],
    krillion: [
      ['Sepak takraw ball', 'Woven from rattan or plastic, it is kicked over a net by players who apparently fear neither physics nor their hamstrings.', 'takraw ball|takraw'],
      ['Buzkashi goat', 'In Central Asian buzkashi the "ball" is a goat carcass, making every other sport look a bit soft.', 'goat'],
    ],
  }),
  build('sports-06', P, 'Combat', 'Name a martial art', {
    plankton: ['Karate', 'Kung fu', 'Judo', 'Taekwondo', 'Boxing'],
    too_clever: [['Mixed martial arts', 'mma'], 'Sumo', 'Wrestling'],
    schooler: ['Jiu-jitsu', 'Muay Thai', 'Aikido', 'Kickboxing', ['Brazilian jiu-jitsu', 'bjj'], 'Krav Maga'],
    rare: ['Capoeira', 'Kendo', 'Tai chi', 'Hapkido', 'Wing Chun', 'Jeet Kune Do'],
    deep_cut: ['Silat', ['Eskrima', 'arnis|kali'], 'Sambo', 'Savate', 'Kyokushin'],
    krillion: [
      ['Bartitsu', 'A Victorian gentleman\'s martial art involving canes, which Sherlock Holmes allegedly used to survive Reichenbach Falls.'],
      ['Pankration', 'The ancient Greek Olympic free-for-all where the only rules were no biting and no eye-gouging, and even those were optimistic.'],
    ],
  }),
  build('sports-07', P, 'Positions', 'Name a position in any team sport', {
    plankton: ['Goalkeeper', 'Quarterback', 'Pitcher', 'Striker', 'Defender'],
    too_clever: [['Bench warmer', 'bench'], ['Water boy', 'waterboy']],
    schooler: ['Point guard', 'Catcher', 'Midfielder', 'Shortstop', ['Center', 'centre'], 'Wicketkeeper'],
    rare: ['Linebacker', 'Fly-half', 'Winger', 'Libero', 'Sweeper', 'Tight end'],
    deep_cut: ['Hooker', 'Scrum-half', 'Silly mid-off', 'Power forward', 'Wing attack'],
    krillion: [
      ['Seeker', 'Technically fictional, but nobody has ever successfully argued with a Quidditch fan.'],
      ['Rover', 'Early ice hockey had a seventh player called the rover, who was eventually cut for being too free-spirited.'],
    ],
  }),
  build('sports-08', P, 'Motorsport', 'Name a Formula 1 driver (past or present)', {
    plankton: ['Lewis Hamilton', 'Michael Schumacher', 'Max Verstappen', 'Ayrton Senna', 'Fernando Alonso'],
    too_clever: [['Lightning McQueen', 'mcqueen'], ['Sonny Hayes', 'brad pitt']],
    schooler: ['Sebastian Vettel', 'Niki Lauda', 'Alain Prost', 'Charles Leclerc', 'Lando Norris', 'Kimi Raikkonen'],
    rare: ['Jenson Button', 'Nigel Mansell', 'Nico Rosberg', 'James Hunt', 'Daniel Ricciardo', 'Mika Hakkinen'],
    deep_cut: ['Juan Manuel Fangio', 'Jackie Stewart', 'Jim Clark', 'Gilles Villeneuve', 'Stirling Moss'],
    krillion: [
      ['Maria Teresa de Filippis', 'In 1958 she became the first woman to race in F1, and was once told by an organiser the only helmet she needed was a hairdresser\'s.'],
      ['Giuseppe Farina', 'He won the very first F1 world championship in 1950, so every driver since has technically been chasing his ghost.', 'nino farina|farina'],
    ],
  }),
  build('sports-09', P, 'Winter', 'Name a sport played on ice', {
    plankton: ['Ice hockey', 'Figure skating', 'Curling', 'Speed skating', 'Bobsleigh'],
    too_clever: [['Zamboni driving', 'zamboni'], 'Ice fishing'],
    schooler: ['Luge', 'Skeleton', ['Short track', 'short track speed skating'], 'Ice dancing', 'Ringette', 'Ice climbing'],
    rare: ['Bandy', 'Ice racing', 'Synchronized skating', 'Broomball', 'Ice stock sport', 'Ice yachting'],
    deep_cut: ['Crashed Ice', 'Ice speedway', 'Kicksledding', 'Ice cross downhill', 'Sledge hockey'],
    krillion: [
      ['Underwater ice hockey', 'Played upside-down beneath a frozen lake with a floating puck, it is hockey for people who think regular hockey is too warm.'],
      ['Kolf', 'The Dutch played this golf ancestor on frozen canals, which is why so many Old Masters paintings feature someone looking for a ball.'],
    ],
  }),
  build('sports-10', P, 'Rackets', 'Name a sport played with a racket or paddle', {
    plankton: ['Tennis', 'Badminton', ['Table tennis', 'ping pong'], 'Squash', 'Pickleball'],
    too_clever: ['Canoeing', 'Kayaking', 'Stand-up paddleboarding'],
    schooler: ['Padel', 'Racquetball', 'Beach tennis', 'Paddle tennis', 'Platform tennis', 'Speedminton'],
    rare: ['Real tennis', 'Racketlon', 'Soft tennis', 'Frontenis', 'Matkot'],
    deep_cut: ['Rackets', 'Jeu de paume', 'Fives', 'Pelota', 'Tamburello'],
    krillion: [
      ['Battledore and shuttlecock', 'Badminton\'s ancestor, a game so polite you just tried to keep the shuttle up together and nobody won.', 'battledore'],
      ['Stoolball', 'A medieval English game said to be played by milkmaids using their stools as the wicket, still alive in Sussex today.'],
    ],
  }),
  build('sports-11', P, 'Athletics', 'Name a track and field event', {
    plankton: [['100 metres', '100m|100 meter dash'], 'Marathon', 'Long jump', 'High jump', 'Javelin'],
    too_clever: [['Egg and spoon race', 'egg and spoon'], 'Sack race'],
    schooler: ['Pole vault', 'Shot put', 'Discus', 'Hurdles', 'Triple jump', ['Relay', '4x100m relay']],
    rare: ['Hammer throw', 'Decathlon', 'Heptathlon', 'Steeplechase', ['Race walk', 'race walking'], ['400 metres', '400m']],
    deep_cut: ['Pentathlon', ['Mixed relay', '4x400m mixed relay'], 'Indoor 60 metres', ['10,000 metres', '10000m'], 'Cross country'],
    krillion: [
      ['Standing long jump', 'An Olympic event until 1912, won repeatedly by Ray Ewry, who had polio as a child and then simply refused to stay down.'],
      ['Club throwing', 'A Paralympic event where athletes hurl a bowling-pin-shaped club, proving any object becomes a sport if thrown far enough.'],
    ],
  }),
  build('sports-12', P, 'American football', 'Name an NFL team', {
    plankton: [['Dallas Cowboys', 'cowboys'], ['New England Patriots', 'patriots'], ['Green Bay Packers', 'packers'], ['Kansas City Chiefs', 'chiefs'], ['Pittsburgh Steelers', 'steelers']],
    too_clever: [['Washington Commanders', 'commanders'], ['Las Vegas Raiders', 'raiders']],
    schooler: [['San Francisco 49ers', '49ers|niners'], ['New York Giants', 'giants'], ['Chicago Bears', 'bears'], ['Denver Broncos', 'broncos'], ['Philadelphia Eagles', 'eagles'], ['Miami Dolphins', 'dolphins']],
    rare: [['Seattle Seahawks', 'seahawks'], ['Buffalo Bills', 'bills'], ['Baltimore Ravens', 'ravens'], ['New York Jets', 'jets'], ['Minnesota Vikings', 'vikings'], ['Detroit Lions', 'lions']],
    deep_cut: [['Jacksonville Jaguars', 'jaguars|jags'], ['Tennessee Titans', 'titans'], ['Arizona Cardinals', 'cardinals'], ['Houston Texans', 'texans'], ['Carolina Panthers', 'panthers']],
    krillion: [
      ['Duluth Eskimos', 'This 1920s NFL team played almost every game on the road and once covered 17,000 miles in a single season.'],
      ['Frankford Yellow Jackets', 'The 1926 champions from Philadelphia, who folded so quietly the Eagles moved in before anyone noticed.'],
    ],
  }),
  build('sports-13', P, 'Boxing', 'Name a famous boxer', {
    plankton: ['Muhammad Ali', 'Mike Tyson', 'Floyd Mayweather', 'Manny Pacquiao', ['Rocky Balboa', 'rocky']],
    too_clever: [['Apollo Creed', 'creed'], 'Jake Paul'],
    schooler: ['George Foreman', 'Joe Frazier', 'Sugar Ray Leonard', 'Evander Holyfield', 'Lennox Lewis', 'Tyson Fury'],
    rare: ['Joe Louis', 'Rocky Marciano', 'Oscar De La Hoya', 'Anthony Joshua', 'Canelo Alvarez', 'Sugar Ray Robinson'],
    deep_cut: ['Jack Dempsey', 'Marvin Hagler', 'Roberto Duran', 'Jack Johnson', 'Julio Cesar Chavez'],
    krillion: [
      ['Daniel Mendoza', 'A Georgian-era champion who invented defensive footwork, horrifying fans who thought ducking was cheating.'],
      ['Primo Carnera', 'The 6-foot-6 Italian giant whose career was so mob-managed that his opponents reportedly knew the result before the bell.'],
    ],
  }),
  build('sports-14', P, 'Winter Olympics', 'Name a Winter Olympic event', {
    plankton: ['Figure skating', ['Alpine skiing', 'downhill'], 'Ice hockey', 'Snowboarding', 'Curling'],
    too_clever: ['Ski mountaineering', 'Military patrol'],
    schooler: ['Bobsleigh', 'Luge', 'Ski jumping', 'Biathlon', ['Cross-country skiing', 'cross country'], 'Speed skating'],
    rare: ['Skeleton', 'Slalom', ['Super-G', 'super g'], 'Halfpipe', 'Moguls', 'Short track'],
    deep_cut: ['Nordic combined', 'Aerials', 'Ski cross', 'Slopestyle', 'Big air'],
    krillion: [
      ['Skijoring', 'Skiers towed by horses at the 1928 Games, a demonstration event that made everyone else look underhorsed.'],
      ['Speed skiing', 'Demonstrated in 1992, skiers in aerodynamic latex hit over 200 km/h, which is roughly the speed of their instant regret.', 'kilometre lance'],
    ],
  }),
  build('sports-15', P, 'Golf', 'Name a golf term', {
    plankton: ['Birdie', 'Hole in one', 'Par', 'Bogey', 'Eagle'],
    too_clever: [['Fore', 'fore!'], 'Mulligan'],
    schooler: ['Tee', 'Putt', 'Fairway', 'Bunker', 'Caddie', 'Green'],
    rare: ['Albatross', 'Chip', 'Handicap', 'Rough', 'Divot', 'Slice'],
    deep_cut: ['Condor', 'Shank', 'Gimme', 'Dogleg', 'Links'],
    krillion: [
      ['Snowman', 'Golfer slang for scoring an 8 on a hole, the only snowman nobody is happy to see.'],
      ['Sandy', 'Making par after escaping a bunker, a word that sounds cute until you\'ve spent four strokes in the sand.'],
    ],
  }),
  build('sports-16', P, 'Bat sports', 'Name a sport played with a bat or stick', {
    plankton: ['Baseball', 'Cricket', ['Hockey', 'field hockey'], 'Softball', 'Ice hockey'],
    too_clever: ['Golf', 'Pool', 'Snooker'],
    schooler: ['Lacrosse', 'Rounders', 'Hurling', 'Polo', 'Floorball', 'Croquet'],
    rare: ['Camogie', 'Shinty', 'Bandy', 'Stickball', 'Stoolball', 'Broomball'],
    deep_cut: ['Pesapallo', 'Lapta', 'Bat-and-trap', 'Oina', 'Vigoro'],
    krillion: [
      ['Kilikiti', 'Samoan cricket where entire villages play at once, so the scorebook doubles as a census.'],
      ['Knattleikr', 'A brutal Viking ball-and-bat game recorded in the sagas, where a match ending in only one death counted as friendly.'],
    ],
  }),
  build('sports-17', P, 'Cricket', 'Name a cricket term', {
    plankton: ['Wicket', 'Over', 'Bowler', 'Run', 'Six'],
    too_clever: [['Duck', 'golden duck'], 'Tea'],
    schooler: ['LBW', 'Century', 'Boundary', 'Maiden', 'Stumps', 'Innings'],
    rare: ['Googly', 'Yorker', 'Bouncer', 'Hat-trick', 'Crease', 'Bails'],
    deep_cut: ['Doosra', 'Nightwatchman', 'Silly point', 'Leg slip', 'Nelson'],
    krillion: [
      ['Chinaman', 'An old term for left-arm wrist spin, supposedly named after Ellis Achong dismissed an outraged batter in 1933.'],
      ['Mankad', 'Running out a backing-up non-striker, named after Vinoo Mankad and still capable of starting a diplomatic incident.'],
    ],
  }),
  build('sports-18', P, 'Trophies', 'Name a famous sporting trophy', {
    plankton: [['World Cup trophy', 'fifa world cup trophy'], ['Stanley Cup', 'stanley'], ['Lombardi Trophy', 'vince lombardi trophy'], ['Olympic gold medal', 'gold medal'], ['Champions League trophy', 'big ears']],
    too_clever: [['Wooden spoon', 'spoon'], 'Participation trophy'],
    schooler: [['Ryder Cup', 'ryder'], ['The Ashes', 'ashes urn'], ['Claret Jug', 'claret'], ['Davis Cup', 'davis'], ['FA Cup', 'fa'], ['Larry O\'Brien Trophy', 'larry obrien']],
    rare: ['America\'s Cup', ['Green Jacket', 'masters green jacket'], ['Webb Ellis Cup', 'rugby world cup trophy'], 'Heisman Trophy', ['Jules Rimet Trophy', 'jules rimet'], 'Grey Cup'],
    deep_cut: ['Calcutta Cup', 'Venus Rosewater Dish', 'Commissioner\'s Trophy', 'Bledisloe Cup', 'Sam Maguire Cup'],
    krillion: [
      ['Little Brown Jug', 'A 30-cent water jug Michigan left behind in 1903 that Minnesota has made them fight for ever since.'],
      ['Old Oaken Bucket', 'Purdue and Indiana battle annually for a bucket pulled from a Civil War-era well, because nothing says glory like plumbing.'],
    ],
  }),
  build('sports-19', P, 'Venues', 'Name a famous sports stadium or venue', {
    plankton: ['Wembley', 'Madison Square Garden', 'Old Trafford', ['Camp Nou', 'nou camp'], 'Wimbledon'],
    too_clever: [['Colosseum', 'coliseum'], ['Thunderdome', 'the thunderdome']],
    schooler: ['Maracana', ['Santiago Bernabeu', 'bernabeu'], 'Anfield', 'Yankee Stadium', 'Lord\'s', ['Melbourne Cricket Ground', 'mcg']],
    rare: ['Fenway Park', 'Wrigley Field', 'Augusta National', ['San Siro', 'giuseppe meazza'], 'Lambeau Field', 'Allianz Arena'],
    deep_cut: ['Azteca', ['Eden Gardens', 'eden'], 'Signal Iduna Park', 'Rungrado May Day Stadium', 'Croke Park'],
    krillion: [
      ['Circus Maximus', 'Rome\'s chariot-racing track held around 150,000 fans, and the concession lines were reportedly legendary.'],
      ['Panathenaic Stadium', 'Built entirely of marble and used for the 1896 Olympics, it is the only stadium where the seats are fancier than the athletes.', 'kallimarmaro'],
    ],
  }),
  build('sports-20', P, 'Water sports', 'Name a water sport', {
    plankton: ['Swimming', 'Surfing', 'Diving', 'Water polo', 'Rowing'],
    too_clever: ['Synchronized swimming', ['Water skiing', 'waterskiing'], 'Cannonball'],
    schooler: ['Kayaking', 'Canoeing', 'Sailing', 'Windsurfing', 'Snorkeling', 'Wakeboarding'],
    rare: ['Kitesurfing', 'Bodyboarding', 'Jet skiing', 'Free diving', 'Dragon boat racing', 'Paddleboarding'],
    deep_cut: ['Underwater rugby', 'Canoe polo', 'Finswimming', 'Skimboarding', 'Underwater hockey'],
    krillion: [
      ['Bog snorkelling', 'Competitors swim two lengths of a Welsh peat bog in flippers, a sport the Olympics continues to cowardly ignore.', 'bog snorkeling'],
      ['Plunge for distance', 'At the 1904 Olympics divers just dove in and floated motionless for 60 seconds, the laziest gold ever won.'],
    ],
  }),
  build('sports-21', P, 'Football', 'Name a famous footballer (soccer player)', {
    plankton: ['Lionel Messi', 'Cristiano Ronaldo', 'Pele', ['Diego Maradona', 'maradona'], 'David Beckham'],
    too_clever: [['Ted Lasso', 'lasso'], ['Roy Kent', 'kent']],
    schooler: ['Zinedine Zidane', 'Ronaldinho', 'Neymar', 'Kylian Mbappe', 'Wayne Rooney', 'Thierry Henry'],
    rare: ['Johan Cruyff', 'Franz Beckenbauer', 'Erling Haaland', 'Mohamed Salah', 'Marta', 'Andres Iniesta'],
    deep_cut: ['Eusebio', 'Ferenc Puskas', 'Lev Yashin', 'Alfredo Di Stefano', 'Garrincha'],
    krillion: [
      ['Arthur Wharton', 'The world\'s first Black professional footballer, a goalkeeper who also set a 100-yard sprint world record in his spare time.'],
      ['Lily Parr', 'This 1920s Dick, Kerr Ladies star scored nearly 1,000 goals and reportedly broke a male goalkeeper\'s arm with a penalty.'],
    ],
  }),
];
