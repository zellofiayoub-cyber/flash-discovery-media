import React from "react";
import { Composition } from "remotion";
import { Test } from "./test/Test";
import { MorganShort, MORGAN_FRAMES } from "./videos/morgan/Film";
import { BallShort, BALL_FRAMES } from "./videos/ball/Film";
export const Root: React.FC = () => (<>
  <Composition id="Test" component={Test} durationInFrames={90} fps={30} width={1080} height={1920} />
  <Composition id="MorganShort" component={MorganShort} durationInFrames={MORGAN_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="BallShort" component={BallShort} durationInFrames={BALL_FRAMES} fps={30} width={1080} height={1920} />
</>);
