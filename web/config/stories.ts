/* /stories: short, true stories about things that broke. Only what happened,
   and each one ends on the fact. No morals. */
export interface Story {
  id: string;
  title: string;
  projectId: string;
  when: string;
  body: string[];
}

export const storiesConfig = {
  title: "Build stories",
  description: "Short, true stories about things that broke while Alex was building, and what fixed them.",
  intro: "Things that broke while I was building, and what fixed them.",
  stories: [
    {
      id: "every-tab-was-dead",
      title: "Every test passed while every tab was dead",
      projectId: "507",
      when: "Dec 2026",
      body: [
        "507 has a test that clicks through the whole app and checks the disk after every step. It passed. Then I used the app myself, and the tabs at the top didn't react. They looked completely fine.",
        "I thought it was one page. It was every page that scrolls. macOS had stretched the scroll view up under the title bar, where you can't see it, and it swallowed every click meant for the tabs.",
        "The test missed it because it pressed the buttons through accessibility, which reaches a button even with something on top of it. A person can't do that. Now it sends real mouse clicks.",
      ],
    },
    {
      id: "82-milliseconds",
      title: "Everything took 80 milliseconds",
      projectId: "410",
      when: "Dec 2026",
      body: [
        "410 backs up projects by running other programs, mostly git. Every command took about 80 milliseconds, even the ones that did almost nothing.",
        "The commands were fine. I was waiting for them with Swift's waitUntilExit, which only checks now and then if a program is done, so a finished command just sat there.",
        "Now a terminationHandler tells 410 the moment a program ends. Same command: 82 milliseconds before, 9 after.",
      ],
    },
    {
      id: "the-next-wrong-app",
      title: "The cat kept finding the next wrong app",
      projectId: "406",
      when: "Dec 2026",
      body: [
        "You can tell the cat in 406 to lock you to one app. Open something else, and it sends that away. Hiding an app is easy, so I thought this part was done.",
        "But when you hide the app in front, macOS picks what comes up next, and that could be another app you weren't allowed in.",
        "Now the cat brings the right one up first, then hides the wrong one.",
      ],
    },
    {
      id: "twenty-failures",
      title: "The first twenty failures",
      projectId: "conduit",
      when: "Oct 2026",
      body: [
        "Conduit is a desk box for talking to my AI agents. You hold a button, you speak, and an agent does the thing. That's an ESP32, a relay on another computer, speech to text, Claude and a screen, and any of them can fail.",
        "I did more than 50 test runs, and about 20 of them failed early: the screen, the wiring, the software. I reworked every layer until it ran more than 30 times clean.",
        "It still misses sometimes. When it does, it says so: \"Didn't catch that. Hold the button and speak.\"",
      ],
    },
  ] satisfies Story[],
};
