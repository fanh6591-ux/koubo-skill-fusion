import React from "react";
import { Composition, registerRoot } from "remotion";
import { S3, S3_DUR } from "./S3";
import { S6, S6_DUR } from "./S6";
import { S7, S7_DUR } from "./S7";

const Root: React.FC = () => (
  <>
    <Composition id="S3" component={S3} width={1080} height={1440} fps={30} durationInFrames={S3_DUR} />
    <Composition id="S6" component={S6} width={1080} height={1440} fps={30} durationInFrames={S6_DUR} />
    <Composition id="S7" component={S7} width={1080} height={1440} fps={30} durationInFrames={S7_DUR} />
  </>
);
registerRoot(Root);
