import React from 'react';
import { 
  Square, 
  Circle, 
  Trash2, 
  Undo2, 
  Redo2, 
  Image as ImageIcon, 
  Download, 
  MousePointer2 
} from 'lucide-react';

interface ToolbarProps {
  activeTool: 'select' | 'draw';
  setActiveTool: (tool: 'select' | 'draw') => void;
  brushColor: string;
  setBrushColor: (color: string) => void;
  brushSize: number;
  setBrushSize: (size: number) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExportPNG: () => void;
  onExportPDF: () => void;
  onClear: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  activeTool,
  setActiveTool,
  brushColor,
  setBrushColor,
  brushSize,
  setBrushSize,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onImageUpload,
  onExportPNG,
  onExportPDF,
  onClear,
}) => {
  return (
    <div className="hud-toolbar">
      <button 
        type="button"
        className={`tool-btn ${activeTool === 'select' ? 'active' : ''}`}
        onClick={() => setActiveTool('select')}
        title="Select and Move objects"
      >
        <MousePointer2 size={20} />
      </button>

      <button 
        type="button"
        className={`tool-btn ${activeTool === 'draw' ? 'active' : ''}`}
        onClick={() => setActiveTool('draw')}
        title="Freehand Pencil Drawing"
      >
        <Square size={20} style={{ transform: 'rotate(45deg)', opacity: 0.1 }} className="position-absolute" />
        <Circle size={8} className="border border-dark bg-dark" />
      </button>

      <div className="toolbar-divider" />

      <div className="color-picker-hud">
        {['#0f172a', '#ef4444', '#10b981', '#f59e0b', '#3b82f6'].map((color) => (
          <div
            key={color}
            className={`color-swatch ${brushColor === color && activeTool === 'draw' ? 'active' : ''}`}
            style={{ backgroundColor: color }}
            onClick={() => {
              setBrushColor(color);
              setActiveTool('draw');
            }}
          />
        ))}
      </div>

      <div className="toolbar-divider" />

      <div className="d-flex gap-1 align-items-center">
        {[2, 4, 8].map((size) => (
          <button
            key={size}
            type="button"
            className={`btn btn-sm py-0 px-2 border-0 ${brushSize === size && activeTool === 'draw' ? 'bg-dark text-white' : 'text-muted'}`}
            style={{ fontSize: '11px', fontWeight: 'bold' }}
            onClick={() => {
              setBrushSize(size);
              setActiveTool('draw');
            }}
            title={`Brush thickness ${size}px`}
          >
            {size}px
          </button>
        ))}
      </div>

      <div className="toolbar-divider" />

      <button 
        type="button"
        className="tool-btn" 
        onClick={onUndo} 
        disabled={!canUndo}
        title="Undo last stroke"
      >
        <Undo2 size={18} />
      </button>

      <button 
        type="button"
        className="tool-btn" 
        onClick={onRedo} 
        disabled={!canRedo}
        title="Redo stroke"
      >
        <Redo2 size={18} />
      </button>

      <div className="toolbar-divider" />

      <label className="tool-btn m-0 cursor-pointer" title="Upload Image onto canvas">
        <ImageIcon size={20} />
        <input 
          type="file" 
          accept="image/*" 
          className="d-none" 
          onChange={onImageUpload} 
        />
      </label>

      <button type="button" className="tool-btn" onClick={onExportPNG} title="Save board as PNG Image">
        <Download size={18} />
      </button>

      <button type="button" className="tool-btn" onClick={onExportPDF} title="Save board as PDF Document">
        <span className="small fw-bold" style={{ fontSize: '10px' }}>PDF</span>
      </button>

      <button 
        type="button"
        className="tool-btn text-danger" 
        onClick={onClear} 
        title="Reset board state"
      >
        <Trash2 size={18} />
      </button>
    </div>
  );
};

export default Toolbar;
