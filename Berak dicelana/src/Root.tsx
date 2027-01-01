import React from "react";
import { Composition } from "remotion";
import { ClassroomReel } from "./classroom/ClassroomReel";
import { TOTAL, FPS, WIDTH, HEIGHT } from "./classroom/story";

export const Root: React.FC = () => (
  <Composition
    id="ClassroomReel"
    component={ClassroomReel}
    durationInFrames={TOTAL}
    fps={FPS}
    width={WIDTH}
    height={HEIGHT}
  />
);
