import generated from "@/config/heyalex.generated.json";

/* Text over the live skyline. Name and place come from the résumé data in
   src/index.html. The tagline drops the original's trailing "Toronto." here:
   the clock pill and the location chip just below already say it. */
export const skylineConfig = {
  name: generated.resume.name,
  tagline: "AI tools, Apple apps, hardware.",
  place: generated.resume.place,
};
