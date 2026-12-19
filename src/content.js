// Everything you'd change for a real restaurant is in this file.
export const CREDIT = "David Samson";
export const WHATSAPP = `https://wa.me/254103893982?text=${encodeURIComponent("Hi David, I saw your burger website and I'd like one for my business.")}`;

// bg is the colour of the light behind each layer
export const LAYERS = [
  { id: "bun-top", name: "Top bun", text: "A soft milk bun, brushed with butter and toasted on the cut side. The sesame goes on before it bakes.", bg: "#8a4a12" },
  { id: "lettuce", name: "Lettuce", text: "Frilly green leaf, rinsed in iced water so it stays crisp next to hot beef.", bg: "#2f6420" },
  { id: "tomato", name: "Tomato", text: "Three thick slices, salted for ten minutes before they go in.", bg: "#9a1a14" },
  { id: "cheese", name: "Cheese", text: "Mature cheddar, laid on while the beef is still in the pan. The corners melt over the edge on purpose.", bg: "#a35c04" },
  { id: "patty", name: "Beef", text: "Six ounces of chuck and brisket, ground each morning and cooked medium unless you ask for something else.", bg: "#6e2410" },
  { id: "bun-bottom", name: "Bottom bun", text: "Cut thicker than the top, because it has to hold everything else up.", bg: "#84511c" },
];
export const HERO_BG = "#8f1a10", BOX_BG = "#7a2a12";

export const MENU = [
  { group: "Burgers", items: [
    ["The box", "A Sixfold and an iced coffee, packed to go", "Kshs 2,350"],
    ["The Sixfold", "Beef, cheddar, tomato, lettuce, milk bun", "Kshs 1,800"],
    ["Double Sixfold", "The same burger with a second patty and more cheddar", "Kshs 2,350"],
    ["Mushroom", "Roast portobello, cheddar, tomato, lettuce (vegetarian)", "Kshs 1,700"],
    ["Hot chicken", "Fried thigh, chilli butter, pickles, lettuce", "Kshs 1,950"],
  ] },
  { group: "Sides and drinks", items: [
    ["Fries", "Skin on, sea salt", "Kshs 650"],
    ["Onion rings", "Beer batter, burger sauce", "Kshs 750"],
    ["Iced coffee", "Two shots, cold milk, whipped cream and caramel", "Kshs 750"],
    ["Lemonade", "Made here, not too sweet", "Kshs 500"],
    ["Vanilla shake", "Thick enough for a spoon", "Kshs 900"],
  ] },
];

// 0 is Sunday. Times are opening and closing hours on the 24-hour clock.
export const HOURS = { 0: [12, 20], 1: null, 2: [12, 21], 3: [12, 21], 4: [12, 21], 5: [12, 23], 6: [12, 23] };
export const HOURS_TEXT = [["Monday", "Closed"], ["Tuesday to Thursday", "12 pm to 9 pm"], ["Friday and Saturday", "12 pm to 11 pm"], ["Sunday", "12 pm to 8 pm"]];
