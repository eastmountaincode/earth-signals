import { SourcePage } from "../components/SourcePage";
import { UnavailableSource } from "../components/UnavailableSource";

export default function DasPage() {
  return (
    <SourcePage name="DAS" sourceHref="https://www.earthscope.org/">
      <UnavailableSource message="No unrestricted continuous distributed acoustic sensing endpoint has been found." />
    </SourcePage>
  );
}
