/* A picture for each project: public/images/projects/<id>.webp, 1200 by 750,
   described here. The link-preview cards in public/images/og/ are drawn from
   the same files: run `npm run projects:og` after changing one. */
const alt: Record<string, string> = {
  "no-context":
    "The four No Context Mac apps: the 429 dashboard, 507's dam, 410's town of projects, and 406's pixel cat on a shelf",
  "429": "The 429 dashboard, with how much is left of each AI tool's limits. The numbers are examples",
  "507": "507 showing a disk as the lake behind a dam, and the day it will be full. The numbers are examples",
  "410": "410 as a town at night: a building for each project, with a green window for each day that's backed up",
  "406": "A black pixel cat on a shelf, next to boxes for the apps that belong to the day. Two others lie on the floor",
  "300": "300 with a note typed in, and the chess game it became on a pixel board",
  kept: "Kept answering a question about a business's opening hours, with the document it found the answer in",
  conduit: "Conduit, a black 3D-printed desk box with a touchscreen and three metal buttons",
  architect: "An ASCII drawing of a code window being scanned, with two problems marked in red",
  pagecraft: "The Pagecraft Studio home page: Websites for the businesses on your street",
  mono: "Mono, a timer with thin white numbers on black, paused at 24:58",
  "aether-weather": "Aether showing minus 8 degrees and few clouds, in white on black",
  "exif-dashboard": "EXIF Dashboard Pro, with charts of the cameras and lenses used in a set of photos",
};

export const projectImage = (id: string) =>
  id in alt ? { image: `/images/projects/${id}.webp`, imageAlt: alt[id] } : {};

/** The card a shared link shows. */
export const ogCard = (id: string) => ({
  url: `/images/og/${id}.png`,
  width: 1200,
  height: 630,
});
