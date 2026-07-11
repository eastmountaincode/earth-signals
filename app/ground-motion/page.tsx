import { EarthScopeStream } from "../components/EarthScopeStream";
import { SourcePage } from "../components/SourcePage";

export default function GroundMotionPage() {
  return (
    <SourcePage name="Ground motion" sourceHref="https://www.usgs.gov/programs/earthquake-hazards">
      <EarthScopeStream
        channel="IU.ANMO.10.HHZ"
        matchPattern="FDSN:IU_ANMO_10_H_H_Z/MSEED"
      />
    </SourcePage>
  );
}
