/**
 * Real coordinates on an azimuthal equal-area map of the North Pacific
 * (Natural Earth 1:50m coastline, public domain). Legs are great circles;
 * distances use a mean Earth radius of 6371 km.
 */
export const MAP = { width: 1600, height: 760 };

export interface Stop {
  id: string;
  city: string;
  ja: string;
  region: string;
  when: string;
  tag: string;
  lat: number;
  lon: number;
  body: string;
  x: number;
  y: number;
}

export const stops: Stop[] = [
  {
    "id": "hnl",
    "city": "Honolulu",
    "ja": "ホノルル",
    "region": "Hawaii",
    "when": "Until 2023",
    "tag": "Roots",
    "lat": 21.3069,
    "lon": -157.8583,
    "body": "Born and raised on Oahu. An IB diploma, a national CyberPatriot silver medal representing Hawaii, and the first years of making things in design, code, and video that turned into a career.",
    "x": 969.7,
    "y": 574.7
  },
  {
    "id": "sea",
    "city": "Seattle",
    "ja": "シアトル",
    "region": "Washington",
    "when": "2023–2025",
    "tag": "RAS International, on-site",
    "lat": 47.6062,
    "lon": -122.3321,
    "body": "Moved to the mainland to run on-site operations and creative for four trade associations: galas, summits, tradeshows, and board rooms. Two years of shipping under hard event deadlines.",
    "x": 1199.6,
    "y": 132.9
  },
  {
    "id": "tyo",
    "city": "Tokyo",
    "ja": "東京",
    "region": "Japan",
    "when": "Jan–Jul 2026",
    "tag": "Remote work",
    "lat": 35.6895,
    "lon": 139.6917,
    "body": "Took the same desk remote, seventeen hours ahead. Ran the newsletters, portals, and the Platinum Safety build from Tokyo, living in the language I’d grown up studying.",
    "x": 327.5,
    "y": 277.7
  },
  {
    "id": "sac",
    "city": "Sacramento",
    "ja": "サクラメント",
    "region": "California",
    "when": "2026 to now",
    "tag": "Current base",
    "lat": 38.5816,
    "lon": -121.4944,
    "body": "Home base now. Open for freelance, portfolio rebuilt, and within reach of clients on both sides of the Pacific.",
    "x": 1271.5,
    "y": 232.1
  }
];

/** leg i runs from stop i to stop i + 1 */
export const legs: { km: number; d: string }[] = [
  {
    "km": 4312,
    "d": "M969.7,574.7L975.3,565.8L980.8,556.9L986.3,548L991.8,539L997.3,530.1L1002.7,521.1L1008.1,512.1L1013.5,503.1L1018.8,494L1024.2,485L1029.4,475.9L1034.7,466.8L1039.9,457.7L1045.1,448.6L1050.2,439.4L1055.3,430.3L1060.4,421.1L1065.5,411.9L1070.5,402.8L1075.5,393.6L1080.4,384.3L1085.3,375.1L1090.2,365.9L1095,356.6L1099.8,347.4L1104.6,338.1L1109.3,328.9L1114,319.6L1118.7,310.3L1123.3,301L1127.9,291.7L1132.4,282.4L1136.9,273.1L1141.4,263.7L1145.8,254.4L1150.2,245.1L1154.6,235.7L1158.9,226.4L1163.1,217L1167.4,207.7L1171.5,198.3L1175.7,189L1179.8,179.6L1183.8,170.3L1187.8,160.9L1191.8,151.6L1195.7,142.2L1199.6,132.9"
  },
  {
    "km": 7696,
    "d": "M1199.6,132.9L1181.6,133.2L1163.5,133.7L1145.3,134.3L1127.1,135.1L1108.9,135.9L1090.6,136.9L1072.3,138L1054,139.2L1035.6,140.5L1017.2,142L998.7,143.5L980.3,145.2L961.8,147L943.3,148.9L924.8,150.9L906.3,153L887.8,155.3L869.2,157.6L850.7,160.1L832.2,162.7L813.7,165.4L795.2,168.2L776.7,171.1L758.2,174.1L739.7,177.2L721.3,180.4L702.9,183.8L684.5,187.2L666.1,190.7L647.8,194.4L629.5,198.1L611.3,202L593.1,206L574.9,210L556.8,214.2L538.8,218.5L520.8,222.8L502.8,227.3L485,231.9L467.2,236.6L449.4,241.4L431.8,246.3L414.2,251.2L396.7,256.3L379.2,261.5L361.9,266.8L344.6,272.2L327.5,277.7"
  },
  {
    "km": 8289,
    "d": "M327.5,277.7L346.4,274.5L365.4,271.4L384.4,268.4L403.6,265.6L422.8,262.8L442.2,260.1L461.5,257.5L481,255L500.5,252.5L520.1,250.2L539.7,248L559.4,245.9L579.2,243.8L599,241.9L618.8,240L638.7,238.2L658.6,236.6L678.5,235L698.4,233.5L718.4,232.1L738.4,230.8L758.4,229.6L778.5,228.5L798.5,227.5L818.5,226.6L838.6,225.7L858.6,225L878.6,224.4L898.6,223.8L918.6,223.4L938.6,223L958.5,222.8L978.5,222.6L998.4,222.5L1018.2,222.6L1038,222.7L1057.8,222.9L1077.5,223.3L1097.2,223.7L1116.8,224.2L1136.4,224.9L1155.9,225.6L1175.4,226.4L1194.7,227.3L1214,228.4L1233.3,229.5L1252.4,230.7L1271.5,232.1"
  }
];
