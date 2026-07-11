import { SourcePage } from "../components/SourcePage";

export default function HydrophonePage() {
  return (
    <SourcePage
      name="Hydrophone"
      sourceHref="https://www.mbari.org/project/soundscape-listening-room/"
    >
      <div className="audio-stage">
        <audio controls preload="none" src="https://shoutcast.mbari.org/pacific-soundscape">
          The hydrophone stream cannot be played in this browser.
        </audio>
      </div>
      <div className="trace-footer">
        <span className="status">MBARI deep-sea audio</span>
        <span>approximately 20 minutes delayed</span>
      </div>
    </SourcePage>
  );
}
