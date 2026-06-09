import React, { useRef, useEffect } from 'react';
import { MessageSquare, Send } from 'lucide-react';

interface ChatMessage {
  username: string;
  message: string;
  created_at: string;
}

interface SidebarChatProps {
  username: string;
  activeUsers: string[];
  chatMessages: ChatMessage[];
  chatInput: string;
  setChatInput: (val: string) => void;
  onSendMessage: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const SidebarChat: React.FC<SidebarChatProps> = ({
  username,
  activeUsers,
  chatMessages,
  chatInput,
  setChatInput,
  onSendMessage,
  onClose,
}) => {
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  return (
    <div className="hud-sidebar-chat">
      <div className="chat-header">
        <h6 className="m-0 fw-bold d-flex align-items-center gap-2">
          <MessageSquare size={16} />
          <span>Live Collaboration</span>
        </h6>
        <button type="button" className="btn-close btn-close-sm" onClick={onClose} />
      </div>

      <div className="px-3 py-2 bg-light border-bottom">
        <small className="text-muted fw-bold text-uppercase d-block mb-1" style={{ fontSize: '9px' }}>
          Connected Users
        </small>
        <div className="d-flex flex-wrap gap-1">
          {activeUsers.map((user) => (
            <span key={user} className="badge bg-secondary font-monospace" style={{ fontSize: '10px' }}>
              {user === username ? `${user} (You)` : user}
            </span>
          ))}
        </div>
      </div>

      <div className="chat-messages">
        {chatMessages.length === 0 ? (
          <div className="text-center text-muted my-auto small">
            No messages yet. Send one to start collaborating!
          </div>
        ) : (
          chatMessages.map((msg, i) => (
            <div key={i} className={`msg-bubble ${msg.username === username ? 'self' : ''}`}>
              <small
                className="d-block text-muted font-monospace mb-1"
                style={{
                  fontSize: '9px',
                  color: msg.username === username ? '#cbd5e1' : '#64748b',
                }}
              >
                {msg.username}
              </small>
              <span style={{ fontSize: '13px' }}>{msg.message}</span>
            </div>
          ))
        )}
        <div ref={chatEndRef} />
      </div>

      <form onSubmit={onSendMessage} className="chat-input-area d-flex gap-2">
        <input
          type="text"
          className="chat-input"
          placeholder="Send message..."
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
        />
        <button type="submit" className="btn btn-dark btn-sm px-3">
          <Send size={14} />
        </button>
      </form>
    </div>
  );
};

export default SidebarChat;
