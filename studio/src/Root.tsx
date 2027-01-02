import React from "react";
import { Composition } from "remotion";
import { Test } from "./test/Test";
import { MorganShort, MORGAN_FRAMES } from "./videos/morgan/Film";
import { BallShort, BALL_FRAMES } from "./videos/ball/Film";
import { PattersonShort, PATTERSON_FRAMES } from "./videos/patterson/Film";
import { AndersonShort, ANDERSON_FRAMES } from "./videos/anderson/Film";
import { MatzeligerShort, MATZELIGER_FRAMES } from "./videos/matzeliger/Film";
import { DialogTest, DIALOGTEST_FRAMES } from "./videos/dialogtest/Film";
import { DrewShort, DREW_FRAMES } from "./videos/drew/Film";
import { PlateTest, PLATETEST_FRAMES } from "./videos/platetest/Film";
import { StyleLab, STYLELAB_FRAMES } from "./videos/stylelab/Film";
import { CochraneLayer, COCHRANE_FRAMES } from "./videos/cochrane/Film";
import { OtisLayer, OTIS_FRAMES } from "./videos/otis/Film";
import { BenedictusLayer, BENEDICTUS_FRAMES } from "./videos/benedictus/Film";
import { ShawLayer, SHAW_FRAMES } from "./videos/shaw/Film";
import { WouldLayer, WOULD_FRAMES } from "./videos/wouldhave/Film";
import { PlimLayer, PLIM_FRAMES } from "./videos/plimsoll/Film";
import { ForssLayer, FORSS_FRAMES } from "./videos/forssmann/Film";
import { StappLayer, STAPP_FRAMES } from "./videos/stapp/Film";
import { LightsLayer, LIGHTS_FRAMES } from "./videos/lights/Film";
import { SnowLayer, SNOW_FRAMES } from "./videos/snow/Film";
import { NoradLayer, NORAD_FRAMES } from "./videos/norad/Film";
import { NyeLayer, NYE_FRAMES } from "./videos/nyeball/Film";
import { JupLayer, JUP_FRAMES } from "./videos/jupiter/Film";
import { TrenchLayer, TR_FRAMES } from "./videos/trench/Film";
export const Root: React.FC = () => (<>
  <Composition id="Test" component={Test} durationInFrames={90} fps={30} width={1080} height={1920} />
  <Composition id="MorganShort" component={MorganShort} durationInFrames={MORGAN_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="BallShort" component={BallShort} durationInFrames={BALL_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="PattersonShort" component={PattersonShort} durationInFrames={PATTERSON_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="AndersonShort" component={AndersonShort} durationInFrames={ANDERSON_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="MatzeligerShort" component={MatzeligerShort} durationInFrames={MATZELIGER_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="DialogTest" component={DialogTest} durationInFrames={DIALOGTEST_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="DrewShort" component={DrewShort} durationInFrames={DREW_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="PlateTest" component={PlateTest} durationInFrames={PLATETEST_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="StyleLab" component={StyleLab} durationInFrames={STYLELAB_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="CochraneLayer" component={CochraneLayer} durationInFrames={COCHRANE_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="OtisLayer" component={OtisLayer} durationInFrames={OTIS_FRAMES} fps={30} width={1440} height={2560} />
  <Composition id="BenedictusLayer" component={BenedictusLayer} durationInFrames={BENEDICTUS_FRAMES} fps={30} width={1440} height={2560} />
  <Composition id="ShawLayer" component={ShawLayer} durationInFrames={SHAW_FRAMES} fps={30} width={1440} height={2560} />
  <Composition id="WouldLayer" component={WouldLayer} durationInFrames={WOULD_FRAMES} fps={30} width={1440} height={2560} />
  <Composition id="PlimLayer" component={PlimLayer} durationInFrames={PLIM_FRAMES} fps={30} width={1440} height={2560} />
  <Composition id="ForssLayer" component={ForssLayer} durationInFrames={FORSS_FRAMES} fps={30} width={1440} height={2560} />
  <Composition id="SnowLayer" component={SnowLayer} durationInFrames={SNOW_FRAMES} fps={30} width={1440} height={2560} />
  <Composition id="NoradLayer" component={NoradLayer} durationInFrames={NORAD_FRAMES} fps={30} width={1440} height={2560} />
  <Composition id="LightsLayer" component={LightsLayer} durationInFrames={LIGHTS_FRAMES} fps={30} width={1440} height={2560} />
  <Composition id="StappLayer" component={StappLayer} durationInFrames={STAPP_FRAMES} fps={30} width={1440} height={2560} />
  <Composition id="NyeLayer" component={NyeLayer} durationInFrames={NYE_FRAMES} fps={30} width={1440} height={2560} />
  <Composition id="JupLayer" component={JupLayer} durationInFrames={JUP_FRAMES} fps={30} width={1440} height={2560} />
  <Composition id="TrenchLayer" component={TrenchLayer} durationInFrames={TR_FRAMES} fps={30} width={1440} height={2560} />
</>);
