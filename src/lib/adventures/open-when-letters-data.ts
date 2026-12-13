import type { OpenWhenLettersContent } from "@/lib/adventures/types";

/***
 * TEMPORARY DEVELOPMENT CONTENT.
 *
 * These open-when prompts and letter messages are samples only.
 * They do not describe real letters or promises. Replace them with
 * your own envelopes before the chapter is opened to guests.
 */
export const OPEN_WHEN_LETTERS_CONTENT: OpenWhenLettersContent = {
  eyebrow: "a desk, five sealed letters, one quiet promise",
  title: "Open-When Letters",
  intro:
    "A small wooden station, candlelight on cream paper, and five envelopes sealed with wax. We wrote them for the moments you would not have me beside you to say out loud.",
  invitation:
    "Open one for the moment it names. Read it slowly. These letters are yours to keep, and yours to reread whenever that moment comes around again.",
  startLabel: "Begin",
  label: "Open-When Letters",
  openedLabel: "opened",
  unopenedLabel: "sealed",
  flapOpenLabel: "Open the envelope",
  flapClosedLabel: "Sealed",
  heading: "A letter for you",
  closeLabel: "Close letter",
  returnLabel: "Return to the envelopes",
  replayLabel: "Seal all the letters and begin again",
  isSampleContent: true,
  envelopes: [
    {
      id: "ow-sample-miss-me",
      theme: "Open when you miss me.",
      heading: "Open when you miss me.",
      body: `I know the shape of this silence. It is the kind that comes with a cup of tea gone cold and a quiet room that used to hold two voices.

If you are reading this, I am not there the way you wanted me to be. So let me tell you what I would say if I were: I miss you too. I miss the way you laugh at nothing. I miss your hand finding mine without asking. I miss being the reason your day got a little softer.

Keep this envelope near. Open it when the distance feels too wide. It does not make me there, but it does remind you that I am holding you in my thoughts, exactly where you are.`,
      isSample: true,
    },
    {
      id: "ow-sample-smile",
      theme: "Open when you need a smile.",
      heading: "Open when you need a smile.",
      body: `You do not have to earn a smile today. You do not have to fix anything first. You do not have to be brave, or tidy, or ready.

I am sending this one with a ridiculous amount of hope, because you have a way of making ordinary things feel like small miracles. The kettle whistling. A shoe left by the door. Your hair when you have not checked the mirror. I love these things because they are yours.

If you need a smile, here is one: somewhere in the world, at this very moment, I am remembering the day your laugh made me feel like the luckiest person in it. That is still true. It is still me.`,
      isSample: true,
    },
    {
      id: "ow-sample-feel-low",
      theme: "Open when you feel low.",
      heading: "Open when you feel low.",
      body: `I am not going to tell you to cheer up. Some days are low on purpose, and they are allowed to be. Some days the sky inside you goes grey, and that does not make you less lovely. It just makes you human, which is more than enough for me.

When this feeling comes, I want you to remember two things. First, you have already survived every hard day that led to this one. Second, you do not have to carry it alone, even when it feels that way. I am keeping a place for you in my thoughts, and I am proud of you for getting through today.

Rest if you need to. Breathe if you can. Come back to this letter whenever you need a steady place to land.`,
      isSample: true,
    },
    {
      id: "ow-sample-courage",
      theme: "Open when you need a little courage.",
      heading: "Open when you need a little courage.",
      body: `Courage does not always look brave from the outside. Sometimes it is just a hand on the doorknob. Sometimes it is a breath you take before a hard conversation. Sometimes it is getting dressed when everything in you wants to stay under the blanket.

Whatever you are facing right now, I am not asking you to be fearless. I am asking you to take the next small step. Just one. The rest can wait. You have done hard things before, and you have done them with a heart that is stronger than it lets on.

I will be cheering for you from wherever I am. And when you come out the other side, I will still be here, just as glad to hear about it as I was to imagine it.`,
      isSample: true,
    },
    {
      id: "ow-sample-remember-us",
      theme: "Open when you want to remember us.",
      heading: "Open when you want to remember us.",
      body: `If you are reading this, you are in one of those moments when memory feels like a warm room you can step back into.

Remember us as we were: not perfect, not polished, just real. Remember the little things that never made it onto any grand stage. The way you looked when you thought no one was watching. The things we said that were not clever, only true. The ordinary afternoons that felt like the whole world.

Remember that what we had was not a story written for anyone else. It was ours, in our own messy, tender, stubborn way. And if you need to remember it again tomorrow, or next month, or years from now, this letter is here to say: I remember too. I will always remember.`,
      isSample: true,
    },
  ],
};
