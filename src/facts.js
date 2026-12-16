// Fact or Fib: real, surprising facts with one word missing. Everyone writes a
// fake to fill the blank, then hunts for the real one. Only well-documented
// facts belong here; when in doubt, leave it out. `fakes` are ready-made lies
// for bots and for small rooms.
export const FACTS = [
  {text: "A group of flamingos is called a _____.", answer: "flamboyance", fakes: ["fluffle", "blush", "pinkery", "stand"]},
  {text: "A group of crows is called a _____.", answer: "murder", fakes: ["gossip", "caw-cus", "shadow", "racket"]},
  {text: "A group of owls is called a _____.", answer: "parliament", fakes: ["library", "hoot", "wisdom", "council"]},
  {text: "A group of hedgehogs is called a _____.", answer: "prickle", fakes: ["pincushion", "huddle", "spike", "snuffle"]},
  {text: "A group of ravens can be called a _____.", answer: "conspiracy", fakes: ["mystery", "cloak", "riddle", "rumor"]},
  {text: "Wombat poop is shaped like _____.", answer: "cubes", fakes: ["stars", "hearts", "spirals", "triangles"]},
  {text: "Octopuses have _____ hearts.", answer: "three", fakes: ["eight", "two", "five", "no"]},
  {text: "On Venus, a day is longer than a _____.", answer: "year", fakes: ["week", "century", "month", "lifetime"]},
  {text: "Bananas are technically _____.", answer: "berries", fakes: ["herbs", "vegetables", "nuts", "grasses"]},
  {text: "Sea otters hold _____ while they sleep so they don't drift apart.", answer: "hands", fakes: ["seaweed", "rocks", "their breath", "tails"]},
  {text: "The national animal of Scotland is the _____.", answer: "unicorn", fakes: ["dragon", "kilted cat", "highland cow", "Loch Ness monster"]},
  {text: "A shrimp's heart is in its _____.", answer: "head", fakes: ["tail", "shell", "legs", "antennae"]},
  {text: "Butterflies taste with their _____.", answer: "feet", fakes: ["wings", "antennae", "eyes", "noses"]},
  {text: "A baby kangaroo is called a _____.", answer: "joey", fakes: ["kippy", "pouchling", "roo-let", "bouncer"]},
  {text: "A baby puffin is called a _____.", answer: "puffling", fakes: ["puffball", "pufflet", "chickpuff", "muffin"]},
  {text: "The dot over a lowercase i is called a _____.", answer: "tittle", fakes: ["jot", "speck", "dotlet", "pip"]},
  {text: "The plastic tip of a shoelace is called an _____.", answer: "aglet", fakes: ["eyelet", "ender", "lacelet", "ferrule"]},
  {text: "The # symbol is officially called an _____.", answer: "octothorpe", fakes: ["octagram", "hashline", "gridmark", "ampersand"]},
  {text: "An ostrich's eye is bigger than its _____.", answer: "brain", fakes: ["beak", "heart", "egg", "stomach"]},
  {text: "Cats can't taste _____.", answer: "sweetness", fakes: ["salt", "spice", "sourness", "water"]},
  {text: "Peanuts aren't nuts. They're _____.", answer: "legumes", fakes: ["seeds", "roots", "fungi", "berries"]},
  {text: "A jiffy is an actual unit of _____.", answer: "time", fakes: ["distance", "weight", "speed", "sound"]},
  {text: "Scots has more than 400 words for _____.", answer: "snow", fakes: ["rain", "sheep", "fog", "mud"]},
  {text: "Play-Doh was first made to clean _____.", answer: "wallpaper", fakes: ["windows", "shoes", "teeth", "chimneys"]},
  {text: "The inventor of the Pringles can was buried in a _____.", answer: "Pringles can", fakes: ["potato sack", "chip bag", "cookie tin", "lunchbox"]},
  {text: "There are more possible games of chess than _____ in the observable universe.", answer: "atoms", fakes: ["stars", "planets", "grains of sand", "galaxies"]},
  {text: "The longest case of hiccups lasted _____ years.", answer: "68", fakes: ["12", "25", "40", "7"]},
  {text: "Hummingbirds can't _____.", answer: "walk", fakes: ["sing", "swim", "fly backward", "sleep"]},
  {text: "Crows can remember human _____.", answer: "faces", fakes: ["names", "voices", "birthdays", "cars"]},
  {text: "Goats have _____ pupils.", answer: "rectangular", fakes: ["triangular", "star-shaped", "heart-shaped", "square"]},
  {text: "Under their white fur, polar bears have _____ skin.", answer: "black", fakes: ["pink", "blue", "striped", "white"]},
  {text: "Google was first called _____.", answer: "BackRub", fakes: ["SearchPal", "Googolplex", "WebWorm", "FindIt"]},
  {text: "A blue whale's tongue can weigh as much as an _____.", answer: "elephant", fakes: ["airplane", "ice cream truck", "orca", "anchor"]},
  {text: "Rabbits can't _____.", answer: "throw up", fakes: ["sneeze", "swim", "jump backward", "see color"]},
  {text: "In Switzerland, it's illegal to own just one _____.", answer: "guinea pig", fakes: ["goldfish", "cow", "cuckoo clock", "parrot"]},
  {text: "Cap'n Crunch's full name is Horatio Magellan _____.", answer: "Crunch", fakes: ["Crispwell", "Munch", "Seaworthy", "Flakes"]},
  {text: "The shortest war in history lasted about _____ minutes.", answer: "38", fakes: ["5", "90", "12", "61"]},
  {text: "Dolphins call each other by _____.", answer: "name", fakes: ["clicking", "color", "smell", "splashing"]},
  {text: "Sharks have been around longer than _____.", answer: "trees", fakes: ["dinosaurs", "fish", "the moon", "coral"]},
  {text: "The first thing ever scanned with a barcode was a pack of _____.", answer: "gum", fakes: ["batteries", "cigarettes", "cookies", "socks"]},
  {text: "Before alarm clocks, people paid _____ to tap on their windows.", answer: "knocker-uppers", fakes: ["window ticklers", "dawn rappers", "rooster men", "wake-wardens"]},
  {text: "Ketchup was once sold as _____.", answer: "medicine", fakes: ["paint", "perfume", "hair dye", "glue"]},
  {text: "A garden snail has thousands of tiny _____.", answer: "teeth", fakes: ["eyes", "legs", "hearts", "shells"]},
  {text: "The designer of the modern Frisbee had his ashes made into _____.", answer: "Frisbees", fakes: ["a statue", "fireworks", "a trophy", "golf balls"]},
  {text: "Lobster was once thought of as food for _____.", answer: "prisoners", fakes: ["kings", "cats", "sailors only", "pigs"]},
  {text: "Mr. Potato Head was the first toy ever advertised on _____.", answer: "TV", fakes: ["radio", "a billboard", "a cereal box", "a blimp"]},
  {text: "The word \"nerd\" first appeared in a book by _____.", answer: "Dr. Seuss", fakes: ["Roald Dahl", "Mark Twain", "Shakespeare", "Lewis Carroll"]},
  {text: "M&M's were first made for _____.", answer: "soldiers", fakes: ["astronauts", "dentists", "movie theaters", "babies"]},
  {text: "Tomatoes are related to a poisonous plant called _____.", answer: "nightshade", fakes: ["hemlock", "foxglove", "poison ivy", "deathcap"]},
  {text: "The Eiffel Tower grows about 15 centimeters taller in _____.", answer: "summer", fakes: ["winter", "the rain", "a storm", "spring"]},
  {text: "A cloud can weigh more than a million _____.", answer: "pounds", fakes: ["raindrops", "feathers", "sheep", "tons"]},
  {text: "The moon has _____.", answer: "moonquakes", fakes: ["moon-rainbows", "moon-tides", "lunar thunder", "moon-volcanoes"]},
  {text: "Sloths can hold their breath longer than _____.", answer: "dolphins", fakes: ["whales", "penguins", "sea turtles", "seals"]},
  {text: "Cows have best _____ and get stressed when apart.", answer: "friends", fakes: ["blankets", "songs", "fields", "brushes"]},
  {text: "Pineapples take about two _____ to grow.", answer: "years", fakes: ["months", "weeks", "decades", "summers"]}
];

// Loose match so "a Pringles can" and "pringles can" count as the same answer.
export const sameAnswer = (a, b) => norm(a) === norm(b);
function norm(s) {
  return String(s).toLowerCase().replace(/^(the|a|an)\s+/, "").replace(/[^a-z0-9]/g, "");
}
