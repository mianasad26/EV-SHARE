import type { Charger } from "@/lib/api";

export type EvConnector = "CCS2" | "Type 2" | "GB/T";

export type PakistanEvModel = {
  id: string;
  name: string;
  brand: string;
  year: number;
  batteryKwh: number;
  realRangeKm: number;
  maxDcKw: number;
  connector: EvConnector;
};

function evModel(
  id: string,
  brand: string,
  name: string,
  batteryKwh: number,
  realRangeKm: number,
  maxDcKw: number,
  connector: EvConnector = "CCS2"
): PakistanEvModel {
  return { id, brand, name, year: 2026, batteryKwh, realRangeKm, maxDcKw, connector };
}

export const PAKISTAN_EV_MODELS: PakistanEvModel[] = [
  evModel("byd-atto-2", "BYD", "BYD Atto 2", 45.1, 345, 65),
  evModel("byd-atto-3-advanced", "BYD", "BYD Atto 3 Advanced", 60.5, 420, 88),
  evModel("byd-seal-dynamic", "BYD", "BYD Seal Dynamic", 61.4, 460, 110),
  evModel("byd-seal-premium", "BYD", "BYD Seal Premium", 82.5, 570, 150),
  evModel("byd-sealion-7", "BYD", "BYD Sealion 7", 82.5, 482, 230),
  evModel("byd-dolphin", "BYD", "BYD Dolphin", 44.9, 340, 60),
  evModel("byd-m6", "BYD", "BYD M6", 71.8, 530, 115),
  evModel("mg4-excite", "MG", "MG4 Excite", 51, 350, 88),
  evModel("mg4-essence", "MG", "MG4 Essence", 64, 435, 135),
  evModel("mg-zs-ev", "MG", "MG ZS EV", 50.3, 320, 76),
  evModel("mg-zs-ev-long-range", "MG", "MG ZS EV Long Range", 72.6, 440, 120),
  evModel("mg-binguo-ev", "MG", "MG Binguo EV", 31.9, 273, 50, "GB/T"),
  evModel("mg-cyberster", "MG", "MG Cyberster", 77, 500, 150),
  evModel("deepal-s07", "Deepal", "Deepal S07", 66.8, 475, 92),
  evModel("deepal-l07", "Deepal", "Deepal L07", 66.8, 540, 200),
  evModel("deepal-s05", "Deepal", "Deepal S05", 56.1, 430, 200),
  evModel("deepal-e07", "Deepal", "Deepal E07", 89.9, 510, 240),
  evModel("omoda-e5", "Omoda", "Omoda E5", 61, 430, 80),
  evModel("jaecoo-j6", "JAECOO", "JAECOO J6", 69.8, 426, 100),
  evModel("seres-3", "Seres", "Seres 3", 53.6, 330, 60),
  evModel("forthing-friday-bev", "Forthing", "Forthing Friday BEV", 85.9, 430, 120),
  evModel("gac-aion-ut", "GAC", "GAC AION UT", 44.1, 335, 180),
  evModel("gac-aion-v", "GAC", "GAC AION V", 75.3, 500, 180),
  evModel("gac-hyptec-ht", "GAC", "GAC Hyptec HT", 83.3, 520, 250),
  evModel("gwm-ora-03", "GWM ORA", "GWM ORA 03", 48, 310, 64),
  evModel("gwm-ora-5", "GWM ORA", "GWM ORA 5", 58.3, 430, 100),
  evModel("gwm-ora-07", "GWM ORA", "GWM ORA 07", 83.5, 550, 170),
  evModel("zeekr-x", "Zeekr", "Zeekr X", 66, 440, 150),
  evModel("zeekr-7x", "Zeekr", "Zeekr 7X", 100, 615, 480),
  evModel("zeekr-009", "Zeekr", "Zeekr 009", 116, 582, 360),
  evModel("xpeng-g6", "XPENG", "XPENG G6", 87.5, 550, 280),
  evModel("xpeng-x9", "XPENG", "XPENG X9", 101.5, 590, 330),
  evModel("riddara-rd6", "Riddara", "Riddara RD6", 73, 461, 100, "GB/T"),
  evModel("dongfeng-box", "Dongfeng", "Dongfeng Box", 42.3, 330, 60, "GB/T"),
  evModel("dongfeng-vigo", "Dongfeng", "Dongfeng Vigo", 51.8, 350, 100, "GB/T"),
  evModel("dongfeng-007", "Dongfeng", "Dongfeng 007", 70.2, 500, 200, "GB/T"),
  evModel("jmev-ev3", "JMEV", "JMEV EV3", 31.9, 271, 30, "GB/T"),
  evModel("jmev-elight", "JMEV", "JMEV Elight", 63, 460, 100, "GB/T"),
  evModel("alektra-mini-x2", "Alektra", "Alektra MINI X2", 7.2, 100, 3.3, "Type 2"),
  evModel("alektra-mini-x4", "Alektra", "Alektra MINI X4", 13.8, 180, 6.6, "Type 2"),
  evModel("honri-ve-2", "Honri", "Honri Ve 2.0", 18.5, 170, 6.6, "Type 2"),
  evModel("honri-ve-3", "Honri", "Honri Ve 3.0", 29.9, 255, 30, "Type 2"),
  evModel("inverex-xio", "Inverex", "Inverex Xio", 26.5, 250, 30, "Type 2"),
  evModel("gugo-box", "GuGo", "GuGo Box", 42.3, 330, 60, "GB/T"),
  evModel("gugo-gigi", "GuGo", "GuGo GIGI", 16.8, 190, 6.6, "Type 2"),
  evModel("kia-ev5", "Kia", "Kia EV5", 88.1, 530, 141),
  evModel("kia-ev6", "Kia", "Kia EV6", 77.4, 528, 233),
  evModel("kia-ev9-gt-line", "Kia", "Kia EV9 GT-Line", 99.8, 505, 210),
  evModel("kia-niro-ev", "Kia", "Kia Niro EV", 64.8, 460, 100),
  evModel("hyundai-ioniq-5", "Hyundai", "Hyundai Ioniq 5", 72.6, 480, 220),
  evModel("hyundai-ioniq-6", "Hyundai", "Hyundai Ioniq 6", 77.4, 614, 240),
  evModel("hyundai-kona-electric", "Hyundai", "Hyundai Kona Electric", 65.4, 490, 100),
  evModel("audi-q6-e-tron", "Audi", "Audi Q6 e-tron", 100, 625, 270),
  evModel("audi-q8-e-tron", "Audi", "Audi Q8 e-tron", 114, 582, 170),
  evModel("audi-e-tron-gt", "Audi", "Audi e-tron GT", 93.4, 488, 270),
  evModel("bmw-ix1", "BMW", "BMW iX1", 64.7, 440, 130),
  evModel("bmw-ix3", "BMW", "BMW iX3", 108.7, 805, 400),
  evModel("bmw-i4-edrive40", "BMW", "BMW i4 eDrive40", 81.5, 590, 205),
  evModel("bmw-i5", "BMW", "BMW i5", 81.2, 582, 205),
  evModel("bmw-i7", "BMW", "BMW i7", 101.7, 625, 195),
  evModel("bmw-ix-xdrive50", "BMW", "BMW iX xDrive50", 111.5, 630, 195),
  evModel("mercedes-eqa-250", "Mercedes", "Mercedes EQA 250", 66.5, 426, 100),
  evModel("mercedes-eqb-300", "Mercedes", "Mercedes EQB 300", 66.5, 419, 100),
  evModel("mercedes-eqe-350", "Mercedes", "Mercedes EQE 350", 90.6, 610, 170),
  evModel("mercedes-eqs-450-plus", "Mercedes", "Mercedes EQS 450+", 122, 925, 200),
  evModel("porsche-taycan", "Porsche", "Porsche Taycan", 93.4, 484, 320),
  evModel("volvo-ex30", "Volvo", "Volvo EX30", 69, 476, 153),
  evModel("volvo-xc40-recharge", "Volvo", "Volvo XC40 Recharge", 78, 418, 150),
  evModel("vw-id4-pro", "Volkswagen", "VW ID.4 Pro", 77, 520, 175),
  evModel("vw-id7-pro-s", "Volkswagen", "VW ID.7 Pro S", 86, 709, 200),
  evModel("tesla-model-3-rwd", "Tesla", "Tesla Model 3 RWD", 57.5, 491, 170),
  evModel("tesla-model-3-long-range", "Tesla", "Tesla Model 3 LR", 75, 602, 250),
  evModel("tesla-model-y-long-range", "Tesla", "Tesla Model Y LR", 75, 533, 250),
  evModel("tesla-model-s-long-range", "Tesla", "Tesla Model S LR", 100, 723, 250),
  evModel("lucid-air-grand-touring", "Lucid", "Lucid Air Grand Touring", 118, 960, 300),
  evModel("jac-e30x", "JAC", "JAC E30X", 41, 350, 60),
  evModel("byd-han", "BYD", "BYD Han", 85.4, 521, 120),
  evModel("byd-tang", "BYD", "BYD Tang", 108.8, 530, 170),
  evModel("nio-et5", "NIO", "NIO ET5", 75, 490, 180),
  evModel("nio-el6", "NIO", "NIO EL6", 100, 529, 180),
  evModel("polestar-2", "Polestar", "Polestar 2", 82, 659, 205),
  evModel("polestar-3", "Polestar", "Polestar 3", 111, 610, 250),
  evModel("renault-megane-e-tech", "Renault", "Renault Megane E-Tech", 60, 450, 130),
  evModel("nissan-leaf", "Nissan", "Nissan Leaf", 59, 385, 100),
  evModel("nissan-ariya", "Nissan", "Nissan Ariya", 87, 509, 130),
  evModel("skoda-enyaq-85", "Skoda", "Skoda Enyaq 85", 82, 580, 175),
  evModel("ford-mustang-mach-e", "Ford", "Ford Mustang Mach-E", 91, 515, 150),
  evModel("rivian-r1s", "Rivian", "Rivian R1S", 135, 515, 220),
  evModel("toyota-bz4x", "Toyota", "Toyota bZ4X", 71.4, 450, 150),
  evModel("mini-cooper-se", "MINI", "MINI Cooper SE", 54.2, 402, 95)
];

export type PublicCharger = Charger & { listingType: "public"; hours: "24/7" };

function publicCharger(
  id: number,
  title: string,
  city: string,
  zone: string,
  latitude: number,
  longitude: number,
  power_kw: number,
  price_per_kwh = 100,
  connector_type: "CCS2" | "Type 2" = "CCS2"
): PublicCharger {
  return {
    id: -id,
    title,
    city,
    area: zone,
    zone,
    connector_type,
    power_kw,
    price_per_kwh,
    availability: "24/7",
    hours: "24/7",
    rating: 4.5,
    reviews: 0,
    latitude,
    longitude,
    is_available: true,
    photos: [],
    listingType: "public"
  };
}

// Area coordinates and default tariffs are indicative; verify site, operator, power, access, hours and rates before treating these as live listings.
export const PUBLIC_CHARGERS: PublicCharger[] = [
  publicCharger(1, "PSO Bahria Town", "Lahore", "Bahria Town", 31.3702, 74.1844, 60),
  publicCharger(2, "Packages Mall", "Lahore", "Walton Road", 31.4687, 74.3552, 120),
  publicCharger(3, "Emporium Mall Johar Town", "Lahore", "Johar Town", 31.4639, 74.2658, 60),
  publicCharger(4, "DHA Phase 5 Y-Block", "Lahore", "DHA Phase 5", 31.4695, 74.4057, 60),
  publicCharger(5, "Canal Road Gulberg", "Lahore", "Gulberg", 31.5206, 74.3461, 120),
  publicCharger(6, "M-2 Sheikhupura Interchange", "Sheikhupura", "M-2 Motorway", 31.7812, 73.8752, 60),
  publicCharger(7, "M-2 Sukheki Service Area", "Hafizabad", "M-2 Motorway", 31.9956, 73.7155, 120),
  publicCharger(8, "M-2 Sial Service Area North", "Sargodha", "M-2 Motorway", 32.2958, 72.9698, 240),
  publicCharger(27, "M-2 Chakri Service Area", "Rawalpindi", "M-2 Motorway", 33.3812, 72.7177, 240),
  publicCharger(9, "M-2 Bhera Service Area North", "Bhera", "M-2 Motorway", 32.4702, 72.9113, 180),
  publicCharger(10, "M-2 Bhera Service Area South", "Bhera", "M-2 Motorway", 32.4586, 72.9099, 180),
  publicCharger(11, "M-2 Kallar Kahar Service Area", "Chakwal", "M-2 Motorway", 32.7791, 72.7128, 240),
  publicCharger(12, "F-7 Markaz Jinnah Super", "Islamabad", "F-7 Markaz", 33.7215, 73.0565, 120),
  publicCharger(13, "Centaurus Mall F-8", "Islamabad", "F-8", 33.7073, 73.0501, 60),
  publicCharger(14, "Giga Mall DHA Phase 2", "Rawalpindi", "DHA Phase 2", 33.5292, 73.1196, 120),
  publicCharger(15, "Bahria Town Phase 7", "Rawalpindi", "Bahria Town", 33.5006, 73.1095, 60),
  publicCharger(16, "D-Ground Commercial", "Faisalabad", "D-Ground", 31.4086, 73.1112, 60),
  publicCharger(17, "M-4 Sahianwala Interchange", "Faisalabad", "M-4 Motorway", 31.5807, 73.0574, 120),
  publicCharger(18, "Gulgasht Colony", "Multan", "Gulgasht Colony", 30.2117, 71.4698, 60),
  publicCharger(19, "M-5 Shujabad Service Area", "Shujabad", "M-5 Motorway", 29.8822, 71.3112, 120),
  publicCharger(20, "Bahawalpur Dubai Chowk", "Bahawalpur", "Dubai Chowk", 29.3956, 71.6836, 60),
  publicCharger(21, "University Road", "Peshawar", "University Road", 34.0056, 71.5099, 60),
  publicCharger(22, "M-1 Rashakai Service Area", "Nowshera", "M-1 Motorway", 34.0912, 72.0101, 70),
  publicCharger(23, "Clifton Block 4", "Karachi", "Clifton Block 4", 24.8138, 67.0309, 120),
  publicCharger(24, "DHA Phase 8", "Karachi", "DHA Phase 8", 24.7947, 67.0735, 180),
  publicCharger(25, "Dolmen Mall Tariq Road", "Karachi", "Tariq Road", 24.8721, 67.0647, 60),
  publicCharger(26, "M-9 Nooriabad Superhighway", "Nooriabad", "M-9 Motorway", 25.1896, 67.8078, 120),
  publicCharger(28, "Aramco Expo Center Johar Town", "Lahore", "Johar Town", 31.4442, 74.2581, 120),
  publicCharger(29, "Mall of Lahore Cantt", "Lahore", "Cantt", 31.5165, 74.3923, 60),
  publicCharger(30, "Shell Shami Road Cantt", "Lahore", "Shami Road Cantt", 31.5361, 74.3913, 60),
  publicCharger(31, "Shell Ghazi Road DHA Phase 2", "Lahore", "DHA Phase 2", 31.4568, 74.4251, 120),
  publicCharger(32, "Euro Petroleum Bedian Road DHA Phase 6", "Lahore", "Bedian Road DHA Phase 6", 31.4852, 74.3796, 120),
  publicCharger(33, "Evee Kalma Chowk Gulberg III", "Lahore", "Kalma Chowk Gulberg III", 31.5168, 74.3356, 120),
  publicCharger(34, "Go Green Main Boulevard Gulberg", "Lahore", "Main Boulevard Gulberg", 31.5115, 74.3532, 60),
  publicCharger(35, "BMW Gurumangat Gulberg III", "Lahore", "Gurumangat Gulberg III", 31.5352, 74.3633, 22, 100, "Type 2"),
  publicCharger(36, "MM Alam Road Total Wash", "Lahore", "MM Alam Road", 31.5196, 74.3569, 60),
  publicCharger(37, "A-Charge Metro Thokar Niaz Baig", "Lahore", "Thokar Niaz Baig", 31.4696, 74.2544, 120),
  publicCharger(38, "Lake City Mall", "Lahore", "Lake City", 31.3512, 74.2418, 60),
  publicCharger(39, "Girja Chowk Cantt", "Lahore", "Girja Chowk Cantt", 31.5368, 74.3812, 60),
  publicCharger(40, "Vital Canal Road", "Lahore", "Canal Road", 31.5201, 74.3443, 240),
  publicCharger(41, "Davis Road Garhi Shahu", "Lahore", "Davis Road Garhi Shahu", 31.5682, 74.3291, 22, 100, "Type 2"),
  publicCharger(42, "Askari 1 Bedian Road", "Lahore", "Askari 1 Bedian Road", 31.4931, 74.3814, 60),
  publicCharger(43, "Model Town Link Road", "Lahore", "Model Town Link Road", 31.4844, 74.3285, 60),
  publicCharger(44, "Walton Road Public Charger", "Lahore", "Walton Road", 31.5018, 74.3613, 60),
  publicCharger(45, "Shahdara GT Road", "Lahore", "Shahdara GT Road", 31.6172, 74.2891, 60),
  publicCharger(46, "Attock Blue Area G-9/3", "Islamabad", "Blue Area G-9/3", 33.6855, 73.0502, 180),
  publicCharger(47, "Jinnah Avenue Blue Area", "Islamabad", "Jinnah Avenue Blue Area", 33.7122, 73.0654, 180),
  publicCharger(48, "Elite Charging G-6/4 Aramco", "Islamabad", "G-6/4", 33.7175, 73.0772, 120),
  publicCharger(49, "F-6/3 Street 33", "Islamabad", "F-6/3 Street 33", 33.7242, 73.0794, 22, 100, "Type 2"),
  publicCharger(50, "Hubco Attock F-11 Markaz", "Islamabad", "F-11 Markaz", 33.6823, 72.9884, 60),
  publicCharger(51, "PSO Neon G-13/1", "Islamabad", "G-13/1", 33.6635, 72.9991, 150),
  publicCharger(52, "Go Green I-9/3", "Islamabad", "I-9/3", 33.6692, 73.0561, 120),
  publicCharger(53, "Haval Experience I-9/3", "Islamabad", "I-9/3", 33.6673, 73.0602, 60),
  publicCharger(54, "Tesla Industries I-10/3", "Islamabad", "I-10/3", 33.6514, 73.0342, 60),
  publicCharger(55, "PSO Marwat I-8 Markaz", "Islamabad", "I-8 Markaz", 33.6662, 73.0691, 60),
  publicCharger(56, "Islamabad Club Murree Road", "Islamabad", "Murree Road", 33.7227, 73.0937, 150),
  publicCharger(57, "Landmark III Opposite NUST H-13", "Islamabad", "H-13", 33.6463, 72.9922, 22, 100, "Type 2"),
  publicCharger(58, "Tesla Mumtaz City", "Islamabad", "Mumtaz City", 33.5983, 72.8883, 120),
  publicCharger(59, "Mall VIII Mumtaz City", "Islamabad", "Mumtaz City", 33.6011, 72.8864, 120),
  publicCharger(60, "Sehgal Motorsports GT Road DHA 2", "Rawalpindi", "GT Road DHA 2", 33.5071, 73.0914, 180),
  publicCharger(61, "ZETA 1 Mall GT Road", "Rawalpindi", "GT Road", 33.5106, 73.0879, 60),
  publicCharger(62, "Saddar Rawalpindi", "Rawalpindi", "Saddar", 33.5975, 73.0476, 60),
  publicCharger(63, "Murree Jhika Gali", "Murree", "Jhika Gali", 33.9073, 73.3943, 60),
  publicCharger(64, "Bhurban Public Charger", "Murree", "Bhurban", 33.9451, 73.4532, 60),
  publicCharger(65, "North Karachi Industrial 12-D", "Karachi", "North Karachi Industrial Area 12-D", 24.9913, 67.0657, 240),
  publicCharger(66, "Caltex Model Colony", "Karachi", "Model Colony", 24.9074, 67.1631, 180),
  publicCharger(67, "Bismillah Korangi Sector 23", "Karachi", "Korangi Sector 23", 24.8342, 67.1544, 160),
  publicCharger(68, "GO Libra Autos Civil Lines", "Karachi", "Civil Lines", 24.8503, 67.0301, 160),
  publicCharger(69, "BMW 4 Club Road Civil Lines", "Karachi", "Club Road Civil Lines", 24.8476, 67.0332, 22, 100, "Type 2"),
  publicCharger(70, "Bilal Petroleum M-9 Malir Cantt", "Karachi", "M-9 Malir Cantt", 24.9872, 67.1914, 150),
  publicCharger(71, "Caltex SITE Area", "Karachi", "SITE Area", 24.9116, 67.0013, 120),
  publicCharger(72, "Ocean Mall Clifton", "Karachi", "Clifton", 24.8131, 67.0292, 60),
  publicCharger(73, "Dolmen Mall Clifton", "Karachi", "Clifton", 24.8008, 67.0304, 60),
  publicCharger(74, "Shell Recharge Creek Vista DHA Phase 8", "Karachi", "Creek Vista DHA Phase 8", 24.7962, 67.0791, 180),
  publicCharger(75, "Shell Recharge DHA Phase 5", "Karachi", "DHA Phase 5", 24.8152, 67.0483, 60),
  publicCharger(76, "Hubco PSO Q-Star DHA Phase 1", "Karachi", "DHA Phase 1", 24.8262, 67.0361, 60),
  publicCharger(77, "Inverex Shahrah-e-Faisal", "Karachi", "Shahrah-e-Faisal", 24.8604, 67.0703, 60),
  publicCharger(78, "Z-Volta PECHS Block 6", "Karachi", "PECHS Block 6", 24.8704, 67.0642, 60),
  publicCharger(79, "GWM Khalid Bin Waleed Road", "Karachi", "Khalid Bin Waleed Road", 24.8701, 67.0614, 60),
  publicCharger(80, "Shell Recharge Askari 4 Gulistan-e-Johar", "Karachi", "Askari 4 Gulistan-e-Johar", 24.9105, 67.1183, 60),
  publicCharger(81, "Z-Volta IBA University Road", "Karachi", "IBA University Road", 24.9407, 67.1141, 60),
  publicCharger(82, "Scheme 33 Gulzar-e-Hijri", "Karachi", "Scheme 33 Gulzar-e-Hijri", 24.9604, 67.1713, 60),
  publicCharger(83, "Quaidabad National Highway", "Karachi", "Quaidabad National Highway", 24.8009, 67.1514, 60),
  publicCharger(84, "M-2 Sial Service Area South", "Sargodha", "M-2 Motorway", 32.2824, 72.9721, 240),
  publicCharger(85, "M-2 Balkasar Interchange", "Chakwal", "M-2 Motorway", 32.9232, 72.8812, 60),
  publicCharger(86, "M-1 Hakla Service Area", "Islamabad", "M-1 Motorway", 33.6741, 72.5774, 150),
  publicCharger(87, "M-1 Harro Rest Area", "Attock", "M-1 Motorway", 33.8125, 72.4741, 120),
  publicCharger(88, "M-3 Samundri Service Area", "Samundri", "M-3 Motorway", 31.0632, 72.9581, 120),
  publicCharger(89, "M-3 Abdul Hakeem Service Area", "Abdul Hakeem", "M-3 Motorway", 30.5484, 72.2431, 120),
  publicCharger(90, "M-4 Pindi Bhattian Interchange", "Pindi Bhattian", "M-4 Motorway", 31.8961, 73.2722, 120),
  publicCharger(91, "M-4 Gojra Interchange", "Gojra", "M-4 Motorway", 31.1498, 72.6842, 60),
  publicCharger(92, "M-5 Multan Service Area", "Multan", "M-5 Motorway", 30.1834, 71.4471, 60),
  publicCharger(93, "M-5 Zahir Pir Service Area", "Zahir Pir", "M-5 Motorway", 28.8526, 70.5423, 60),
  publicCharger(94, "M-9 Karachi Toll Plaza Shell", "Karachi", "M-9 Motorway", 24.9517, 67.1131, 60),
  publicCharger(95, "M-9 Nooriabad Al-Madina", "Nooriabad", "M-9 Motorway", 25.1891, 67.8092, 120),
  publicCharger(96, "N-5 Kharian Petropak", "Kharian", "GT Road N-5", 32.7822, 73.8581, 160),
  publicCharger(97, "N-5 Moro PSO", "Moro", "GT Road N-5", 26.6631, 68.0002, 60),
  publicCharger(98, "N-5 Sukkur PSO", "Sukkur", "GT Road N-5", 27.7051, 68.8574, 60),
  publicCharger(99, "Canal Road Public Charger", "Faisalabad", "Canal Road", 31.4261, 73.0964, 60),
  publicCharger(100, "Kohinoor City Public Charger", "Faisalabad", "Kohinoor City", 31.4184, 73.0791, 60),
  publicCharger(101, "Bosan Road Public Charger", "Multan", "Bosan Road", 30.2331, 71.4812, 60),
  publicCharger(102, "Multan Cantt Public Charger", "Multan", "Cantt", 30.1908, 71.4521, 60),
  publicCharger(103, "Gujranwala GT Road Public Charger", "Gujranwala", "GT Road", 32.1698, 74.1835, 60),
  publicCharger(104, "Citi Housing Gujranwala", "Gujranwala", "Citi Housing", 32.1017, 74.1841, 60),
  publicCharger(105, "Sialkot Cantt Public Charger", "Sialkot", "Cantt", 32.4924, 74.5312, 60),
  publicCharger(106, "Sialkot Airport Road Public Charger", "Sialkot", "Airport Road", 32.5352, 74.3621, 60),
  publicCharger(107, "Sambrial Public Charger", "Sambrial", "Sambrial", 32.4784, 74.3541, 60),
  publicCharger(108, "Gujrat GT Road Public Charger", "Gujrat", "GT Road", 32.5754, 74.0781, 60),
  publicCharger(109, "Jhelum GT Road Public Charger", "Jhelum", "GT Road", 32.9401, 73.7252, 60),
  publicCharger(110, "Hayatabad Public Charger", "Peshawar", "Hayatabad", 33.9911, 71.4713, 60),
  publicCharger(111, "Peshawar Ring Road Public Charger", "Peshawar", "Ring Road", 34.0002, 71.5511, 60),
  publicCharger(112, "Abbottabad Mansehra Road", "Abbottabad", "Mansehra Road", 34.1511, 73.2214, 60),
  publicCharger(113, "Swat Mingora Public Charger", "Mingora", "Mingora", 34.7717, 72.3601, 60),
  publicCharger(114, "Bahawalpur Model Town", "Bahawalpur", "Model Town", 29.3821, 71.6724, 60),
  publicCharger(115, "Rahim Yar Khan Public Charger", "Rahim Yar Khan", "City Center", 28.4202, 70.3021, 60),
  publicCharger(116, "Sadiqabad Public Charger", "Sadiqabad", "City Center", 28.3062, 70.1304, 60),
  publicCharger(117, "Sukkur City Public Charger", "Sukkur", "City Center", 27.7134, 68.8362, 60),
  publicCharger(118, "Auto Bhan Road Public Charger", "Hyderabad", "Auto Bhan Road", 25.3862, 68.3612, 60),
  publicCharger(119, "Qasimabad Public Charger", "Hyderabad", "Qasimabad", 25.4061, 68.3574, 60),
  publicCharger(120, "Quetta Jinnah Road Public Charger", "Quetta", "Jinnah Road", 30.1831, 67.0014, 60),
  publicCharger(121, "Quetta Zarghoon Road Public Charger", "Quetta", "Zarghoon Road", 30.1921, 67.0124, 60)
];

export const PAKISTAN_CITIES: Record<string, [latitude: number, longitude: number]> = {
  Lahore: [31.5204, 74.3587],
  Islamabad: [33.6844, 73.0479],
  Rawalpindi: [33.5651, 73.0169],
  Faisalabad: [31.4504, 73.135],
  Multan: [30.1575, 71.5249],
  Peshawar: [34.0151, 71.5249],
  Karachi: [24.8607, 67.0011],
  Sialkot: [32.4945, 74.5365],
  Gujranwala: [32.1617, 74.1883],
  Bahawalpur: [29.3956, 71.6836],
  Murree: [33.9073, 73.3943],
  Gujrat: [32.5754, 74.0781],
  Jhelum: [32.9401, 73.7252],
  Abbottabad: [34.1511, 73.2214],
  Mingora: [34.7717, 72.3601],
  "Rahim Yar Khan": [28.4202, 70.3021],
  Sadiqabad: [28.3062, 70.1304],
  Sukkur: [27.7051, 68.8574],
  Hyderabad: [25.396, 68.3578],
  Quetta: [30.1798, 66.975],
  Sambrial: [32.4784, 74.3541],
  Kharian: [32.7822, 73.8581],
  Moro: [26.6631, 68.0002],
  Attock: [33.766, 72.359],
  Sheikhupura: [31.7131, 73.9783],
  Hafizabad: [32.0709, 73.688],
  Sargodha: [32.0837, 72.6711],
  Bhera: [32.4819, 72.9106],
  Chakwal: [32.9334, 72.8637],
  Nowshera: [34.015, 71.975],
  Shujabad: [29.88, 71.294],
  Samundri: [31.0632, 72.9581],
  "Abdul Hakeem": [30.5484, 72.2431],
  "Pindi Bhattian": [31.8961, 73.2722],
  Gojra: [31.1498, 72.6842],
  "Zahir Pir": [28.8526, 70.5423],
  Nooriabad: [25.1896, 67.8078],
  Chakri: [33.3812, 72.7177],
  "Kallar Kahar": [32.7791, 72.7128],
  Sahianwala: [31.5807, 73.0574],
  Hakla: [33.6741, 72.5774],
  Harro: [33.8125, 72.4741],
  Rashakai: [34.0912, 72.0101]
};

export type PakistanHighwayWaypoint = {
  cityKey: string;
  label: string;
  distanceKm: number;
  roadName: string;
  chargerHint?: string;
};

export type PakistanHighwayCorridor = {
  id: string;
  waypoints: PakistanHighwayWaypoint[];
};

export const PAKISTAN_HIGHWAY_CORRIDORS: PakistanHighwayCorridor[] = [
  {
    id: "m2-lahore-islamabad-murree",
    waypoints: [
      { cityKey: "Lahore", label: "Lahore", distanceKm: 0, roadName: "" },
      { cityKey: "Sheikhupura", label: "M-2 Sheikhupura", distanceKm: 45, roadName: "M-2 Motorway", chargerHint: "Sheikhupura" },
      { cityKey: "Hafizabad", label: "Sukheki Service Area", distanceKm: 115, roadName: "M-2 Motorway", chargerHint: "Sukheki" },
      { cityKey: "Sargodha", label: "Sial Service Area", distanceKm: 165, roadName: "M-2 Motorway", chargerHint: "Sial Service Area" },
      { cityKey: "Bhera", label: "Bhera Service Area", distanceKm: 215, roadName: "M-2 Motorway", chargerHint: "Bhera Service Area" },
      { cityKey: "Kallar Kahar", label: "Kallar Kahar", distanceKm: 265, roadName: "M-2 Motorway", chargerHint: "Kallar Kahar" },
      { cityKey: "Chakri", label: "Chakri Service Area", distanceKm: 325, roadName: "M-2 Motorway", chargerHint: "Chakri" },
      { cityKey: "Rawalpindi", label: "Rawalpindi", distanceKm: 350, roadName: "M-2 Motorway" },
      { cityKey: "Islamabad", label: "Islamabad", distanceKm: 375, roadName: "M-2 Motorway" },
      { cityKey: "Murree", label: "Murree", distanceKm: 440, roadName: "Murree Expressway" }
    ]
  },
  {
    id: "m3-m4-lahore-multan",
    waypoints: [
      { cityKey: "Lahore", label: "Lahore", distanceKm: 0, roadName: "" },
      { cityKey: "Sheikhupura", label: "Sheikhupura", distanceKm: 45, roadName: "M-3 Motorway" },
      { cityKey: "Sahianwala", label: "Sahianwala Interchange", distanceKm: 125, roadName: "M-3 Motorway", chargerHint: "Sahianwala" },
      { cityKey: "Faisalabad", label: "Faisalabad", distanceKm: 155, roadName: "M-4 Motorway" },
      { cityKey: "Gojra", label: "Gojra Interchange", distanceKm: 210, roadName: "M-4 Motorway", chargerHint: "Gojra" },
      { cityKey: "Multan", label: "Multan", distanceKm: 345, roadName: "M-4 Motorway" }
    ]
  },
  {
    id: "m1-islamabad-peshawar",
    waypoints: [
      { cityKey: "Islamabad", label: "Islamabad", distanceKm: 0, roadName: "" },
      { cityKey: "Hakla", label: "Hakla Service Area", distanceKm: 45, roadName: "M-1 Motorway", chargerHint: "Hakla" },
      { cityKey: "Harro", label: "Harro Rest Area", distanceKm: 75, roadName: "M-1 Motorway", chargerHint: "Harro" },
      { cityKey: "Rashakai", label: "Rashakai Service Area", distanceKm: 135, roadName: "M-1 Motorway", chargerHint: "Rashakai" },
      { cityKey: "Peshawar", label: "Peshawar", distanceKm: 180, roadName: "M-1 Motorway" }
    ]
  },
  {
    id: "gt-m11-lahore-sialkot",
    waypoints: [
      { cityKey: "Lahore", label: "Lahore", distanceKm: 0, roadName: "" },
      { cityKey: "Gujranwala", label: "Gujranwala", distanceKm: 75, roadName: "GT Road N-5", chargerHint: "Gujranwala" },
      { cityKey: "Sialkot", label: "Sialkot", distanceKm: 125, roadName: "M-11 Motorway", chargerHint: "Sialkot" }
    ]
  },
  {
    id: "m5-m9-multan-karachi",
    waypoints: [
      { cityKey: "Multan", label: "Multan", distanceKm: 0, roadName: "" },
      { cityKey: "Bahawalpur", label: "Bahawalpur", distanceKm: 100, roadName: "M-5 Motorway", chargerHint: "Bahawalpur" },
      { cityKey: "Rahim Yar Khan", label: "Rahim Yar Khan", distanceKm: 290, roadName: "M-5 Motorway", chargerHint: "Rahim Yar Khan" },
      { cityKey: "Sukkur", label: "Sukkur", distanceKm: 470, roadName: "M-5 Motorway", chargerHint: "Sukkur" },
      { cityKey: "Moro", label: "Moro", distanceKm: 630, roadName: "N-5 National Highway", chargerHint: "Moro" },
      { cityKey: "Hyderabad", label: "Hyderabad", distanceKm: 790, roadName: "N-5 National Highway", chargerHint: "Hyderabad" },
      { cityKey: "Nooriabad", label: "Nooriabad M-9", distanceKm: 860, roadName: "M-9 Motorway", chargerHint: "Nooriabad" },
      { cityKey: "Karachi", label: "Karachi", distanceKm: 940, roadName: "M-9 Motorway" }
    ]
  },
  {
    id: "n65-sukkur-quetta",
    waypoints: [
      { cityKey: "Sukkur", label: "Sukkur", distanceKm: 0, roadName: "" },
      { cityKey: "Quetta", label: "Quetta", distanceKm: 385, roadName: "N-65 National Highway" }
    ]
  }
];
