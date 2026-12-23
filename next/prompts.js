// Out of Context. People answer LINES and TAPES with scraps of what somebody already wrote, so each one has to make almost anything funny.
// LINES also work as ready-made questions for anyone who gets stuck when the answer comes first.
export const LINES = [
  "The worst thing to hear from your pilot",
  "A bad thing to yell at a wedding",
  "The last thing you want to hear from a dentist",
  "What did the parrot learn to say?",
  "What did {n} whisper to the statue?",
  "What does {n} say in their sleep?",
  "{n}'s first word was",
  "The baby just texted you this",
  "What does {n}'s new tattoo say?",
  "What's written on {n}'s birthday cake?",
  "What's on the sign over the toilet?",
  "What's the wifi password?",
  "A terrible name for a boat",
  "A terrible name for a baby",
  "The new ride at the theme park is called",
  "{n} just opened a restaurant called",
  "The school play this year is called",
  "{n}'s X-ray came back. What's in there?",
  "Security stopped {n} at the airport over this",
  "The museum just paid a million dollars for this",
  "What did {n} ask for this year?",
  "What is {n} not allowed to bring back to the library?",
  "The real reason {n} was late",
  "The coach told {n} to stop doing this",
  "A bad thing to say on a first date",
  "What's the robot's only sentence?",
  "What did the choir sing by mistake?",
  "{n}'s superhero name is",
  "What's carved on the castle wall?",
  "The new neighbor's first words to you",
  "A terrible name for a perfume",
  "What did {n} shout on the roller coaster?",
  "The worst thing to hear from inside a closet",
];
export const TAPES = ["Tomorrow's headline:","The vet wrote down:","{n}'s life story, short version:","The voicemail just said:","The movie nobody asked for:","{n}'s excuse for being late:","The oldest cave painting shows:","The weather tomorrow:","The worst birthday card ever says:","The fortune cookie said:"];
// tears a line in two just before a joining word, so two halves from different people still make a sentence
const JOIN = /^(.{2,}?)\s((?:at|in|on|by|because|while|with|without|that|from|for|under|into|onto|over|during|after|before|and|but|when|who|inside|behind|through|until)\b.{2,})$/i;
export const tear = (text) => { const m = text.match(JOIN); return m && !/[.?!]\s/.test(text) && !/\b(was|were|is|are|all|out|put|come|who's|back|just|walked|got)$/i.test(m[1]) && m[1].replace(/[^\p{L}]/gu, "").length > 3 && m[1].length < 34 && m[2].length < 38 ? [m[1].replace(/[.,;:]+$/, ""), m[2]] : null; };
