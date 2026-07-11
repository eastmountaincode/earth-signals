import { EarthScopeStream } from "../components/EarthScopeStream";
import { SourcePage } from "../components/SourcePage";

export default function EarthScopePage() {
  return (
    <SourcePage name="EarthScope" sourceHref="https://rtserve.earthscope.org/">
      <EarthScopeStream
        channel="CO.BIRD.00.HHZ"
        matchPattern="FDSN:CO_BIRD_00_H_H_Z/MSEED"
      />
    </SourcePage>
  );
}
