export const chapters = [
  { name: "The visitor", place: "The workroom", time: "00:12", art: "desk" },
  { name: "A voice in the static", place: "The workbench", time: "00:14", art: "receiver" },
  { name: "Across the gap", place: "The open window", time: "00:17", art: "sill" },
  { name: "The way home", place: "The rooftops", time: "00:20", art: "sill" },
];

export const intro = [
  "North Lane runs on household lights. One above each back step, one where the roof drops away. You know them by heart. You fitted most of them.",
  "Tonight the lane goes dark all at once. Your packed boxes settle into shadow. Then something small and wet hits the window.",
];

export const objects = [
  {
    name: "Check the cat's collar",
    done: "Moth's collar",
    note: "The cat shakes rain onto the last clean box. He has a nick in one ear and a brass tag rubbed smooth. Under the mud, you find two words: MOTH / EDDA.",
    follow: "You know Edda’s window. It’s the one with the blind that never quite closes, just across the lane.",
    icon: "cat",
    x: 62,
    y: 66,
    sound: "cat",
  },
  {
    name: "Switch on the backup",
    done: "Backup running",
    note: "The backup cell wakes one instrument at a time. A green line unrolls across the receiver. From the speaker come two quick bursts of static, then a voice too faint to make out.",
    follow: "The cell can run the radio and a handful of marker lights. You used to test that circuit every winter. This will be its first real night.",
    icon: "power",
    x: 20,
    y: 61,
    sound: "power",
  },
  {
    name: "Read the bench card",
    done: "Lamp signals",
    note: "The signal card is still taped to the bench. You drew it with Edda after the year she lost most of her sight. She could still make out the glow of the markers through her window.",
    follow: "“One quick light here, one long one on the far side, then a quick one at my window,” she’d said. “That way I can see when he’s coming.”",
    icon: "note",
    x: 81,
    y: 82,
    sound: "paper",
  },
];

export const radioBeats = [
  {
    speaker: "Edda · Receiver",
    body: "“You still there? I thought you’d put all this in boxes by now. Moth bolted at the thunder. I’ve been sitting by the window with his bowl in my lap.”",
    button: "Tell Edda that Moth is here",
  },
  {
    speaker: "Edda · Receiver",
    body: "For a moment all you can hear is her breathing. Then the bowl touches down. “Oh, thank you. Listen. The awning on the low side came down. He’d usually cross that way.”",
    button: "Ask about another way across",
  },
  {
    speaker: "Edda · Receiver",
    body: "“There’s the old plank, above the awning. He knows it. If the markers work, I can open up and meet him at this end.” A pause. “I’ll let you go when I’ve got him.”",
    button: "Open the workroom window",
  },
];

export const crossing = [
  "Moth follows your hand to the sill. In the dark the roofs look like one continuous sheet. When you lean out, you can see where the awning fell. There’s nothing beneath the plank now.",
  "The lane’s backup wiring ends at the old patch plate beside the window. You can send current around the broken branch and into the three roof markers.",
];

export const pulseNames = ["Sill", "Plank", "Edda’s window"];
export const pulseBeats = [
  "Behind you the boxes are marked for the morning van. Moth tests the sill with one paw. You put your thumb on the lamp key.",
  "The first light finds him. He drops onto the tiles and goes low, paws spread wide. At the gap he stops and looks back.",
  "The plank shines just long enough. He makes the crossing in three quick steps, then vanishes behind the chimney. The last marker is right under Edda’s window.",
];

export const ending = [
  "The last light comes up on one white braid and two hands. Moth puts his front paws on Edda’s cardigan. She draws him inside, leaving the window open.",
  "The receiver clicks. “I’ve got him. Go get some sleep.” You hear the bowl scrape across her table. Then she adds, “Will the next person know how to use those lights?”",
  "You peel the signal card off the bench. In the morning you’ll leave it taped to the window, at just the height of a person looking out.",
];
