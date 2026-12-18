export const BOOTH_ID = "dj-setup-booth";

export type GearSeed = {
  customModelId: string;
  title: string;
  creator: string;
  year: number | null;
  format: string;
  edition: string;
  tags: string[];
  notes: string;
};

/** Owned hardware seeded once, on the first boot of an empty shelf. */
export const GEAR_SEED: GearSeed[] = [
  {
    customModelId: "pioneer-djm-600",
    title: "Pioneer DJM-600",
    creator: "Pioneer",
    year: 1998,
    format: "4-Channel Club DJ Mixer",
    edition: "DJ Setup",
    tags: ["DJ Setup"],
    notes: "Classic silver 4-channel club mixer with built-in beat effects and BPM sampler.",
  },
  {
    customModelId: "roland-tt-99",
    title: "Roland 909",
    creator: "Roland",
    year: 2016,
    format: "Direct-Drive DJ Turntable",
    edition: "DJ Setup",
    tags: ["DJ Setup"],
    notes: "Limited-edition 909 Celebration direct-drive DJ turntable with TR-909 styling and slipmat. Isaac owns two of these.",
  },
  {
    customModelId: "klipsch-promedia-heritage-21",
    title: "Klipsch ProMedia Heritage 2.1",
    creator: "Klipsch",
    year: 2022,
    format: "2.1 Powered Heritage Speaker System",
    edition: "DJ Setup",
    tags: ["DJ Setup"],
    notes: "Mid-century Klipsch Heritage 2.1 system in Black Ash finish, with Tractrix horn satellites and 8-inch subwoofer.",
  },
  {
    customModelId: BOOTH_ID,
    title: "DJ Setup (Full Booth)",
    creator: "Pioneer, Roland, Klipsch",
    year: null,
    format: "Full Booth",
    edition: "DJ Setup",
    tags: ["DJ Setup"],
    notes:
      "Isaac's bedroom listening room: two Roland 909 turntables and a Pioneer DJM-600 on the walnut desk, Klipsch satellites on the floating shelves, the sub underneath, and the rest of the room in the round.",
  },
  {
    customModelId: "pioneer-ddj-sb3",
    title: "Pioneer DJ DDJ-SB3-N",
    creator: "Pioneer DJ",
    year: 2018,
    format: "2-Channel Serato DJ Controller",
    edition: "DJ Setup",
    tags: ["DJ Setup"],
    notes: "Limited edition black and brushed gold Pioneer DJ DDJ-SB3-N. It rests on the plaid duvet in the listening room.",
  },
  {
    customModelId: "korg-esx-1",
    title: "Korg Electribe SX (ESX-1)",
    creator: "Korg",
    year: 2003,
    format: "Valve Force Music Production Sampler (Red)",
    edition: "Audio Devices",
    tags: ["Audio Devices"],
    notes: "Iconic red Korg ESX-1 groovebox with twin Valve Force vacuum tubes, 16-step sequencer, and ribbon controller.",
  },
  {
    customModelId: "marantz-dv4400",
    title: "Marantz DV4400",
    creator: "Marantz",
    year: 2003,
    format: "Hi-Fi DVD / CD Player",
    edition: "Audio Devices",
    tags: ["Audio Devices"],
    notes: "Slimline Marantz DV4400 DVD and CD transport with brushed aluminum front fascia and VFD display.",
  },
  {
    customModelId: "marantz-pm6006",
    title: "Marantz PM6006",
    creator: "Marantz",
    year: 2016,
    format: "Integrated Stereo Amplifier",
    edition: "Audio Devices",
    tags: ["Audio Devices"],
    notes: "Symmetrical Marantz PM6006 hi-fi integrated amplifier with toroidal transformer, built-in DAC, and phono stage.",
  },
  {
    customModelId: "stanton-m203",
    title: "Stanton M.203",
    creator: "Stanton",
    year: 2010,
    format: "2-Channel Battle DJ Mixer",
    edition: "Audio Devices",
    tags: ["Audio Devices"],
    notes: "Compact rugged 2-channel Stanton M.203 DJ mixer with 3-band EQ per channel and replaceable crossfader.",
  },
  {
    customModelId: "sony-wh1000xm4",
    title: "Sony WH-1000XM4",
    creator: "Sony",
    year: 2020,
    format: "Wireless Noise-Canceling Headphones",
    edition: "Audio Devices",
    tags: ["Audio Devices"],
    notes: "Matte black Sony WH-1000XM4 over-ear headphones with signature copper accents and plush earpads.",
  },
];
