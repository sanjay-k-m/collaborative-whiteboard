import React from 'react';

interface PeerCursor {
  username: string;
  x: number;
  y: number;
}

interface PeerCursorsProps {
  cursors: Map<string, PeerCursor>;
}

export const PeerCursors: React.FC<PeerCursorsProps> = ({ cursors }) => {
  return (
    <>
      {Array.from(cursors.values()).map((cursor) => (
        <div
          key={cursor.username}
          className="peer-cursor"
          style={{ left: cursor.x, top: cursor.y }}
        >
          <svg className="cursor-arrow" width="16" height="16" viewBox="0 0 24 24">
            <path d="M4.5 3v15.25l3.84-3.83 2.13 5.08 2.59-1.08-2.12-5.08h5.31L4.5 3z" />
          </svg>
          <div className="cursor-label">{cursor.username}</div>
        </div>
      ))}
    </>
  );
};
export default PeerCursors;
