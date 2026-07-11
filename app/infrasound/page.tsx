import { SourcePage } from "../components/SourcePage";
import { UnavailableSource } from "../components/UnavailableSource";

export default function InfrasoundPage() {
  return (
    <SourcePage name="Infrasound" sourceHref="https://raspberryshake.org/">
      <UnavailableSource message="Raspberry Boom provides 100 Hz pressure waveforms, but an unrestricted public raw stream has not been selected." />
    </SourcePage>
  );
}
