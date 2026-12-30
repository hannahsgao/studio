export type Reel = {
  id: string;
  file: string;
  name: string;
  caption: string;
  webp?: boolean;
  framing?: "portrait" | "story";
  gridName?: string;
  link?: { to: "tiktok" | "interview" | "artgram"; phrase?: string };
};

// IDs are stable so a shared reel link survives changes to the running order.
export const reels: Reel[] = [
  { id: "on-call", file: "mural-reel", name: "on call café mural", caption: "mural in Stanford Old Union" },
  {
    id: "never-stop-creating", file: "studio-short", name: "art tiktok", caption: "just make things", webp: true,
    link: { to: "tiktok" },
  },
  {
    id: "treehacks", file: "cut-treehacks", name: "treehacks",
    caption: "from sketching stickers to interviewing sam altman",
    link: { phrase: "interviewing sam altman", to: "interview" },
  },
  {
    id: "atlas", file: "artgram-reel", name: "artgram", caption: "ngram search and a time-traveling atlas for art", framing: "portrait",
    link: { to: "artgram" },
  },
  { id: "hoover", file: "tower-reel", name: "voxelized hoover tower", gridName: "hoover tower", caption: "modeling hoover tower one voxel at a time" },
  { id: "rhythm", file: "reel-rhythm", name: "multiplexed led rhythm game", gridName: "rhythm game", caption: "four buttons, 64 lights and a lot of soldering", webp: true },
  { id: "keys", file: "cut-keyboard", name: "mechanical keyboards", gridName: "keyboards", caption: "evangelion (nk creams) + cat (akko rosewood) kbs", framing: "portrait" },
  { id: "switch", file: "box-story", name: "a very stubborn box", gridName: "stubborn box", caption: "engr40m" },
  { id: "on-stage", file: "cut-live", name: "music", caption: "with friends!" },
  { id: "guitar", file: "cut-guitar", name: "playing god", caption: "polyphia cover", framing: "story" },
  { id: "acoustic", file: "cut-acoustic", name: "ingydar", caption: "adrianne lenker cover", framing: "portrait" },
  { id: "dolomites", file: "cut-outdoors", name: "touching grass", caption: "wow nature is awesome guys" },
];

export const videoPath = (reel: Reel) => `/reels/${reel.file}.mp4`;
export const posterPath = (reel: Reel) => `/reels/${reel.file}.${reel.webp ? "webp" : "jpg"}`;
