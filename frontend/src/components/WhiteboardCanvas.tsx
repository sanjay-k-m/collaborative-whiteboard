import React, { useEffect, useRef, useState } from 'react';
import { fabric } from 'fabric';
import { useKeycloak } from '../KeycloakContext';
import { useUndoRedo } from '../hooks/useUndoRedo';
import { MessageSquare, Users, LogOut } from 'lucide-react';
import jsPDF from 'jspdf';

import Toolbar from './Toolbar';
import SidebarChat from './SidebarChat';
import PeerCursors from './PeerCursors';

interface ChatMessage {
  username: string;
  message: string;
  created_at: string;
}

interface PeerCursor {
  username: string;
  x: number;
  y: number;
}


export default function WhiteboardCanvas() {
  const { username, logout } = useKeycloak();
  const [boardId, setBoardId] = useState<string>('');
  const [joined, setJoined] = useState(false);
  const [inputBoardId, setInputBoardId] = useState('');
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fabricCanvasRef = useRef<fabric.Canvas | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const syncTimeoutRef = useRef<number | null>(null);
  
  const { 
    saveState, 
    initHistory, 
    undo, 
    redo, 
    canUndo, 
    canRedo, 
    isOperatingRef 
  } = useUndoRedo();

  const [boardName, setBoardName] = useState('My Whiteboard');
  const [activeTool, setActiveTool] = useState<'select' | 'draw'>('draw');
  const [brushColor, setBrushColor] = useState('#0f172a');
  const [brushSize, setBrushSize] = useState(4);
  const [activeUsers, setActiveUsers] = useState<string[]>([]);
  const [peerCursors, setPeerCursors] = useState<Map<string, PeerCursor>>(new Map());

  
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteStatus, setInviteStatus] = useState<string | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
  const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:5000';

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('session');
    if (id) {
      setBoardId(id);
      setJoined(true);
    } else {
      setInputBoardId(Math.random().toString(36).substring(2, 11));
    }
  }, []);

  const handleLeaveRoom = () => {
    if (wsRef.current) {
      wsRef.current.close();
    }
    fabricCanvasRef.current = null;
    setBoardId('');
    setJoined(false);
    setPeerCursors(new Map());
    setChatMessages([]);
    setActiveUsers([]);
    setIsChatOpen(false);
    setShowInviteModal(false);
    window.history.replaceState({}, '', window.location.pathname);
    setInputBoardId(Math.random().toString(36).substring(2, 11));
  };

  useEffect(() => {
    if (!boardId) return;

    const canvas = new fabric.Canvas(canvasRef.current, {
      width: window.innerWidth,
      height: window.innerHeight,
      isDrawingMode: true,
      backgroundColor: '#ffffff'
    });

    fabricCanvasRef.current = canvas;
    canvas.freeDrawingBrush.color = brushColor;
    canvas.freeDrawingBrush.width = brushSize;

    fetch(`${API_URL}/api/whiteboards/${boardId}`)
      .then(res => res.json())
      .then(data => {
        setBoardName(data.name);
        if (data.canvas_state && data.canvas_state.objects && data.canvas_state.objects.length > 0) {
          isOperatingRef.current = true;
          canvas.loadFromJSON(data.canvas_state, () => {
            canvas.renderAll();
            isOperatingRef.current = false;
            initHistory(canvas);
            
          });
        } else {
          initHistory(canvas);
        }
      })
      .catch(err => console.error('Failed to load board details:', err));

    fetch(`${API_URL}/api/whiteboards/${boardId}/chat`)
      .then(res => res.json())
      .then(data => {
        setChatMessages(data);
      })
      .catch(err => console.error('Failed to load chat history:', err));

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      sendWsMessage('join', { username });
    };

    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      const { type, username: sender, payload } = message;

      if (type === 'join') {
        setActiveUsers(payload.activeUsers || []);
      } else if (type === 'draw') {
        if (payload.event === 'added') {
          isOperatingRef.current = true;
          fabric.util.enlivenObjects([payload.object], (enlivened: any[]) => {
            enlivened.forEach(obj => {
              obj.id = payload.objectId;
              const exists = canvas.getObjects().some((o: any) => o.id === payload.objectId);
              if (!exists) {
                canvas.add(obj);
                canvas.renderAll();

              }
            });
            isOperatingRef.current = false;
          }, 'fabric');
        } else if (payload.event === 'modified') {
          isOperatingRef.current = true;
          const target = canvas.getObjects().find((o: any) => o.id === payload.objectId);
          if (target) {
            target.set(payload.object);
            target.setCoords();
            canvas.renderAll();
          }
          isOperatingRef.current = false;
        } else if (payload.event === 'clear') {
          isOperatingRef.current = true;
          canvas.clear();
          canvas.backgroundColor = '#ffffff';
          canvas.renderAll();
          initHistory(canvas);
          isOperatingRef.current = false;
        }
      } else if (type === 'cursor') {
        if (payload.action === 'leave') {
          setPeerCursors(prev => {
            const next = new Map(prev);
            next.delete(sender);
            return next;
          });
        } else {
          setPeerCursors(prev => {
            const next = new Map(prev);
            next.set(sender, { username: sender, x: payload.x, y: payload.y });
            return next;
          });
        }
      } else if (type === 'chat') {
        setChatMessages(prev => [...prev, {
          username: sender,
          message: payload.message,
          created_at: payload.created_at
        }]);
      }
    };

    const handleObjectAdded = (e: fabric.IEvent) => {
      if (isOperatingRef.current || !e.target) return;
      const target = e.target as any;

      if (!target.id) {
        target.id = Math.random().toString(36).substring(7);
      }

      saveState(canvas);
      queueAutosave();

      sendWsMessage('draw', {
        event: 'added',
        objectId: target.id,
        object: target.toJSON()
      });


    };

    const handleObjectModified = (e: fabric.IEvent) => {
      if (isOperatingRef.current || !e.target) return;
      const target = e.target as any;

      saveState(canvas);
      queueAutosave();

      sendWsMessage('draw', {
        event: 'modified',
        objectId: target.id,
        object: target.toJSON()
      });

    };

    canvas.on('object:added', handleObjectAdded);
    canvas.on('object:modified', handleObjectModified);

    let lastCursorSend = 0;
    const handleMouseMove = (options: fabric.IEvent) => {
      const pointer = canvas.getPointer(options.e);
      const now = Date.now();
      if (now - lastCursorSend > 80) {
        lastCursorSend = now;
        sendWsMessage('cursor', { x: pointer.x, y: pointer.y });
      }
    };

    canvas.on('mouse:move', handleMouseMove);

    const handleResize = () => {
      canvas.setWidth(window.innerWidth);
      canvas.setHeight(window.innerHeight);
      canvas.renderAll();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      canvas.off('object:added', handleObjectAdded);
      canvas.off('object:modified', handleObjectModified);
      canvas.off('mouse:move', handleMouseMove);
      canvas.dispose();
      ws.close();
      if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
    };
  }, [boardId]);

  useEffect(() => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;

    if (activeTool === 'draw') {
      canvas.isDrawingMode = true;
      canvas.freeDrawingBrush.color = brushColor;
      canvas.freeDrawingBrush.width = brushSize;
    } else {
      canvas.isDrawingMode = false;
    }
  }, [activeTool, brushColor, brushSize]);

  const sendWsMessage = (type: string, payload: any) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type,
        whiteboardId: boardId,
        username,
        payload
      }));
    }
  };

  const queueAutosave = () => {
    if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
    syncTimeoutRef.current = window.setTimeout(() => {
      const canvas = fabricCanvasRef.current;
      if (canvas) {
        sendWsMessage('sync_canvas', canvas.toJSON());
      }
    }, 2000);
  };



  const handleToolChange = (tool: 'select' | 'draw') => {
    setActiveTool(tool);
  };

  const handleClearBoard = () => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;

    if (window.confirm('Are you sure you want to clear the entire whiteboard?')) {
      canvas.clear();
      canvas.backgroundColor = '#ffffff';
      canvas.renderAll();
      
      saveState(canvas);
      sendWsMessage('draw', { event: 'clear' });
      sendWsMessage('sync_canvas', canvas.toJSON());
    }
  };

  const handleUndo = () => {
    const canvas = fabricCanvasRef.current;
    if (canvas && canUndo) {
      undo(canvas, (state) => {
        sendWsMessage('draw', { event: 'modified', object: state });
        sendWsMessage('sync_canvas', state);
      });
    }
  };

  const handleRedo = () => {
    const canvas = fabricCanvasRef.current;
    if (canvas && canRedo) {
      redo(canvas, (state) => {
        sendWsMessage('draw', { event: 'modified', object: state });
        sendWsMessage('sync_canvas', state);
      });
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !fabricCanvasRef.current) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      fabric.Image.fromURL(dataUrl, (img) => {
        img.scaleToWidth(300);
        img.set({
          left: 150,
          top: 150,
          cornerColor: '#0f172a',
          cornerStrokeColor: '#ffffff',
          cornerStyle: 'rect',
          transparentCorners: false,
          cornerSize: 8
        });

        const objId = Math.random().toString(36).substring(7);
        (img as any).id = objId;

        const canvas = fabricCanvasRef.current!;
        canvas.add(img);
        canvas.setActiveObject(img);
        canvas.isDrawingMode = false;
        setActiveTool('select');
        canvas.renderAll();

        saveState(canvas);
        queueAutosave();

        sendWsMessage('draw', {
          event: 'added',
          objectId: objId,
          object: img.toJSON()
        });

      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSendChatMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    sendWsMessage('chat', { message: chatInput });
    setChatInput('');
  };

  const handleExportPNG = () => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;

    canvas.discardActiveObject();
    canvas.renderAll();

    const dataUrl = canvas.toDataURL({ format: 'png', multiplier: 2 });
    const link = document.createElement('a');
    link.download = `whiteboard-${boardId}.png`;
    link.href = dataUrl;
    link.click();
  };

  const handleExportPDF = () => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;

    canvas.discardActiveObject();
    canvas.renderAll();

    const dataUrl = canvas.toDataURL({ format: 'png', multiplier: 1.5 });
    
    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'px',
      format: [canvas.width || 800, canvas.height || 600]
    });

    pdf.addImage(dataUrl, 'PNG', 0, 0, canvas.width || 800, canvas.height || 600);
    pdf.save(`whiteboard-${boardId}.pdf`);
  };

  const startRecording = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    recordedChunksRef.current = [];
    const stream = (canvas as any).captureStream(30);
    
    let options = { mimeType: 'video/webm;codecs=vp9' };
    if (!MediaRecorder.isTypeSupported(options.mimeType)) {
      options = { mimeType: 'video/webm;codecs=vp8' };
    }
    if (!MediaRecorder.isTypeSupported(options.mimeType)) {
      options = { mimeType: 'video/webm' };
    }

    try {
      const recorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `whiteboard-playback-${boardId}.webm`;
        a.click();
        URL.revokeObjectURL(url);
      };

      recorder.start(1000);
      setIsRecording(true);
    } catch (err) {
      console.error('Failed to start MediaRecorder:', err);
      alert('Video recording is not supported in this browser environment.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  return (
    <div className="whiteboard-container">
      {!joined && (
        <div className="position-absolute top-0 start-0 w-100 h-100 bg-light d-flex align-items-center justify-content-center" style={{ zIndex: 2000 }}>
          <div className="card border-dark p-4 text-center bg-white" style={{ maxWidth: '400px', width: '90%', borderWidth: '2px', boxShadow: '4px 4px 0px 0px #0f172a' }}>
            <h3 className="fw-bold mb-1 text-dark">Collaborative Whiteboard</h3>
            <p className="text-muted small mb-4">Welcome back, <span className="font-monospace fw-semibold">{username}</span></p>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              if (!inputBoardId.trim()) return;
              const id = inputBoardId.trim();
              setBoardId(id);
              setJoined(true);
              window.history.replaceState({}, '', `?session=${id}`);
            }}>
              <div className="mb-3 text-start">
                <label className="form-label small fw-bold text-uppercase text-muted">Session / Room Code</label>
                <input 
                  type="text" 
                  className="form-control border-dark font-monospace text-center py-2 fw-semibold"
                  placeholder="Enter room ID..."
                  value={inputBoardId}
                  onChange={(e) => setInputBoardId(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn btn-dark w-100 fw-bold py-2">
                Enter Workspace
              </button>
            </form>
            
            <hr className="my-4 border-secondary" />
            <button 
              type="button" 
              className="btn btn-outline-danger w-100 fw-bold py-2 btn-sm"
              onClick={logout}
            >
              Sign Out
            </button>
          </div>
        </div>
      )}

      {joined && (
        <>
          <div className="hud-header">
            <div className="hud-card d-flex align-items-center gap-3 bg-white">
              <div>
                <h5 className="m-0 text-dark fw-bold">{boardName}</h5>
                <small className="text-muted">Room: <span className="font-monospace fw-semibold">{boardId}</span></small>
              </div>
              <div className="badge bg-dark rounded-pill d-flex align-items-center gap-1 py-2 px-3 pe-auto">
                <Users size={14} />
                <span>{activeUsers.length} Online</span>
              </div>
            </div>

            <div className="d-flex gap-2 pe-auto">
              <button 
                type="button"
                className="btn btn-outline-dark fw-semibold d-flex align-items-center gap-2"
                onClick={() => setIsChatOpen(!isChatOpen)}
              >
                <MessageSquare size={16} />
                <span>Chat</span>
              </button>
              <button 
                type="button"
                className="btn btn-dark fw-semibold d-flex align-items-center gap-2"
                onClick={handleLeaveRoom}
              >
                <LogOut size={16} />
                <span>Leave Room</span>
              </button>
            </div>
          </div>

          <PeerCursors cursors={peerCursors} />

          <Toolbar
            activeTool={activeTool}
            setActiveTool={handleToolChange}
            brushColor={brushColor}
            setBrushColor={setBrushColor}
            brushSize={brushSize}
            setBrushSize={setBrushSize}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onImageUpload={handleImageUpload}
            onExportPNG={handleExportPNG}
            onExportPDF={handleExportPDF}
            onClear={handleClearBoard}
          />

          {isChatOpen && (
            <SidebarChat
              username={username}
              activeUsers={activeUsers}
              chatMessages={chatMessages}
              chatInput={chatInput}
              setChatInput={setChatInput}
              onSendMessage={handleSendChatMessage}
              onClose={() => setIsChatOpen(false)}
            />
          )}


        </>
      )}

      <div className="canvas-wrapper">
        <canvas ref={canvasRef} id="canvas" />
      </div>
    </div>
  );
}
