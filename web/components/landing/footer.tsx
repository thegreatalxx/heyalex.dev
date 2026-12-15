import dynamic from "next/dynamic";

const FooterScene = dynamic(() =>
  import("@/components/landing/footer-scene").then((mod) => mod.FooterScene),
);

export function Footer() {
  return <FooterScene />;
}
