import { notFound } from "next/navigation";

import { PlayStage } from "@/components/demos/play-stage";
import { PLAY_TITLES } from "@/constants/play";
import type { PlayName } from "@/constants/play";
import { createPageMetadata } from "@/seo/metadata";

export const dynamic = "force-static";
export const dynamicParams = false;

const isName = (name: string): name is PlayName => name in PLAY_TITLES;

export const generateStaticParams = () =>
  Object.keys(PLAY_TITLES).map((name) => ({ name }));

export const generateMetadata = async (props: {
  params: Promise<{ name: string }>;
}) => {
  const { name } = await props.params;
  if (!isName(name)) {
    notFound();
  }
  return createPageMetadata({
    description: `Play the ${PLAY_TITLES[name]} input full screen.`,
    noIndex: true,
    path: `/play/${name}`,
    title: `Play ${PLAY_TITLES[name]}`,
  });
};

const PlayPage = async (props: { params: Promise<{ name: string }> }) => {
  const { name } = await props.params;
  if (!isName(name)) {
    notFound();
  }
  return <PlayStage name={name} />;
};

export default PlayPage;
