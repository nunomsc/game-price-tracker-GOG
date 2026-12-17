export interface GameMetadataData {
  genres: string[];
  developers: string[];
  publishers: string[];
  releaseDate: string | null;
  releaseDateText?: string | null;
  description?: string | null;
  operatingSystems: string[];
  features: string[];
  screenshots: string[];
  coverHorizontal: string | null;
  coverVertical: string | null;
}

export interface Game {
  steam?: { appId: string; checkedAt: string; available: boolean; metadata?: GameMetadataData };
  id: string;
  name: string;
  link: string;
  price: string | null;
  image?: string | null;
  gog?: GameMetadataData;
}

export const GAMES_DATA: Game[] = [
  { "id": "1511212118", "name": "#DRIVE Rally", "link": "https://www.gog.com/en/game/drive_rally", "price": "11,39 €" },
  { "id": "1207658968", "name": "B-17 Flying Fortress: The Mighty 8th", "link": "https://www.gog.com/en/game/b_17_flying_fortress_the_mighty_8th", "price": "4,75 €" },
  { "id": "1584656762", "name": "B-17 Flying Fortress: World War II Bombers in Action", "link": "https://www.gog.com/en/game/b17_flying_fortress_bombers_in_action", "price": "4,45 €" },
  { "id": "1324555435", "name": "B.E.S.T", "link": "https://www.gog.com/en/game/best", "price": "3,55 €" },
  { "id": "1519742410", "name": "EARLY ACCESS\n B.E.S.T 2", "link": "https://www.gog.com/en/game/best_2", "price": "14,99 €" },
  { "id": "1485723191", "name": "EARLY ACCESS\n B.E.S.T Collection", "link": "https://www.gog.com/en/game/best_collection", "price": "24,99 €" },
  { "id": "1984661382", "name": "B.E.S.T Deluxe Edition", "link": "https://www.gog.com/en/game/best_deluxe_edition", "price": "3,75 €" },
  { "id": "1321782603", "name": "B.I.O.T.A.", "link": "https://www.gog.com/en/game/biota", "price": "3,15 €" },
  { "id": "1214342704", "name": "B.I.O.T.A. Demo", "link": "https://www.gog.com/en/game/biota_demo", "price": null },
  { "id": "1185125677", "name": "Baby Blues Nightmares - Toddler Horror Game", "link": "https://www.gog.com/en/game/baby_blues_nightmares", "price": "9,35 €" },
  { "id": "1103818610", "name": "Baby Steps", "link": "https://www.gog.com/en/game/baby_steps", "price": "12,99 €" },
  { "id": "1193138771", "name": "Baby Storm", "link": "https://www.gog.com/en/game/baby_storm", "price": "1,99 €" },
  { "id": "1320594532", "name": "Baby Storm Demo", "link": "https://www.gog.com/en/game/baby_storm_demo", "price": null },
  { "id": "2101205845", "name": "SOON\n Back In Time", "link": "https://www.gog.com/en/game/back_in_time", "price": null },
  { "id": "1618971842", "name": "Back Then", "link": "https://www.gog.com/en/game/back_then", "price": "3,59 €" },
  { "id": "1115847033", "name": "Backpack Hero", "link": "https://www.gog.com/en/game/backpack_hero", "price": "9,49 €" },
  { "id": "1969845235", "name": "Bad Cheese", "link": "https://www.gog.com/en/game/bad_cheese", "price": "6,39 €" },
  { "id": "1196997766", "name": "Bad Cheese + Digital Artbook", "link": "https://www.gog.com/en/game/bad_cheese_and_digital_artbook", "price": "7,59 €" },
  { "id": "1844011652", "name": "Bad Dream: Coma", "link": "https://www.gog.com/en/game/bad_dream_coma", "price": "2,25 €" },
  { "id": "1297501772", "name": "Bad Dream: Fever", "link": "https://www.gog.com/en/game/bad_dream_fever", "price": "0,99 €" },
  { "id": "1254183701", "name": "BAD END THEATER", "link": "https://www.gog.com/en/game/bad_end_theater", "price": "6,55 €" },
  { "id": "1103137022", "name": "BAD END THEATER - Game + OST", "link": "https://www.gog.com/en/game/bad_end_theater_game_ost", "price": "8,45 €" },
  { "id": "1207664623", "name": "Bad Mojo Redux", "link": "https://www.gog.com/en/game/bad_mojo_redux", "price": "1,09 €" },
  { "id": "1656388860", "name": "Bad North: Jotunn Edition", "link": "https://www.gog.com/en/game/bad_north", "price": "3,15 €" },
  { "id": "1898079843", "name": "Bad North: Jotunn Edition - Deluxe Edition", "link": "https://www.gog.com/en/game/bad_north_deluxe_edition", "price": "4,19 €" },
  { "id": "2034253881", "name": "Bad North: Jotunn Edition - Demo", "link": "https://www.gog.com/en/game/bad_north_jotunn_edition_demo", "price": null },
  { "id": "1514157132", "name": "Bahnsen Knights", "link": "https://www.gog.com/en/game/bahnsen_knights", "price": "2,69 €" },
  { "id": "1298458533", "name": "Bail Force: Cyberpunk Bounty Hunters", "link": "https://www.gog.com/en/game/bail_force_cyberpunk_bounty_hunters", "price": "9,49 €" },
  { "id": "1707235154", "name": "Baldo: The Guardian Owls", "link": "https://www.gog.com/en/game/baldo_the_guardian_owls", "price": "24,99 €" },
  { "id": "1155019454", "name": "Baldr Sky", "link": "https://www.gog.com/en/game/baldr_sky", "price": "12,59 €" },
  { "id": "1456460669", "name": "Baldur's Gate 3", "link": "https://www.gog.com/en/game/baldurs_gate_iii", "price": "44,99 €" },
  { "id": "2100574330", "name": "Baldur's Gate 3 Toolkit", "link": "https://www.gog.com/en/game/baldurs_gate_3_toolkit", "price": null },
  { "id": "1207666373", "name": "Baldur's Gate II: Enhanced Edition", "link": "https://www.gog.com/en/game/baldurs_gate_2_enhanced_edition", "price": "5,59 €" },
  { "id": "1760702251", "name": "Baldur's Gate: Dark Alliance", "link": "https://www.gog.com/en/game/baldurs_gate_dark_alliance", "price": "31,19 €" },
  { "id": "1745438757", "name": "Baldur's Gate: Dark Alliance II", "link": "https://www.gog.com/en/game/baldurs_gate_dark_alliance_ii", "price": "38,99 €" },
  { "id": "1207666353", "name": "Baldur's Gate: Enhanced Edition", "link": "https://www.gog.com/en/game/baldurs_gate_enhanced_edition", "price": "5,59 €" },
  { "id": "1918420377", "name": "Ballance", "link": "https://www.gog.com/en/game/ballance", "price": "2,35 €" },
  { "id": "1544161518",
    "name": "BallisticNG",
    "link": "https://www.gog.com/en/game/ballisticng",
    "price": "8,09 €"
  },
  {
    "id": "1852705453",
    "name": "BallisticNG Deluxe Edition",
    "link": "https://www.gog.com/en/game/ballisticng_deluxe_edition",
    "price": "16,35 €"
  },
  {
    "id": "1769415595",
    "name": "Balrum",
    "link": "https://www.gog.com/en/game/balrum",
    "price": "3,39 €"
  },
  {
    "id": "1244667020",
    "name": "SOON\n \nBand of Crusaders",
    "link": "https://www.gog.com/en/game/band_of_crusaders",
    "price": null
  },
  {
    "id": "1764447315",
    "name": "Band of Crusaders Demo",
    "link": "https://www.gog.com/en/game/band_of_crusaders_demo",
    "price": null
  },
  {
    "id": "1966884731",
    "name": "Bandle Tale: A League of Legends Story",
    "link": "https://www.gog.com/en/game/bandle_tale_a_league_of_legends_story",
    "price": "6,25 €"
  },
  {
    "id": "1486182861",
    "name": "Bandle Tale: A League of Legends Story - Deluxe Edition",
    "link": "https://www.gog.com/en/game/bandle_tale_a_league_of_legends_story_deluxe_edition",
    "price": "23,99 €"
  },
  {
    "id": "1117332315",
    "name": "Bang-On Balls: Chronicles",
    "link": "https://www.gog.com/en/game/bangon_balls_chronicles",
    "price": "8,75 €"
  },
  {
    "id": "1207660783",
    "name": "Banished",
    "link": "https://www.gog.com/en/game/banished",
    "price": "6,19 €"
  },
  {
    "id": "1929810705",
    "name": "Banishers: Ghosts of New Eden",
    "link": "https://www.gog.com/en/game/banishers_ghosts_of_new_eden",
    "price": "49,99 €"
  },
  {
    "id": "1207660483",
    "name": "Banner Saga",
    "link": "https://www.gog.com/en/game/the_banner_saga",
    "price": "24,99 €"
  },
  {
    "id": "1775067436",
    "name": "Banner Saga 2",
    "link": "https://www.gog.com/en/game/banner_saga_2_the",
    "price": "24,99 €"
  },
  {
    "id": "1312830628",
    "name": "Banner Saga 2 - Deluxe Edition",
    "link": "https://www.gog.com/en/game/banner_saga_2_the_deluxe_edition",
    "price": "29,99 €"
  },
  {
    "id": "1599390867",
    "name": "Banner Saga 3",
    "link": "https://www.gog.com/en/game/banner_saga_3",
    "price": "24,99 €"
  },
  {
    "id": "1140895842",
    "name": "Banner Saga 3: Deluxe Edition",
    "link": "https://www.gog.com/en/game/banner_saga_3_deluxe_edition",
    "price": "29,99 €"
  },
  {
    "id": "2134354904",
    "name": "Banner Saga 3: Legendary Edition",
    "link": "https://www.gog.com/en/game/banner_saga_3_legendary_edition",
    "price": "39,99 €"
  },
  {
    "id": "1590989280",
    "name": "Banners of Ruin",
    "link": "https://www.gog.com/en/game/banners_of_ruin",
    "price": "4,49 €"
  },
  {
    "id": "1550060684",
    "name": "Banners of Ruin - Supporter Bundle",
    "link": "https://www.gog.com/en/game/banners_of_ruin_supporter_bundle",
    "price": "6,65 €"
  },
  {
    "id": "2068696421",
    "name": "Banquet for Fools",
    "link": "https://www.gog.com/en/game/banquet_for_fools",
    "price": "15,19 €"
  },
  {
    "id": "2016524175",
    "name": "Banquet for Fools + Soundtrack",
    "link": "https://www.gog.com/en/game/banquet_for_fools_soundtrack_bundle",
    "price": "23,75 €"
  },
  {
    "id": "1590675591",
    "name": "Barely Racing",
    "link": "https://www.gog.com/en/game/barely_racing",
    "price": "6,59 €"
  },
  {
    "id": "1797331296",
    "name": "Barony",
    "link": "https://www.gog.com/en/game/barony",
    "price": "14,65 €"
  },
  {
    "id": "2133405352",
    "name": "Barrow Hill: Curse of the Ancient Circle",
    "link": "https://www.gog.com/en/game/barrow_hill_curse_of_the_ancient_circle",
    "price": "7,99 €"
  },
  {
    "id": "1840673966",
    "name": "Barrow Hill: The Dark Path",
    "link": "https://www.gog.com/en/game/barrow_hill_the_dark_path",
    "price": "7,99 €"
  },
  {
    "id": "1879726525",
    "name": "Base One",
    "link": "https://www.gog.com/en/game/base_one",
    "price": "19,99 €"
  },
  {
    "id": "2020914910",
    "name": "BASEBALL STARS 2",
    "link": "https://www.gog.com/en/game/baseball_stars_2",
    "price": "5,45 €"
  },
  {
    "id": "1324265046",
    "name": "Basement",
    "link": "https://www.gog.com/en/game/basement",
    "price": "16,79 €"
  },
  {
    "id": "1885997257",
    "name": "Basements n' Basilisks: Storms of Sorcery",
    "link": "https://www.gog.com/en/game/basements_n_basilisks_storms_of_sorcery",
    "price": "2,99 €"
  },
  {
    "id": "1391063890",
    "name": "Bastard",
    "link": "https://www.gog.com/en/game/bastard",
    "price": "2,45 €"
  },
  {
    "id": "1513762570",
    "name": "Bastard Bonds",
    "link": "https://www.gog.com/en/game/bastard_bonds",
    "price": "3,59 €"
  },
  {
    "id": "1423058311",
    "name": "Bastion",
    "link": "https://www.gog.com/en/game/bastion",
    "price": "3,69 €"
  },
  {
    "id": "1845013484",
    "name": "Batbarian: Testament of the Primordials",
    "link": "https://www.gog.com/en/game/batbarian_testament_of_the_primordials",
    "price": "3,69 €"
  },
  {
    "id": "2140144872",
    "name": "Batman - The Telltale Series",
    "link": "https://www.gog.com/en/game/batman_a_telltale_game_series",
    "price": "14,99 €"
  },
  {
    "id": "1482504285",
    "name": "Batman: Arkham Asylum Game of the Year Edition",
    "link": "https://www.gog.com/en/game/batman_arkham_asylum_goty",
    "price": "2,99 €"
  },
  {
    "id": "1260066469",
    "name": "Batman: Arkham City - Game of the Year Edition",
    "link": "https://www.gog.com/en/game/batman_arkham_city_goty",
    "price": "3,99 €"
  },
  {
    "id": "2135854393",
    "name": "Batman: The Enemy Within - The Telltale Series",
    "link": "https://www.gog.com/en/game/batman_the_enemy_within_the_telltale_series",
    "price": "14,99 €"
  },
  {
    "id": "1881970704",
    "name": "Batman™: Arkham Knight",
    "link": "https://www.gog.com/en/game/batman_arkham_knight",
    "price": "3,99 €"
  },
  {
    "id": "1136349258",
    "name": "Batman™: Arkham Knight Premium Edition",
    "link": "https://www.gog.com/en/game/batman_arkham_knight_premium_edition",
    "price": "5,99 €"
  },
  {
    "id": "1908486934",
    "name": "Batman™: Arkham Origins",
    "link": "https://www.gog.com/en/game/batman_arkham_origins",
    "price": "3,99 €"
  },
  {
    "id": "1673878699",
    "name": "Batora: Lost Haven",
    "link": "https://www.gog.com/en/game/batora_lost_haven",
    "price": "4,99 €"
  },
  {
    "id": "1674268355",
    "name": "Batora: Lost Haven - Digital Deluxe Edition",
    "link": "https://www.gog.com/en/game/batora_lost_haven_digital_deluxe_edition",
    "price": "7,19 €"
  },
  {
    "id": "2012376195",
    "name": "BATS: Bloodsucker Anti-Terror Squad",
    "link": "https://www.gog.com/en/game/bats_bloodsucker_antiterror_squad",
    "price": "8,19 €"
  },
  {
    "id": "2048431625",
    "name": "Batsugun",
    "link": "https://www.gog.com/en/game/batsugun",
    "price": "4,65 €"
  },
  {
    "id": "1402891706",
    "name": "Battle Axe",
    "link": "https://www.gog.com/en/game/battle_axe",
    "price": "26,99 €"
  },
  {
    "id": "1590012242",
    "name": "Battle Brothers",
    "link": "https://www.gog.com/en/game/battle_brothers",
    "price": "8,99 €"
  },
  {
    "id": "1345854066",
    "name": "Battle Chasers: Nightwar",
    "link": "https://www.gog.com/en/game/battle_chasers_nightwar",
    "price": "7,49 €"
  },
  {
    "id": "1739650883",
    "name": "Battle Chef Brigade Deluxe",
    "link": "https://www.gog.com/en/game/battle_chef_brigade",
    "price": "3,99 €"
  },
  {
    "id": "1207663033",
    "name": "Battle Chess",
    "link": "https://www.gog.com/en/game/battle_chess",
    "price": "15,59 €"
  },
  {
    "id": "2069102326",
    "name": "Explorer of Yggdrasil",
    "link": "https://www.gog.com/en/game/explorer_of_yggdrasil",
    "price": "11,75 €"
  },
  {
    "id": "1496792990",
    "name": "ExZeus™: The Complete Collection",
    "link": "https://www.gog.com/en/game/exzeus_the_complete_collection",
    "price": "4,29 €"
  },
  {
    "id": "1111605612",
    "name": "Laika: Aged Through Blood",
    "link": "https://www.gog.com/en/game/laika_aged_through_blood",
    "price": "4,99 €"
  },
  {
    "id": "1508160371",
    "name": "Laika: Aged Through Blood Demo",
    "link": "https://www.gog.com/en/game/laika_aged_through_blood_demo",
    "price": null
  },
  {
    "id": "1227213975",
    "name": "Lair of the Clockwork God",
    "link": "https://www.gog.com/en/game/lair_of_the_clockwork_god",
    "price": "1,69 €"
  },
  {
    "id": "1426001985",
    "name": "Lake Ridden",
    "link": "https://www.gog.com/en/game/lake_ridden",
    "price": "10,79 €"
  },
  {
    "id": "1169515023",
    "name": "Lakeburg Legacies",
    "link": "https://www.gog.com/en/game/lakeburg_legacies",
    "price": "6,89 €"
  },
  {
    "id": "1191533557",
    "name": "Lamentum",
    "link": "https://www.gog.com/en/game/lamentum",
    "price": "3,99 €"
  },
  {
    "id": "1699425484",
    "name": "Lamentum Digital Deluxe",
    "link": "https://www.gog.com/en/game/lamentum_digital_deluxe",
    "price": "5,65 €"
  },
  {
    "id": "2076702405",
    "name": "Lamplight City",
    "link": "https://www.gog.com/en/game/lamplight_city",
    "price": "8,99 €"
  },
  {
    "id": "1308320804",
    "name": "Hollow Knight",
    "link": "https://www.gog.com/en/game/hollow_knight",
    "price": "7,39 €"
  },
  {
    "id": "1255753774",
    "name": "Hollow Knight & Soundtracks",
    "link": "https://www.gog.com/en/game/hollow_knight_soundtracks",
    "price": "11,59 €"
  },
  {
    "id": "1558393671",
    "name": "Hollow Knight: Silksong",
    "link": "https://www.gog.com/en/game/hollow_knight_silksong",
    "price": "14,65 €"
  },
  {
    "id": "1104084973",
    "name": "Shogun Showdown",
    "link": "https://www.gog.com/en/game/shogun_showdown",
    "price": "7,49 €"
  },
  {
    "id": "1716751705",
    "name": "TUNIC",
    "link": "https://www.gog.com/en/game/tunic",
    "price": "13,99 €"
  },
  {
    "id": "1695853338",
    "name": "TUNIC + TUNIC (Original Game Soundtrack)",
    "link": "https://www.gog.com/en/game/tunic_bundle",
    "price": "27,99 €"
  },
  {
    "id": "1207659209",
    "name": "Papers, Please",
    "link": "https://www.gog.com/en/game/papers_please",
    "price": "4,49 €"
  },
  {
    "id": "2093619782",
    "name": "Cyberpunk 2077",
    "link": "https://www.gog.com/en/game/cyberpunk_2077",
    "price": "17,99 €"
  },
  {
    "id": "1274966284",
    "name": "Cyberpunk 2077: Ultimate Edition",
    "link": "https://www.gog.com/en/game/cyberpunk_2077_ultimate_edition",
    "price": "33,59 €"
  },
  {
    "id": "1207664663",
    "name": "The Witcher 3: Wild Hunt",
    "link": "https://www.gog.com/en/game/the_witcher_3_wild_hunt",
    "price": "2,99 €"
  },
  {
    "id": "1640424747",
    "name": "The Witcher 3: Wild Hunt - Complete Edition",
    "link": "https://www.gog.com/en/game/the_witcher_3_wild_hunt_game_of_the_year_edition",
    "price": "9,99 €"
  },
  {
    "id": "1473263367",
    "name": "Melody before the Dawn",
    "link": "https://www.gog.com/en/game/limingweige_melody_before_the_dawn",
    "price": "1,99 €"
  }
];
