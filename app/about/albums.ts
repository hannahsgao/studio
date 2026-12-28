// Each print sits in its album's own coordinate space. Scale the whole group
// together so the overlap and the handwritten margins survive small screens.
type Print = [
  file: string, description: string,
  x: number, y: number, width: number, height: number, angle: number, layer: number,
  cropY?: number,
];
type Album = { width: number; height: number; prints: Print[] };

export const albums = {
  sponsorship: {
    width: 398, height: 178,
    prints: [
      ["S19", "on the TreeHacks stage", 136, 4, 126, 164, -1.5, 3],
      ["S05", "looking out at the auditorium", 10, 46, 154, 110, -8, 2],
      ["S06", "the TreeHacks ’26 marquee", 239, 40, 149, 113, 8, 1],
    ],
  },
  poke: {
    width: 150, height: 235,
    prints: [["P01", "drawing on the whiteboard at Poke", 11, 5, 128, 222, -3, 1]],
  },
  branding: {
    width: 468, height: 266,
    prints: [
      ["treehacks-25-site", "Hoover Tower on the TreeHacks ’25 homepage", 98, 9, 198, 117, -2, 4],
      ["treehacks-25-mountains", "hand-drawn mountains and binary digits", 36, 122, 130, 130, -5, 5],
      ["treehacks-25-rings", "tree rings and circuits drawn for TreeHacks", 160, 124, 132, 132, 3, 6],
      ["B03", "our photo booth strip with the illustrated tower", 376, 36, 76, 210, 7, 7],
      ["B36", "a robot wearing our TreeHacks tote", 293, 101, 84, 156, 4, 3, 44],
      ["B01", "TreeHacks valentines", 12, 31, 110, 128, -9, 1],
      ["B11", "the TreeHacks ’25 installation", 270, 25, 136, 105, 5, 2],
    ],
  },
  art: {
    width: 379, height: 198,
    prints: [
      ["genesis-640", "Genesis", 131, 4, 128, 188, -1.6, 3],
      ["blame-640", "Knife, Point", 11, 33, 147, 147, -8, 1],
      ["anubis-dream-640", "Anubis Dream", 236, 24, 130, 161, 8, 2],
    ],
  },
  hiking: {
    width: 381, height: 178,
    prints: [
      ["H06", "by the ocean", 134, 3, 126, 164, 1, 3],
      ["H04", "last light at camp", 10, 40, 151, 119, -8, 1],
      ["H30", "a break on the trail", 241, 23, 128, 143, 9, 2, 72],
    ],
  },
  sketchbook: {
    width: 257, height: 126,
    prints: [
      ["tre-cime", "pencil studies of Tre Cime and the surrounding mountains", 65, 33, 127, 81.41, -1.8, 3],
      ["yosemite", "three views of Ostrander Lake in Yosemite", 10, 9, 68, 106, -10, 1],
      ["boston", "a pen sketch of a spire in Boston", 179, 7, 68, 109, 10, 2],
    ],
  },
  guitar: {
    width: 446, height: 136,
    prints: [
      ["G01", "practicing on my Ibanez", 9, 30, 131, 91, -9, 1],
      ["G03", "live music night", 110, 9, 129, 98, -3, 3],
      ["G05", "a July jam", 217, 9, 127, 98, 3.5, 4],
      ["G14", "view from the keys", 311, 28, 126, 92, 9, 2],
    ],
  },
} satisfies Record<string, Album>;

export type AlbumName = keyof typeof albums;
