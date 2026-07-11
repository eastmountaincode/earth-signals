interface UnavailableSourceProps {
  message: string;
}

export function UnavailableSource({ message }: UnavailableSourceProps) {
  return (
    <>
      <div className="trace-frame">
        <div className="empty-trace">{message}</div>
      </div>
      <div className="trace-footer">
        <span className="status">not connected</span>
      </div>
    </>
  );
}
