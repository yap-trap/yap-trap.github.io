// Out of Context. People answer LINES and TAPES with scraps of what somebody already wrote, so each one is a plain situation that almost any answer fits. The family's own questions are used first; these only fill in.
// LINES also work as ready-made questions for anyone who gets stuck when the answer comes first.
export const LINES = [
  "The worst thing to hear from your pilot",
  "Your dentist looks in your mouth and says ___.",
  "A bad thing to yell at a wedding",
  "{n}'s party ended early. Why?",
  "The worst thing to say to a cop",
  "What does {n} say in their sleep?",
  "What does {n}'s new tattoo say?",
  "What does it say on {n}'s birthday cake?",
  "{n}'s new wifi password:",
  "A bad name for a boat",
  "They named the baby ___.",
  "{n} opened a restaurant. What's it called?",
  "{n} got pulled over. Why?",
  "Why did {n} get stopped at the airport?",
  "What did {n} look up last night?",
  "What did {n} get fired for?",
  "What's in {n}'s bag right now?",
  "What did {n} write on the bathroom wall?",
  "What did the neighbors complain about?",
  "What was {n} crying about?",
  "What did {n} bring to the party?",
  "What did {n} steal from the hotel?",
  "What's that smell?",
  "What did they find under {n}'s bed?",
  "What ruined the wedding?",
  "What did {n} yell out the car window?",
  "Why did {n} get sent to the principal's office?",
  "{n} sold the car for this:",
  "{n} sent the soup back. Why?",
  "What's {n} hiding in the garage?",
  "What did {n} say to the waiter?",
  "What did {n} ask Santa for?",
  "What did {n} hear through the wall?",
];
export const TAPES = ["Breaking news:", "{n}'s excuse for being late:", "{n} left a voicemail:", "{n} in the group chat:", "What {n} told the police:", "The sign on {n}'s front door:", "{n}'s report card says:", "{n} left a bad review:", "{n}'s wedding toast:", "What {n} said to the doctor:"];
// tears a line in two just before a joining word, so two halves from different people still make a sentence
const JOIN = /^(.{2,}?)\s((?:at|in|on|by|because|while|with|without|that|from|for|under|into|onto|over|during|after|before|and|but|when|who|inside|behind|through|until)\b.{2,})$/i;
export const tear = (text) => { const m = text.match(JOIN); return m && !/[.?!]\s/.test(text) && !/\b(was|were|is|are|all|out|put|come|who's|back|just|walked|got)$/i.test(m[1]) && m[1].replace(/[^\p{L}]/gu, "").length > 3 && m[1].length < 34 && m[2].length < 38 ? [m[1].replace(/[.,;:]+$/, ""), m[2]] : null; };
