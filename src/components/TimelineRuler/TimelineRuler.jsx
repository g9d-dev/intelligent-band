import './TimelineRuler.css';

export default function TimelineRuler({ bars, beatsPerBar, pxPerBeat, onSeek }) {
  const width = bars * beatsPerBar * pxPerBeat;
  const marks = Array.from({ length: Math.max(1, bars) }, (_, bar) => bar);

  return (
    <div
      className="ib-ruler"
      style={{ width }}
      onClick={event => {
        if (!onSeek) return;
        const rect = event.currentTarget.getBoundingClientRect();
        onSeek(Math.max(0, Math.round((event.clientX - rect.left) / pxPerBeat)));
      }}
    >
      {marks.map(bar => (
        <span
          key={bar}
          className="ib-ruler-bar"
          style={{ left: bar * beatsPerBar * pxPerBeat }}
        >
          {bar + 1}
        </span>
      ))}
    </div>
  );
}
