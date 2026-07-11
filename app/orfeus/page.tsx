import { OrfeusStream } from "../components/OrfeusStream";
import { SourcePage } from "../components/SourcePage";

export default function OrfeusPage() {
  return (
    <SourcePage name="ORFEUS" sourceHref="https://www.orfeus-eu.org/data/odc/realtime/">
      <OrfeusStream />
    </SourcePage>
  );
}
