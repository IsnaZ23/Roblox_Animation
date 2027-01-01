// Main Remotion 3D composition for "Tragedi Bangku Belakang" (9:16, 1080x1920, 30 fps)
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { World, ROOM_BG } from "./world";
import { Director, FLASH_FRAMES } from "./story";

const SceneInner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const dir = useMemo(() => {
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    scene.fog = new THREE.Fog(ROOM_BG, 42, 140);
    return new Director(new World());
  }, [gl, scene]);
  dir.update(f, camera as THREE.PerspectiveCamera);
  return <primitive object={dir.w.root} dispose={null} />;
};

export const ClassroomReel: React.FC = () => {
  const f = useCurrentFrame();
  let flash = 0;
  for (const ff of FLASH_FRAMES) {
    if (f >= ff && f < ff + 3) {
      flash = Math.max(flash, [0.55, 0.3, 0.12][f - ff]);
    }
  }
  return (
    <AbsoluteFill style={{ background: ROOM_BG }}>
      <ThreeCanvas
        width={1080}
        height={1920}
        shadows
        gl={{ antialias: true, preserveDrawingBuffer: true }}
        camera={{ fov: 50, near: 0.2, far: 400 }}
      >
        <SceneInner />
      </ThreeCanvas>
      {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
    </AbsoluteFill>
  );
};
