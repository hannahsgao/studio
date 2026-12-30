export type Favorite = {
  src: string;
  name: string;
  width: number;
  height: number;
  placement: [centerX: number, centerY: number, width: number, angle: number, layer: number];
  source?: { title: string; url: string; credit?: { text: string; url: string } };
};

// Each square uses 500 design units. Keep neighboring prints together when
// the four squares stack vertically on a phone.
export const sheets: Favorite[][] = [
  [
    {
      src: "/about/favorites/irises.webp", name: "irises",
      width: 450, height: 344, placement: [123, 94, 245, -3, 3],
      source: {
        title: "Vincent van Gogh · J. Paul Getty Museum",
        url: "https://www.getty.edu/art/collection/object/103JNH",
      },
    },
    {
      src: "/about/favorites/hozier.webp", name: "hozier",
      width: 368, height: 368, placement: [319, 82, 166, 5, 1],
      source: {
        title: "Hozier",
        url: "https://music.apple.com/us/album/hozier/923529751",
      },
    },
    {
      src: "/about/favorites/rae.webp", name: "rae klein",
      width: 398, height: 454, placement: [436, 81, 136, 3, 5],
      source: {
        title: "If You Love Me, You Will Be On Fire",
        url: "https://www.raeklein.com/paintings",
      },
    },
    {
      src: "/about/favorites/nirvana.webp", name: "nirvana",
      width: 285, height: 282, placement: [82, 245, 158, 4, 5],
      source: {
        title: "Incesticide",
        url: "https://music.apple.com/us/album/incesticide/1434917065",
      },
    },
    {
      src: "/about/favorites/radiohead.webp", name: "radiohead",
      width: 365, height: 365, placement: [249, 223, 185, -5, 6],
      source: {
        title: "The Bends",
        url: "https://music.apple.com/us/album/the-bends/1097862703",
      },
    },
    {
      src: "/about/favorites/thief.webp", name: "big thief",
      width: 285, height: 285, placement: [418, 236, 181, 4, 4],
      source: {
        title: "Dragon New Warm Mountain I Believe in You",
        url: "https://music.apple.com/us/album/dragon-new-warm-mountain-i-believe-in-you/1591284600",
      },
    },
    {
      src: "/about/favorites/haus.webp", name: "haus coffee",
      width: 250, height: 333, placement: [83, 397, 161, -3, 1],
    },
    {
      src: "/about/favorites/oleksii.webp", name: "oleksii shcherbak",
      width: 265, height: 333, placement: [250, 389, 179, 4, 5],
      source: {
        title: "Victims of Grenouille · Rukh Art Hub, p. 11",
        url: "https://www.rukharthub.com/wp-content/uploads/2024/04/Sherbak_Artshow_Catalog_web.pdf#page=6",
      },
    },
    {
      src: "/about/favorites/tyler.webp", name: "tyler childers",
      width: 285, height: 285, placement: [417, 409, 174, -4, 7],
      source: {
        title: "Purgatory",
        url: "https://music.apple.com/us/album/purgatory/1241483617",
      },
    },
  ],
  [
    {
      src: "/about/favorites/monet.webp", name: "impression, sunrise",
      width: 450, height: 349, placement: [143, 113, 288, 3, 3],
      source: {
        title: "Claude Monet",
        url: "https://commons.wikimedia.org/wiki/File:Monet_-_Impression,_Sunrise.jpg",
      },
    },
    {
      src: "/about/favorites/lana.webp", name: "lana del rey",
      width: 285, height: 285, placement: [391, 102, 208, -3, 2],
      source: {
        title: "Born to Die",
        url: "https://music.apple.com/us/album/born-to-die/1779781213",
      },
    },
    {
      src: "/about/favorites/bmth.webp", name: "bring me the horizon",
      width: 285, height: 285, placement: [82, 265, 171, 4, 4],
      source: {
        title: "Sempiternal",
        url: "https://music.apple.com/us/album/sempiternal/598282638",
      },
    },
    {
      src: "/about/favorites/roses.webp", name: "the roses behind memorial church",
      width: 250, height: 333, placement: [247, 276, 181, -3, 2],
    },
    {
      src: "/about/favorites/peep.webp", name: "lil peep",
      width: 368, height: 368, placement: [413, 244, 168, -5, 6],
      source: {
        title: "Gym Class",
        url: "https://music.apple.com/us/album/gym-class-single/1709756081",
      },
    },
    {
      src: "/about/favorites/adrianne.webp", name: "adrianne lenker",
      width: 285, height: 285, placement: [90, 415, 176, -3, 7],
      source: {
        title: "songs",
        url: "https://en.wikipedia.org/wiki/Songs_(Adrianne_Lenker_album)",
      },
    },
    {
      src: "/about/favorites/cigarettes.webp", name: "cigarettes after sex",
      width: 285, height: 285, placement: [255, 424, 156, 5, 5],
      source: {
        title: "Cigarettes After Sex",
        url: "https://music.apple.com/us/album/cigarettes-after-sex/1217977525",
      },
    },
    {
      src: "/about/favorites/eva01.avif", name: "Rei Ayanami · Neon Genesis Evangelion",
      width: 330, height: 475, placement: [410, 398, 147, 4, 4],
      source: {
        title: "Opening credits · 1995",
        url: "https://wiki.evageeks.org/File:OP_C016_rei.jpg",
      },
    },
  ],
  [
    {
      src: "/about/favorites/park.webp", name: "golden gate park",
      width: 338, height: 450, placement: [80, 92, 153, 3, 2],
    },
    {
      src: "/about/favorites/dipsea.webp", name: "dipsea trail",
      width: 450, height: 170, placement: [321, 66, 360, -4, 4],
      source: {
        title: "Stinson Beach from Dipsea Trail",
        url: "https://commons.wikimedia.org/wiki/File:Stinson_Beach_from_Dipsea_Trail_in_Mount_Tamalpais_State_Park.jpg",
        credit: { text: "Miguel Vieira · CC BY 2.0 · resized", url: "https://creativecommons.org/licenses/by/2.0/" },
      },
    },
    {
      src: "/about/favorites/noah.webp", name: "noah kahan",
      width: 285, height: 285, placement: [83, 232, 150, -5, 4],
      source: {
        title: "Stick Season",
        url: "https://music.apple.com/us/album/stick-season/1644777188",
      },
    },
    {
      src: "/about/favorites/sargent.webp", name: "john singer sargent",
      width: 379, height: 450, placement: [258, 242, 211, 2, 3],
      source: {
        title: "Carnation, Lily, Lily, Rose",
        url: "https://commons.wikimedia.org/wiki/File:Sargent_Carnation_Lily_Lily_Rose.jpg",
      },
    },
    {
      src: "/about/favorites/nighttapes.webp", name: "night tapes",
      width: 285, height: 285, placement: [432, 186, 138, 6, 5],
      source: {
        title: "portals//polarities",
        url: "https://music.apple.com/us/album/portals-polarities/1808825202",
      },
    },
    {
      src: "/about/favorites/jojo.avif", name: "jojo's bizarre adventure",
      width: 316, height: 447, placement: [430, 330, 134, -4, 6],
      source: {
        title: "Hirohiko Araki · Jolyne and Jotaro, Akamaru Jump, 2000",
        url: "https://jojowiki.com/File:JolyneJotaroPose.jpg",
      },
    },
    {
      src: "/about/favorites/studio.webp", name: "mcmurtry painting studio",
      width: 360, height: 480, placement: [81, 399, 153, 3, 5],
    },
    {
      src: "/about/favorites/boniver.webp", name: "bon iver",
      width: 285, height: 285, placement: [211, 430, 145, -5, 4],
      source: {
        title: "Bon Iver, Bon Iver",
        url: "https://music.apple.com/us/album/bon-iver-bon-iver/438685974",
      },
    },
    {
      src: "/about/favorites/polyphia.webp", name: "polyphia",
      width: 285, height: 285, placement: [337, 434, 130, 4, 6],
      source: {
        title: "Remember That You Will Die",
        url: "https://en.wikipedia.org/wiki/Remember_That_You_Will_Die",
      },
    },
    {
      src: "/about/favorites/suicideboys.webp", name: "$uicideboy$",
      width: 368, height: 368, placement: [445, 449, 111, 3, 5],
      source: {
        title: "Runnin' Thru the 7th with My Woadies",
        url: "https://music.apple.com/us/song/1549335930",
      },
    },
  ],
  [
    {
      src: "/about/favorites/rainbow.webp", name: "rainbow kitten surprise",
      width: 285, height: 285, placement: [86, 88, 180, -4, 4],
      source: {
        title: "How To: Friend, Love, Freefall",
        url: "https://music.apple.com/us/album/how-to-friend-love-freefall/1332144279",
      },
    },
    {
      src: "/about/favorites/klimt.webp", name: "death and life",
      width: 450, height: 396, placement: [255, 88, 211, 3, 3],
      source: {
        title: "Gustav Klimt",
        url: "https://commons.wikimedia.org/wiki/File:Gustav_Klimt_Tod_und_Leben.jpg",
      },
    },
    {
      src: "/about/favorites/deftones.webp", name: "deftones",
      width: 365, height: 365, placement: [420, 81, 166, 4, 5],
      source: {
        title: "Around the Fur",
        url: "https://music.apple.com/us/album/around-the-fur/1099843198",
      },
    },
    {
      src: "/about/favorites/denis.webp", name: "denis sarazhin",
      width: 495, height: 495, placement: [94, 257, 195, 3, 5],
      source: {
        title: "All in One Shirt · Arcadia Contemporary",
        url: "https://arcadiacontemporary.com/artists/47-denis-sarazhin/works/85-denis-sarazhin-all-in-one-shirt-2018/",
      },
    },
    {
      src: "/about/favorites/deathnote.avif", name: "L · Death Note",
      width: 364, height: 475, placement: [258, 249, 164, -4, 6],
      source: {
        title: "Madhouse · Thumb to lips",
        url: "https://aniyuki.com/l-lawliet-images/",
      },
    },
    {
      src: "/about/favorites/bakery.webp", name: "devil’s teeth breakfast sandwich",
      width: 360, height: 480, placement: [418, 235, 166, -3, 4],
    },
    {
      src: "/about/favorites/phantogram.webp", name: "phantogram",
      width: 285, height: 285, placement: [87, 423, 170, -3, 6],
      source: {
        title: "Voices",
        url: "https://music.apple.com/us/album/voices/1440858700",
      },
    },
    {
      src: "/about/favorites/slipknot.webp", name: "slipknot",
      width: 390, height: 390, placement: [255, 421, 174, 4, 7],
      source: {
        title: "Nero Forte · We Are Not Your Kind",
        url: "https://music.apple.com/us/song/1463706044",
      },
    },
    {
      src: "/about/favorites/rodin.webp", name: "rodin statue garden",
      width: 250, height: 333, placement: [423, 399, 158, 3, 6],
    },
  ],
];
