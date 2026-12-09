import { Composition } from "remotion";
import { FRAMES_TOTAL, VideoRipiera } from "./Video";
import { FRAMES_TOTAL_T1, Trabajo1 } from "./Trabajo1";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="ripiera"
        component={VideoRipiera}
        durationInFrames={FRAMES_TOTAL}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="trabajo1"
        component={Trabajo1}
        durationInFrames={FRAMES_TOTAL_T1}
        fps={30}
        width={1080}
        height={1920}
      />
    </>
  );
};
